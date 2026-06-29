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

describe("v0.31.3 - trace builders with typed links", () => {
  beforeEach(() => resetSequence());

  it("buildTaskIRBuiltEvent with relatedTaskId", () => {
    const e = buildTaskIRBuiltEvent(baseTaskIR());
    expect(e.eventType).toBe("task_ir_built");
    expect(e.relatedTaskId).toBe("t1");
  });

  it("buildArtifactRequirementCompiledEvent sets relatedArtifactId", () => {
    const e = buildArtifactRequirementCompiledEvent(baseTaskIR(), "ev1");
    expect(e.eventType).toBe("artifact_requirement_compiled");
    expect(e.relatedArtifactId).toBe("ev1");
    expect(e.relatedTaskId).toBe("t1");
  });

  it("buildGateEvaluatedEvent sets relatedGateId", () => {
    const e = buildGateEvaluatedEvent(baseTaskIR(), "g1", passingGateRun());
    expect(e.eventType).toBe("gate_evaluated");
    expect(e.relatedGateId).toBe("g1");
    expect(e.relatedTaskId).toBe("t1");
  });

  it("buildGateEvaluatedEvent with error on blocking fails", () => {
    const e = buildGateEvaluatedEvent(baseTaskIR(), "g1", failingGateRun());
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
  });

  it("applies compactText to all related id fields", () => {
    const e = buildArtifactRequirementCompiledEvent(baseTaskIR(), "ev RAW_DATASET_SENTINEL x");
    expect(e.relatedArtifactId).not.toContain("RAW_DATASET_SENTINEL");
    expect(e.relatedArtifactId).toBeDefined();
  });

  it("guards reason via compactText", () => {
    const e = buildTaskIRBuiltEvent(baseTaskIR(), "contains RAW_DATASET_SENTINEL");
    expect(e.reason).toContain("sanitized");
  });

  it("deterministic sequences", () => {
    resetSequence(0);
    expect(buildTaskIRBuiltEvent(baseTaskIR()).sequence).toBe(1);
    resetSequence(0);
    expect(buildTaskIRBuiltEvent(baseTaskIR()).sequence).toBe(1);
  });
});

// ── NormReviewResult ──────────────────────────────────────────────

describe("v0.31.3 - NormReviewResult with compactText safety", () => {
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

  it("proof summary controls status", () => {
    const r = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 },
      gateRun: failingGateRun()
    }));
    expect(r.status).toBe("proof_proven");
  });

  it("passed_diagnostics with all gates passing", () => {
    const r = buildNormReviewResult(baseInput({ gateRun: passingGateRun(), proofSummary: undefined }));
    expect(r.status).toBe("passed_diagnostics");
  });

  it("failed_diagnostics with blocking fail", () => {
    const r = buildNormReviewResult(baseInput({ gateRun: failingGateRun(), proofSummary: undefined }));
    expect(r.status).toBe("failed_diagnostics");
  });

  it("compacts proofSummary.verdictStatus", () => {
    const r = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_not_proven", verdictStatus: "not_proven RAW_DATASET_SENTINEL end", gapCount: 3 }
    }));
    expect(r.proofSummary?.verdictStatus).toContain("sanitized");
    expect(r.proofSummary?.verdictStatus).not.toContain("RAW_DATASET_SENTINEL");
  });

  it("compacts artifact ids in artifactRequirementSummary", () => {
    const input = baseInput({
      artifactRequirements: [req("ev RAW_PAPER_BODY_SENTINEL x", "present")]
    });
    const r = buildNormReviewResult(input);
    const ids = r.artifactRequirementSummary.artifactIds;
    expect(ids.length).toBe(1);
    expect(ids[0]).not.toContain("RAW_PAPER_BODY_SENTINEL");
  });

  it("structured summaries are complete", () => {
    const r = buildNormReviewResult(baseInput());
    expect(r.taskIrSummary.taskId).toBe("t1");
    expect(r.taskIrSummary.domain).toBe("software");
    expect(r.artifactRequirementSummary.total).toBe(2);
    expect(r.gateSummary.total).toBe(1);
  });

  it("stores traceEventIds only", () => {
    const r = buildNormReviewResult(baseInput());
    expect(r.traceEventIds).toEqual(["trace-1", "trace-2"]);
  });

  it("metadata-only", () => {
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
  });
});
