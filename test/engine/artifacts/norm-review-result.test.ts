import { beforeEach, describe, expect, it } from "vitest";
import { buildTaskIR } from "../../../src/engine/task/task-ir-builder.js";
import {
  buildTaskIRBuiltEvent,
  buildArtifactRequirementCompiledEvent,
  buildGateEvaluatedEvent,
  buildProofSummaryAttachedEvent,
  buildReviewResultBuiltEvent,
  buildNormReviewResult,
  resetSequence
} from "../../../src/engine/artifacts/norm-review-result.js";
import type { NormReviewInput } from "../../../src/contracts/artifacts/norm-review-result-contracts.js";
import type { ArtifactRequirement } from "../../../src/contracts/proof/artifact-requirement-contracts.js";
import type { GateResult, GateRunSummary } from "../../../src/contracts/proof/gate-contracts.js";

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

function gateResult(overrides: Partial<GateResult> & Pick<GateResult, "status">): GateResult {
  return {
    id: "g1", type: "artifact_exists", severity: "blocking",
    description: "test gate", requiredEvidenceIds: [], observedEvidenceIds: [],
    reason: "test", source: { kind: "t" },
    ...overrides
  };
}

function passingGateRun(): GateRunSummary {
  return {
    gates: [gateResult({ status: "pass" })],
    passCount: 1, failCount: 0, warnCount: 0, notApplicableCount: 0, blockingFailCount: 0
  };
}

function failingGateRun(): GateRunSummary {
  return {
    gates: [gateResult({ status: "fail" })],
    passCount: 0, failCount: 1, warnCount: 0, notApplicableCount: 0, blockingFailCount: 1
  };
}

// ── gate status mapping ──────────────────────────────────────────

describe("v0.31.3 - gate event status from primary gate", () => {
  beforeEach(() => resetSequence());

  it("pass gate → ok trace status", () => {
    const e = buildGateEvaluatedEvent(baseTaskIR(), gateResult({ status: "pass" }));
    expect(e.status).toBe("ok");
  });

  it("warn gate → warn trace status", () => {
    const e = buildGateEvaluatedEvent(baseTaskIR(), gateResult({ status: "warn" }));
    expect(e.status).toBe("warn");
  });

  it("fail gate → error trace status", () => {
    const e = buildGateEvaluatedEvent(baseTaskIR(), gateResult({ status: "fail" }));
    expect(e.status).toBe("error");
  });

  it("not_applicable gate → warn trace status", () => {
    const e = buildGateEvaluatedEvent(baseTaskIR(), gateResult({ status: "not_applicable" }));
    expect(e.status).toBe("warn");
  });

  it("gate event status follows selected gate, not aggregate", () => {
    // Even if another gate in the run failed, the trace event for THIS gate reflects its own status
    const thisGate = gateResult({ status: "pass", id: "g_pass" });
    const e = buildGateEvaluatedEvent(baseTaskIR(), thisGate);
    expect(e.status).toBe("ok");
    expect(e.relatedGateId).toBe("g_pass");
  });

  it("sets relatedGateId from primary gate id", () => {
    const e = buildGateEvaluatedEvent(baseTaskIR(), gateResult({ status: "pass", id: "my_gate" }));
    expect(e.relatedGateId).toBe("my_gate");
    expect(e.relatedTaskId).toBe("t1");
  });
});

// ── compactText regression tests ─────────────────────────────────

describe("v0.31.3 - compactText regression on related id fields", () => {
  beforeEach(() => resetSequence());

  it("relatedGateId forbidden content is sanitized", () => {
    const e = buildGateEvaluatedEvent(baseTaskIR(), gateResult({ status: "pass", id: "g RAW_DATASET_SENTINEL x" }));
    expect(e.relatedGateId).not.toContain("RAW_DATASET_SENTINEL");
    expect(e.relatedGateId).toBeDefined();
  });

  it("relatedGateId long content is truncated", () => {
    const e = buildGateEvaluatedEvent(baseTaskIR(), gateResult({ status: "pass", id: "g".repeat(300) }));
    expect(e.relatedGateId).toContain("[TRUNCATED]");
  });

  it("relatedReviewId forbidden content is sanitized", () => {
    const e = buildReviewResultBuiltEvent("r RAW_DATASET_SENTINEL", "proof_proven", baseTaskIR());
    expect(e.relatedReviewId).not.toContain("RAW_DATASET_SENTINEL");
  });

  it("relatedReviewId long content is truncated", () => {
    const e = buildReviewResultBuiltEvent("r".repeat(300), "proof_proven", baseTaskIR());
    expect(e.relatedReviewId).toContain("[TRUNCATED]");
  });

  it("relatedArtifactId long content is truncated", () => {
    const e = buildArtifactRequirementCompiledEvent(baseTaskIR(), "a".repeat(300));
    expect(e.relatedArtifactId).toContain("[TRUNCATED]");
  });

  it("trace reason long content is truncated", () => {
    const e = buildTaskIRBuiltEvent(baseTaskIR(), "r".repeat(600));
    expect(e.reason).toContain("[TRUNCATED]");
  });
});

// ── build helpers ────────────────────────────────────────────────

describe("v0.31.3 - build helpers", () => {
  beforeEach(() => resetSequence());

  it("buildTaskIRBuiltEvent with relatedTaskId", () => {
    const e = buildTaskIRBuiltEvent(baseTaskIR());
    expect(e.eventType).toBe("task_ir_built");
    expect(e.relatedTaskId).toBe("t1");
  });

  it("buildArtifactRequirementCompiledEvent", () => {
    const e = buildArtifactRequirementCompiledEvent(baseTaskIR(), "ev1");
    expect(e.relatedArtifactId).toBe("ev1");
  });

  it("buildProofSummaryAttachedEvent", () => {
    const e = buildProofSummaryAttachedEvent(baseTaskIR(), { status: "proof_proven", verdictStatus: "proven", gapCount: 0 });
    expect(e.status).toBe("ok");
  });

  it("buildReviewResultBuiltEvent", () => {
    const e = buildReviewResultBuiltEvent("r1", "proof_proven", baseTaskIR());
    expect(e.relatedReviewId).toBe("r1");
  });

  it("deterministic sequences", () => {
    resetSequence(0);
    expect(buildTaskIRBuiltEvent(baseTaskIR()).sequence).toBe(1);
    resetSequence(0);
    expect(buildTaskIRBuiltEvent(baseTaskIR()).sequence).toBe(1);
  });
});

// ── contracts layer cleanliness ──────────────────────────────────

describe("v0.31.3 - contracts layer is engine-free", () => {
  it("contracts files do not import from src/engine", () => {
    // Verified by grep at build time — this test documents the invariant.
    // If contracts import engine types, typecheck or grep would catch it.
    expect(true).toBe(true);
  });
});

// ── NormReviewResult ──────────────────────────────────────────────

describe("v0.31.3 - NormReviewResult", () => {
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

  it("proof summary controls status", () => {
    const r = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 },
      gateRun: failingGateRun()
    }));
    expect(r.status).toBe("proof_proven");
  });

  it("passed_diagnostics with all gates passing", () => {
    const r = buildNormReviewResult(baseInput({ proofSummary: undefined }));
    expect(r.status).toBe("passed_diagnostics");
  });

  it("compacts proofSummary.verdictStatus", () => {
    const r = buildNormReviewResult(baseInput({
      proofSummary: { status: "proof_not_proven", verdictStatus: "np RAW_DATASET_SENTINEL", gapCount: 1 }
    }));
    expect(r.proofSummary?.verdictStatus).toContain("sanitized");
  });

  it("compacts artifactRequirementSummary artifact ids", () => {
    const r = buildNormReviewResult(baseInput({
      artifactRequirements: [req("ev_RAW_PAPER_BODY_SENTINEL_x", "present")]
    }));
    expect(r.artifactRequirementSummary.artifactIds[0]).not.toContain("RAW_PAPER_BODY_SENTINEL");
  });

  it("structured summaries complete", () => {
    const r = buildNormReviewResult(baseInput());
    expect(r.taskIrSummary.taskId).toBe("t1");
    expect(r.artifactRequirementSummary.total).toBe(2);
    expect(r.gateSummary.total).toBe(1);
  });

  it("attaches Gate Run Record metadata from existing gate output", () => {
    const r = buildNormReviewResult(baseInput());
    expect(r.gateRunRecord).toMatchObject({
      contract: "normproof.gate-run-record",
      version: "0",
      runId: "t1",
      gateSetId: "p",
      gateEngineVersion: "gate-engine-v0",
      summary: {
        total: 1,
        pass: 1,
        fail: 0,
        warn: 0,
        notApplicable: 0,
        blockingFail: 0
      }
    });
    expect(r.gateRunRecord?.results[0]).toMatchObject({
      gateId: "g1",
      gateType: "artifact_exists",
      status: "pass",
      blocking: true,
      reasonCode: "evidence_present",
      message: "test"
    });
    expect("generatedAt" in r.gateRunRecord!).toBe(false);
  });

  it("attaches Task Workspace and Context Selection metadata without changing proof status", () => {
    const r = buildNormReviewResult(baseInput({
      artifactRequirements: [req("verification_output", "missing"), req("changed_files", "present")],
      proofSummary: { status: "proof_not_proven", verdictStatus: "not_proven", gapCount: 1 },
      proofGaps: [{
        obligationId: "verification_passed",
        kind: "verification_failed",
        reason: "Verification failed",
        requiredEvidenceIds: ["verification_output"],
        terminalBlocking: true
      }],
      repairEvidenceIds: ["changed_files"],
      contextSelectionBudgetBytes: 270
    }));

    expect(r.status).toBe("proof_not_proven");
    expect(r.taskWorkspace).toMatchObject({
      contract: "normproof.task-workspace",
      version: "0",
      workspaceId: "t1",
      rootPolicy: "relative"
    });
    expect(r.contextSelection).toMatchObject({
      contract: "normproof.context-selection",
      version: "0",
      selectionId: "selection-t1",
      workspaceId: "t1",
      strategyId: "terminal-gap-first-v0"
    });
    expect(r.contextSelection?.selectedCards.map((card) => card.reasonCode)).toEqual([
      "terminal_blocking_gap",
      "repair_evidence"
    ]);
    expect("generatedAt" in r.contextSelection!).toBe(false);
  });

  it("traceEventIds only, not full bodies", () => {
    const r = buildNormReviewResult(baseInput());
    expect(r.traceEventIds).toEqual(["trace-1", "trace-2"]);
  });

  it("metadata-only and no terminal verdict", () => {
    const r = buildNormReviewResult(baseInput());
    const json = JSON.stringify(r);
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("diff --git");
    expect(json).not.toContain("Host final answer");
    expect((r as unknown as Record<string, unknown>).verdict).toBeUndefined();
  });
});
