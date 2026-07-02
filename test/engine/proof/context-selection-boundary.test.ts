import { describe, expect, it } from "vitest";
import { buildProofLedger } from "../../../src/core/proof-ledger.js";
import type { EvidenceContentReader, EvidenceMap, RunInputs, Verdict } from "../../../src/contracts/base/types.js";
import { buildNormReviewResult } from "../../../src/engine/artifacts/norm-review-result.js";
import { buildTaskIR } from "../../../src/engine/task/task-ir-builder.js";

function pointer(id: string, present: boolean): EvidenceMap[string] {
  return {
    id,
    path: `evidence/${id}.txt`,
    present,
    byteSize: present ? 10 : 0,
    contentLoaded: false
  };
}

describe("v0.40 - workspace and context selection proof boundary", () => {
  it("does not close obligations, alter verdicts, or enter ledger proof surfaces", async () => {
    const reader: EvidenceContentReader = async () => ({ content: null, error: "not loaded" });
    const inputs: RunInputs = {
      runId: "context-selection-boundary",
      taskText: "Produce the required artifact.",
      taskAllowsMutation: false,
      evidences: {
        host_final_answer: pointer("host_final_answer", true)
      }
    };
    const verdict: Verdict = {
      runId: inputs.runId,
      status: "not_proven",
      summary: "Required artifact evidence is missing.",
      evidence: [{
        id: "host_final_answer",
        kind: "host_final_answer",
        path: "evidence/host_final_answer.txt",
        authority: "A4",
        summary: "Host final answer exists."
      }],
      obligations: [{
        id: "required_artifact_exists",
        title: "Required artifact exists",
        blocking: true,
        status: "missing",
        evidenceIds: ["required_artifact"],
        reason: "Required artifact evidence is missing."
      }]
    };

    const beforeLedger = await buildProofLedger(verdict, reader, { inputs, generatedAt: "2026-07-02T00:00:00.000Z" });
    const review = buildNormReviewResult({
      reviewId: "review-context-selection-boundary",
      taskIR: buildTaskIR({
        taskId: inputs.runId,
        domain: "software",
        mode: "read_only",
        mutationAllowed: false,
        normProfileId: "software-completion-v0",
        requiredEvidenceIds: ["required_artifact"]
      }),
      artifactRequirements: [{
        artifactId: "required_artifact",
        kind: "evidence",
        requiredEvidenceId: "required_artifact",
        requiredAuthority: "A0",
        relatedGateIds: [],
        relatedObligationIds: [],
        status: "missing",
        reason: "Required artifact evidence is missing."
      }],
      proofSummary: { status: "proof_not_proven", verdictStatus: verdict.status, gapCount: beforeLedger.summary.proofGapCount },
      proofGaps: [{
        obligationId: "required_artifact_exists",
        kind: "missing_evidence",
        reason: "Required artifact evidence is missing.",
        requiredEvidenceIds: ["required_artifact"],
        terminalBlocking: true
      }],
      repairEvidenceIds: ["required_artifact"],
      traceEvents: []
    });
    const afterLedger = await buildProofLedger(verdict, reader, { inputs, generatedAt: "2026-07-02T00:00:00.000Z" });

    expect(review.taskWorkspace?.artifactIndex[0].artifactId).toBe("required_artifact");
    expect(review.contextSelection?.selectedCards.length).toBeGreaterThan(0);
    expect(afterLedger.derivation.verdictStatus).toBe("not_proven");
    expect(afterLedger.derivation).toEqual(beforeLedger.derivation);
    expect(afterLedger.proofGaps).toEqual(beforeLedger.proofGaps);
    expect(JSON.stringify(afterLedger.evidenceRegistry)).not.toContain("taskWorkspace");
    expect(JSON.stringify(afterLedger.evidenceBindings)).not.toContain("contextSelection");
    expect(JSON.stringify(afterLedger.evidenceRegistry)).not.toContain("context-selection");
    expect(JSON.stringify(afterLedger.evidenceBindings)).not.toContain("task-workspace");
  });
});
