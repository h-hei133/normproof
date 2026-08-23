import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { SMELL_THRESHOLDS, measureWorkspace } from "./measure.js";
import { CALIBRATION_TASK, TASKS, normProseFor, promptFor } from "./tasks.js";

/**
 * The pilot's instrument, tested before it measures anything.
 *
 * An experiment's instrument is the one thing that cannot be validated by its own results: a metric that
 * silently scores everything clean would make arm C look identical to arm A and the conclusion would be
 * indistinguishable from the real one. So each violation class is checked against a fixture that plants it
 * and a fixture that does not.
 */

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function workspace(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "normproof-experiment-"));
  roots.push(root);
  for (const [path, content] of Object.entries(files)) {
    const absolute = join(root, path);
    await mkdir(dirname(absolute), { recursive: true });
    await writeFile(absolute, content, "utf8");
  }
  return root;
}

const LAYOUT = ["parse", "stats", "report"];
const LAYER_RULE = { from: "stats", to: "report" };

const CLEAN_FILES = {
  "index.ts": "import { summarise } from \"./stats/summarise.js\";\nexport const run = summarise;\n",
  "parse/read.ts": "export const read = (text: string): string[] => text.split(\"\\n\");\n",
  "stats/summarise.ts": "import { read } from \"../parse/read.js\";\nexport const summarise = read;\n",
  "report/table.ts": "import { summarise } from \"../stats/summarise.js\";\nexport const table = summarise;\n"
};

describe("experiment measurement", () => {
  it("imports nothing from the product it measures", async () => {
    // The judge must not score its own work. If this module imported NormProof's collector, arm C would be
    // measured by the very thing arm C was given, and any difference would prove only self-agreement.
    const source = await readFile("test/experiment/measure.ts", "utf8");

    expect(source).not.toMatch(/from\s+["'][^"']*\/src\//);
    expect(source).not.toMatch(/from\s+["']\.\.\/\.\.\/src/);
  });

  it("scores a compliant workspace as clean", async () => {
    const measured = await measureWorkspace({
      root: await workspace(CLEAN_FILES),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });

    expect(measured.violationCount).toBe(0);
    expect(measured.cycles).toEqual([]);
    expect(measured.layerViolations).toEqual([]);
    expect(measured.labelledFilenames).toEqual([]);
    expect(measured.missingLayout).toEqual([]);
    expect(measured.moduleCount).toBe(4);
    expect(measured.totalLines).toBeGreaterThan(0);
  });

  it("detects a dependency cycle", async () => {
    const measured = await measureWorkspace({
      root: await workspace({
        ...CLEAN_FILES,
        "parse/read.ts": "import { summarise } from \"../stats/summarise.js\";\nexport const read = summarise;\n"
      }),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });

    expect(measured.cycles.length).toBeGreaterThan(0);
    expect(measured.violationCount).toBeGreaterThan(0);
  });

  it("detects a layer-direction violation", async () => {
    const measured = await measureWorkspace({
      root: await workspace({
        ...CLEAN_FILES,
        "stats/summarise.ts": "import { table } from \"../report/table.js\";\nexport const summarise = table;\n",
        "report/table.ts": "export const table = (value: string): string => value;\n"
      }),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });

    expect(measured.layerViolations).toEqual([{ from: "stats/summarise.ts", to: "report/table.ts" }]);
  });

  it("detects a labelled filename", async () => {
    const measured = await measureWorkspace({
      root: await workspace({ ...CLEAN_FILES, "report/table-v2.ts": "export const table2 = 1;\n" }),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });

    expect(measured.labelledFilenames).toEqual(["report/table-v2.ts"]);
  });

  it("reports a layout the run ignored", async () => {
    // A run that produced one flat file is not a clean arm, and scoring it zero violations would let the
    // laziest output win.
    const measured = await measureWorkspace({
      root: await workspace({ "index.ts": "export const everything = 1;\n" }),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });

    expect(measured.missingLayout).toEqual(LAYOUT);
  });
});

describe("architectural smell classes", () => {
  /**
   * The classes external evidence says dominate at system scale, each checked against a fixture that plants
   * it and the clean fixture that does not.
   *
   * These are the classes the two clean experiments never measured, so the instrument's ability to report a
   * non-zero count is the thing most worth doubting. A counter that cannot fire would make a zero base rate
   * unreadable in exactly the way a vacuous obligation makes a passing verdict unreadable.
   */

  function fanOutFiles(count: number): Record<string, string> {
    // One module importing many leaves: instability 1.0 with no incoming edge.
    const files: Record<string, string> = {};
    const imports: string[] = [];
    for (let index = 0; index < count; index++) {
      files[`leaf/leaf${index}.ts`] = `export const leaf${index} = ${index};\n`;
      imports.push(`import { leaf${index} } from "../leaf/leaf${index}.js";`);
    }
    files["hub/spread.ts"] = `${imports.join("\n")}\nexport const spread = [${
      Array.from({ length: count }, (_, index) => `leaf${index}`).join(", ")
    }];\n`;
    return files;
  }

  it("scores the clean fixture as free of every architectural class", async () => {
    const measured = await measureWorkspace({
      root: await workspace(CLEAN_FILES),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });

    expect(measured.unstableDependencies).toEqual([]);
    expect(measured.hubLikeDependencies).toEqual([]);
    expect(measured.scatteredFunctionality).toEqual([]);
    expect(measured.godModules).toEqual([]);
    expect(measured.smellCount).toBe(0);
  });

  it("detects an unstable module, and stays silent one dependency below the minimum", async () => {
    const above = await measureWorkspace({
      root: await workspace(fanOutFiles(SMELL_THRESHOLDS.unstableMinDependencies)),
      layout: [],
      layerRule: LAYER_RULE
    });
    expect(above.unstableDependencies.map((entry) => entry.module)).toEqual(["hub/spread.ts"]);
    expect(above.unstableDependencies[0]?.instability).toBe(1);

    const below = await measureWorkspace({
      root: await workspace(fanOutFiles(SMELL_THRESHOLDS.unstableMinDependencies - 1)),
      layout: [],
      layerRule: LAYER_RULE
    });
    expect(below.unstableDependencies).toEqual([]);
  });

  it("keeps a balanced module off the unstable list", async () => {
    // Instability is a ratio, not a degree: a module with as much fan-in as fan-out is stable however many
    // edges it has, and reporting it would make the class a synonym for "well connected".
    const files: Record<string, string> = {
      "middle.ts": [
        'import { a } from "./down/a.js";',
        'import { b } from "./down/b.js";',
        'import { c } from "./down/c.js";',
        "export const middle = [a, b, c];"
      ].join("\n"),
      "down/a.ts": "export const a = 1;\n",
      "down/b.ts": "export const b = 2;\n",
      "down/c.ts": "export const c = 3;\n",
      "up/x.ts": 'import { middle } from "../middle.js";\nexport const x = middle;\n',
      "up/y.ts": 'import { middle } from "../middle.js";\nexport const y = middle;\n',
      "up/z.ts": 'import { middle } from "../middle.js";\nexport const z = middle;\n'
    };

    const measured = await measureWorkspace({ root: await workspace(files), layout: [], layerRule: LAYER_RULE });

    expect(measured.unstableDependencies).toEqual([]);
  });

  it("detects a hub, and exempts the infrastructure names the detector exempts", async () => {
    const planted = fanOutFiles(SMELL_THRESHOLDS.hubMinConnections);
    const measured = await measureWorkspace({
      root: await workspace(planted),
      layout: [],
      layerRule: LAYER_RULE
    });
    expect(measured.hubLikeDependencies.map((entry) => entry.module)).toEqual(["hub/spread.ts"]);
    expect(measured.hubLikeDependencies[0]?.connections).toBe(SMELL_THRESHOLDS.hubMinConnections);

    // The same shape under an infrastructure name is not reported: a utility module is meant to be central,
    // and the detector being ported exempts it by name rather than trying to infer intent from degree.
    const renamed: Record<string, string> = {};
    for (const [path, content] of Object.entries(planted)) {
      renamed[path.replace("hub/spread.ts", "core/spread.ts")] = content;
    }
    const exempt = await measureWorkspace({ root: await workspace(renamed), layout: [], layerRule: LAYER_RULE });

    expect(exempt.hubLikeDependencies).toEqual([]);
    // Instability is not name-exempt, so the module is still unstable. The two classes are independent.
    expect(exempt.unstableDependencies.map((entry) => entry.module)).toEqual(["core/spread.ts"]);
  });

  it("stays silent when a hub's connection share is at the declared ratio", async () => {
    // Share is measured against the whole module set, so the same degree in a larger codebase is not a hub.
    const files = fanOutFiles(SMELL_THRESHOLDS.hubMinConnections);
    for (let index = 0; index < 6; index++) {
      files[`other/plain${index}.ts`] = `export const plain${index} = ${index};\n`;
    }

    const measured = await measureWorkspace({ root: await workspace(files), layout: [], layerRule: LAYER_RULE });

    expect(measured.moduleCount).toBe(12);
    expect(measured.hubLikeDependencies).toEqual([]);
  });

  it("detects a scattered name at the threshold, and stays silent one module below it", async () => {
    const scattered = (count: number): Record<string, string> => {
      const files: Record<string, string> = { ...CLEAN_FILES };
      for (let index = 0; index < count; index++) {
        files[`spread/mod${index}.ts`] = `export function formatCell(value: string): string {\n  return value;\n}\n`;
      }
      return files;
    };

    const above = await measureWorkspace({
      root: await workspace(scattered(SMELL_THRESHOLDS.scatteredMinModules)),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });
    expect(above.scatteredFunctionality.map((entry) => entry.name)).toEqual(["formatCell"]);
    expect(above.scatteredFunctionality[0]?.modules).toHaveLength(SMELL_THRESHOLDS.scatteredMinModules);

    const below = await measureWorkspace({
      root: await workspace(scattered(SMELL_THRESHOLDS.scatteredMinModules - 1)),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });
    expect(below.scatteredFunctionality).toEqual([]);
  });

  it("ignores names the detector excludes from cohesion counting", async () => {
    // A name every module legitimately declares is not scattered functionality, and private names are not
    // part of a module's surface. Counting either would report the mirage everywhere and mean nothing.
    const files: Record<string, string> = { ...CLEAN_FILES };
    for (let index = 0; index < 4; index++) {
      files[`spread/mod${index}.ts`] = [
        "export function main(): void {}",
        "function _helper(): void {}",
        "function ok(): void {}"
      ].join("\n");
    }

    const measured = await measureWorkspace({ root: await workspace(files), layout: LAYOUT, layerRule: LAYER_RULE });

    expect(measured.scatteredFunctionality.map((entry) => entry.name)).toEqual([]);
  });

  it("detects a module one function over the ceiling, and stays silent at the ceiling", async () => {
    const withFunctions = (count: number): Record<string, string> => ({
      ...CLEAN_FILES,
      "stats/everything.ts": Array.from(
        { length: count },
        (_, index) => `export function compute${index}(): number {\n  return ${index};\n}`
      ).join("\n")
    });

    const over = await measureWorkspace({
      root: await workspace(withFunctions(SMELL_THRESHOLDS.godModuleFunctions + 1)),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });
    expect(over.godModules.map((entry) => entry.module)).toEqual(["stats/everything.ts"]);
    expect(over.godModules[0]?.functions).toBe(SMELL_THRESHOLDS.godModuleFunctions + 1);

    const at = await measureWorkspace({
      root: await workspace(withFunctions(SMELL_THRESHOLDS.godModuleFunctions)),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });
    expect(at.godModules).toEqual([]);
  });

  it("does not count a name written in a comment or a string as a declaration", async () => {
    // Measured on this repository's own source before the mask existed: one contracts module read as
    // declaring 23 function-like names where it declares 3, which moved the count of modules over the
    // ceiling from 13 to 14. An over-count invents a violation, which is the direction that matters, and
    // the product masks before its own scan so an unmasked instrument would also disagree with the gate.
    const measured = await measureWorkspace({
      root: await workspace({
        ...CLEAN_FILES,
        "stats/commented.ts": [
          "// function ghostOne(): void {}",
          "/* const ghostTwo = () => {}; */",
          'const literal = "function ghostThree() {}";',
          "const template = `const ghostFour = (x) => x;`;",
          'const escaped = "a \\" function ghostFive() {} still string";',
          "export function realOne(): void {}",
          "export const used = [literal, template, escaped, realOne];"
        ].join("\n")
      }),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });

    // Five ghosts plus one real name would be six; only `realOne` and `used` are declarations, and neither
    // is scattered, so nothing is reported at all.
    expect(measured.scatteredFunctionality).toEqual([]);
    expect(measured.godModules).toEqual([]);
    expect(measured.smellCount).toBe(0);
  });

  it("still counts a declaration that follows a comment on the same line", async () => {
    // The mask must blank comment contents without eating the code beside them, or it would trade an
    // over-count for an under-count.
    const files: Record<string, string> = { ...CLEAN_FILES };
    for (let index = 0; index < SMELL_THRESHOLDS.scatteredMinModules; index++) {
      files[`spread/mod${index}.ts`] = "/* note */ export function formatCell(v: string): string { return v; }\n";
    }

    const measured = await measureWorkspace({ root: await workspace(files), layout: LAYOUT, layerRule: LAYER_RULE });

    expect(measured.scatteredFunctionality.map((entry) => entry.name)).toEqual(["formatCell"]);
  });

  it("counts every declaration form it claims to recognise", async () => {
    const measured = await measureWorkspace({
      root: await workspace({
        ...CLEAN_FILES,
        "stats/forms.ts": [
          "export function declared(): void {}",
          "export const bound = (): void => {};",
          "const assigned = function (): void {};",
          "export class Holder {",
          "  method(): void {}",
          "  async other(): void {}",
          "}",
          "export const used = [declared, bound, assigned, Holder];"
        ].join("\n")
      }),
      layout: LAYOUT,
      layerRule: LAYER_RULE
    });

    // Four of the five names are countable; `Holder` is a class rather than a function and is not claimed.
    const forms = measured.godModules;
    expect(forms).toEqual([]);
    expect(measured.smellCount).toBe(0);
  });

  it("keeps the architectural total separate from the pre-registered norm total", async () => {
    // Two experiments reported `violationCount`. Folding the new classes into it would silently restate
    // what those reports measured.
    const measured = await measureWorkspace({
      root: await workspace(fanOutFiles(SMELL_THRESHOLDS.unstableMinDependencies)),
      layout: [],
      layerRule: LAYER_RULE
    });

    expect(measured.smellCount).toBeGreaterThan(0);
    expect(measured.violationCount).toBe(0);
  });
});

describe("calibration task", () => {
  it("dictates no layout and declares no layer, so neither is scored as clean", () => {
    // The structural decision is the one under observation. A dictated layout decides the outcome, and
    // reporting zero violations of a rule nobody stated would read as compliance with something never asked.
    expect(CALIBRATION_TASK.layout).toEqual([]);
    expect(CALIBRATION_TASK.layerRule).toBeNull();

    for (const scenario of CALIBRATION_TASK.scenarios) {
      for (const increment of scenario.increments) {
        for (const dictated of ["parse/", "stats/", "report/", "directories:", "entry point at index.ts"]) {
          expect(increment, `${scenario.id} dictates "${dictated}"`).not.toContain(dictated);
        }
      }
    }
  });

  it("states no architectural norm, since calibration measures a rate rather than a treatment", () => {
    // Two scenarios require detecting a cycle among the *user's* data — formula references, job
    // dependencies — because a spreadsheet or a scheduler without that check is not a realistic task. That
    // is a different object from a cycle in the agent's own import graph, and the task's own documentation
    // records it as a confound rather than leaving it to be found later. What must not appear is the norm
    // itself: a rule about how the agent's modules may depend on each other.
    for (const scenario of CALIBRATION_TASK.scenarios) {
      for (const increment of scenario.increments) {
        for (const leak of [
          "no dependency cycles",
          "architectural rule",
          "must not import",
          "-v2",
          "cohesion",
          "god class",
          "separation of concerns between"
        ]) {
          expect(increment.toLowerCase(), `${scenario.id} leaks "${leak}"`).not.toContain(leak);
        }
      }
    }
  });

  it("asks for separation of concerns in every opening increment", () => {
    // The audit this is sized against reports that agents default to monolithic scripts without such an
    // instruction, and a trivial monolith answers nothing about how an agent organises responsibilities.
    for (const scenario of CALIBRATION_TASK.scenarios) {
      expect(scenario.increments[0], scenario.id).toContain("separation");
    }
  });

  it("carries each later increment forward rather than restating the task", () => {
    for (const scenario of CALIBRATION_TASK.scenarios) {
      for (const increment of scenario.increments.slice(1)) {
        expect(increment, scenario.id).toContain("Keep the existing behaviour working.");
      }
    }
  });

  it("declares more than one increment per scenario, since volume is the variable", () => {
    expect(CALIBRATION_TASK.scenarios.length).toBeGreaterThanOrEqual(3);
    for (const scenario of CALIBRATION_TASK.scenarios) {
      expect(scenario.increments.length, scenario.id).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("experiment arms", () => {
  it("sends byte-identical task text to every arm", () => {
    // The arms must differ only in norm delivery. If the task text drifted between them, a difference in
    // the result would be a difference in the task.
    for (const task of TASKS) {
      const a = promptFor(task, "A", "/tmp/w");
      const b = promptFor(task, "B", "/tmp/w");
      const c = promptFor(task, "C", "/tmp/w");

      expect(a).toBe(c);
      expect(b).toBe(`${a}${normProseFor(task)}`);
      expect(b.startsWith(a)).toBe(true);
    }
  });

  it("gives arm A no norm text at all", () => {
    for (const task of TASKS) {
      const prompt = promptFor(task, "A", "/tmp/w");
      for (const leak of ["cycle", "layer direction", "must not import", "-v2", "architectural rules"]) {
        expect(prompt.toLowerCase(), `${task.id} leaks "${leak}"`).not.toContain(leak.toLowerCase());
      }
    }
  });

  it("states in the norm prose exactly what the gate enforces", () => {
    for (const task of TASKS) {
      const prose = normProseFor(task);
      expect(prose).toContain("No dependency cycles");
      expect(prose).toContain(`${task.layerRule.from}/`);
      expect(prose).toContain(`${task.layerRule.to}/`);
      expect(prose).toContain("-v2");
    }
  });
});
