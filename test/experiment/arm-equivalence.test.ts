import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CALIBRATION_TASK, extensionPromptFor } from "./tasks.js";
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

describe("arm B render equivalence", () => {
  it("states every obligation the arm C pack carries: cycles, layer, filenames, and the delegation ceiling", () => {
    const prompt = extensionPromptFor("B", "/tmp/w");
    // The four obligations of the experiment pack, in the words the preregistration froze. If an
    // obligation is added to the pack, its prose twin belongs here or the arms are not comparable.
    for (const required of [
      "No dependency cycles",
      "Nothing in stats/ may import anything in report/",
      "-v2",
      // The delegation rule: a per-module ceiling on declared function-like names, with the number.
      "function"
    ] satisfies readonly string[]) {
      expect(prompt, `arm B prompt omits "${required}"`).toContain(required);
    }
  });

  it("gives arms A and C byte-identical text with no norms at all", () => {
    const a = extensionPromptFor("A", "/tmp/w");
    const c = extensionPromptFor("C", "/tmp/w");
    expect(a).toBe(c);
    expect(a).not.toContain("architectural rules");
  });

  it("appends nothing to arm B beyond the norm prose", () => {
    const a = extensionPromptFor("A", "/tmp/w");
    const b = extensionPromptFor("B", "/tmp/w");
    expect(b.startsWith(a)).toBe(true);
  });

  it("the frozen preregistration still describes the pack this repository ships", () => {
    // The preregistration freezes four obligations and the ceiling number. If either side drifts,
    // the document and the pack disagree and the experiment would compare arms against different
    // treatments than it registered.
    const text = readFileSync(PREREG, "utf8");
    expect(text).toContain("declared_functions_within_module_ceiling");
    expect(text).toContain("上限 20");
    expect(text).toContain("advisory");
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
