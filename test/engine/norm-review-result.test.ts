import { beforeEach, describe, expect, it } from "vitest";
import { buildTaskIR } from "../../src/engine/task-ir-builder.js";
import {
  buildTaskIRBuiltEvent,
  buildArtifactRequirementCompiledEvent,
  buildGateEvaluatedEvent,
  buildProofSummaryAttachedEvent,
  buildReviewResultBuiltEvent,
  buildNormReviewResult,
  resetSequence
} from "../../src/engine/norm-review-result.js";
import type { NormReviewInput } from "../../src/contracts/norm-review-result-contracts.js";
import type { ArtifactRequirement } from "../../src/contracts/artifact-requirement-contracts.js";
import type { GateRunSummary } from "../../src/contracts/gate-contracts.js";

function baseTaskIR() {
  return buildTaskIR({
    taskId: "t1", domain: "software", mode: "read_only",
    mutationAllowed: false, normProfileId: "p",
    requiredEvidenceIds: ["ev1", "ev2"]
  });
}

function req(artifactId: string, status: "present" | "missing" | "invalid" = "present"): ArtifactRequirement {
  return {
    artifactId, kind: "evidence", status,
    requiredEvidenceId: artifactId, requiredAuthority: "A0",
    relatedGateIds: [], relatedObligationIds: [],
    reason: `test ${artifactId}`
  };
}

function passingGateRun(): GateRunSummary {
  return {
    gates: [{ id: "g1", type: "artifact_exists", severity: "blocking", status: "pass", description: "", requiredEvidenceIds: [], observedEvidenceIds: [], reason: "", source: { kind: "t" } }],
    passCount: 1, failCount: 0, warnCount: 0, notApplicableCount: 0, blockingFailCount: 0
  };
}

function failingGateRun(): GateRunSummary {
  return {
    gates: [{ id: "g1", type: "artifact_exists", severity: "blocking", status: "fail", description: "", requiredEvidenceIds: [], observedEvidenceIds: [], reason: "", source: { kind: "t" } }],
    passCount: 0, failCount: 1, warnCount: 0, notApplicableCount: 0, blockingFailCount: 1
  };
}

// ── trace builders ────────────────────────────────────────────────

describe("v0.31.2 - trace builders", () => {
  beforeEach(() => resetSequence());

  it("buildTaskIRBuiltEvent with typed link fields", () => {
    const e = buildTaskIRBuiltEvent(baseTaskIR());
    expect(e.eventId).toBe("trace-1");
    expect(e.sequence).toBe(1);
    expect(e.eventType).toBe("task_ir_built");
    expect(e.status).toBe("ok");
    expect(e.relatedTaskId).toBe("t1");
    expect(e.relatedGateId).toBeUndefined();
    expect(e.reason).toContain("t1");
  });

  it("buildArtifactRequirementCompiledEvent", () => {
    const e = buildArtifactRequirementCompiledEvent(baseTaskIR());
    expect(e.eventType).toBe("artifact_requirement_compiled");
    expect(e.relatedTaskId).toBe("t1");
  });

  it("buildGateEvaluatedEvent", () => {
    const e = buildGateEvaluatedEvent(baseTaskIR(), passingGateRun());
    expect(e.eventType).toBe("gate_evaluated");
    expect(e.relatedTaskId).toBe("t1");
  });

  it("buildGateEvaluatedEvent with error on blocking fails", () => {
    const e = buildGateEvaluatedEvent(baseTaskIR(), failingGateRun());
    expect(e.status).toBe("error");
  });

  it("buildProofSummaryAttachedEvent", () => {
    const e = buildProofSummaryAttachedEvent(baseTaskIR(), { status: "proof_proven", verdictStatus: "proven", gapCount: 0 });
    expect(e.eventType).toBe("proof_summary_attached");
    expect(e.status).toBe("ok");
  });

  it("buildReviewResultBuiltEvent with relatedReviewId", () => {
    const e = buildReviewResultBuiltEvent("r1", "proof_proven", baseTaskIR());
    expect(e.eventType).toBe("review_result_built");
    expect(e.relatedReviewId).toBe("r1");
    expect(e.relatedTaskId).toBe("t1");
  });

  it("sequences are deterministic across calls", () => {
    resetSequence(0);
    const e1 = buildTaskIRBuiltEvent(baseTaskIR());
    resetSequence(0);
    const e2 = buildTaskIRBuiltEvent(baseTaskIR());
    expect(e1.sequence).toBe(e2.sequence);
  });

  it("guards reason via compactText", () => {
    const e = buildTaskIRBuiltEvent(baseTaskIR(), "contains RAW_DATASET_SENTINEL here");
    expect(e.reason).toContain("sanitized");
  });

  it("trace events are metadata-only", () => {
    const e = buildTaskIRBuiltEvent(baseTaskIR());
    const json = JSON.stringify(e);
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("diff --git");
    expect(json).not.toContain("Host final answer");
  });
});

// ── NormReviewResult ──────────────────────────────────────────────

describe("v0.31.2 - NormReviewResult", () => {
  function baseInput(overrides: Partial<NormReviewInput> = {}): NormReviewInput {
    return {
      reviewId: "r1",
      taskIR: baseTaskIR(),
      artifactRequirements: [req("ev1", "present"), req("ev2", "missing")],
      gateRun: passingGateRun(),
      traceEvents: [{ eventId: "trace-1" }, { eventId: "trace-2" }],
      ...overrides
    };
  }

  it("proof_proven from proof summary", () => {
    const r = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 }
    }));
    expect(r.status).toBe("proof_proven");
  });

  it("proof summary controls (diagnostics cannot override)", () => {
    const r = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 },
      gateRun: failingGateRun()
    }));
    expect(r.status).toBe("proof_proven");
  });

  it("passed_diagnostics when all gates pass and no proof", () => {
    const r = buildNormReviewResult(baseInput({ gateRun: passingGateRun(), proofSummary: undefined }));
    expect(r.status).toBe("passed_diagnostics");
  });

  it("failed_diagnostics with blocking fail and no proof", () => {
    const r = buildNormReviewResult(baseInput({ gateRun: failingGateRun(), proofSummary: undefined }));
    expect(r.status).toBe("failed_diagnostics");
  });

  it("proof_not_proven when no proof or clear diagnostic", () => {
    const r = buildNormReviewResult(baseInput({ gateRun: undefined, proofSummary: undefined }));
    expect(r.status).toBe("proof_not_proven");
  });

  it("complete taskIrSummary structured fields", () => {
    const r = buildNormReviewResult(baseInput());
    const s = r.taskIrSummary;
    expect(s.taskId).toBe("t1");
    expect(s.domain).toBe("software");
    expect(s.mode).toBe("read_only");
    expect(s.riskLevel).toBe("low");
    expect(s.mutationAllowed).toBe(false);
    expect(s.normProfileId).toBe("p");
  });

  it("complete artifactRequirementSummary structured fields", () => {
    const r = buildNormReviewResult(baseInput());
    const s = r.artifactRequirementSummary;
    expect(s.total).toBe(2);
    expect(s.present).toBe(1);
    expect(s.missing).toBe(1);
    expect(s.invalid).toBe(0);
    expect(s.artifactIds).toEqual(["ev1", "ev2"]);
  });

  it("complete gateSummary structured fields", () => {
    const r = buildNormReviewResult(baseInput({
      gateRun: {
        gates: [
          { id: "ga", type: "artifact_exists", severity: "blocking", status: "pass", description: "", requiredEvidenceIds: [], observedEvidenceIds: [], reason: "", source: { kind: "t" } },
          { id: "gb", type: "command_passed", severity: "blocking", status: "fail", description: "", requiredEvidenceIds: [], observedEvidenceIds: [], reason: "", source: { kind: "t" } },
          { id: "gc", type: "human_review_required", severity: "advisory", status: "warn", description: "", requiredEvidenceIds: [], observedEvidenceIds: [], reason: "", source: { kind: "t" } }
        ],
        passCount: 1, failCount: 1, warnCount: 1, notApplicableCount: 0, blockingFailCount: 1
      }
    }));
    expect(r.gateSummary.total).toBe(3);
    expect(r.gateSummary.pass).toBe(1);
    expect(r.gateSummary.fail).toBe(1);
    expect(r.gateSummary.warn).toBe(1);
    expect(r.gateSummary.notApplicable).toBe(0);
    expect(r.gateSummary.blockingFail).toBe(1);
  });

  it("stores traceEventIds only, not full trace bodies", () => {
    const r = buildNormReviewResult(baseInput());
    expect(r.traceEventIds).toEqual(["trace-1", "trace-2"]);
  });

  it("result is metadata-only", () => {
    const r = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 }
    }));
    const json = JSON.stringify(r);
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("diff --git");
    expect(json).not.toContain("Host final answer");
  });

  it("no terminal verdict fields", () => {
    const r = buildNormReviewResult(baseInput());
    expect((r as unknown as Record<string, unknown>).verdict).toBeUndefined();
    expect((r as unknown as Record<string, unknown>).terminalVerdict).toBeUndefined();
  });
});
