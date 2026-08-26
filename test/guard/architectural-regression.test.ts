import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { measureWorkspace } from "../experiment/measure.js";

/**
 * Executable form of GOAL criterion 2: architectural smell class regression protection.
 *
 * Asserts that the codebase holds all architectural smell classes at or below the pre-split baseline:
 * - godModules === 0 (down from 3)
 * - cycles === 0
 * - unstableDependencies with fanIn >= 1 <= 7
 * - scatteredFunctionality <= 21
 */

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
    const internalUnstable = measurement.unstableDependencies.filter((u) => u.fanIn >= 1);
    expect(internalUnstable.length).toBeLessThanOrEqual(7);

    // 4. Scattered functionality does not exceed baseline of 21
    expect(measurement.scatteredFunctionality.length).toBeLessThanOrEqual(21);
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
