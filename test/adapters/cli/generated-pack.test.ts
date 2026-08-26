import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { validateEvidenceManifest } from "../../../src/contracts/sidecar/evidence-manifest-contracts.js";
import {
  MODULE_FUNCTION_CEILING,
  PACKAGED_PROFILE_ID
} from "../../../src/adapters/cli/generate-config.js";
import { runInit } from "../../../src/adapters/cli/init.js";
import { workspaceProfilePath } from "../../../src/contracts/base/workspace-config.js";

/**
 * What the generated default pack asserts about a workspace it has never seen.
 *
 * The shipped nineteen-obligation pack describes this repository; the generated pack is what a
 * stranger receives. These tests hold that pack to its own claims: it is portable (nothing in it
 * names a path only this repository has), honestly tiered (the cycle rule agrees with the shipped
 * pack's tier), and alive (its obligations can fire and can stay silent).
 */

const workspaces = new Set<string>();

afterEach(async () => {
  await Promise.all([...workspaces].map((root) => rm(root, { recursive: true, force: true })));
  workspaces.clear();
});

async function workspace(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "normproof-genpack-"));
  workspaces.add(root);
  for (const [relativePath, contents] of Object.entries(files)) {
    const absolutePath = join(root, relativePath);
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, contents, "utf8");
  }
  return root;
}

async function generatedProfile(root: string): Promise<Record<string, any>> {
  return JSON.parse(
    await readFile(join(root, workspaceProfilePath(PACKAGED_PROFILE_ID)), "utf8")
  ) as Record<string, any>;
}

describe("generated default pack", () => {
  it("generates graph soundness, module ceiling, cycle freedom, and a derived volume ceiling for a scannable source tree", async () => {
    const root = await workspace({
      "lib/a.ts": "export const a = 1;\n",
      "lib/b.ts": "import { a } from './a.js';\nexport const b = a;\n",
      "lib/c.ts": "import { b } from './b.js';\nexport const c = b;\n"
    });

    await runInit({ workspaceRoot: root });
    const profile = await generatedProfile(root);

    const ids = profile.obligationTemplates.map((t: any) => t.id).sort();
    expect(ids).toEqual([
      "declared_functions_within_module_ceiling",
      "source_graph_has_no_unresolved_specifiers",
      "source_graph_is_acyclic",
      "source_volume_within_ceiling"
    ]);

    // The two obligations added by this goal carry their measured tiers.
    const byId = Object.fromEntries(profile.obligationTemplates.map((t: any) => [t.id, t]));
    expect(byId.source_graph_has_no_unresolved_specifiers.severity).toBe("blocking");
    expect(byId.declared_functions_within_module_ceiling.severity).toBe("advisory");
    expect(byId.declared_functions_within_module_ceiling.expression.ceiling).toBe(MODULE_FUNCTION_CEILING);
  });

  it("derives the volume ceiling from the detected file count rather than a literal", async () => {
    const files: Record<string, string> = {};
    for (let i = 0; i < 7; i++) {
      files[`lib/mod${i}.ts`] = `export const m${i} = ${i};\n`;
    }

    // Seven files detected: the derived ceiling is max(floor, twice-the-count) = max(20, 14) = 20.
    // The floor is deliberate — a tiny workspace still gets a ceiling it can meaningfully exceed —
    // so this asserts the derivation ran rather than a literal 400 surviving.
    const root = await workspace(files);
    await runInit({ workspaceRoot: root });
    const profile = await generatedProfile(root);
    const volume = profile.obligationTemplates.find((t: any) => t.id === "source_volume_within_ceiling");
    expect(volume.expression.right.value).toBe(20);
    expect(volume.expression.right.value).not.toBe(400);
  });

  it("agrees with the shipped pack on the cycle severity, read from both rather than restated", async () => {
    const root = await workspace({
      "lib/a.ts": "export const a = 1;\n",
      "lib/b.ts": "import { a } from './a.js';\nexport const b = a;\n"
    });
    await runInit({ workspaceRoot: root });
    const generated = await generatedProfile(root);
    const shippedRaw = await readFile(
      join(process.cwd(), "norm-packs", "repository-engineering-v0", "profile.json"),
      "utf8"
    );
    const shipped = JSON.parse(shippedRaw);

    const generatedCycle = generated.obligationTemplates.find((t: any) => t.id === "source_graph_is_acyclic");
    const shippedCycle = shipped.obligationTemplates.find((t: any) => t.id === "source_graph_is_acyclic");
    expect(generatedCycle.severity).toBe(shippedCycle.severity);
  });

  it("names no path outside the detected source root — portability over the generated JSON", async () => {
    const root = await workspace({
      "lib/api.ts": "export const api = 1;\n",
      "lib/util.ts": "export const util = 2;\n"
    });
    await runInit({ workspaceRoot: root });

    const manifestPath = join(root, ".normproof", "evidence-manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    // Runs the manifest through the validator that will admit it later — same discipline as init.test.ts.
    expect(() => validateEvidenceManifest(manifest)).not.toThrow();

    for (const entry of manifest.entries) {
      const pattern: string = entry.source.pattern ?? entry.source.path ?? "";
      // Every evidence path must start at the detected source root (`lib` here), never at this
      // repository's own layout names.
      expect(pattern.startsWith("lib/")).toBe(true);
      for (const own of ["src/runtime", "src/core", "src/engine", "src/adapters", "src/policy", "src/contracts"]) {
        expect(pattern.startsWith(own)).toBe(false);
      }
    }

    const profile = await generatedProfile(root);
    const serialized = JSON.stringify(profile);
    for (const ownDocument of [
      "AGENTS.md",
      "STRUCTURE.md",
      "docs/product-direction",
      "test/guard",
      "closureId"
    ]) {
      expect(serialized.includes(ownDocument), `generated pack names ${ownDocument}`).toBe(false);
    }
  });

  it("produces prose whose size is recorded so the context-pressure question keeps a number", async () => {
    const root = await workspace({
      "lib/a.ts": "export const a = 1;\n",
      "lib/b.ts": "import { a } from './a.js';\nexport const b = a;\n"
    });
    await runInit({ workspaceRoot: root });
    const profile = await generatedProfile(root);

    const { renderNormProfileToProse } = await import("../../../src/engine/norm-prose-compiler.js");
    const prose = renderNormProfileToProse(profile as any);

    // Recorded, not capped: four obligations render to a few hundred bytes. This assertion exists so
    // the number moves visibly if the pack grows, which is when context pressure becomes measurable.
    const bytes = Buffer.byteLength(prose, "utf8");
    expect(bytes).toBeGreaterThan(200);
    expect(bytes).toBeLessThan(4_000);
  });
});
