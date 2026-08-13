import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { loadNormProfile } from "../../src/manifest/norm-profile.js";
import {
  COUNTER_EXAMPLES,
  validateCounterExamples,
  validateMutationPath
} from "./counter-examples.js";

/**
 * The cheap half of the vacuity measurement, asserted in the suite.
 *
 * The measurement itself copies the source tree and rebuilds the module graph once per obligation, so it
 * runs as `npm run measure:vacuity` rather than here. What belongs here is the part that must fail fast:
 * the pack must not gain an obligation nobody has tried to violate, and a declaration must not be able to
 * write outside the copied workspace.
 */

describe("norm vacuity declarations", () => {
  it("declares a counter-example for every obligation in the repository pack", async () => {
    const profile = await loadNormProfile("repository-engineering-v0");
    const declared = new Set(COUNTER_EXAMPLES.map((example) => example.obligationId));

    // An obligation with no declared violation is an obligation nobody has shown can fail. That is the
    // state this whole harness exists to make visible, so a new rule must arrive with its counter-example.
    const undeclared = profile.obligationTemplates
      .map((template) => template.id)
      .filter((id) => !declared.has(id));
    expect(undeclared, "obligations with no declared counter-example").toEqual([]);

    // And the reverse: a counter-example naming an obligation the pack no longer has is stale.
    const packIds = new Set(profile.obligationTemplates.map((template) => template.id));
    expect([...declared].filter((id) => !packIds.has(id)), "counter-examples for absent obligations")
      .toEqual([]);
  });

  it("validates its own declarations strictly", () => {
    expect(() => validateCounterExamples()).not.toThrow();

    expect(() => validateCounterExamples([
      { obligationId: "a", because: "x", mutations: [{ kind: "delete", path: "f" }] },
      { obligationId: "a", because: "y", mutations: [{ kind: "delete", path: "g" }] }
    ])).toThrow(/duplicate counter-example/);

    expect(() => validateCounterExamples([
      { obligationId: "a", because: "x", mutations: [] }
    ])).toThrow(/declares no mutation/);

    expect(() => validateCounterExamples([
      { obligationId: "a", because: "", mutations: [{ kind: "delete", path: "f" }] }
    ])).toThrow(/must say why/);
  });

  it("refuses a mutation path that could escape the copied workspace", () => {
    // A harness that measured containment while ignoring its own would be the more embarrassing defect.
    for (const path of ["../outside.ts", "src/../../outside.ts", "/etc/passwd", "C:\\win", "src//a.ts", ""]) {
      expect(() => validateMutationPath(path), path).toThrow();
    }
    for (const path of ["AGENTS.md", "src/core/probe.ts", "test/guard"]) {
      expect(() => validateMutationPath(path), path).not.toThrow();
    }
  });

  it("declares a mutation whose target the obligation can actually see", async () => {
    // A counter-example that writes somewhere the manifest never collects would report vacuity that is an
    // artefact of the declaration rather than a property of the rule.
    const manifest = JSON.parse(
      await readFile(".normproof/evidence-manifest.json", "utf8")
    ) as { entries: { source: { path?: string; pattern?: string } }[] };
    const collectedRoots = manifest.entries
      .map(({ source }) => (source.path ?? source.pattern ?? "").split("/**")[0] ?? "")
      .map((root) => root.split("/*")[0] ?? "")
      .filter((root) => root.length > 0);

    for (const example of COUNTER_EXAMPLES) {
      for (const mutation of example.mutations) {
        const reachable = collectedRoots.some((root) =>
          mutation.path === root || mutation.path.startsWith(`${root}/`) || root.startsWith(`${mutation.path}/`)
        );
        expect(reachable, `${example.obligationId}: ${mutation.path} is not collected by the manifest`)
          .toBe(true);
      }
    }
  });

  it("records an operand no workspace state can falsify rather than hiding it", () => {
    // Authority is established by the collector from the declared source kind, and a manifest cannot claim
    // its own. So the authority half of this conjunction is unfalsifiable from a workspace mutation, and
    // saying so is what stops its counter-example from reading as full coverage.
    const invariants = COUNTER_EXAMPLES.find(
      (example) => example.obligationId === "declared_invariants_are_deterministically_collected"
    );

    expect(invariants?.unreachableOperand).toMatch(/authority/);
  });
});
