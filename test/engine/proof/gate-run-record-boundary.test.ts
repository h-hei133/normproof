import { describe, expect, it } from "vitest";
import { buildProofLedger } from "../../../src/core/proof-ledger.js";
import type { EvidenceContentReader, EvidenceMap, RunInputs, Verdict } from "../../../src/contracts/base/types.js";
import { buildNormReviewResult } from "../../../src/engine/artifacts/norm-review-result.js";
import { buildTaskIR } from "../../../src/engine/task/task-ir-builder.js";
import type { GateResult, GateRunSummary } from "../../../src/contracts/proof/gate-contracts.js";

function pointer(id: string, present: boolean): EvidenceMap[string] {
  return {
    id,
    path: `evidence/${id}.txt`,
    present,
    byteSize: present ? 10 : 0,
    contentLoaded: false
  };
}

function gateResult(overrides: Partial<GateResult> = {}): GateResult {
  return {
    id: "gate-record-only",
    type: "artifact_exists",
    severity: "blocking",
    status: "pass",
    description: "record only",
    requiredEvidenceIds: ["required_artifact"],
    observedEvidenceIds: ["required_artifact"],
    reason: "All required evidence present",
    source: { kind: "test" },
    ...overrides
  };
}

function gateRun(): GateRunSummary {
  return {
    gates: [gateResult()],
    passCount: 1,
    failCount: 0,
    warnCount: 0,
    notApplicableCount: 0,
    blockingFailCount: 0
  };
}

describe("v0.39 - Gate Run Record proof boundary", () => {
  it("does not close obligations, alter verdicts, or enter ledger proof surfaces", async () => {
    const reader: EvidenceContentReader = async () => ({ content: null, error: "not loaded" });
    const inputs: RunInputs = {
      runId: "gate-run-record-boundary",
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
      reviewId: "review-gate-run-record-boundary",
      taskIR: buildTaskIR({
        taskId: inputs.runId,
        domain: "software",
        mode: "read_only",
        mutationAllowed: false,
        normProfileId: "software-completion-v0",
        requiredEvidenceIds: ["required_artifact"]
      }),
      artifactRequirements: [],
      gateRun: gateRun(),
      proofSummary: { status: "proof_not_proven", verdictStatus: verdict.status, gapCount: beforeLedger.summary.proofGapCount },
      traceEvents: []
    });
    const afterLedger = await buildProofLedger(verdict, reader, { inputs, generatedAt: "2026-07-02T00:00:00.000Z" });

    expect(review.gateRunRecord?.summary.pass).toBe(1);
    expect(afterLedger.derivation.verdictStatus).toBe("not_proven");
    expect(afterLedger.derivation).toEqual(beforeLedger.derivation);
    expect(afterLedger.proofGaps).toEqual(beforeLedger.proofGaps);
    expect(JSON.stringify(afterLedger.evidenceRegistry)).not.toContain("gateRunRecord");
    expect(JSON.stringify(afterLedger.evidenceBindings)).not.toContain("gateRunRecord");
    expect(JSON.stringify(afterLedger.evidenceRegistry)).not.toContain("gate-run-record");
    expect(JSON.stringify(afterLedger.evidenceBindings)).not.toContain("gate-run-record");
  });
});
