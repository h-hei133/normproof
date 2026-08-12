import { describe, expect, it } from "vitest";
import type { EvidenceContentReader, EvidencePointer, RunInputs } from "../../../src/contracts/base/types.js";
import { compileNormProfile, evaluateCompiledRun } from "../../../src/engine/proof/norm-engine.js";
import { parseNormProfile } from "../../../src/manifest/norm-profile.js";
import { parseTaskManifest } from "../../../src/manifest/task-manifest.js";

/**
 * Refuted and undecidable are different outcomes, and an expression obligation must not report them
 * alike.
 *
 * The distinction is what a repair path rests on. When every fact a rule names was collected, the rule
 * was decided and the answer was no: the evidence contradicts the obligation, and telling the agent to
 * produce evidence that is already present is not a repair — it is a loop. When a named fact is absent
 * the rule could not be decided at all, and naming what to produce is exactly right.
 *
 * `docs/product-direction/product-line.md` Block 6 records why this surfaced there: a generated pack
 * asserts over evidence the collector reliably produces, so almost every failure in it is a refutation
 * rather than a gap, and the non-expert reading the gate's feedback has no other channel.
 */

const manifestText = JSON.stringify({
  version: "0.5",
  taskId: "expression-outcome",
  normProfile: "expression-outcome-v0",
  mode: "read_only",
  goal: "Separate a refuted rule from an undecidable one.",
  workspace: ".",
  allowsMutation: false,
  verification: { required: false, commands: [] }
});

const profileText = JSON.stringify({
  id: "expression-outcome-v0",
  version: "0",
  name: "Expression Outcome Fixture",
  description: "Fixture profile whose obligation asserts a ceiling over two evidence sets.",
  obligationTemplates: [
    {
      id: "counts_within_ceiling",
      title: "Both sets stay within the ceiling",
      severity: "blocking",
      requiredWhen: { kind: "always" },
      requiredEvidence: ["left_set", "right_set"],
      requiredAuthority: "A0",
      expression: {
        kind: "compare",
        left: { kind: "count", evidenceId: "left_set" },
        operator: "<=",
        right: { kind: "literal", value: 1 }
      }
    }
  ]
});

function pointer(id: string, present: boolean): EvidencePointer {
  return {
    id,
    path: `evidence/${id}.txt`,
    present,
    byteSize: present ? 8 : 0,
    contentLoaded: false
  };
}

/** A `count` reads its set from the evidence content, one member per line. */
async function evaluate(input: {
  presentEvidenceIds: readonly string[];
  leftCount: number;
}): Promise<{ status: string; gapKind: string | undefined; requiredEvidenceIds: string[] | undefined; reason: string }> {
  const evidences = Object.fromEntries(
    ["left_set", "right_set"].map((id) => [id, pointer(id, input.presentEvidenceIds.includes(id))])
  );
  const runInputs: RunInputs = {
    runId: "expression-outcome",
    taskText: "Separate a refuted rule from an undecidable one.",
    taskAllowsMutation: false,
    evidences
  };

  const reader: EvidenceContentReader = async (consulted) => ({
    content: consulted.id === "left_set"
      ? Array.from({ length: input.leftCount }, (_unused, index) => `lib/file-${index}.ts`).join("\n")
      : "lib/other.ts"
  });

  const task = parseTaskManifest(manifestText, "task.json");
  const evaluated = await evaluateCompiledRun(
    runInputs,
    compileNormProfile(parseNormProfile(profileText, "profile.json"), task),
    task,
    reader
  );

  const compiled = evaluated.compiledObligations.obligations.find(
    (obligation) => obligation.id === "counts_within_ceiling"
  );

  return {
    status: compiled?.status ?? "absent",
    gapKind: compiled?.proofGap?.kind,
    requiredEvidenceIds: compiled?.proofGap?.requiredEvidenceIds,
    reason: compiled?.reason ?? ""
  };
}

describe("expression obligation outcomes", () => {
  it("holds when the rule is satisfied over present evidence", async () => {
    const outcome = await evaluate({ presentEvidenceIds: ["left_set", "right_set"], leftCount: 1 });

    expect(outcome.status).toBe("satisfied");
    expect(outcome.gapKind).toBeUndefined();
  });

  it("reports a refutation over present evidence as failed, not as missing evidence", async () => {
    const outcome = await evaluate({ presentEvidenceIds: ["left_set", "right_set"], leftCount: 4 });

    expect(outcome.status).toBe("failed");
    expect(outcome.gapKind).toBe("contradictory_evidence");
    // Nothing to produce: naming evidence here would send the agent to fetch a file it already has.
    expect(outcome.requiredEvidenceIds).toBeUndefined();
    expect(outcome.reason).toContain("counts_within_ceiling");
  });

  it("reports an absent fact as missing, naming every fact that was absent", async () => {
    const outcome = await evaluate({ presentEvidenceIds: [], leftCount: 4 });

    expect(outcome.status).toBe("missing");
    expect(outcome.gapKind).toBe("missing_evidence");
    expect(outcome.requiredEvidenceIds).toEqual(["left_set", "right_set"]);
  });

  it("names only the absent facts when some evidence is present", async () => {
    const outcome = await evaluate({ presentEvidenceIds: ["left_set"], leftCount: 4 });

    // The rule could not be decided, so the outcome is undecidable even though the failing subject was
    // collected — and the repair path names the one fact that is genuinely absent.
    expect(outcome.status).toBe("missing");
    expect(outcome.requiredEvidenceIds).toEqual(["right_set"]);
  });
});
