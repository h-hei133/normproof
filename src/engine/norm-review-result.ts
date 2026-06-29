import { compactText, COMPACT_TEXT_MAX, COMPACT_SOURCE_DETAIL_MAX } from "../contracts/compact-text.js";
import type { TraceEvent, TraceEventInput, TraceEventType } from "../contracts/trace-contracts.js";
import { buildTraceEvent as rawBuildTraceEvent } from "../contracts/trace-contracts.js";

export type ReviewStatus = "proof_proven" | "proof_not_proven" | "proof_failed" | "failed_diagnostics";

export type NormReviewResult = {
  reviewId: string;
  taskId: string;
  status: ReviewStatus;
  proofSummary?: {
    verdictStatus: string;
    gapCount: number;
  };
  severity: "pass" | "warn" | "fail";
  reason: string;
  meta?: Record<string, string | number | boolean>;
  trace: TraceEvent[];
};

export type NormReviewInput = {
  reviewId: string;
  taskId: string;
  proofSummary?: {
    status: "proof_proven" | "proof_not_proven" | "proof_failed";
    verdictStatus: string;
    gapCount: number;
  };
  diagnostics?: {
    severity: "pass" | "warn" | "fail";
    reason: string;
  };
  meta?: Record<string, string | number | boolean>;
  traceEvents?: TraceEventInput[];
};

/**
 * Builds a guarded trace event with compactText applied.
 */
export function buildTraceEvent(input: TraceEventInput): TraceEvent {
  return rawBuildTraceEvent({
    ...input,
    reason: compactText(input.reason, COMPACT_TEXT_MAX, "trace-reason"),
    sourceKind: compactText(input.sourceKind ?? "trace", COMPACT_SOURCE_DETAIL_MAX, "trace-source-kind"),
    sourceDetail: input.sourceDetail ? compactText(input.sourceDetail, COMPACT_SOURCE_DETAIL_MAX, "trace-source-detail") : undefined
  });
}

/**
 * Determines review status from proof summary and diagnostics.
 * Proof summary controls proof_proven, proof_not_proven, and proof_failed.
 * Diagnostics never override proof summary status.
 * failed_diagnostics only when proof summary is absent and diagnostics exist with severity warn or fail.
 */
function deriveReviewStatus(input: NormReviewInput): ReviewStatus {
  if (input.proofSummary) {
    return input.proofSummary.status;
  }
  if (input.diagnostics && (input.diagnostics.severity === "warn" || input.diagnostics.severity === "fail")) {
    return "failed_diagnostics";
  }
  return "proof_not_proven";
}

function deriveSeverity(input: NormReviewInput): "pass" | "warn" | "fail" {
  if (input.proofSummary) {
    if (input.proofSummary.status === "proof_proven") return "pass";
    if (input.proofSummary.status === "proof_failed") return "fail";
    return "warn";
  }
  return input.diagnostics?.severity ?? "warn";
}

function deriveReason(input: NormReviewInput): string {
  const proof = input.proofSummary;
  const diag = input.diagnostics;

  if (proof) {
    if (proof.status === "proof_proven") return "Proof kernel reports proven";
    if (proof.status === "proof_failed") return `Proof kernel reports failed (gaps: ${proof.gapCount})`;
    return `Proof kernel reports not proven (gaps: ${proof.gapCount})`;
  }
  return diag?.reason ?? "No proof summary or diagnostics available";
}

/**
 * Deterministic NormReviewResult builder from compact inputs.
 * Uses compactText guard for reason and meta string values.
 * NormReviewResult is metadata-only audit artifact.
 * Does not close obligations or decide terminal truth.
 */
export function buildNormReviewResult(input: NormReviewInput): NormReviewResult {
  const status = deriveReviewStatus(input);
  const severity = deriveSeverity(input);
  const baseReason = deriveReason(input);

  const safeReason = compactText(baseReason, COMPACT_TEXT_MAX, "review-reason");

  const safeMeta: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(input.meta ?? {})) {
    if (typeof value === "string") {
      safeMeta[compactText(key, COMPACT_SOURCE_DETAIL_MAX, "meta-key")] =
        compactText(value, COMPACT_TEXT_MAX, `meta.${key}`);
    } else {
      safeMeta[compactText(key, COMPACT_SOURCE_DETAIL_MAX, "meta-key")] = value;
    }
  }

  const trace = (input.traceEvents ?? []).map((event) => buildTraceEvent(event));

  return {
    reviewId: compactText(input.reviewId, COMPACT_SOURCE_DETAIL_MAX, "reviewId"),
    taskId: compactText(input.taskId, COMPACT_SOURCE_DETAIL_MAX, "taskId"),
    status,
    proofSummary: input.proofSummary
      ? {
          verdictStatus: compactText(input.proofSummary.verdictStatus, 100, "verdictStatus"),
          gapCount: input.proofSummary.gapCount
        }
      : undefined,
    severity,
    reason: safeReason,
    ...(Object.keys(safeMeta).length > 0 ? { meta: safeMeta } : {}),
    trace
  };
}
