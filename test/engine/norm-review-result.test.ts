import { beforeEach, describe, expect, it } from "vitest";
import { buildTaskIR } from "../../src/engine/task-ir-builder.js";
import {
  traceTaskIrBuilt,
  traceArtifactRequirementCompiled,
  traceGateEvaluated,
  traceProofSummaryAttached,
  traceReviewResultBuilt,
  buildNormReviewResult,
  resetSequence
} from "../../src/engine/norm-review-result.js";
import type { NormReviewInput } from "../../src/contracts/norm-review-result-contracts.js";
import type { ArtifactRequirement, ArtifactRequirementStatus } from "../../src/engine/artifact-requirement-compiler.js";
import type { GateRunSummary } from "../../src/contracts/gate-contracts.js";
import type { EvidenceAuthority } from "../../src/contracts/types.js";

function baseTaskIR() {
  return buildTaskIR({
    taskId: "t1", domain: "software", mode: "read_only",
    mutationAllowed: false, normProfileId: "p",
    requiredEvidenceIds: ["ev1", "ev2"]
  });
}

function req(artifactId: string, status: ArtifactRequirementStatus, authority: EvidenceAuthority = "A0"): ArtifactRequirement {
  return {
    artifactId, kind: "evidence", status,
    requiredEvidenceId: artifactId, requiredAuthority: authority,
    relatedGateIds: [], relatedObligationIds: [],
    reason: `test ${artifactId}`
  };
}

function emptyGateRun(): GateRunSummary {
  return { gates: [], passCount: 0, failCount: 0, warnCount: 0, notApplicableCount: 0, blockingFailCount: 0 };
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

describe("v0.31.1 - trace builders", () => {
  beforeEach(() => resetSequence());

  it("builds trace event with complete fields and deterministic sequence", () => {
    const e1 = traceTaskIrBuilt(baseTaskIR());
    const e2 = traceTaskIrBuilt(baseTaskIR());

    expect(e1.sequence).toBe(1);
    expect(e2.sequence).toBe(2);
    expect(e1.eventId).toBe("trace-1");
    expect(e2.eventId).toBe("trace-2");
    expect(e1.eventType).toBe("task_ir_built");
    expect(e1.status).toBe("ok");
    expect(e1.source.kind).toBe("task-ir-builder");
    expect(e1.relatedIds).toEqual(["ev1", "ev2"]);
  });

  it("builds trace for artifact_requirement_compiled", () => {
    const reqs = [req("ev1", "present"), req("ev2", "missing")];
    const ev = traceArtifactRequirementCompiled(reqs);
    expect(ev.eventType).toBe("artifact_requirement_compiled");
    expect(ev.status).toBe("ok");
    expect(ev.relatedIds).toEqual(["ev1", "ev2"]);
  });

  it("builds trace for gate_evaluated with ok status", () => {
    const ev = traceGateEvaluated(passingGateRun());
    expect(ev.eventType).toBe("gate_evaluated");
    expect(ev.status).toBe("ok");
    expect(ev.relatedIds).toEqual(["g1"]);
  });

  it("builds trace for gate_evaluated with error status on blocking fails", () => {
    const ev = traceGateEvaluated(failingGateRun());
    expect(ev.status).toBe("error");
  });

  it("builds trace for proof_summary_attached", () => {
    const ps = { status: "proof_proven" as const, verdictStatus: "proven", gapCount: 0 };
    const ev = traceProofSummaryAttached(ps);
    expect(ev.eventType).toBe("proof_summary_attached");
    expect(ev.status).toBe("ok");
  });

  it("builds trace for review_result_built", () => {
    const ev = traceReviewResultBuilt("r1", "proof_proven");
    expect(ev.eventType).toBe("review_result_built");
    expect(ev.status).toBe("ok");
    expect(ev.relatedIds).toEqual(["r1"]);
  });

  it("guards reason via compactText", () => {
    const ev = traceTaskIrBuilt(baseTaskIR(), "contains RAW_DATASET_SENTINEL here");
    expect(ev.reason).toContain("sanitized");
    expect(ev.reason).not.toContain("RAW_DATASET_SENTINEL");
  });

  it("guards source kind and detail via compactText", () => {
    const ev = traceReviewResultBuilt("r1", "proof_proven", "detail RAW_PAPER_BODY_SENTINEL yes");
    expect(ev.source.kind).toBeDefined();
    expect(ev.reason).toContain("sanitized");
  });

  it("trace events are metadata-only", () => {
    const ev = traceTaskIrBuilt(baseTaskIR());
    const json = JSON.stringify(ev);
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("diff --git");
    expect(json).not.toContain("Host final answer");
    expect(json).not.toContain("terminalVerdictStatus");
  });
});

// ── NormReviewResult ──────────────────────────────────────────────

describe("v0.31.1 - NormReviewResult", () => {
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
    const result = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 }
    }));
    expect(result.status).toBe("proof_proven");
  });

  it("proof_summary controls status (diagnostics cannot override)", () => {
    const result = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 },
      gateRun: failingGateRun()
    }));
    expect(result.status).toBe("proof_proven");
  });

  it("proof_failed from proof summary", () => {
    const result = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_failed", verdictStatus: "failed", gapCount: 12 }
    }));
    expect(result.status).toBe("proof_failed");
  });

  it("passed_diagnostics when all gates pass and no proof summary", () => {
    const result = buildNormReviewResult(baseInput({
      gateRun: passingGateRun(),
      proofSummary: undefined
    }));
    expect(result.status).toBe("passed_diagnostics");
  });

  it("failed_diagnostics when blocking gate fails and no proof summary", () => {
    const result = buildNormReviewResult(baseInput({
      gateRun: failingGateRun(),
      proofSummary: undefined
    }));
    expect(result.status).toBe("failed_diagnostics");
  });

  it("proof_not_proven when no proof summary and no clear diagnostic", () => {
    const result = buildNormReviewResult(baseInput({
      gateRun: undefined,
      proofSummary: undefined
    }));
    expect(result.status).toBe("proof_not_proven");
  });

  it("stores trace event IDs only, not full bodies", () => {
    const result = buildNormReviewResult(baseInput({
      traceEvents: [{ eventId: "trace-1" }, { eventId: "trace-2" }]
    }));
    expect(result.traceEventIds).toEqual(["trace-1", "trace-2"]);
  });

  it("includes complete result fields", () => {
    const result = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 }
    }));
    expect(result.reviewId).toBe("r1");
    expect(result.taskId).toBe("t1");
    expect(result.normProfileId).toBe("p");
    expect(result.status).toBe("proof_proven");
    expect(result.taskIrSummary).toContain("t1");
    expect(result.artifactRequirementSummary).toContain("1 present");
    expect(result.gateSummary).toContain("1P");
    expect(result.traceEventIds.length).toBe(2);
    expect(result.source.kind).toBe("norm-review");
    expect(result.proofSummary).toBeDefined();
  });

  it("guards taskIrSummary, artifactRequirementSummary, gateSummary via compactText", () => {
    const result = buildNormReviewResult(baseInput());
    // All summaries should be short controlled text
    expect(result.taskIrSummary.length).toBeLessThan(600);
    expect(result.artifactRequirementSummary.length).toBeLessThan(600);
    expect(result.gateSummary.length).toBeLessThan(600);
  });

  it("result is metadata-only", () => {
    const result = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 }
    }));
    const json = JSON.stringify(result);
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("RAW_PAPER_BODY_SENTINEL");
    expect(json).not.toContain("diff --git");
    expect(json).not.toContain("Host final answer");
    expect(json).not.toContain("terminalVerdictStatus");
  });

  it("does not leak terminal verdict fields", () => {
    const result = buildNormReviewResult(baseInput());
    expect((result as unknown as Record<string, unknown>).verdict).toBeUndefined();
    expect((result as unknown as Record<string, unknown>).terminalVerdict).toBeUndefined();
  });

  it("sequences are deterministic across calls", () => {
    resetSequence(0);
    const e1 = traceTaskIrBuilt(baseTaskIR());
    resetSequence(0);
    const e2 = traceTaskIrBuilt(baseTaskIR());
    expect(e1.sequence).toBe(e2.sequence);
    expect(e1.eventId).toBe(e2.eventId);
  });
});
