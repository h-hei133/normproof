import { describe, expect, it } from "vitest";
import { buildTraceEvent, buildNormReviewResult } from "../../src/engine/norm-review-result.js";
import type { NormReviewInput } from "../../src/engine/norm-review-result.js";

// ── trace events ──────────────────────────────────────────────────

describe("v0.31 - trace events", () => {
  it("builds a compact trace event with required fields", () => {
    const ev = buildTraceEvent({
      eventType: "task_ir_built",
      taskId: "task-1",
      reason: "Task IR constructed from compact metadata"
    });
    expect(ev.eventType).toBe("task_ir_built");
    expect(ev.taskId).toBe("task-1");
    expect(ev.timestamp).toBeDefined();
    expect(ev.reason).toBe("Task IR constructed from compact metadata");
    expect(ev.source.kind).toBe("trace");
  });

  it("builds all five trace event types", () => {
    const types = ["task_ir_built", "artifact_requirement_compiled", "gate_evaluated", "proof_summary_attached", "review_result_built"] as const;
    for (const type of types) {
      const ev = buildTraceEvent({ eventType: type, taskId: "t1", reason: "ok" });
      expect(ev.eventType).toBe(type);
    }
  });

  it("guards reason with compactText via engine builder", () => {
    const ev = buildTraceEvent({
      eventType: "gate_evaluated",
      taskId: "t1",
      reason: "reason RAW_DATASET_SENTINEL in text"
    });
    expect(ev.reason).toContain("sanitized");
    expect(ev.reason).not.toContain("RAW_DATASET_SENTINEL");
  });

  it("guards source detail via engine builder", () => {
    const ev = buildTraceEvent({
      eventType: "task_ir_built",
      taskId: "t1",
      reason: "ok",
      sourceDetail: "detail RAW_PAPER_BODY_SENTINEL here"
    });
    expect(ev.source.detail).toContain("sanitized");
  });

  it("trace events are metadata-only (no raw bodies)", () => {
    const ev = buildTraceEvent({ eventType: "artifact_requirement_compiled", taskId: "t1", reason: "ok" });
    const json = JSON.stringify(ev);
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("diff --git");
    expect(json).not.toContain("Host final answer");
    expect(json).not.toContain("terminalVerdictStatus");
  });
});

// ── NormReviewResult ──────────────────────────────────────────────

describe("v0.31 - NormReviewResult", () => {
  it("proof_proven status from proof summary", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 }
    });
    expect(result.status).toBe("proof_proven");
    expect(result.severity).toBe("pass");
    expect(result.proofSummary?.gapCount).toBe(0);
  });

  it("proof_not_proven status from proof summary", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      proofSummary: { status: "proof_not_proven", verdictStatus: "not_proven", gapCount: 5 }
    });
    expect(result.status).toBe("proof_not_proven");
    expect(result.severity).toBe("warn");
  });

  it("proof_failed status from proof summary", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      proofSummary: { status: "proof_failed", verdictStatus: "failed", gapCount: 12 }
    });
    expect(result.status).toBe("proof_failed");
    expect(result.severity).toBe("fail");
  });

  it("proof summary always controls status (diagnostics cannot override)", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 },
      diagnostics: { severity: "fail", reason: "diagnostic says fail" }
    });
    // Proof summary wins — diagnostics do not override
    expect(result.status).toBe("proof_proven");
    expect(result.severity).toBe("pass");
  });

  it("failed_diagnostics only when proof summary is absent and severity is warn or fail", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      diagnostics: { severity: "fail", reason: "all gates report failures" }
    });
    expect(result.status).toBe("failed_diagnostics");
    expect(result.severity).toBe("fail");
    expect(result.proofSummary).toBeUndefined();
  });

  it("warn diagnostics produce failed_diagnostics status", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      diagnostics: { severity: "warn", reason: "some concerns" }
    });
    expect(result.status).toBe("failed_diagnostics");
  });

  it("pass diagnostics without proof summary returns proof_not_proven", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      diagnostics: { severity: "pass", reason: "all ok" }
    });
    expect(result.status).toBe("proof_not_proven");
  });

  it("guards reason via compactText", () => {
    // No proof summary → diagnostics.reason is used
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      diagnostics: { severity: "fail", reason: "reason RAW_DATASET_SENTINEL in review" }
    });
    expect(result.reason).toContain("sanitized");
  });

  it("guards meta string values via compactText", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      meta: { note: "some RAW_COMMAND_OUTPUT_SENTINEL data" }
    });
    const note = result.meta?.note;
    expect(typeof note).toBe("string");
    expect(note).toContain("sanitized");
  });

  it("guards reviewId and taskId via compactText", () => {
    const result = buildNormReviewResult({
      reviewId: "x".repeat(300),
      taskId: "RAW_DATASET_SENTINEL task"
    });
    expect(result.reviewId).toContain("[TRUNCATED]");
    expect(result.taskId).toContain("sanitized");
  });

  it("does not leak proof summary verdict status as terminal verdict", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 }
    });
    // Review result is NOT a verdict — verify it doesn't have verdict fields
    expect((result as unknown as Record<string, unknown>).verdict).toBeUndefined();
    expect((result as unknown as Record<string, unknown>).terminalVerdict).toBeUndefined();
  });

  it("result is metadata-only", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 }
    });
    const json = JSON.stringify(result);
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("RAW_PAPER_BODY_SENTINEL");
    expect(json).not.toContain("diff --git");
    expect(json).not.toContain("Host final answer");
    expect(json).not.toContain("# NormProof Report");
    expect(json).not.toContain("terminalVerdictStatus");
  });

  it("includes trace events built via builder", () => {
    const result = buildNormReviewResult({
      reviewId: "r1",
      taskId: "t1",
      proofSummary: { status: "proof_proven", verdictStatus: "proven", gapCount: 0 },
      traceEvents: [
        { eventType: "task_ir_built", taskId: "t1", reason: "built ok" },
        { eventType: "proof_summary_attached", taskId: "t1", reason: "proof attached" }
      ]
    });
    expect(result.trace.length).toBe(2);
    expect(result.trace[0].eventType).toBe("task_ir_built");
    expect(result.trace[1].eventType).toBe("proof_summary_attached");
  });

  it("defaults to proof_not_proven when neither proof nor diagnostics provided", () => {
    const result = buildNormReviewResult({ reviewId: "r1", taskId: "t1" });
    expect(result.status).toBe("proof_not_proven");
    expect(result.severity).toBe("warn");
  });
});
