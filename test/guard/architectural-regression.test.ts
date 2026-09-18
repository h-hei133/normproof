import { readFile, readdir } from "node:fs/promises";
import { join, relative } from "node:path";
import { declaredFunctionNames, maskSource } from "../../src/adapters/sidecar-file/module-graph.js";
import { describe, expect, it } from "vitest";
import { measureWorkspace } from "../experiment/measure.js";

/**
 * Executable form of GOAL criterion 2: architectural smell class regression protection.
 *
 * Asserts that the codebase holds all architectural smell classes at or below the pre-split baseline:
 * - godModules === 0 (down from 3)
 * - cycles === 0
 * - unstableDependencies with fanIn >= 1 <= 11 (was 7 on an under-counted graph; see below)
 * - scatteredFunctionality <= 21
 */

async function sourceModules(directory: string): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...await sourceModules(path));
    else if (entry.name.endsWith(".ts")) found.push(path);
  }
  return found;
}

describe("architectural smell class regression baseline", () => {
  it("holds all architectural classes at or below the pre-split baseline on src/", async () => {
    const measurement = await measureWorkspace({
      root: join(process.cwd(), "src"),
      layout: [],
      layerRule: null
    });

    // 1. God modules: 3 -> 0
    expect(measurement.godModules).toEqual([]);

    // 2. Dependency cycles: 0 -> 0
    expect(measurement.cycles).toEqual([]);

    // 3. Unstable dependencies with fanIn >= 1 does not exceed 7
    /**
     * Eleven, not seven, and the change is a correction rather than a regression.
     *
     * This bound read seven because the instrument's edge scan could not cross a newline, so every
     * multi-line `import type {\n ... \n} from "..."` was invisible to it — a fifth of this repository's
     * own from-clauses. Instability is computed from that graph, so the number it produced was an
     * under-count and this guard was green on a graph missing edges. The scan is fixed; the bound moves to
     * what the complete graph reports. No module became unstable, and the split that this baseline was
     * written to protect did not cause it.
     *
     * The measured false-positive rate for this class — 51.2% overall, zero over modules with an incoming
     * edge — was computed on the same under-counted graphs and is affected in the direction of *fewer*
     * false positives, since edges that were invisible can only add incoming ones. `assurance.md` records
     * that as a limit on how that rate may be read, pending a recomputation that reports both numbers.
     */
    const internalUnstable = measurement.unstableDependencies.filter((u) => u.fanIn >= 1);
    expect(internalUnstable.length).toBeLessThanOrEqual(11);

    // 4. Scattered functionality does not exceed baseline of 21
    expect(measurement.scatteredFunctionality.length).toBeLessThanOrEqual(21);

    /**
     * Headroom, reported by name rather than discovered as a flipped verdict.
     *
     * Consolidating the validation primitives left `src/utils/schema-validation.ts` at nineteen declared
     * names against a ceiling of twenty, and it is now the owner every contracts module depends on — so the
     * next primitive added there takes this repository from `proven` back to `partial`. The assertion above
     * catches that after the fact and says only that `godModules` is not empty. This one names the module
     * that ran out of room, which is the difference between a puzzling failure and an actionable one.
     *
     * The counts come from the product's own scanner rather than from the instrument, because the instrument
     * reports only the modules already over the ceiling and extending it here would change a measurement
     * surface to serve a guard. The counter-agreement test proves the two scanners agree.
     */
    const ceiling = 20;
    const counted: Array<{ module: string; names: number }> = [];
    for (const file of await sourceModules(join(process.cwd(), "src"))) {
      const source = await readFile(file, "utf8");
      const names = new Set(declaredFunctionNames(maskSource(source).masked)).size;
      counted.push({ module: relative(process.cwd(), file), names });
    }
    const overCeiling = counted.filter((entry) => entry.names > ceiling);
    expect(overCeiling, `modules over the ${ceiling}-name ceiling: ${overCeiling.map((e) => `${e.module}=${e.names}`).join(", ")}`)
      .toEqual([]);

    /**
     * Three modules sit within two names of the ceiling, and one sits exactly on it. The obligation fails
     * above twenty, so `src/runtime/context-bundle.ts` at twenty is one declaration from taking the
     * repository out of `proven` — and `schema-validation.ts`, now every contract's validation owner, is two.
     * The proven verdict is real and its margin is almost nothing; that is worth a named failure rather than
     * a rediscovery.
     *
     * `src/engine/proof/expression/evaluate.ts` left this set when its evidence readers moved to
     * `expression/evidence-readers.ts`: twenty declarations became fifteen, and the readers hold five.
     * That is the extraction this expectation is here to force, so the entry is removed rather than
     * re-pinned — re-adding a declaration to either module should trip this again.
     */
    const nearCeiling = counted
      .filter((entry) => entry.names >= ceiling - 2)
      .sort((a, b) => (b.names - a.names) || a.module.localeCompare(b.module));
    expect(
      nearCeiling.map((entry) => `${entry.module}=${entry.names}`),
      "the set of modules within two names of the ceiling changed: extract before adding another declaration"
    ).toEqual([
      "src/runtime/context-bundle.ts=20",
      "src/utils/schema-validation.ts=19",
      "src/contracts/sidecar/sidecar-contracts.ts=18"
    ]);
  });

  it("asserts scattered functionality retirement: no shipped norm pack declares a name-equality scattering obligation", async () => {
    const packDir = join(process.cwd(), "norm-packs");
    const entries = await readdir(packDir, { withFileTypes: true });
    const profileFiles: Array<{ pack: string; file: string }> = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      // Packs ship their obligations in one or more profile documents; every one of them is in
      // scope, so a pack renaming its profile cannot move an obligation out of this scan.
      const packDirEntries = await readdir(join(packDir, entry.name));
      for (const file of packDirEntries) {
        if (file.endsWith("profile.json")) {
          profileFiles.push({ pack: entry.name, file });
        }
      }
    }

    // The scan must cover real ground: a rename that hid every profile would otherwise pass vacuously.
    expect(profileFiles.length).toBeGreaterThanOrEqual(6);

    for (const { pack, file } of profileFiles) {
      const raw = await readFile(join(packDir, pack, file), "utf8");
      let profile: unknown;
      try {
        profile = JSON.parse(raw);
      } catch (err) {
        throw new Error(`${pack}/${file} is not valid JSON, so the retirement scan could not read it: ${(err as Error).message}`);
      }

      const templates = (profile as { obligationTemplates?: Array<Record<string, unknown>> }).obligationTemplates ?? [];
      for (const template of templates) {
        const templateId = typeof template["id"] === "string" ? template["id"] : "";

        // The retired class is name-equality over modules. `groupSizeUnder` over a
        // `module-functions` source is the delegation ceiling, which shipped and stays; the
        // retired shape is any term whose id or evidence source names scattering itself.
        const expression = JSON.stringify(template["expression"] ?? {});
        expect(templateId, `${pack}/${file}`).not.toContain("scattered");
        expect(expression, `${pack}/${file}:${templateId}`).not.toContain("scatteredFunctionality");
        expect(expression, `${pack}/${file}:${templateId}`).not.toContain("nameRecursAcrossModules");
      }
    }
  });
});
