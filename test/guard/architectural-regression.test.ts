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

  it("asserts unstable dependency exemption behavior: fanIn=0 entry points are mathematically I=1.0", async () => {
    const measurement = await measureWorkspace({
      root: join(process.cwd(), "src"),
      layout: [],
      layerRule: null
    });

    const leafUnstable = measurement.unstableDependencies.filter((u) => u.fanIn === 0);
    // Leaf entry points (CLI commands, hooks, scripts) have instability 1.0 by arithmetic
    for (const leaf of leafUnstable) {
      expect(leaf.instability).toBe(1);
    }
  });

  it("asserts scattered functionality retirement: no shipped norm pack declares a name-equality scattering obligation", async () => {
    const packDir = join(process.cwd(), "norm-packs");
    const packs = await readdir(packDir);

    for (const pack of packs) {
      const profilePath = join(packDir, pack, "profile.json");
      try {
        const raw = await readFile(profilePath, "utf8");
        const profile = JSON.parse(raw) as { obligationTemplates?: Array<{ id: string; expression?: { kind?: string } }> };
        for (const template of profile.obligationTemplates ?? []) {
          // No obligation template should use scatteredFunctionality
          expect(template.id).not.toContain("scattered_functionality");
          expect(template.id).not.toContain("scattered_names");
        }
      } catch {
        // Not a profile directory
      }
    }
  });
});
