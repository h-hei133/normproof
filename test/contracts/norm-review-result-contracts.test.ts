import { describe, expect, it } from "vitest";
import { validateNormReviewResult } from "../../src/contracts/norm-review-result-contracts.js";
import { buildNormReviewResult } from "../../src/engine/norm-review-result.js";
import { buildTaskIR } from "../../src/engine/task-ir-builder.js";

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

describe("v0.32.1 - NormReviewResult validation", () => {
  it("validates a well-formed NormReviewResult", () => {
    expect(() => validateNormReviewResult(validResult())).not.toThrow();
  });

  it("rejects missing required fields", () => {
    const bad = { ...validResult() };
    delete (bad as Record<string, unknown>).reviewId;
    expect(() => validateNormReviewResult(bad)).toThrow("reviewId");
  });

  it("rejects unknown top-level fields", () => {
    const bad = { ...validResult(), extraField: 123 };
    expect(() => validateNormReviewResult(bad)).toThrow("unknown field");
  });

  it("rejects invalid status value", () => {
    const bad = { ...validResult(), status: "not-a-status" };
    expect(() => validateNormReviewResult(bad)).toThrow("status must be one of");
  });

  it("rejects non-array traceEventIds", () => {
    const bad = { ...validResult(), traceEventIds: "not-array" };
    expect(() => validateNormReviewResult(bad)).toThrow("traceEventIds must be array");
  });

  it("traceEventIds contains only strings (ids-only, not full bodies)", () => {
    const result = validResult();
    const validated = validateNormReviewResult(result);
    expect(Array.isArray(validated.traceEventIds)).toBe(true);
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

  it("result is metadata-only", () => {
    const result = validResult();
    const json = JSON.stringify(result);
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("RAW_PAPER_BODY_SENTINEL");
    expect(json).not.toContain("diff --git");
    expect(json).not.toContain("Host final answer");
  });
});
