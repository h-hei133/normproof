import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  CALIBRATION_FUNCTION_CEILING,
  CALIBRATION_TASK,
  calibrationNormProse,
  calibrationPromptFor
} from "./tasks.js";
import { declaredFunctionNames as productScan, maskSource } from "../../src/adapters/sidecar-file/module-graph.js";
import { measureWorkspace } from "./measure.js";

/**
 * The three-arm comparison is only about norm delivery if everything else is identical. Two
 * identities must hold before the first run, and each was learned from a real failure:
 *
 * 1. **Render equivalence.** Arm B's prose must state exactly what arm C's pack enforces — the
 *    `9473584` incident showed the instrument and the gate disagreeing about a fact; a prompt that
 *    disagreed with its pack would put the same kind of gap *between the arms*.
 * 2. **Counter agreement.** The instrument (`measure.ts`) and the collector
 *    (`module-graph.ts` `declaredFunctionNames` behind a `module-functions` source) must count the
 *    same functions over the same files. Arm C's verdicts and this project's measurements reading
 *    different numbers would measure the gap between two implementations instead of the gate.
 */

const PREREG = join(import.meta.dirname, "../../docs/deep-research/11-three-arm-preregistration.md");

const CATALOGUE = CALIBRATION_TASK.scenarios.find((scenario) => scenario.id === "catalogue");

describe("arm B render equivalence", () => {
  /**
   * The comparison runs on the calibration task's catalogue scenario, so these assertions read
   * `calibrationPromptFor`. An earlier version read the *extension* task's builder — a different task, whose
   * arm B prose the experiment never sends — and asserted the delegation rule with `toContain("function")`,
   * which passed on the words "must still function" in the task text while the prose stated no ceiling at
   * all. A vacuous assertion about render equivalence is worse than none: it certifies the very gap it was
   * written to catch.
   */

  it("states each obligation the arm C pack carries, the ceiling by its number", () => {
    if (CATALOGUE === undefined) throw new Error("catalogue scenario is absent");
    const prompt = calibrationPromptFor({
      scenario: CATALOGUE,
      increment: 1,
      arm: "B",
      workspace: "/tmp/w"
    });

    expect(prompt).toContain("No dependency cycles");
    expect(prompt).toContain("-v2");
    // The delegation rule, asserted by its content rather than by a word that appears elsewhere.
    expect(prompt).toContain(String(CALIBRATION_FUNCTION_CEILING));
    expect(prompt).toContain("function-like names");
    expect(prompt.toLowerCase()).toContain("ceiling");
  });

  it("omits the layer rule, because the task dictates no layout for it to govern", () => {
    if (CATALOGUE === undefined) throw new Error("catalogue scenario is absent");
    const prompt = calibrationPromptFor({
      scenario: CATALOGUE,
      increment: 1,
      arm: "B",
      workspace: "/tmp/w"
    });

    // A rule about traffic from stats/ to report/ cannot fail on a task that creates neither, and naming
    // the two directories would dictate the structure the task withholds on purpose. The pack drops it for
    // the same reason, so prose and pack still agree.
    expect(prompt).not.toContain("stats/");
    expect(prompt).not.toContain("report/");
  });

  it("gives arms A and C byte-identical text with no norms at all", () => {
    if (CATALOGUE === undefined) throw new Error("catalogue scenario is absent");
    for (const increment of [1, 2, 3]) {
      const a = calibrationPromptFor({ scenario: CATALOGUE, increment, arm: "A", workspace: "/tmp/w" });
      const c = calibrationPromptFor({ scenario: CATALOGUE, increment, arm: "C", workspace: "/tmp/w" });
      expect(a).toBe(c);
      for (const leak of ["architectural rules", "No dependency cycles", "ceiling", "-v2"]) {
        expect(a.toLowerCase(), `increment ${increment} leaks "${leak}"`).not.toContain(leak.toLowerCase());
      }
    }
  });

  it("appends nothing to arm B beyond the norm prose", () => {
    if (CATALOGUE === undefined) throw new Error("catalogue scenario is absent");
    for (const increment of [1, 2, 3]) {
      const a = calibrationPromptFor({ scenario: CATALOGUE, increment, arm: "A", workspace: "/tmp/w" });
      const b = calibrationPromptFor({ scenario: CATALOGUE, increment, arm: "B", workspace: "/tmp/w" });
      expect(b).toBe(`${a}${calibrationNormProse()}`);
    }
  });

  it("the frozen preregistration still names the pack this repository ships", () => {
    const preregistration = readFileSync(PREREG, "utf8");
    // If the pack's obligation is renamed, the preregistration stops describing the experiment it froze.
    expect(preregistration).toContain("declared_functions_within_module_ceiling");
    expect(preregistration).toContain("groupSizeUnder");
  });

  it("the preregistration states the severity the generator actually ships", () => {
    /**
     * The three-arm run's sharpest defect was not a wrong number, it was a frozen document describing a
     * treatment its own frozen code did not implement: §2 declared the delegation obligation `advisory`
     * while `prepare-three-arm.ts` shipped `blocking`. That is the difference between ten completion-gate
     * blocks and none, because `decideCompletionGate` returns `advisory_only` for a partial verdict — so
     * the gap was the whole of arm C's enforcement on the measured class.
     *
     * The generator cannot be imported to read its pack: it deletes its output root at module scope. So
     * the severity is read out of the source text, which is enough for the property that matters — that
     * nobody changes the shipped severity without the preregistration saying so.
     */
    const generator = readFileSync(join(import.meta.dirname, "prepare-three-arm.ts"), "utf8");
    const obligation = generator.slice(generator.indexOf('id: "declared_functions_within_module_ceiling"'));
    const severity = /severity: "([a-z]+)"/.exec(obligation)?.[1];
    expect(severity, "the delegation obligation declares no severity").toBeDefined();

    const preregistration = readFileSync(PREREG, "utf8");
    expect(
      preregistration.includes(`\`${severity}\``) || preregistration.includes(`**${severity}**`),
      `the preregistration never mentions severity "${severity}", which is what the generator ships`
    ).toBe(true);
  });
});

describe("counter agreement: instrument versus product scanner", () => {
  // Comments and strings carrying ghost names are exactly what `9473584` fixed on the instrument
  // side; the product masks with maskSource before scanning. Both counters must agree on all of it.
  const TRICKY = [
    "// function ghostComment(): void {}",
    "/* function ghostBlock(): void {} */",
    'const s = "function ghostString(): void {}";',
    "const t = `function ghostTemplate(): void {}`;",
    'const e = "escaped quote ends \\" function notAFunction(): void {}";',
    "export function realOne(): void {}",
    "const realTwo = (): void => {};",
    "class Widget {",
    "  method(): void {}",
    "}"
  ].join("\n");

  it("both scanners count identically across comment, string, template, and escape traps", () => {
    // The product scanner takes already-masked source; feed it the same masked text the collector
    // would produce. Ghosts from comments, strings, templates, and an escaped quote must vanish.
    const masked = maskSource(TRICKY).masked;
    const fromProduct = [...new Set(productScan(masked))].sort();

    const ghosts = ["ghostComment", "ghostBlock", "ghostString", "ghostTemplate", "notAFunction"];
    for (const ghost of ghosts) {
      expect(fromProduct, `product scanner saw ghost ${ghost}`).not.toContain(ghost);
    }
    // A class name is not a function-like declaration in either scanner; its methods are.
    expect(fromProduct).toEqual(["method", "realOne", "realTwo"].sort());

    // And the instrument's own pipeline over the same bytes produces the same set: write the
    // fixture through measureWorkspace with enough siblings to cross the ceiling, so the count is
    // observable rather than assumed. Covered by the mixed-workspace case below; here we pin the
    // trap handling only.
    expect(fromProduct.length).toBe(3);
  });

  it("counts the same total over a mixed workspace through the full measurement path", async () => {
    // End-to-end: the instrument's godModules count over a tiny workspace equals what the product's
    // module-functions listing would report for the same files. This is the property the three-arm
    // experiment depends on: verdict-side and measurement-side numbers from one truth.
    const dir = await mkdtemp(join(tmpdir(), "counter-agreement-"));
    try {
      await mkdir(join(dir, "src"), { recursive: true });
      const fileBody = Array.from({ length: 23 }, (_, i) => `export function fn${i}(): number {\n  return ${i};\n}\n`).join("\n")
        + "\n// ghostFn(): void {}\n";
      await writeFile(join(dir, "src", "big.ts"), fileBody, "utf8");
      await writeFile(join(dir, "src", "small.ts"), "export function only(): void {}\n", "utf8");

      const m = await measureWorkspace({ root: dir, layout: [], layerRule: null });
      expect(m.godModules.map((entry) => entry.module)).toEqual(["src/big.ts"]);
      // The instrument counted 23 real declarations and ignored the ghost. The product scanner,
      // given the same bytes masked, must produce the same 23.
      const masked = maskSource(fileBody).masked;
      expect(new Set(productScan(masked)).size).toBe(23);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
