import { compactText, COMPACT_TEXT_MAX, COMPACT_SOURCE_DETAIL_MAX } from "../contracts/compact-text.js";
import type { ArtifactRequirement } from "./artifact-requirement-compiler.js";
import type { GateRunSummary } from "../contracts/gate-contracts.js";
import type { NormReviewInput, NormReviewResult, ReviewStatus } from "../contracts/norm-review-result-contracts.js";
import type { ProofSummary, TraceEvent, TraceEventType, TraceSource, TraceStatus } from "../contracts/trace-contracts.js";
import type { TaskIR } from "../contracts/task-ir-contracts.js";

// ── deterministic sequence ────────────────────────────────────────

let globalSequence = 0;

function nextSequence(): number {
  return ++globalSequence;
}

/** Reset sequence for testing. */
export function resetSequence(value = 0): void {
  globalSequence = value;
}

function safeSource(kind: string, detail?: string): TraceSource {
  return {
    kind: compactText(kind, COMPACT_SOURCE_DETAIL_MAX, "source.kind"),
    ...(detail ? { detail: compactText(detail, COMPACT_SOURCE_DETAIL_MAX, "source.detail") } : {})
  };
}

function safeReason(text: string): string {
  return compactText(text, COMPACT_TEXT_MAX, "trace-reason");
}

// ── trace builder helpers ─────────────────────────────────────────

function buildEvent(
  eventType: TraceEventType,
  source: TraceSource,
  relatedIds: string[],
  status: TraceStatus,
  reason: string
): TraceEvent {
  return {
    eventId: `trace-${nextSequence()}`,
    eventType,
    sequence: globalSequence,
    source,
    relatedIds,
    status,
    reason: safeReason(reason)
  };
}

export function traceTaskIrBuilt(taskIR: TaskIR, reason?: string): TraceEvent {
  return buildEvent(
    "task_ir_built",
    safeSource("task-ir-builder"),
    taskIR.requiredEvidenceIds,
    "ok",
    reason ?? `Task IR built for ${compactText(taskIR.taskId, 100, "taskId")}`
  );
}

export function traceArtifactRequirementCompiled(
  requirements: ArtifactRequirement[],
  reason?: string
): TraceEvent {
  const presentCount = requirements.filter((r) => r.status === "present").length;
  return buildEvent(
    "artifact_requirement_compiled",
    safeSource("artifact-requirement-compiler"),
    requirements.map((r) => r.artifactId),
    "ok",
    reason ?? `Compiled ${requirements.length} artifact requirements (${presentCount} present)`
  );
}

export function traceGateEvaluated(
  gateRun: GateRunSummary,
  reason?: string
): TraceEvent {
  return buildEvent(
    "gate_evaluated",
    safeSource("gate-engine"),
    gateRun.gates.map((g) => g.id),
    gateRun.blockingFailCount > 0 ? "error" : "ok",
    reason ?? `Gates: ${gateRun.passCount} pass, ${gateRun.failCount} fail, ${gateRun.blockingFailCount} blocking`
  );
}

export function traceProofSummaryAttached(
  proofSummary: ProofSummary,
  reason?: string
): TraceEvent {
  return buildEvent(
    "proof_summary_attached",
    safeSource("proof-kernel"),
    [],
    proofSummary.status === "proof_proven" ? "ok" : proofSummary.status === "proof_failed" ? "error" : "warn",
    reason ?? `Proof summary: ${proofSummary.status} (${proofSummary.gapCount} gaps)`
  );
}

export function traceReviewResultBuilt(
  reviewId: string,
  status: string,
  reason?: string
): TraceEvent {
  return buildEvent(
    "review_result_built",
    safeSource("norm-review"),
    [reviewId],
    status === "proof_proven" || status === "passed_diagnostics" ? "ok" : status === "proof_failed" || status === "failed_diagnostics" ? "error" : "warn",
    reason ?? `Review result built: ${status}`
  );
}

// ── summary helpers ───────────────────────────────────────────────

function taskIrSummary(taskIR: TaskIR): string {
  return compactText(
    `Task ${taskIR.taskId}: ${taskIR.domain}/${taskIR.mode}, ${taskIR.requiredEvidenceIds.length} evidence required`,
    COMPACT_TEXT_MAX,
    "taskIrSummary"
  );
}

function artifactRequirementSummary(reqs: ArtifactRequirement[]): string {
  const present = reqs.filter((r) => r.status === "present").length;
  const missing = reqs.filter((r) => r.status === "missing").length;
  const invalid = reqs.filter((r) => r.status === "invalid").length;
  return compactText(
    `Artifact requirements: ${present} present, ${missing} missing, ${invalid} invalid`,
    COMPACT_TEXT_MAX,
    "artifactReqSummary"
  );
}

function gateSummaryText(gateRun?: GateRunSummary): string {
  if (!gateRun) return "No gate run";
  return compactText(
    `Gates: ${gateRun.passCount}P ${gateRun.failCount}F ${gateRun.warnCount}W ${gateRun.blockingFailCount}BF`,
    COMPACT_TEXT_MAX,
    "gateSummary"
  );
}

// ── status derivation ─────────────────────────────────────────────

function deriveStatus(input: NormReviewInput): ReviewStatus {
  if (input.proofSummary) {
    return input.proofSummary.status;
  }

  const gateRun = input.gateRun;
  if (gateRun) {
    if (gateRun.blockingFailCount > 0 || gateRun.failCount > 2) {
      return "failed_diagnostics";
    }
    if (gateRun.passCount === gateRun.gates.length && gateRun.gates.length > 0) {
      return "passed_diagnostics";
    }
    if (gateRun.warnCount > 0) {
      return "failed_diagnostics";
    }
  }

  return "proof_not_proven";
}

// ── builder ───────────────────────────────────────────────────────

/**
 * Deterministic NormReviewResult builder from compact inputs.
 * Stores trace event IDs only, not full trace event bodies.
 * NormReviewResult is metadata-only. Does not close obligations or decide terminal truth.
 */
export function buildNormReviewResult(input: NormReviewInput): NormReviewResult {
  const status = deriveStatus(input);
  const traceEventIds = input.traceEvents.map((e) => e.eventId);

  return {
    reviewId: compactText(input.reviewId, COMPACT_SOURCE_DETAIL_MAX, "reviewId"),
    taskId: compactText(input.taskIR.taskId, COMPACT_SOURCE_DETAIL_MAX, "taskId"),
    normProfileId: compactText(input.taskIR.normProfileId, 200, "normProfileId"),
    taskIrSummary: taskIrSummary(input.taskIR),
    artifactRequirementSummary: artifactRequirementSummary(input.artifactRequirements),
    gateSummary: gateSummaryText(input.gateRun),
    proofSummary: input.proofSummary,
    traceEventIds,
    status,
    source: safeSource(input.sourceKind ?? "norm-review", input.sourceDetail)
  };
}
