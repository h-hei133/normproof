import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { measureWorkspace } from "./measure.js";
import { TASKS, normProseFor, promptFor } from "./tasks.js";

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
