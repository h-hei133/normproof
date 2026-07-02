import { describe, expect, it } from "vitest";
import { validateNormReviewResult } from "../../src/contracts/artifacts/norm-review-result-contracts.js";
import { buildNormReviewResult } from "../../src/engine/artifacts/norm-review-result.js";
import { buildTaskIR } from "../../src/engine/task/task-ir-builder.js";
import type { GateRunRecordV0 } from "../../src/contracts/proof/gate-run-record-contracts.js";
import type { TaskWorkspaceV0 } from "../../src/contracts/artifacts/task-workspace-contracts.js";
import type { ContextSelectionV0 } from "../../src/contracts/artifacts/context-selection-contracts.js";

function validResult() {
  return buildNormReviewResult({
    reviewId: "r1",
    taskIR: buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p",
      requiredEvidenceIds: ["ev1"]
    }),
    artifactRequirements: [],
    traceEvents: [{ eventId: "t-1" }],
    proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 }
  });
}

function gateRunRecord(): GateRunRecordV0 {
  return {
    contract: "normproof.gate-run-record",
    version: "0",
    runId: "t1",
    gateSetId: "p",
    gateEngineVersion: "gate-engine-v0",
    summary: { total: 1, pass: 1, fail: 0, warn: 0, notApplicable: 0, blockingFail: 0 },
    results: [{
      gateId: "g1",
      gateType: "artifact_exists",
      status: "pass",
      blocking: true,
      reasonCode: "evidence_present",
      message: "All required evidence present",
      evidencePointerIds: ["ev1"]
    }]
  };
}

function taskWorkspace(): TaskWorkspaceV0 {
  return {
    contract: "normproof.task-workspace",
    version: "0",
    workspaceId: "t1",
    rootPolicy: "relative",
    allowedPrefixes: ["artifacts/", "evidence/"],
    deniedPrefixes: ["secrets/"],
    artifactIndex: [{
      artifactId: "verification_output",
      kind: "evidence",
      relativePath: "evidence/verification_output",
      required: true,
      present: false,
      status: "missing",
      reason: "Missing"
    }],
    metadata: { source: "norm-review", profileId: "p" }
  };
}

function contextSelection(): ContextSelectionV0 {
  return {
    contract: "normproof.context-selection",
    version: "0",
    selectionId: "selection-t1",
    workspaceId: "t1",
    strategyId: "terminal-gap-first-v0",
    budget: { maxBytes: 256, usedBytes: 128 },
    selectedCards: [{
      cardId: "terminal_blocking_gap:verification_output",
      sourceArtifactId: "verification_output",
      reasonCode: "terminal_blocking_gap",
      priority: "critical",
      estimatedBytes: 128,
      title: "Verification output needed"
    }],
    omittedCards: [],
    summary: { totalCards: 1, selectedCount: 1, omittedCount: 0, selectedBytes: 128, omittedBytes: 0 }
  };
}

describe("v0.32.2 - NormReviewResult deep validation", () => {
  it("validates well-formed result", () => {
    expect(() => validateNormReviewResult(validResult())).not.toThrow();
  });

  // Top-level
  it("rejects missing required field", () => {
    const bad = { ...validResult() };
    delete (bad as Record<string, unknown>).reviewId;
    expect(() => validateNormReviewResult(bad)).toThrow("reviewId");
  });

  it("rejects unknown top-level field", () => {
    const bad = { ...validResult(), extraField: 123 };
    expect(() => validateNormReviewResult(bad)).toThrow("unknown field");
  });

  it("rejects invalid status", () => {
    const bad = { ...validResult(), status: "not-a-status" };
    expect(() => validateNormReviewResult(bad)).toThrow("status must be one of");
  });

  // taskIrSummary
  it("rejects unknown field in taskIrSummary", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.taskIrSummary as Record<string, unknown>).extra = 1;
    expect(() => validateNormReviewResult(bad)).toThrow("taskIrSummary unknown field");
  });

  it("rejects malformed taskIrSummary type", () => {
    const bad = { ...validResult(), taskIrSummary: "not-object" };
    expect(() => validateNormReviewResult(bad)).toThrow("taskIrSummary must be an object");
  });

  // artifactRequirementSummary
  it("rejects unknown field in artifactRequirementSummary", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.artifactRequirementSummary as Record<string, unknown>).extra = 1;
    expect(() => validateNormReviewResult(bad)).toThrow("artifactRequirementSummary unknown field");
  });

  it("rejects malformed artifactRequirementSummary field types", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.artifactRequirementSummary as Record<string, unknown>).total = "not-number";
    expect(() => validateNormReviewResult(bad)).toThrow("must be a number");
  });

  it("rejects non-array artifactIds", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.artifactRequirementSummary as Record<string, unknown>).artifactIds = "not-array";
    expect(() => validateNormReviewResult(bad)).toThrow("artifactIds must be array");
  });

  // gateSummary
  it("rejects unknown field in gateSummary", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.gateSummary as Record<string, unknown>).extra = 1;
    expect(() => validateNormReviewResult(bad)).toThrow("gateSummary unknown field");
  });

  it("rejects malformed gateSummary field types", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.gateSummary as Record<string, unknown>).total = "x";
    expect(() => validateNormReviewResult(bad)).toThrow("must be a number");
  });

  // proofSummary
  it("rejects unknown field in proofSummary", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.proofSummary as Record<string, unknown>).extra = 1;
    expect(() => validateNormReviewResult(bad)).toThrow("proofSummary unknown field");
  });

  it("rejects invalid proofSummary status", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.proofSummary as Record<string, unknown>).status = "not-a-proof-status";
    expect(() => validateNormReviewResult(bad)).toThrow("proofSummary.status must be one of");
  });

  it("rejects non-number gapCount", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.proofSummary as Record<string, unknown>).gapCount = "x";
    expect(() => validateNormReviewResult(bad)).toThrow("must be a number");
  });

  it("proofSummary is optional", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskIR: buildTaskIR({
        taskId: "t1", domain: "software", mode: "read_only",
        mutationAllowed: false, normProfileId: "p",
        requiredEvidenceIds: ["ev1"]
      }),
      artifactRequirements: [],
      traceEvents: [{ eventId: "t-1" }]
    });
    expect(() => validateNormReviewResult(result)).not.toThrow();
  });

  it("validates optional Gate Run Record metadata", () => {
    const result = { ...validResult(), gateRunRecord: gateRunRecord() };
    expect(() => validateNormReviewResult(result)).not.toThrow();
  });

  it("rejects malformed Gate Run Record metadata", () => {
    const result = { ...validResult(), gateRunRecord: { ...gateRunRecord(), generatedAt: "2026-07-02" } };
    expect(() => validateNormReviewResult(result)).toThrow("gateRunRecord");
  });

  it("validates optional Task Workspace and Context Selection metadata", () => {
    const result = { ...validResult(), taskWorkspace: taskWorkspace(), contextSelection: contextSelection() };
    expect(() => validateNormReviewResult(result)).not.toThrow();
  });

  it("rejects malformed Task Workspace metadata", () => {
    const result = { ...validResult(), taskWorkspace: { ...taskWorkspace(), extra: true } };
    expect(() => validateNormReviewResult(result)).toThrow("taskWorkspace");
  });

  it("rejects malformed Context Selection metadata", () => {
    const result = { ...validResult(), contextSelection: { ...contextSelection(), extra: true } };
    expect(() => validateNormReviewResult(result)).toThrow("contextSelection");
  });

  // source
  it("rejects unknown field in source", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.source as Record<string, unknown>).extra = 1;
    expect(() => validateNormReviewResult(bad)).toThrow("source unknown field");
  });

  it("rejects missing source.kind", () => {
    const bad = validResult() as Record<string, unknown>;
    delete (bad.source as Record<string, unknown>).kind;
    expect(() => validateNormReviewResult(bad)).toThrow("source.kind");
  });

  // traceEventIds
  it("rejects non-string traceEventIds items", () => {
    const bad = { ...validResult(), traceEventIds: [123] };
    expect(() => validateNormReviewResult(bad)).toThrow("traceEventIds items must be strings");
  });

  // Raw content carriers
  it("rejects RAW_DATASET_SENTINEL in nested field", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.taskIrSummary as Record<string, unknown>).taskId = "RAW_DATASET_SENTINEL x";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects diff --git in nested field", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.taskIrSummary as Record<string, unknown>).domain = "diff --git data";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects Host final answer body sentinel", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "Host final answer body should not prove this review + extra";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects large body (>100KB)", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "x".repeat(100_000);
    expect(() => validateNormReviewResult(bad)).toThrow("compact");
  });

  // Non-negative integer validation
  it("rejects negative total count", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.artifactRequirementSummary as Record<string, unknown>).total = -1;
    expect(() => validateNormReviewResult(bad)).toThrow("non-negative");
  });

  it("rejects decimal total count", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.artifactRequirementSummary as Record<string, unknown>).total = 1.5;
    expect(() => validateNormReviewResult(bad)).toThrow("integer");
  });

  it("rejects NaN total count", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.artifactRequirementSummary as Record<string, unknown>).total = NaN;
    expect(() => validateNormReviewResult(bad)).toThrow("finite");
  });

  it("rejects Infinity total count", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.artifactRequirementSummary as Record<string, unknown>).total = Infinity;
    expect(() => validateNormReviewResult(bad)).toThrow("finite");
  });

  it("rejects negative gapCount", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.proofSummary as Record<string, unknown>).gapCount = -5;
    expect(() => validateNormReviewResult(bad)).toThrow("non-negative");
  });

  it("rejects decimal gateSummary.fail", () => {
    const bad = validResult() as Record<string, unknown>;
    (bad.gateSummary as Record<string, unknown>).fail = 0.5;
    expect(() => validateNormReviewResult(bad)).toThrow("integer");
  });

  // Missing sentinel coverage
  it("rejects Changed src/fix.ts sentinel", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "Changed src/fix.ts and ran npm test. (done)";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects context-bundle sentinel", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "normproof.context-bundle leak";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects terminalVerdictStatus sentinel", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "terminalVerdictStatus found";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects NormProof Report sentinel", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "# NormProof Report content leaked";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects NormProof Software Benchmark sentinel", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "# NormProof Software Benchmark v2";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects All tests passed sentinel", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "All tests passed with flying colors";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects Changes not staged sentinel", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "Changes not staged for commit on main";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects COMMAND_OUTPUT_SENTINEL", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "COMMAND_OUTPUT_SENTINEL in text";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects DIFF_CONTENT_SENTINEL", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "DIFF_CONTENT_SENTINEL found here";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects HOST_FINAL_ANSWER_SENTINEL", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "HOST_FINAL_ANSWER_SENTINEL detected";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects openObligationCards sentinel", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "openObligationCards leaked here";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("rejects Host final answer body sentinel", () => {
    const bad = validResult() as Record<string, unknown>;
    bad.reviewId = "Host final answer body content";
    expect(() => validateNormReviewResult(bad)).toThrow("raw content sentinel");
  });

  it("result is metadata-only", () => {
    const json = JSON.stringify(validResult());
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("diff --git");
    expect(json).not.toContain("Host final answer");
  });
});
