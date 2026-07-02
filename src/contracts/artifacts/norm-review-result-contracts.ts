import type { ArtifactRequirement, ArtifactRequirementSummary } from "../proof/artifact-requirement-contracts.js";
import type { GateRunSummary } from "../proof/gate-contracts.js";
import type { GateRunRecordV0 } from "../proof/gate-run-record-contracts.js";
import { validateGateRunRecord } from "../proof/gate-run-record-contracts.js";
import type { ContextSelectionV0 } from "./context-selection-contracts.js";
import { validateContextSelection } from "./context-selection-contracts.js";
import type { TaskWorkspaceV0 } from "./task-workspace-contracts.js";
import { validateTaskWorkspace } from "./task-workspace-contracts.js";
import type { TaskIR } from "../proof/task-ir-contracts.js";
import type { ProofSummary, TraceSource } from "./trace-contracts.js";

export type ReviewStatus =
  | "passed_diagnostics"
  | "failed_diagnostics"
  | "proof_not_proven"
  | "proof_failed"
  | "proof_proven";

/** Focused NormReviewResult contract. Metadata-only. */
export type NormReviewResult = {
  reviewId: string;
  taskId: string;
  normProfileId: string;
  taskIrSummary: TaskIrSummary;
  artifactRequirementSummary: ArtifactRequirementSummary;
  gateSummary: GateSummary;
  gateRunRecord?: GateRunRecordV0;
  taskWorkspace?: TaskWorkspaceV0;
  contextSelection?: ContextSelectionV0;
  proofSummary?: ProofSummary;
  traceEventIds: string[];
  status: ReviewStatus;
  source: TraceSource;
};

export type TaskIrSummary = {
  taskId: string;
  domain: string;
  mode: string;
  riskLevel: string;
  mutationAllowed: boolean;
  normProfileId: string;
};

export type GateSummary = {
  total: number;
  pass: number;
  fail: number;
  warn: number;
  notApplicable: number;
  blockingFail: number;
};

/** Compact input for building NormReviewResult. */
export type NormReviewInput = {
  reviewId: string;
  taskIR: TaskIR;
  artifactRequirements: ArtifactRequirement[];
  gateRun?: GateRunSummary;
  proofGaps?: Array<{
    obligationId: string;
    kind: string;
    reason: string;
    requiredEvidenceIds?: string[];
    requiredEvidenceId?: string;
    requiredEvidenceKind?: string;
    terminalBlocking?: boolean;
  }>;
  repairEvidenceIds?: string[];
  contextSelectionBudgetBytes?: number;
  proofSummary?: ProofSummary;
  traceEvents: Array<{ eventId: string }>;
  sourceKind?: string;
  sourceDetail?: string;
};

const VALID_STATUSES: ReadonlySet<string> = new Set([
  "passed_diagnostics",
  "failed_diagnostics",
  "proof_not_proven",
  "proof_failed",
  "proof_proven"
]);

const VALID_PROOF_STATUSES: ReadonlySet<string> = new Set(["proof_proven", "proof_not_proven", "proof_failed"]);

const TOP_KEYS = new Set(["reviewId", "taskId", "normProfileId", "taskIrSummary",
  "artifactRequirementSummary", "gateSummary", "gateRunRecord", "taskWorkspace", "contextSelection", "proofSummary", "traceEventIds", "status", "source"]);

const TASK_IR_KEYS = new Set(["taskId", "domain", "mode", "riskLevel", "mutationAllowed", "normProfileId"]);
const ARTIFACT_REQ_KEYS = new Set(["total", "present", "missing", "invalid", "artifactIds"]);
const GATE_KEYS = new Set(["total", "pass", "fail", "warn", "notApplicable", "blockingFail"]);
const PROOF_KEYS = new Set(["status", "verdictStatus", "gapCount"]);
const SOURCE_KEYS = new Set(["kind", "detail"]);

const FORBIDDEN_SENTINELS: readonly string[] = [
  "RAW_DATASET_SENTINEL",
  "dataset rows should never be copied",
  "RAW_PAPER_BODY_SENTINEL",
  "RAW_SOURCE_SNIPPET_SENTINEL",
  "RAW_REVIEW_NOTE_SENTINEL",
  "Host final answer body should not prove this review",
  "Host final answer body",
  "openObligationCards",
  "HOST_FINAL_ANSWER_SENTINEL",
  "RAW_COMMAND_OUTPUT_SENTINEL",
  "COMMAND_OUTPUT_SENTINEL",
  "DIFF_CONTENT_SENTINEL",
  "All tests passed",
  "Changes not staged for commit",
  "diff --git",
  "Changed src/fix.ts and ran npm test.",
  "# NormProof Report",
  "# NormProof Software Benchmark",
  "normproof.context-bundle",
  "terminalVerdictStatus"
];

function rejectUnknown(obj: Record<string, unknown>, allowed: ReadonlySet<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name} unknown field: ${key}`);
  }
}

function rejectSentinels(json: string, name: string): void {
  for (const sentinel of FORBIDDEN_SENTINELS) {
    if (json.includes(sentinel)) {
      throw new Error(`${name} must not contain raw content sentinel: ${sentinel}`);
    }
  }
}

function requireObj(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${name} must be an object`);
  }
  return value as Record<string, unknown>;
}

function requireStr(value: unknown, required: boolean, name: string): string {
  if (typeof value !== "string" || (required && value.length === 0)) {
    throw new Error(`${name} must be${required ? " non-empty" : ""} string`);
  }
  return value;
}

function requireValidInteger(value: unknown, name: string): number {
  if (typeof value !== "number") throw new Error(`${name} must be a number`);
  if (!Number.isFinite(value)) throw new Error(`${name} must be finite (not NaN or Infinity)`);
  if (!Number.isInteger(value)) throw new Error(`${name} must be an integer`);
  if (value < 0) throw new Error(`${name} must be non-negative`);
  return value;
}

function requireBool(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${name} must be a boolean`);
  return value;
}

export function validateNormReviewResult(data: unknown): NormReviewResult {
  const obj = requireObj(data, "NormReviewResult");

  rejectUnknown(obj, TOP_KEYS, "NormReviewResult");

  const reviewId = requireStr(obj.reviewId, true, "NormReviewResult.reviewId");
  const taskId = requireStr(obj.taskId, true, "NormReviewResult.taskId");
  const normProfileId = requireStr(obj.normProfileId, true, "NormReviewResult.normProfileId");

  const status = requireStr(obj.status, true, "NormReviewResult.status");
  if (!VALID_STATUSES.has(status)) {
    throw new Error(`NormReviewResult.status must be one of ${[...VALID_STATUSES].join(", ")}, got: ${status}`);
  }

  // Validate taskIrSummary
  const taskIrObj = requireObj(obj.taskIrSummary, "NormReviewResult.taskIrSummary");
  rejectUnknown(taskIrObj, TASK_IR_KEYS, "NormReviewResult.taskIrSummary");
  const taskIrId = requireStr(taskIrObj.taskId, true, "NormReviewResult.taskIrSummary.taskId");
  const domain = requireStr(taskIrObj.domain, true, "NormReviewResult.taskIrSummary.domain");
  const mode = requireStr(taskIrObj.mode, true, "NormReviewResult.taskIrSummary.mode");
  const riskLevel = requireStr(taskIrObj.riskLevel, true, "NormReviewResult.taskIrSummary.riskLevel");
  const mutationAllowed = requireBool(taskIrObj.mutationAllowed, "NormReviewResult.taskIrSummary.mutationAllowed");
  const taskIrNormProfileId = requireStr(taskIrObj.normProfileId, true, "NormReviewResult.taskIrSummary.normProfileId");

  // Validate artifactRequirementSummary
  const artifactObj = requireObj(obj.artifactRequirementSummary, "NormReviewResult.artifactRequirementSummary");
  rejectUnknown(artifactObj, ARTIFACT_REQ_KEYS, "NormReviewResult.artifactRequirementSummary");
  requireValidInteger(artifactObj.total, "NormReviewResult.artifactRequirementSummary.total");
  requireValidInteger(artifactObj.present, "NormReviewResult.artifactRequirementSummary.present");
  requireValidInteger(artifactObj.missing, "NormReviewResult.artifactRequirementSummary.missing");
  requireValidInteger(artifactObj.invalid, "NormReviewResult.artifactRequirementSummary.invalid");
  if (!Array.isArray(artifactObj.artifactIds)) throw new Error("NormReviewResult.artifactRequirementSummary.artifactIds must be array");
  for (const id of artifactObj.artifactIds) {
    if (typeof id !== "string") throw new Error("NormReviewResult.artifactRequirementSummary.artifactIds items must be strings");
  }

  // Validate gateSummary
  const gateObj = requireObj(obj.gateSummary, "NormReviewResult.gateSummary");
  rejectUnknown(gateObj, GATE_KEYS, "NormReviewResult.gateSummary");
  requireValidInteger(gateObj.total, "NormReviewResult.gateSummary.total");
  requireValidInteger(gateObj.pass, "NormReviewResult.gateSummary.pass");
  requireValidInteger(gateObj.fail, "NormReviewResult.gateSummary.fail");
  requireValidInteger(gateObj.warn, "NormReviewResult.gateSummary.warn");
  requireValidInteger(gateObj.notApplicable, "NormReviewResult.gateSummary.notApplicable");
  requireValidInteger(gateObj.blockingFail, "NormReviewResult.gateSummary.blockingFail");

  if (obj.gateRunRecord !== undefined) {
    try {
      validateGateRunRecord(obj.gateRunRecord);
    } catch (err) {
      throw new Error(`NormReviewResult.gateRunRecord invalid: ${(err as Error).message}`);
    }
  }

  if (obj.taskWorkspace !== undefined) {
    try {
      validateTaskWorkspace(obj.taskWorkspace);
    } catch (err) {
      throw new Error(`NormReviewResult.taskWorkspace invalid: ${(err as Error).message}`);
    }
  }

  if (obj.contextSelection !== undefined) {
    try {
      validateContextSelection(obj.contextSelection);
    } catch (err) {
      throw new Error(`NormReviewResult.contextSelection invalid: ${(err as Error).message}`);
    }
  }

  // Validate proofSummary (optional)
  if (obj.proofSummary !== undefined) {
    const proofObj = requireObj(obj.proofSummary, "NormReviewResult.proofSummary");
    rejectUnknown(proofObj, PROOF_KEYS, "NormReviewResult.proofSummary");
    const proofStatus = requireStr(proofObj.status, true, "NormReviewResult.proofSummary.status");
    if (!VALID_PROOF_STATUSES.has(proofStatus)) {
      throw new Error(`NormReviewResult.proofSummary.status must be one of ${[...VALID_PROOF_STATUSES].join(", ")}`);
    }
    requireStr(proofObj.verdictStatus, false, "NormReviewResult.proofSummary.verdictStatus");
    requireValidInteger(proofObj.gapCount, "NormReviewResult.proofSummary.gapCount");
  }

  // Validate traceEventIds
  if (!Array.isArray(obj.traceEventIds)) throw new Error("NormReviewResult.traceEventIds must be array");
  for (const id of obj.traceEventIds) {
    if (typeof id !== "string") throw new Error("NormReviewResult.traceEventIds items must be strings");
  }

  // Validate source
  const sourceObj = requireObj(obj.source, "NormReviewResult.source");
  rejectUnknown(sourceObj, SOURCE_KEYS, "NormReviewResult.source");
  requireStr(sourceObj.kind, true, "NormReviewResult.source.kind");
  if (sourceObj.detail !== undefined) {
    requireStr(sourceObj.detail, false, "NormReviewResult.source.detail");
  }

  // Metadata-only safety
  const json = JSON.stringify(obj);
  if (json.length > 100_000) throw new Error("NormReviewResult must be compact (<100KB)");
  rejectSentinels(json, "NormReviewResult");

  return obj as unknown as NormReviewResult;
}
