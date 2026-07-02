import { compactText, COMPACT_TEXT_MAX, COMPACT_SOURCE_DETAIL_MAX } from "../../contracts/base/compact-text.js";
import type { ArtifactRequirement, ArtifactRequirementSummary } from "../../contracts/proof/artifact-requirement-contracts.js";
import type { GateResult, GateRunSummary } from "../../contracts/proof/gate-contracts.js";
import type { GateSummary, NormReviewInput, NormReviewResult, ReviewStatus, TaskIrSummary } from "../../contracts/artifacts/norm-review-result-contracts.js";
import type { ProofSummary, TraceEvent, TraceEventType, TraceSource, TraceStatus } from "../../contracts/artifacts/trace-contracts.js";
import type { TaskIR } from "../../contracts/proof/task-ir-contracts.js";
import { buildGateRunRecord, GATE_ENGINE_VERSION } from "../gates/gate-run-record-builder.js";
import { buildContextSelection, buildTaskWorkspace } from "./context-selection-builder.js";

// ── deterministic sequence ────────────────────────────────────────

let globalSequence = 0;

function nextSequence(): number {
  return ++globalSequence;
}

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
  relatedTaskId: string,
  status: TraceStatus,
  reason: string,
  links?: {
    relatedGateId?: string;
    relatedArtifactId?: string;
    relatedObligationId?: string;
    relatedReviewId?: string;
  }
): TraceEvent {
  return {
    eventId: `trace-${nextSequence()}`,
    eventType,
    sequence: globalSequence,
    source,
    relatedTaskId: compactText(relatedTaskId, COMPACT_SOURCE_DETAIL_MAX, "relatedTaskId"),
    relatedGateId: links?.relatedGateId ? compactText(links.relatedGateId, COMPACT_SOURCE_DETAIL_MAX, "relatedGateId") : undefined,
    relatedArtifactId: links?.relatedArtifactId ? compactText(links.relatedArtifactId, COMPACT_SOURCE_DETAIL_MAX, "relatedArtifactId") : undefined,
    relatedObligationId: links?.relatedObligationId ? compactText(links.relatedObligationId, COMPACT_SOURCE_DETAIL_MAX, "relatedObligationId") : undefined,
    relatedReviewId: links?.relatedReviewId ? compactText(links.relatedReviewId, COMPACT_SOURCE_DETAIL_MAX, "relatedReviewId") : undefined,
    status,
    reason: safeReason(reason)
  };
}

export function buildTaskIRBuiltEvent(taskIR: TaskIR, reason?: string): TraceEvent {
  return buildEvent(
    "task_ir_built",
    safeSource("task-ir-builder"),
    taskIR.taskId,
    "ok",
    reason ?? `Task IR built for ${compactText(taskIR.taskId, 100, "taskId")}`
  );
}

export function buildArtifactRequirementCompiledEvent(
  taskIR: TaskIR,
  artifactId: string,
  reason?: string
): TraceEvent {
  return buildEvent(
    "artifact_requirement_compiled",
    safeSource("artifact-requirement-compiler"),
    taskIR.taskId,
    "ok",
    reason ?? `Artifact ${compactText(artifactId, COMPACT_SOURCE_DETAIL_MAX, "artifactId")} compiled`,
    { relatedArtifactId: artifactId }
  );
}

function gateStatusToTraceStatus(status: GateResult["status"]): TraceStatus {
  switch (status) {
    case "pass": return "ok";
    case "warn": return "warn";
    case "fail": return "error";
    case "not_applicable": return "warn";
  }
}

export function buildGateEvaluatedEvent(
  taskIR: TaskIR,
  gateResult: GateResult,
  reason?: string
): TraceEvent {
  const traceStatus = gateStatusToTraceStatus(gateResult.status);
  return buildEvent(
    "gate_evaluated",
    safeSource("gate-engine"),
    taskIR.taskId,
    traceStatus,
    reason ?? `Gate ${compactText(gateResult.id, COMPACT_SOURCE_DETAIL_MAX, "gateId")} evaluated: ${gateResult.status}`,
    { relatedGateId: gateResult.id }
  );
}

export function buildProofSummaryAttachedEvent(
  taskIR: TaskIR,
  proofSummary: ProofSummary,
  reason?: string
): TraceEvent {
  return buildEvent(
    "proof_summary_attached",
    safeSource("proof-kernel"),
    taskIR.taskId,
    proofSummary.status === "proof_proven" ? "ok" : proofSummary.status === "proof_failed" ? "error" : "warn",
    reason ?? `Proof summary: ${proofSummary.status} (${proofSummary.gapCount} gaps)`
  );
}

export function buildReviewResultBuiltEvent(
  reviewId: string,
  status: string,
  taskIR: TaskIR,
  reason?: string
): TraceEvent {
  return buildEvent(
    "review_result_built",
    safeSource("norm-review"),
    taskIR.taskId,
    status === "proof_proven" || status === "passed_diagnostics" ? "ok" : status === "proof_failed" || status === "failed_diagnostics" ? "error" : "warn",
    reason ?? `Review result built: ${status}`,
    { relatedReviewId: reviewId }
  );
}

// ── summaries ─────────────────────────────────────────────────────

function buildTaskIrSummary(taskIR: TaskIR): TaskIrSummary {
  return {
    taskId: compactText(taskIR.taskId, 100, "taskId"),
    domain: compactText(taskIR.domain, 100, "domain"),
    mode: compactText(taskIR.mode, 100, "mode"),
    riskLevel: taskIR.riskLevel,
    mutationAllowed: taskIR.mutationAllowed,
    normProfileId: compactText(taskIR.normProfileId, 200, "normProfileId")
  };
}

function buildArtifactRequirementSummary(reqs: ArtifactRequirement[]): ArtifactRequirementSummary {
  return {
    total: reqs.length,
    present: reqs.filter((r) => r.status === "present").length,
    missing: reqs.filter((r) => r.status === "missing").length,
    invalid: reqs.filter((r) => r.status === "invalid").length,
    artifactIds: reqs.map((r) => compactText(r.artifactId, COMPACT_SOURCE_DETAIL_MAX, "artifactId"))
  };
}

function buildGateSummary(gateRun?: GateRunSummary): GateSummary {
  if (!gateRun) return { total: 0, pass: 0, fail: 0, warn: 0, notApplicable: 0, blockingFail: 0 };
  return {
    total: gateRun.gates.length,
    pass: gateRun.passCount,
    fail: gateRun.failCount,
    warn: gateRun.warnCount,
    notApplicable: gateRun.notApplicableCount,
    blockingFail: gateRun.blockingFailCount
  };
}

// ── status ────────────────────────────────────────────────────────

function deriveStatus(input: NormReviewInput): ReviewStatus {
  if (input.proofSummary) return input.proofSummary.status;

  const gateRun = input.gateRun;
  if (gateRun) {
    if (gateRun.blockingFailCount > 0 || gateRun.failCount > 2) return "failed_diagnostics";
    if (gateRun.passCount === gateRun.gates.length && gateRun.gates.length > 0) return "passed_diagnostics";
    if (gateRun.warnCount > 0) return "failed_diagnostics";
  }

  return "proof_not_proven";
}

// ── builder ───────────────────────────────────────────────────────

export function buildNormReviewResult(input: NormReviewInput): NormReviewResult {
  const status = deriveStatus(input);
  const traceEventIds = input.traceEvents.map((e) => e.eventId);
  const gateRunRecord = input.gateRun
    ? buildGateRunRecord({
        runId: input.taskIR.taskId,
        gateSetId: input.taskIR.normProfileId,
        gateEngineVersion: GATE_ENGINE_VERSION,
        gateRun: input.gateRun
      })
    : undefined;
  const taskWorkspace = buildTaskWorkspace({
    workspaceId: input.taskIR.taskId,
    profileId: input.taskIR.normProfileId,
    artifactRequirements: input.artifactRequirements
  });
  const contextSelection = buildContextSelection({
    selectionId: `selection-${input.taskIR.taskId}`,
    workspace: taskWorkspace,
    strategyId: "terminal-gap-first-v0",
    budgetMaxBytes: input.contextSelectionBudgetBytes ?? 2048,
    proofGaps: input.proofGaps ?? [],
    repairEvidenceIds: input.repairEvidenceIds ?? [],
    gateRunRecord
  });

  return {
    reviewId: compactText(input.reviewId, COMPACT_SOURCE_DETAIL_MAX, "reviewId"),
    taskId: compactText(input.taskIR.taskId, COMPACT_SOURCE_DETAIL_MAX, "taskId"),
    normProfileId: compactText(input.taskIR.normProfileId, 200, "normProfileId"),
    taskIrSummary: buildTaskIrSummary(input.taskIR),
    artifactRequirementSummary: buildArtifactRequirementSummary(input.artifactRequirements),
    gateSummary: buildGateSummary(input.gateRun),
    ...(gateRunRecord ? { gateRunRecord } : {}),
    taskWorkspace,
    contextSelection,
    proofSummary: input.proofSummary
      ? {
          status: input.proofSummary.status,
          verdictStatus: compactText(input.proofSummary.verdictStatus, 100, "verdictStatus"),
          gapCount: input.proofSummary.gapCount
        }
      : undefined,
    traceEventIds,
    status,
    source: safeSource(input.sourceKind ?? "norm-review", input.sourceDetail)
  };
}
