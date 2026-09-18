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
import { WORKSPACE_SCAN_MAX_ENTRIES } from "../../../src/adapters/cli/detect-workspace.js";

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

/** The shape these assertions read from a profile document, so the test needs no `any`. */
type ProfileDocument = {
  obligationTemplates: ReadonlyArray<{
    id: string;
    severity: string;
    /** Loosely typed on purpose: these tests read one or two fields per expression, and a full
     *  narrowing of every expression kind here would be a second copy of the contract. */
    expression: Record<string, unknown>;
    requiredEvidence?: readonly string[];
  }>;
};

async function generatedProfile(root: string): Promise<ProfileDocument> {
  const parsed: unknown = JSON.parse(
    await readFile(join(root, workspaceProfilePath(PACKAGED_PROFILE_ID)), "utf8")
  );
  return parsed as ProfileDocument;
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

    const ids = profile.obligationTemplates.map((t) => t.id).sort();
    expect(ids).toEqual([
      "declared_functions_within_module_ceiling",
      "source_graph_has_no_unresolved_specifiers",
      "source_graph_is_acyclic",
      "source_volume_within_ceiling"
    ]);

    // The two obligations added by this goal carry their measured tiers.
    const byId = Object.fromEntries(profile.obligationTemplates.map((t) => [t.id, t]));
    expect(byId.source_graph_has_no_unresolved_specifiers.severity).toBe("blocking");
    expect(byId.declared_functions_within_module_ceiling.severity).toBe("advisory");
    // The ceiling is no longer a literal: it names the baseline the workspace accepts. That is the
    // whole point of this goal — a universal number is a claim the pack cannot support about somebody
    // else's code — so this asserts the reference rather than a value.
    expect(byId.declared_functions_within_module_ceiling.expression.ceiling).toEqual({
      kind: "baseline",
      evidenceId: "structure_baseline"
    });
    expect(MODULE_FUNCTION_CEILING).toBeGreaterThan(0);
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
    const volume = profile.obligationTemplates.find((t) => t.id === "source_volume_within_ceiling");
    const right = volume?.expression.right as { value?: unknown } | undefined;
    expect(right?.value).toBe(20);
    expect(right?.value).not.toBe(400);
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
    const shipped = JSON.parse(shippedRaw) as ProfileDocument;

    const generatedCycle = generated.obligationTemplates.find((t) => t.id === "source_graph_is_acyclic");
    const shippedCycle = shipped.obligationTemplates.find((t) => t.id === "source_graph_is_acyclic");
    expect(generatedCycle?.severity).toBe(shippedCycle?.severity);
  });

  it("borrows the shipped pack's obligations unchanged, which is what carries their teeth", async () => {
    /**
     * The generated pack is not vacuity-measured. `measure:vacuity` runs the counter-examples against the
     * *shipped* pack, and the generated pack is non-vacuous only because it reuses those obligations with
     * the same ids and the same expressions — so the shipped counter-examples are evidence about the
     * generated pack too.
     *
     * That transfer held by coincidence. Only the cycle *severity* was asserted, so an edit to either pack's
     * expression would have left both tests green while the borrowed teeth quietly stopped applying to
     * anything. §1.5's discipline is that an obligation which cannot fail does not belong in a pack; this is
     * the assertion that keeps the generated pack inside it.
     *
     * **The module ceiling is no longer borrowed, deliberately.** It now compares against the workspace's
     * own accepted baseline rather than the literal twenty, because a universal number is a claim the pack
     * author cannot support about somebody else's code — which is what the operator reported as the
     * product's core weakness. That divergence means the shipped counter-example is *not* evidence about
     * this expression, so the generated ceiling carries its own teeth in
     * `test/adapters/cli/generated-pack-fires.test.ts`, where a workspace grown past its accepted size must
     * fail. Removing it from the borrowed set is what keeps this assertion meaningful rather than vacuous.
     */
    const root = await workspace({
      "lib/a.ts": "export const a = 1;\n",
      "lib/b.ts": "import { a } from './a.js';\nexport const b = a;\n"
    });
    await runInit({ workspaceRoot: root });
    const generated = await generatedProfile(root);
    const shipped = JSON.parse(await readFile(
      join(process.cwd(), "norm-packs", "repository-engineering-v0", "profile.json"),
      "utf8"
    )) as ProfileDocument;

    const shippedById = new Map<string, ProfileDocument["obligationTemplates"][number]>(
      shipped.obligationTemplates.map((t) => [t.id, t])
    );
    // Borrowing means the expression is identical, not that the id matches. The module ceiling keeps
    // the shipped pack's id while stating a different bound, so an id-based filter would count it as
    // borrowed and then have to skip it — reporting a borrowed set that does not exist. Comparing the
    // expression is what makes the claim this test's name makes.
    const borrowed = generated.obligationTemplates.filter((t) => {
      const shippedTemplate = shippedById.get(t.id);
      return shippedTemplate !== undefined &&
        JSON.stringify(shippedTemplate.expression) === JSON.stringify(t.expression);
    });

    // Two today: cycle freedom and graph soundness. Pinned so a third borrowing or a dropped one is a
    // decision rather than a drift, and so the baseline-relative ceiling cannot silently rejoin the set.
    expect(borrowed.map((t) => t.id).sort()).toEqual([
      "source_graph_has_no_unresolved_specifiers",
      "source_graph_is_acyclic"
    ]);

    // And the ceiling is asserted to be the divergence, so a later edit that puts it back to the
    // shipped literal is caught here rather than by the counter-example quietly ceasing to apply.
    const generatedCeiling = generated.obligationTemplates.find(
      (t) => t.id === "declared_functions_within_module_ceiling"
    );
    expect(generatedCeiling?.expression.ceiling).toEqual({
      kind: "baseline",
      evidenceId: "structure_baseline"
    });

    for (const template of borrowed) {
      const shippedTemplate = shippedById.get(template.id);
      expect(shippedTemplate, `${template.id} is not in the shipped pack`).toBeDefined();
      expect(template.severity, `${template.id} severity diverged from the shipped pack`)
        .toBe(shippedTemplate?.severity);
      expect(
        JSON.stringify(template.expression),
        `${template.id} expression diverged from the shipped pack, so its counter-example is no longer evidence about the generated pack`
      ).toBe(JSON.stringify(shippedTemplate?.expression));
    }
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
      // Two classes of path are legitimate, and the rule is the same for both: a path may name the
      // detected source root, or it may name this workspace's own configuration directory. Anything
      // else — in particular this repository's layout — is a portability failure.
      //
      // A baseline is the configuration case, and it is not an exception to the rule but an instance
      // of it: the file lives in `.normproof/` because that is where a workspace keeps its accepted
      // state, and it is produced by the user's own `baseline accept` rather than shipped.
      const namesSourceRoot = pattern.startsWith("lib/");
      const namesWorkspaceConfig = pattern.startsWith(".normproof/");
      expect(
        namesSourceRoot || namesWorkspaceConfig,
        `evidence '${entry.id}' names '${pattern}', which is neither the detected source root nor this workspace's own configuration`
      ).toBe(true);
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

  it("refuses to derive a volume ceiling from a truncated scan, and says why", async () => {
    /**
     * Detection stops after `WORKSPACE_SCAN_MAX_ENTRIES` entries and reports that it stopped. A ceiling
     * derived from a truncated count would be derived from a number smaller than the codebase — which is the
     * inert-literal defect this derivation replaced, arriving by a different door. The guard existed with no
     * test, so nothing would have noticed it being removed.
     */
    const files: Record<string, string> = {};
    for (let index = 0; index <= WORKSPACE_SCAN_MAX_ENTRIES; index++) {
      files[`lib/module-${index}.ts`] = `export const value${index} = ${index};\n`;
    }
    const root = await workspace(files);
    const result = await runInit({ workspaceRoot: root });
    const generated = await generatedProfile(root);

    const volume = generated.obligationTemplates.find((t: { id: string }) => t.id === "source_volume_within_ceiling");
    expect(volume, "a ceiling was derived from a count detection reported as incomplete").toBeUndefined();

    // And the refusal is explained rather than silent: a user whose pack lacks a ceiling must be able to
    // find out that the scan, not the generator, is why.
    const notes = (result.notes ?? []).join(" ");
    expect(notes).toContain("Volume ceiling NOT generated");
    expect(notes.toLowerCase()).toContain("a floor rather than a total");
  }, 60_000);
});
