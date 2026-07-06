import {
  type ProofOwnedEvidenceBindingCandidateAuthority,
  type ProofOwnedEvidenceBindingCandidateHashStrategy,
  type ProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateResultStatus,
  type ProofOwnedEvidenceBindingCandidateStatus,
  validateProofOwnedEvidenceBindingCandidateResult
} from "../proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  type ProofOwnedBindingDryRunFeedbackLoopResultShape,
  type ProofOwnedBindingDryRunFeedbackLoopStatus,
  type ProofOwnedBindingDryRunItem,
  type ProofOwnedBindingDryRunItemStatus,
  type ProofOwnedBindingDryRunResult,
  type ProofOwnedBindingDryRunResultStatus,
  validateProofOwnedBindingDryRunFeedbackLoopResultShape,
  validateProofOwnedBindingDryRunResult
} from "../proof-owned-binding-dry-run-contracts/index.js";
import {
  type ProofOwnedBindingApprovalDecision,
  type ProofOwnedBindingApprovalDecisionItem,
  type ProofOwnedBindingApprovalGateAuditResult,
  type ProofOwnedBindingApprovalGateAuditStatus,
  type ProofOwnedBindingApprovalGateResult,
  type ProofOwnedBindingApprovalGateResultStatus,
  validateProofOwnedBindingApprovalGateAuditResult,
  validateProofOwnedBindingApprovalGateResult
} from "../proof-owned-binding-approval-gate-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION = "0.89" as const;
export const PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME = "ProjectDevelopmentProofOwnedShadowBindingRecord" as const;

const COMPACT_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "finalAnswer", "evidenceContent"]);
const FORBIDDEN_SENTINELS = ["RAW_COMMAND_OUTPUT_SENTINEL", "HOST_FINAL_ANSWER_SENTINEL", "RAW_FILE_BODY_SENTINEL"];

export type ProofOwnedShadowBindingRecordStatus =
  | "shadow_record_ready"
  | "shadow_record_waiting"
  | "shadow_record_blocked"
  | "shadow_record_failed";
export type ProofOwnedShadowBindingResultStatus = "ready" | "waiting" | "blocked" | "failed" | "partial";
export type ProofOwnedShadowBindingAuditStatus = "passed" | "failed";
export type ProofOwnedShadowBindingMode = "shadow";
export type ProofOwnedShadowBindingProofRole = "candidate_shadow";

export type ProofOwnedShadowBindingPolicy = {
  contract: typeof PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION;
  policyId: string;
  requireApprovalGateAuditPassed: true;
  requireSourceLinks: true;
  shadowOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedShadowBindingRecord = {
  shadowRecordId: string;
  sourceApprovalDecisionItemId: string;
  sourceApprovalDecision: ProofOwnedBindingApprovalDecision;
  sourceCandidateId: string;
  sourceDryRunItemId: string;
  approvalGateResultId: string;
  dryRunResultId: string;
  candidateResultId: string;
  feedbackLoopResultId: string;
  targetEvidenceId: string;
  selectedReadItemId: string;
  selectedEvidenceRequestId: string;
  selectedReadHashStrategy: ProofOwnedEvidenceBindingCandidateHashStrategy;
  selectedReadHashValue: string;
  expectedAuthority: ProofOwnedEvidenceBindingCandidateAuthority;
  sourceApprovalGateResultStatus: ProofOwnedBindingApprovalGateResultStatus;
  sourceApprovalGateAuditStatus: ProofOwnedBindingApprovalGateAuditStatus;
  sourceDryRunStatus: ProofOwnedBindingDryRunItemStatus;
  sourceCandidateStatus: ProofOwnedEvidenceBindingCandidateStatus;
  sourceFeedbackStatus: ProofOwnedBindingDryRunFeedbackLoopStatus;
  status: ProofOwnedShadowBindingRecordStatus;
  bindingMode: ProofOwnedShadowBindingMode;
  proofRole: ProofOwnedShadowBindingProofRole;
  shadowOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
};

export type ProofOwnedShadowBindingResult = {
  contract: typeof PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION;
  resultId: string;
  policyId: string;
  approvalGateResultId: string;
  approvalGateResultStatus: ProofOwnedBindingApprovalGateResultStatus;
  approvalGateAuditStatus: ProofOwnedBindingApprovalGateAuditStatus;
  dryRunResultId: string;
  dryRunResultStatus: ProofOwnedBindingDryRunResultStatus;
  candidateResultId: string;
  candidateResultStatus: ProofOwnedEvidenceBindingCandidateResultStatus;
  feedbackLoopResultId: string;
  feedbackLoopStatus: ProofOwnedBindingDryRunFeedbackLoopStatus;
  createdAt: string;
  status: ProofOwnedShadowBindingResultStatus;
  records: ProofOwnedShadowBindingRecord[];
  readyRecordIds: string[];
  waitingRecordIds: string[];
  blockedRecordIds: string[];
  failedRecordIds: string[];
  checkedApprovalDecisionItemIds: string[];
  checkedCandidateIds: string[];
  checkedDryRunItemIds: string[];
  targetEvidenceIds: string[];
  selectedReadItemIds: string[];
  shadowOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedShadowBindingAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION;
  status: ProofOwnedShadowBindingAuditStatus;
  resultId: string;
  policyId: string;
  checkedShadowRecordIds: string[];
  checkedApprovalDecisionItemIds: string[];
  checkedCandidateIds: string[];
  checkedDryRunItemIds: string[];
  readyRecordIds: string[];
  waitingRecordIds: string[];
  blockedRecordIds: string[];
  failedRecordIds: string[];
  bucketMismatchIds: string[];
  duplicateShadowRecordIds: string[];
  sourceMismatchRecordIds: string[];
  invalidReadyRecordIds: string[];
  invalidBoundaryFlagIds: string[];
  rawContentCarrierIds: string[];
  unsafeMetadataIds: string[];
  notes: string[];
  shadowOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "requireApprovalGateAuditPassed",
  "requireSourceLinks",
  "shadowOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const RECORD_KEYS = new Set([
  "shadowRecordId",
  "sourceApprovalDecisionItemId",
  "sourceApprovalDecision",
  "sourceCandidateId",
  "sourceDryRunItemId",
  "approvalGateResultId",
  "dryRunResultId",
  "candidateResultId",
  "feedbackLoopResultId",
  "targetEvidenceId",
  "selectedReadItemId",
  "selectedEvidenceRequestId",
  "selectedReadHashStrategy",
  "selectedReadHashValue",
  "expectedAuthority",
  "sourceApprovalGateResultStatus",
  "sourceApprovalGateAuditStatus",
  "sourceDryRunStatus",
  "sourceCandidateStatus",
  "sourceFeedbackStatus",
  "status",
  "bindingMode",
  "proofRole",
  "shadowOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof"
]);
const RESULT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "policyId",
  "approvalGateResultId",
  "approvalGateResultStatus",
  "approvalGateAuditStatus",
  "dryRunResultId",
  "dryRunResultStatus",
  "candidateResultId",
  "candidateResultStatus",
  "feedbackLoopResultId",
  "feedbackLoopStatus",
  "createdAt",
  "status",
  "records",
  "readyRecordIds",
  "waitingRecordIds",
  "blockedRecordIds",
  "failedRecordIds",
  "checkedApprovalDecisionItemIds",
  "checkedCandidateIds",
  "checkedDryRunItemIds",
  "targetEvidenceIds",
  "selectedReadItemIds",
  "shadowOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "resultId",
  "policyId",
  "checkedShadowRecordIds",
  "checkedApprovalDecisionItemIds",
  "checkedCandidateIds",
  "checkedDryRunItemIds",
  "readyRecordIds",
  "waitingRecordIds",
  "blockedRecordIds",
  "failedRecordIds",
  "bucketMismatchIds",
  "duplicateShadowRecordIds",
  "sourceMismatchRecordIds",
  "invalidReadyRecordIds",
  "invalidBoundaryFlagIds",
  "rawContentCarrierIds",
  "unsafeMetadataIds",
  "notes",
  "shadowOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const VALID_AUTHORITIES = new Set<ProofOwnedEvidenceBindingCandidateAuthority>(["A0", "A1", "A2", "A3", "A4"]);
const VALID_HASH_STRATEGIES = new Set<ProofOwnedEvidenceBindingCandidateHashStrategy>(["sha256", "none"]);
const VALID_APPROVAL_DECISIONS = new Set<ProofOwnedBindingApprovalDecision>([
  "approved_for_shadow_binding",
  "rejected_for_binding",
  "requires_human_review",
  "requires_stronger_evidence",
  "approval_failed"
]);
const VALID_RECORD_STATUSES = new Set<ProofOwnedShadowBindingRecordStatus>([
  "shadow_record_ready",
  "shadow_record_waiting",
  "shadow_record_blocked",
  "shadow_record_failed"
]);
const VALID_RESULT_STATUSES = new Set<ProofOwnedShadowBindingResultStatus>(["ready", "waiting", "blocked", "failed", "partial"]);
const VALID_AUDIT_STATUSES = new Set<ProofOwnedShadowBindingAuditStatus>(["passed", "failed"]);
const VALID_APPROVAL_RESULT_STATUSES = new Set<ProofOwnedBindingApprovalGateResultStatus>(["approved", "partial", "rejected", "failed"]);
const VALID_APPROVAL_AUDIT_STATUSES = new Set<ProofOwnedBindingApprovalGateAuditStatus>(["passed", "failed"]);
const VALID_DRY_RUN_ITEM_STATUSES = new Set<ProofOwnedBindingDryRunItemStatus>([
  "accepted_for_dry_run",
  "rejected_by_policy",
  "rejected_by_authority",
  "rejected_by_hash",
  "rejected_by_source_link",
  "rejected_by_target_link",
  "rejected_by_missing_evidence",
  "rejected_by_unsafe_metadata"
]);
const VALID_DRY_RUN_RESULT_STATUSES = new Set<ProofOwnedBindingDryRunResultStatus>(["accepted", "partial", "rejected", "failed"]);
const VALID_CANDIDATE_RESULT_STATUSES = new Set<ProofOwnedEvidenceBindingCandidateResultStatus>(["ready", "partial", "blocked", "failed"]);
const VALID_CANDIDATE_STATUSES = new Set<ProofOwnedEvidenceBindingCandidateStatus>([
  "ready_for_binding_review",
  "waiting_for_evidence",
  "blocked_by_policy",
  "failed_metadata_check"
]);
const VALID_FEEDBACK_STATUSES = new Set<ProofOwnedBindingDryRunFeedbackLoopStatus>(["continue_allowed", "repair_required", "blocked", "failed"]);

function requireObj(data: unknown, context: string): Record<string, unknown> {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`${context} must be object`);
  return data as Record<string, unknown>;
}

function rejectRawContentCarrierFields(value: unknown, context: string): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((entry) => rejectRawContentCarrierFields(entry, context));
    return;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (RAW_CONTENT_CARRIER_KEYS.has(key)) throw new Error(`${context} contains raw content carrier ${key}`);
    rejectRawContentCarrierFields(child, context);
  }
}

function rejectSentinels(value: unknown, context: string): void {
  if (typeof value === "string") {
    if (FORBIDDEN_SENTINELS.some((sentinel) => value.includes(sentinel))) throw new Error(`${context} contains forbidden raw content sentinel`);
    return;
  }
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((entry) => rejectSentinels(entry, context));
    return;
  }
  Object.values(value as Record<string, unknown>).forEach((entry) => rejectSentinels(entry, context));
}

function assertCompactEnvelope(obj: Record<string, unknown>, context: string): void {
  rejectRawContentCarrierFields(obj, context);
  rejectSentinels(obj, context);
}

function rejectUnknown(obj: Record<string, unknown>, keys: Set<string>, context: string): void {
  for (const key of Object.keys(obj)) {
    if (!keys.has(key)) throw new Error(`${context} unknown field ${key}`);
  }
}

function requireStr(value: unknown, context: string): string {
  if (typeof value !== "string") throw new Error(`${context} must be string`);
  return value;
}

function requireCompactId(value: unknown, context: string): string {
  const text = requireStr(value, context);
  if (!COMPACT_IDENTIFIER.test(text)) throw new Error(`${context} must be compact id`);
  return text;
}

function requireCompactIdArray(value: unknown, context: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${context} must be array`);
  return value.map((entry, index) => requireCompactId(entry, `${context}[${index}]`));
}

function requireIsoTimestamp(value: unknown, context: string): string {
  const text = requireStr(value, context);
  if (!ISO_TIMESTAMP_WITH_TZ.test(text)) throw new Error(`${context} must be ISO timestamp with timezone`);
  return text;
}

function requireEnum<T extends string>(value: unknown, allowed: Set<T>, context: string): T {
  if (typeof value !== "string" || !allowed.has(value as T)) throw new Error(`${context} invalid value`);
  return value as T;
}

function requireTrue(value: unknown, context: string): true {
  if (value !== true) throw new Error(`${context} must be true`);
  return true;
}

function requireFalse(value: unknown, context: string): false {
  if (value !== false) throw new Error(`${context} must be false`);
  return false;
}

function requireContract(value: unknown, context: string): typeof PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME {
  if (value !== PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME) throw new Error(`${context} must be ${PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME}`);
  return PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME;
}

function requireVersion(value: unknown, context: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION) {
    throw new Error(`${context} must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION;
}

function bucketMatches(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  return left.every((entry, index) => entry === right[index]);
}

function uniqueInOrder(values: string[]): string[] {
  return [...new Set(values)];
}

function duplicateIds(ids: string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  return [...duplicates];
}

function rejectDuplicateIds(ids: string[], context: string): void {
  const duplicates = duplicateIds(ids);
  if (duplicates.length > 0) throw new Error(`${context} duplicate ids: ${duplicates.join(",")}`);
}

function safeId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
}

function scanRawContentCarriers(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some((entry) => scanRawContentCarriers(entry));
  return Object.entries(value as Record<string, unknown>).some(([key, child]) => RAW_CONTENT_CARRIER_KEYS.has(key) || scanRawContentCarriers(child));
}

function scanUnsafeClaims(values: unknown[], label: string): string[] {
  const unsafe = new Set<string>();
  const scan = (value: unknown): void => {
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach(scan);
      return;
    }
    const obj = value as Record<string, unknown>;
    if (obj.canBindToProof === true) unsafe.add(`${label}_canBindToProof`);
    if (obj.canWriteLedger === true) unsafe.add(`${label}_canWriteLedger`);
    if (obj.canCloseObligations === true) unsafe.add(`${label}_canCloseObligations`);
    if (obj.finalProofBinding === true) unsafe.add(`${label}_finalProofBinding`);
    if (obj.rawContentIncluded === true) unsafe.add(`${label}_rawContentIncluded`);
    if (obj.rawContentAllowed === true) unsafe.add(`${label}_rawContentAllowed`);
    if (obj.selectedReadHashIsProof === true) unsafe.add(`${label}_selectedReadHashIsProof`);
    if ("shadowOnly" in obj && obj.shadowOnly !== true) unsafe.add(`${label}_shadowOnly`);
    Object.values(obj).forEach(scan);
  };
  values.forEach(scan);
  return [...unsafe];
}

function metadataFlagsUnchanged(value: unknown): boolean {
  return scanUnsafeClaims([value], "metadata").length === 0;
}

function statusForDecision(decision: ProofOwnedBindingApprovalDecision): ProofOwnedShadowBindingRecordStatus {
  switch (decision) {
    case "approved_for_shadow_binding":
      return "shadow_record_ready";
    case "requires_human_review":
    case "requires_stronger_evidence":
      return "shadow_record_waiting";
    case "rejected_for_binding":
      return "shadow_record_blocked";
    case "approval_failed":
      return "shadow_record_failed";
  }
}

function resultStatusFor(records: ProofOwnedShadowBindingRecord[]): ProofOwnedShadowBindingResultStatus {
  if (records.some((entry) => entry.status === "shadow_record_failed")) return "failed";
  if (records.length > 0 && records.every((entry) => entry.status === "shadow_record_ready")) return "ready";
  if (records.length > 0 && records.every((entry) => entry.status === "shadow_record_waiting")) return "waiting";
  if (records.length > 0 && records.every((entry) => entry.status === "shadow_record_blocked")) return "blocked";
  return "partial";
}

function decisionItemById(approvalResult: ProofOwnedBindingApprovalGateResult): Map<string, ProofOwnedBindingApprovalDecisionItem> {
  return new Map(approvalResult.items.map((entry) => [entry.decisionItemId, entry]));
}

function dryRunItemById(dryRun: ProofOwnedBindingDryRunResult): Map<string, ProofOwnedBindingDryRunItem> {
  return new Map(dryRun.items.map((entry) => [entry.dryRunItemId, entry]));
}

function candidateIds(candidateResult: ProofOwnedEvidenceBindingCandidateResult): Set<string> {
  return new Set(candidateResult.candidates.map((entry) => entry.candidateId));
}

function validateRecordStatusMapping(record: ProofOwnedShadowBindingRecord): void {
  const expectedStatus = statusForDecision(record.sourceApprovalDecision);
  if (record.status !== expectedStatus) throw new Error("ProofOwnedShadowBindingRecord.status mismatch");
  if (record.status === "shadow_record_ready" && record.sourceApprovalDecision !== "approved_for_shadow_binding") {
    throw new Error("ProofOwnedShadowBindingRecord ready status requires approved source decision");
  }
  if (record.status === "shadow_record_ready" && (record.selectedReadHashStrategy === "none" || record.selectedReadHashValue.length === 0)) {
    throw new Error("ProofOwnedShadowBindingRecord ready status requires selected-read hash metadata");
  }
}

export function validateProofOwnedShadowBindingPolicy(data: unknown): ProofOwnedShadowBindingPolicy {
  const obj = requireObj(data, "ProofOwnedShadowBindingPolicy");
  assertCompactEnvelope(obj, "ProofOwnedShadowBindingPolicy");
  rejectUnknown(obj, POLICY_KEYS, "ProofOwnedShadowBindingPolicy");
  return {
    contract: requireContract(obj.contract, "ProofOwnedShadowBindingPolicy.contract"),
    version: requireVersion(obj.version, "ProofOwnedShadowBindingPolicy.version"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedShadowBindingPolicy.policyId"),
    requireApprovalGateAuditPassed: requireTrue(obj.requireApprovalGateAuditPassed, "ProofOwnedShadowBindingPolicy.requireApprovalGateAuditPassed"),
    requireSourceLinks: requireTrue(obj.requireSourceLinks, "ProofOwnedShadowBindingPolicy.requireSourceLinks"),
    shadowOnly: requireTrue(obj.shadowOnly, "ProofOwnedShadowBindingPolicy.shadowOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedShadowBindingPolicy.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedShadowBindingPolicy.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedShadowBindingPolicy.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedShadowBindingPolicy.finalProofBinding"),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, "ProofOwnedShadowBindingPolicy.rawContentIncluded"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedShadowBindingPolicy.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ProofOwnedShadowBindingPolicy.selectedReadHashIsProof"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedShadowBindingPolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedShadowBindingPolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedShadowBindingPolicy.noRuntimeProofBehavior")
  };
}

export function validateProofOwnedShadowBindingRecord(data: unknown): ProofOwnedShadowBindingRecord {
  const obj = requireObj(data, "ProofOwnedShadowBindingRecord");
  assertCompactEnvelope(obj, "ProofOwnedShadowBindingRecord");
  rejectUnknown(obj, RECORD_KEYS, "ProofOwnedShadowBindingRecord");
  const record: ProofOwnedShadowBindingRecord = {
    shadowRecordId: requireCompactId(obj.shadowRecordId, "ProofOwnedShadowBindingRecord.shadowRecordId"),
    sourceApprovalDecisionItemId: requireCompactId(obj.sourceApprovalDecisionItemId, "ProofOwnedShadowBindingRecord.sourceApprovalDecisionItemId"),
    sourceApprovalDecision: requireEnum<ProofOwnedBindingApprovalDecision>(obj.sourceApprovalDecision, VALID_APPROVAL_DECISIONS, "ProofOwnedShadowBindingRecord.sourceApprovalDecision"),
    sourceCandidateId: requireCompactId(obj.sourceCandidateId, "ProofOwnedShadowBindingRecord.sourceCandidateId"),
    sourceDryRunItemId: requireCompactId(obj.sourceDryRunItemId, "ProofOwnedShadowBindingRecord.sourceDryRunItemId"),
    approvalGateResultId: requireCompactId(obj.approvalGateResultId, "ProofOwnedShadowBindingRecord.approvalGateResultId"),
    dryRunResultId: requireCompactId(obj.dryRunResultId, "ProofOwnedShadowBindingRecord.dryRunResultId"),
    candidateResultId: requireCompactId(obj.candidateResultId, "ProofOwnedShadowBindingRecord.candidateResultId"),
    feedbackLoopResultId: requireCompactId(obj.feedbackLoopResultId, "ProofOwnedShadowBindingRecord.feedbackLoopResultId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "ProofOwnedShadowBindingRecord.targetEvidenceId"),
    selectedReadItemId: requireCompactId(obj.selectedReadItemId, "ProofOwnedShadowBindingRecord.selectedReadItemId"),
    selectedEvidenceRequestId: requireCompactId(obj.selectedEvidenceRequestId, "ProofOwnedShadowBindingRecord.selectedEvidenceRequestId"),
    selectedReadHashStrategy: requireEnum<ProofOwnedEvidenceBindingCandidateHashStrategy>(obj.selectedReadHashStrategy, VALID_HASH_STRATEGIES, "ProofOwnedShadowBindingRecord.selectedReadHashStrategy"),
    selectedReadHashValue: requireStr(obj.selectedReadHashValue, "ProofOwnedShadowBindingRecord.selectedReadHashValue"),
    expectedAuthority: requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, "ProofOwnedShadowBindingRecord.expectedAuthority"),
    sourceApprovalGateResultStatus: requireEnum<ProofOwnedBindingApprovalGateResultStatus>(obj.sourceApprovalGateResultStatus, VALID_APPROVAL_RESULT_STATUSES, "ProofOwnedShadowBindingRecord.sourceApprovalGateResultStatus"),
    sourceApprovalGateAuditStatus: requireEnum<ProofOwnedBindingApprovalGateAuditStatus>(obj.sourceApprovalGateAuditStatus, VALID_APPROVAL_AUDIT_STATUSES, "ProofOwnedShadowBindingRecord.sourceApprovalGateAuditStatus"),
    sourceDryRunStatus: requireEnum<ProofOwnedBindingDryRunItemStatus>(obj.sourceDryRunStatus, VALID_DRY_RUN_ITEM_STATUSES, "ProofOwnedShadowBindingRecord.sourceDryRunStatus"),
    sourceCandidateStatus: requireEnum<ProofOwnedEvidenceBindingCandidateStatus>(obj.sourceCandidateStatus, VALID_CANDIDATE_STATUSES, "ProofOwnedShadowBindingRecord.sourceCandidateStatus"),
    sourceFeedbackStatus: requireEnum<ProofOwnedBindingDryRunFeedbackLoopStatus>(obj.sourceFeedbackStatus, VALID_FEEDBACK_STATUSES, "ProofOwnedShadowBindingRecord.sourceFeedbackStatus"),
    status: requireEnum<ProofOwnedShadowBindingRecordStatus>(obj.status, VALID_RECORD_STATUSES, "ProofOwnedShadowBindingRecord.status"),
    bindingMode: requireEnum<ProofOwnedShadowBindingMode>(obj.bindingMode, new Set(["shadow"]), "ProofOwnedShadowBindingRecord.bindingMode"),
    proofRole: requireEnum<ProofOwnedShadowBindingProofRole>(obj.proofRole, new Set(["candidate_shadow"]), "ProofOwnedShadowBindingRecord.proofRole"),
    shadowOnly: requireTrue(obj.shadowOnly, "ProofOwnedShadowBindingRecord.shadowOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedShadowBindingRecord.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedShadowBindingRecord.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedShadowBindingRecord.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedShadowBindingRecord.finalProofBinding"),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, "ProofOwnedShadowBindingRecord.rawContentIncluded"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedShadowBindingRecord.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ProofOwnedShadowBindingRecord.selectedReadHashIsProof")
  };
  validateRecordStatusMapping(record);
  return record;
}

export function validateProofOwnedShadowBindingResult(data: unknown): ProofOwnedShadowBindingResult {
  const obj = requireObj(data, "ProofOwnedShadowBindingResult");
  assertCompactEnvelope(obj, "ProofOwnedShadowBindingResult");
  rejectUnknown(obj, RESULT_KEYS, "ProofOwnedShadowBindingResult");
  if (!Array.isArray(obj.records)) throw new Error("ProofOwnedShadowBindingResult.records must be array");
  const records = obj.records.map((entry, index) => {
    try {
      return validateProofOwnedShadowBindingRecord(entry);
    } catch (error) {
      throw new Error(`ProofOwnedShadowBindingResult.records[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  rejectDuplicateIds(records.map((entry) => entry.shadowRecordId), "ProofOwnedShadowBindingResult.records");
  const result: ProofOwnedShadowBindingResult = {
    contract: requireContract(obj.contract, "ProofOwnedShadowBindingResult.contract"),
    version: requireVersion(obj.version, "ProofOwnedShadowBindingResult.version"),
    resultId: requireCompactId(obj.resultId, "ProofOwnedShadowBindingResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedShadowBindingResult.policyId"),
    approvalGateResultId: requireCompactId(obj.approvalGateResultId, "ProofOwnedShadowBindingResult.approvalGateResultId"),
    approvalGateResultStatus: requireEnum<ProofOwnedBindingApprovalGateResultStatus>(obj.approvalGateResultStatus, VALID_APPROVAL_RESULT_STATUSES, "ProofOwnedShadowBindingResult.approvalGateResultStatus"),
    approvalGateAuditStatus: requireEnum<ProofOwnedBindingApprovalGateAuditStatus>(obj.approvalGateAuditStatus, VALID_APPROVAL_AUDIT_STATUSES, "ProofOwnedShadowBindingResult.approvalGateAuditStatus"),
    dryRunResultId: requireCompactId(obj.dryRunResultId, "ProofOwnedShadowBindingResult.dryRunResultId"),
    dryRunResultStatus: requireEnum<ProofOwnedBindingDryRunResultStatus>(obj.dryRunResultStatus, VALID_DRY_RUN_RESULT_STATUSES, "ProofOwnedShadowBindingResult.dryRunResultStatus"),
    candidateResultId: requireCompactId(obj.candidateResultId, "ProofOwnedShadowBindingResult.candidateResultId"),
    candidateResultStatus: requireEnum<ProofOwnedEvidenceBindingCandidateResultStatus>(obj.candidateResultStatus, VALID_CANDIDATE_RESULT_STATUSES, "ProofOwnedShadowBindingResult.candidateResultStatus"),
    feedbackLoopResultId: requireCompactId(obj.feedbackLoopResultId, "ProofOwnedShadowBindingResult.feedbackLoopResultId"),
    feedbackLoopStatus: requireEnum<ProofOwnedBindingDryRunFeedbackLoopStatus>(obj.feedbackLoopStatus, VALID_FEEDBACK_STATUSES, "ProofOwnedShadowBindingResult.feedbackLoopStatus"),
    createdAt: requireIsoTimestamp(obj.createdAt, "ProofOwnedShadowBindingResult.createdAt"),
    status: requireEnum<ProofOwnedShadowBindingResultStatus>(obj.status, VALID_RESULT_STATUSES, "ProofOwnedShadowBindingResult.status"),
    records,
    readyRecordIds: requireCompactIdArray(obj.readyRecordIds, "ProofOwnedShadowBindingResult.readyRecordIds"),
    waitingRecordIds: requireCompactIdArray(obj.waitingRecordIds, "ProofOwnedShadowBindingResult.waitingRecordIds"),
    blockedRecordIds: requireCompactIdArray(obj.blockedRecordIds, "ProofOwnedShadowBindingResult.blockedRecordIds"),
    failedRecordIds: requireCompactIdArray(obj.failedRecordIds, "ProofOwnedShadowBindingResult.failedRecordIds"),
    checkedApprovalDecisionItemIds: requireCompactIdArray(obj.checkedApprovalDecisionItemIds, "ProofOwnedShadowBindingResult.checkedApprovalDecisionItemIds"),
    checkedCandidateIds: requireCompactIdArray(obj.checkedCandidateIds, "ProofOwnedShadowBindingResult.checkedCandidateIds"),
    checkedDryRunItemIds: requireCompactIdArray(obj.checkedDryRunItemIds, "ProofOwnedShadowBindingResult.checkedDryRunItemIds"),
    targetEvidenceIds: requireCompactIdArray(obj.targetEvidenceIds, "ProofOwnedShadowBindingResult.targetEvidenceIds"),
    selectedReadItemIds: requireCompactIdArray(obj.selectedReadItemIds, "ProofOwnedShadowBindingResult.selectedReadItemIds"),
    shadowOnly: requireTrue(obj.shadowOnly, "ProofOwnedShadowBindingResult.shadowOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedShadowBindingResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedShadowBindingResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedShadowBindingResult.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedShadowBindingResult.finalProofBinding"),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, "ProofOwnedShadowBindingResult.rawContentIncluded"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedShadowBindingResult.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ProofOwnedShadowBindingResult.selectedReadHashIsProof"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedShadowBindingResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedShadowBindingResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedShadowBindingResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds([...result.readyRecordIds, ...result.waitingRecordIds, ...result.blockedRecordIds, ...result.failedRecordIds], "ProofOwnedShadowBindingResult record ids");
  if (!bucketMatches(result.readyRecordIds, records.filter((entry) => entry.status === "shadow_record_ready").map((entry) => entry.shadowRecordId))) {
    throw new Error("ProofOwnedShadowBindingResult.readyRecordIds mismatch");
  }
  if (!bucketMatches(result.waitingRecordIds, records.filter((entry) => entry.status === "shadow_record_waiting").map((entry) => entry.shadowRecordId))) {
    throw new Error("ProofOwnedShadowBindingResult.waitingRecordIds mismatch");
  }
  if (!bucketMatches(result.blockedRecordIds, records.filter((entry) => entry.status === "shadow_record_blocked").map((entry) => entry.shadowRecordId))) {
    throw new Error("ProofOwnedShadowBindingResult.blockedRecordIds mismatch");
  }
  if (!bucketMatches(result.failedRecordIds, records.filter((entry) => entry.status === "shadow_record_failed").map((entry) => entry.shadowRecordId))) {
    throw new Error("ProofOwnedShadowBindingResult.failedRecordIds mismatch");
  }
  if (!bucketMatches(result.checkedApprovalDecisionItemIds, records.map((entry) => entry.sourceApprovalDecisionItemId))) {
    throw new Error("ProofOwnedShadowBindingResult.checkedApprovalDecisionItemIds mismatch");
  }
  if (!bucketMatches(result.checkedCandidateIds, records.map((entry) => entry.sourceCandidateId))) throw new Error("ProofOwnedShadowBindingResult.checkedCandidateIds mismatch");
  if (!bucketMatches(result.checkedDryRunItemIds, records.map((entry) => entry.sourceDryRunItemId))) throw new Error("ProofOwnedShadowBindingResult.checkedDryRunItemIds mismatch");
  if (!bucketMatches(result.targetEvidenceIds, records.map((entry) => entry.targetEvidenceId))) throw new Error("ProofOwnedShadowBindingResult.targetEvidenceIds mismatch");
  if (!bucketMatches(result.selectedReadItemIds, records.map((entry) => entry.selectedReadItemId))) throw new Error("ProofOwnedShadowBindingResult.selectedReadItemIds mismatch");
  const expectedStatus = resultStatusFor(records);
  if (result.status !== expectedStatus) throw new Error("ProofOwnedShadowBindingResult.status mismatch");
  return result;
}

export function validateProofOwnedShadowBindingAuditResult(data: unknown): ProofOwnedShadowBindingAuditResult {
  const obj = requireObj(data, "ProofOwnedShadowBindingAuditResult");
  assertCompactEnvelope(obj, "ProofOwnedShadowBindingAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "ProofOwnedShadowBindingAuditResult");
  return {
    auditVersion: requireVersion(obj.auditVersion, "ProofOwnedShadowBindingAuditResult.auditVersion"),
    status: requireEnum<ProofOwnedShadowBindingAuditStatus>(obj.status, VALID_AUDIT_STATUSES, "ProofOwnedShadowBindingAuditResult.status"),
    resultId: requireCompactId(obj.resultId, "ProofOwnedShadowBindingAuditResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedShadowBindingAuditResult.policyId"),
    checkedShadowRecordIds: requireCompactIdArray(obj.checkedShadowRecordIds, "ProofOwnedShadowBindingAuditResult.checkedShadowRecordIds"),
    checkedApprovalDecisionItemIds: requireCompactIdArray(obj.checkedApprovalDecisionItemIds, "ProofOwnedShadowBindingAuditResult.checkedApprovalDecisionItemIds"),
    checkedCandidateIds: requireCompactIdArray(obj.checkedCandidateIds, "ProofOwnedShadowBindingAuditResult.checkedCandidateIds"),
    checkedDryRunItemIds: requireCompactIdArray(obj.checkedDryRunItemIds, "ProofOwnedShadowBindingAuditResult.checkedDryRunItemIds"),
    readyRecordIds: requireCompactIdArray(obj.readyRecordIds, "ProofOwnedShadowBindingAuditResult.readyRecordIds"),
    waitingRecordIds: requireCompactIdArray(obj.waitingRecordIds, "ProofOwnedShadowBindingAuditResult.waitingRecordIds"),
    blockedRecordIds: requireCompactIdArray(obj.blockedRecordIds, "ProofOwnedShadowBindingAuditResult.blockedRecordIds"),
    failedRecordIds: requireCompactIdArray(obj.failedRecordIds, "ProofOwnedShadowBindingAuditResult.failedRecordIds"),
    bucketMismatchIds: requireCompactIdArray(obj.bucketMismatchIds, "ProofOwnedShadowBindingAuditResult.bucketMismatchIds"),
    duplicateShadowRecordIds: requireCompactIdArray(obj.duplicateShadowRecordIds, "ProofOwnedShadowBindingAuditResult.duplicateShadowRecordIds"),
    sourceMismatchRecordIds: requireCompactIdArray(obj.sourceMismatchRecordIds, "ProofOwnedShadowBindingAuditResult.sourceMismatchRecordIds"),
    invalidReadyRecordIds: requireCompactIdArray(obj.invalidReadyRecordIds, "ProofOwnedShadowBindingAuditResult.invalidReadyRecordIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "ProofOwnedShadowBindingAuditResult.invalidBoundaryFlagIds"),
    rawContentCarrierIds: requireCompactIdArray(obj.rawContentCarrierIds, "ProofOwnedShadowBindingAuditResult.rawContentCarrierIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "ProofOwnedShadowBindingAuditResult.unsafeMetadataIds"),
    notes: requireCompactIdArray(obj.notes, "ProofOwnedShadowBindingAuditResult.notes"),
    shadowOnly: requireTrue(obj.shadowOnly, "ProofOwnedShadowBindingAuditResult.shadowOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedShadowBindingAuditResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedShadowBindingAuditResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedShadowBindingAuditResult.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedShadowBindingAuditResult.finalProofBinding"),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, "ProofOwnedShadowBindingAuditResult.rawContentIncluded"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedShadowBindingAuditResult.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ProofOwnedShadowBindingAuditResult.selectedReadHashIsProof"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedShadowBindingAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedShadowBindingAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedShadowBindingAuditResult.noRuntimeProofBehavior")
  };
}

function parseJsonText(text: string, context: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(`${context} must be valid JSON`);
  }
}

export function parseProofOwnedShadowBindingPolicyText(text: string): ProofOwnedShadowBindingPolicy {
  return validateProofOwnedShadowBindingPolicy(parseJsonText(text, "ProofOwnedShadowBindingPolicy"));
}

export function parseProofOwnedShadowBindingRecordText(text: string): ProofOwnedShadowBindingRecord {
  return validateProofOwnedShadowBindingRecord(parseJsonText(text, "ProofOwnedShadowBindingRecord"));
}

export function parseProofOwnedShadowBindingResultText(text: string): ProofOwnedShadowBindingResult {
  return validateProofOwnedShadowBindingResult(parseJsonText(text, "ProofOwnedShadowBindingResult"));
}

export function parseProofOwnedShadowBindingAuditResultText(text: string): ProofOwnedShadowBindingAuditResult {
  return validateProofOwnedShadowBindingAuditResult(parseJsonText(text, "ProofOwnedShadowBindingAuditResult"));
}

function buildRecord(
  approvalResult: ProofOwnedBindingApprovalGateResult,
  approvalAudit: ProofOwnedBindingApprovalGateAuditResult,
  dryRun: ProofOwnedBindingDryRunResult,
  candidateResult: ProofOwnedEvidenceBindingCandidateResult,
  feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape,
  item: ProofOwnedBindingApprovalDecisionItem
): ProofOwnedShadowBindingRecord {
  return validateProofOwnedShadowBindingRecord({
    shadowRecordId: `${item.candidateId}_shadow_binding`,
    sourceApprovalDecisionItemId: item.decisionItemId,
    sourceApprovalDecision: item.decision,
    sourceCandidateId: item.candidateId,
    sourceDryRunItemId: item.dryRunItemId,
    approvalGateResultId: approvalResult.resultId,
    dryRunResultId: dryRun.resultId,
    candidateResultId: candidateResult.resultId,
    feedbackLoopResultId: feedback.loopResultId,
    targetEvidenceId: item.targetEvidenceId,
    selectedReadItemId: item.selectedReadItemId,
    selectedEvidenceRequestId: item.selectedEvidenceRequestId,
    selectedReadHashStrategy: item.selectedReadHashStrategy,
    selectedReadHashValue: item.selectedReadHashValue,
    expectedAuthority: item.expectedAuthority,
    sourceApprovalGateResultStatus: approvalResult.status,
    sourceApprovalGateAuditStatus: approvalAudit.status,
    sourceDryRunStatus: item.dryRunStatus,
    sourceCandidateStatus: item.candidateStatus,
    sourceFeedbackStatus: feedback.status,
    status: statusForDecision(item.decision),
    bindingMode: "shadow",
    proofRole: "candidate_shadow",
    shadowOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false
  });
}

export function buildProofOwnedShadowBindingResult(
  policyData: unknown,
  approvalGateResultData: unknown,
  approvalGateAuditData: unknown,
  dryRunResultData: unknown,
  candidateResultData: unknown,
  feedbackLoopResultData: unknown,
  createdAtData: unknown
): ProofOwnedShadowBindingResult {
  const policy = validateProofOwnedShadowBindingPolicy(policyData);
  const approvalResult = validateProofOwnedBindingApprovalGateResult(approvalGateResultData);
  const approvalAudit = validateProofOwnedBindingApprovalGateAuditResult(approvalGateAuditData);
  const dryRun = validateProofOwnedBindingDryRunResult(dryRunResultData);
  const candidateResult = validateProofOwnedEvidenceBindingCandidateResult(candidateResultData);
  const feedback = validateProofOwnedBindingDryRunFeedbackLoopResultShape(feedbackLoopResultData);
  const createdAt = requireIsoTimestamp(createdAtData, "ProofOwnedShadowBindingResult.createdAt");
  const records = approvalResult.items.map((entry) => buildRecord(approvalResult, approvalAudit, dryRun, candidateResult, feedback, entry));
  return validateProofOwnedShadowBindingResult({
    contract: PROOF_OWNED_SHADOW_BINDING_RECORD_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
    resultId: `${approvalResult.resultId}_shadow_binding`,
    policyId: policy.policyId,
    approvalGateResultId: approvalResult.resultId,
    approvalGateResultStatus: approvalResult.status,
    approvalGateAuditStatus: approvalAudit.status,
    dryRunResultId: dryRun.resultId,
    dryRunResultStatus: dryRun.status,
    candidateResultId: candidateResult.resultId,
    candidateResultStatus: candidateResult.status,
    feedbackLoopResultId: feedback.loopResultId,
    feedbackLoopStatus: feedback.status,
    createdAt,
    status: resultStatusFor(records),
    records,
    readyRecordIds: records.filter((entry) => entry.status === "shadow_record_ready").map((entry) => entry.shadowRecordId),
    waitingRecordIds: records.filter((entry) => entry.status === "shadow_record_waiting").map((entry) => entry.shadowRecordId),
    blockedRecordIds: records.filter((entry) => entry.status === "shadow_record_blocked").map((entry) => entry.shadowRecordId),
    failedRecordIds: records.filter((entry) => entry.status === "shadow_record_failed").map((entry) => entry.shadowRecordId),
    checkedApprovalDecisionItemIds: records.map((entry) => entry.sourceApprovalDecisionItemId),
    checkedCandidateIds: records.map((entry) => entry.sourceCandidateId),
    checkedDryRunItemIds: records.map((entry) => entry.sourceDryRunItemId),
    targetEvidenceIds: records.map((entry) => entry.targetEvidenceId),
    selectedReadItemIds: records.map((entry) => entry.selectedReadItemId),
    shadowOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function rawRecordsFrom(resultShape: Record<string, unknown>): Record<string, unknown>[] {
  if (!Array.isArray(resultShape.records)) return [];
  return resultShape.records.filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === "object" && !Array.isArray(entry));
}

function failedAudit(policyData: unknown, resultData: unknown, notes: string[]): ProofOwnedShadowBindingAuditResult {
  const resultShape = resultData && typeof resultData === "object" && !Array.isArray(resultData) ? (resultData as Record<string, unknown>) : {};
  const policyShape = policyData && typeof policyData === "object" && !Array.isArray(policyData) ? (policyData as Record<string, unknown>) : {};
  return validateProofOwnedShadowBindingAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
    status: "failed",
    resultId: safeId(resultShape.resultId, "result_invalid"),
    policyId: safeId(policyShape.policyId, "policy_invalid"),
    checkedShadowRecordIds: [],
    checkedApprovalDecisionItemIds: [],
    checkedCandidateIds: [],
    checkedDryRunItemIds: [],
    readyRecordIds: [],
    waitingRecordIds: [],
    blockedRecordIds: [],
    failedRecordIds: [],
    bucketMismatchIds: [],
    duplicateShadowRecordIds: [],
    sourceMismatchRecordIds: [],
    invalidReadyRecordIds: [],
    invalidBoundaryFlagIds: [],
    rawContentCarrierIds: scanRawContentCarriers(resultData) || scanRawContentCarriers(policyData) ? ["shadow_binding_metadata"] : [],
    unsafeMetadataIds: uniqueInOrder(scanUnsafeClaims([policyData, resultData], "shadow_binding_metadata")),
    notes: notes.length > 0 ? uniqueInOrder(notes.map((entry) => safeId(entry.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 80), "audit_note_invalid"))) : ["audit_input_invalid"],
    shadowOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function recordSourceMismatch(
  record: Record<string, unknown>,
  approvalItems: Map<string, ProofOwnedBindingApprovalDecisionItem>,
  dryRunItems: Map<string, ProofOwnedBindingDryRunItem>,
  candidates: Set<string>,
  approvalResult: ProofOwnedBindingApprovalGateResult,
  dryRun: ProofOwnedBindingDryRunResult,
  candidateResult: ProofOwnedEvidenceBindingCandidateResult,
  feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape
): boolean {
  const decisionItem = approvalItems.get(safeId(record.sourceApprovalDecisionItemId, "approval_item_invalid"));
  const dryRunItem = dryRunItems.get(safeId(record.sourceDryRunItemId, "dry_run_item_invalid"));
  if (!decisionItem || !dryRunItem) return true;
  return (
    record.sourceApprovalDecision !== decisionItem.decision ||
    record.sourceCandidateId !== decisionItem.candidateId ||
    record.sourceCandidateId !== dryRunItem.candidateId ||
    !candidates.has(String(record.sourceCandidateId)) ||
    record.sourceDryRunItemId !== decisionItem.dryRunItemId ||
    record.approvalGateResultId !== approvalResult.resultId ||
    record.dryRunResultId !== dryRun.resultId ||
    record.candidateResultId !== candidateResult.resultId ||
    record.feedbackLoopResultId !== feedback.loopResultId ||
    record.targetEvidenceId !== decisionItem.targetEvidenceId ||
    record.selectedReadItemId !== decisionItem.selectedReadItemId ||
    record.selectedEvidenceRequestId !== decisionItem.selectedEvidenceRequestId ||
    record.selectedReadHashStrategy !== decisionItem.selectedReadHashStrategy ||
    record.selectedReadHashValue !== decisionItem.selectedReadHashValue ||
    record.expectedAuthority !== decisionItem.expectedAuthority
  );
}

export function auditProofOwnedShadowBinding(
  policyData: unknown,
  shadowBindingResultData: unknown,
  approvalGateResultData: unknown,
  approvalGateAuditData: unknown,
  dryRunResultData: unknown,
  candidateResultData: unknown,
  feedbackLoopResultData: unknown
): ProofOwnedShadowBindingAuditResult {
  let policy: ProofOwnedShadowBindingPolicy;
  let approvalResult: ProofOwnedBindingApprovalGateResult;
  let approvalAudit: ProofOwnedBindingApprovalGateAuditResult;
  let dryRun: ProofOwnedBindingDryRunResult;
  let candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  let feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape;
  let resultShape: Record<string, unknown>;
  try {
    policy = validateProofOwnedShadowBindingPolicy(policyData);
    approvalResult = validateProofOwnedBindingApprovalGateResult(approvalGateResultData);
    approvalAudit = validateProofOwnedBindingApprovalGateAuditResult(approvalGateAuditData);
    dryRun = validateProofOwnedBindingDryRunResult(dryRunResultData);
    candidateResult = validateProofOwnedEvidenceBindingCandidateResult(candidateResultData);
    feedback = validateProofOwnedBindingDryRunFeedbackLoopResultShape(feedbackLoopResultData);
    resultShape = requireObj(shadowBindingResultData, "ProofOwnedShadowBindingResult");
  } catch (error) {
    return failedAudit(policyData, shadowBindingResultData, [error instanceof Error ? error.message : "unknown_error"]);
  }

  const rawRecords = rawRecordsFrom(resultShape);
  const shadowRecordIds = rawRecords.map((entry, index) => safeId(entry.shadowRecordId, `shadow_record_${index}`));
  const approvalDecisionItemIds = rawRecords.map((entry, index) => safeId(entry.sourceApprovalDecisionItemId, `approval_item_${index}`));
  const candidateRecordIds = rawRecords.map((entry, index) => safeId(entry.sourceCandidateId, `candidate_${index}`));
  const dryRunItemIds = rawRecords.map((entry, index) => safeId(entry.sourceDryRunItemId, `dry_run_item_${index}`));
  const readyIds = rawRecords.filter((entry) => entry.status === "shadow_record_ready").map((entry, index) => safeId(entry.shadowRecordId, `ready_record_${index}`));
  const waitingIds = rawRecords.filter((entry) => entry.status === "shadow_record_waiting").map((entry, index) => safeId(entry.shadowRecordId, `waiting_record_${index}`));
  const blockedIds = rawRecords.filter((entry) => entry.status === "shadow_record_blocked").map((entry, index) => safeId(entry.shadowRecordId, `blocked_record_${index}`));
  const failedIds = rawRecords.filter((entry) => entry.status === "shadow_record_failed").map((entry, index) => safeId(entry.shadowRecordId, `failed_record_${index}`));
  const rawContentCarrierIds =
    scanRawContentCarriers(shadowBindingResultData) ||
    scanRawContentCarriers(policyData) ||
    scanRawContentCarriers(approvalGateResultData) ||
    scanRawContentCarriers(approvalGateAuditData) ||
    scanRawContentCarriers(dryRunResultData) ||
    scanRawContentCarriers(candidateResultData) ||
    scanRawContentCarriers(feedbackLoopResultData)
      ? ["shadow_binding_metadata"]
      : [];
  const bucketMismatchIds: string[] = [];
  try {
    if (!bucketMatches(requireCompactIdArray(resultShape.readyRecordIds, "ProofOwnedShadowBindingResult.readyRecordIds"), readyIds)) bucketMismatchIds.push("ready_record_ids_mismatch");
    if (!bucketMatches(requireCompactIdArray(resultShape.waitingRecordIds, "ProofOwnedShadowBindingResult.waitingRecordIds"), waitingIds)) bucketMismatchIds.push("waiting_record_ids_mismatch");
    if (!bucketMatches(requireCompactIdArray(resultShape.blockedRecordIds, "ProofOwnedShadowBindingResult.blockedRecordIds"), blockedIds)) bucketMismatchIds.push("blocked_record_ids_mismatch");
    if (!bucketMatches(requireCompactIdArray(resultShape.failedRecordIds, "ProofOwnedShadowBindingResult.failedRecordIds"), failedIds)) bucketMismatchIds.push("failed_record_ids_mismatch");
  } catch {
    bucketMismatchIds.push("record_bucket_invalid");
  }
  if (resultShape.approvalGateResultId !== approvalResult.resultId) bucketMismatchIds.push("approval_gate_result_id_mismatch");
  if (resultShape.dryRunResultId !== dryRun.resultId) bucketMismatchIds.push("dry_run_result_id_mismatch");
  if (resultShape.candidateResultId !== candidateResult.resultId) bucketMismatchIds.push("candidate_result_id_mismatch");
  if (resultShape.feedbackLoopResultId !== feedback.loopResultId) bucketMismatchIds.push("feedback_loop_result_id_mismatch");
  if (approvalAudit.resultId !== approvalResult.resultId) bucketMismatchIds.push("approval_gate_audit_result_id_mismatch");
  if (approvalAudit.status !== "passed") bucketMismatchIds.push("approval_gate_audit_not_passed");
  if (approvalResult.dryRunResultId !== dryRun.resultId) bucketMismatchIds.push("approval_gate_dry_run_result_id_mismatch");
  if (approvalResult.candidateResultId !== candidateResult.resultId) bucketMismatchIds.push("approval_gate_candidate_result_id_mismatch");
  if (approvalResult.feedbackLoopResultId !== feedback.loopResultId) bucketMismatchIds.push("approval_gate_feedback_loop_result_id_mismatch");
  if (dryRun.candidateResultId !== candidateResult.resultId) bucketMismatchIds.push("dry_run_candidate_result_id_mismatch");
  if (dryRun.feedbackLoopResultId !== feedback.loopResultId) bucketMismatchIds.push("dry_run_feedback_loop_result_id_mismatch");
  if (feedback.candidateResultId !== candidateResult.resultId) bucketMismatchIds.push("feedback_candidate_result_id_mismatch");
  if (!bucketMatches(approvalDecisionItemIds, approvalResult.items.map((entry) => entry.decisionItemId))) bucketMismatchIds.push("approval_decision_item_ids_mismatch");

  const duplicateShadowRecordIds = duplicateIds(shadowRecordIds);
  const approvalItems = decisionItemById(approvalResult);
  const dryRunItems = dryRunItemById(dryRun);
  const candidateSet = candidateIds(candidateResult);
  const sourceMismatchRecordIds = rawRecords
    .filter((entry) => recordSourceMismatch(entry, approvalItems, dryRunItems, candidateSet, approvalResult, dryRun, candidateResult, feedback))
    .map((entry, index) => safeId(entry.shadowRecordId, `source_mismatch_${index}`));
  const invalidReadyRecordIds = rawRecords
    .filter((entry) => entry.status === "shadow_record_ready" && (entry.sourceApprovalDecision !== "approved_for_shadow_binding" || approvalAudit.status !== "passed"))
    .map((entry, index) => safeId(entry.shadowRecordId, `invalid_ready_${index}`));
  const invalidBoundaryFlagIds = [
    ...(resultShape.shadowOnly !== true ||
    resultShape.canBindToProof !== false ||
    resultShape.canWriteLedger !== false ||
    resultShape.canCloseObligations !== false ||
    resultShape.finalProofBinding !== false ||
    resultShape.rawContentIncluded !== false ||
    resultShape.rawContentAllowed !== false ||
    resultShape.selectedReadHashIsProof !== false
      ? ["result_boundary_flags"]
      : []),
    ...rawRecords
      .filter(
        (entry) =>
          entry.shadowOnly !== true ||
          entry.canBindToProof !== false ||
          entry.canWriteLedger !== false ||
          entry.canCloseObligations !== false ||
          entry.finalProofBinding !== false ||
          entry.rawContentIncluded !== false ||
          entry.rawContentAllowed !== false ||
          entry.selectedReadHashIsProof !== false
      )
      .map((entry, index) => safeId(entry.shadowRecordId, `record_boundary_flags_${index}`))
  ];
  const notes: string[] = [];
  try {
    validateProofOwnedShadowBindingResult(shadowBindingResultData);
  } catch (error) {
    notes.push(error instanceof Error ? error.message.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 80) : "result_shape_invalid");
  }
  const unsafeMetadataIds = uniqueInOrder([
    ...scanUnsafeClaims([policyData, shadowBindingResultData, approvalGateResultData, approvalGateAuditData, dryRunResultData, candidateResultData, feedbackLoopResultData], "shadow_binding_metadata"),
    ...(!metadataFlagsUnchanged(policyData) ||
    !metadataFlagsUnchanged(shadowBindingResultData) ||
    !metadataFlagsUnchanged(approvalGateResultData) ||
    !metadataFlagsUnchanged(approvalGateAuditData) ||
    !metadataFlagsUnchanged(dryRunResultData) ||
    !metadataFlagsUnchanged(candidateResultData) ||
    !metadataFlagsUnchanged(feedbackLoopResultData)
      ? ["metadata_flags"]
      : []),
    ...invalidReadyRecordIds,
    ...sourceMismatchRecordIds
  ]);
  const failed =
    bucketMismatchIds.length > 0 ||
    duplicateShadowRecordIds.length > 0 ||
    sourceMismatchRecordIds.length > 0 ||
    invalidReadyRecordIds.length > 0 ||
    invalidBoundaryFlagIds.length > 0 ||
    rawContentCarrierIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    notes.length > 0;
  return validateProofOwnedShadowBindingAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_SHADOW_BINDING_RECORD_VERSION,
    status: failed ? "failed" : "passed",
    resultId: safeId(resultShape.resultId, "result_invalid"),
    policyId: policy.policyId,
    checkedShadowRecordIds: uniqueInOrder(shadowRecordIds),
    checkedApprovalDecisionItemIds: uniqueInOrder(approvalDecisionItemIds),
    checkedCandidateIds: uniqueInOrder(candidateRecordIds),
    checkedDryRunItemIds: uniqueInOrder(dryRunItemIds),
    readyRecordIds: uniqueInOrder(readyIds),
    waitingRecordIds: uniqueInOrder(waitingIds),
    blockedRecordIds: uniqueInOrder(blockedIds),
    failedRecordIds: uniqueInOrder(failedIds),
    bucketMismatchIds: uniqueInOrder(bucketMismatchIds),
    duplicateShadowRecordIds: uniqueInOrder(duplicateShadowRecordIds),
    sourceMismatchRecordIds: uniqueInOrder(sourceMismatchRecordIds),
    invalidReadyRecordIds: uniqueInOrder(invalidReadyRecordIds),
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds),
    rawContentCarrierIds: uniqueInOrder(rawContentCarrierIds),
    unsafeMetadataIds,
    notes: notes.length > 0 ? uniqueInOrder(notes.map((entry) => safeId(entry, "audit_note_invalid"))) : ["compact_shadow_binding_metadata_only"],
    shadowOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
