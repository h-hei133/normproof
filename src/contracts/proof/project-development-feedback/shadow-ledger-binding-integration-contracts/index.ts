import {
  type ProofOwnedEvidenceBindingCandidateAuthority,
  type ProofOwnedEvidenceBindingCandidateHashStrategy,
  type ProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateResultStatus,
  validateProofOwnedEvidenceBindingCandidateResult
} from "../proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  type ProofOwnedBindingDryRunFeedbackLoopResultShape,
  type ProofOwnedBindingDryRunFeedbackLoopStatus,
  validateProofOwnedBindingDryRunFeedbackLoopResultShape
} from "../proof-owned-binding-dry-run-contracts/index.js";
import {
  type ProofOwnedBindingApprovalDecision,
  type ProofOwnedBindingApprovalGateResult,
  type ProofOwnedBindingApprovalGateResultStatus,
  validateProofOwnedBindingApprovalGateResult
} from "../proof-owned-binding-approval-gate-contracts/index.js";
import {
  type ProofOwnedShadowBindingAuditResult,
  type ProofOwnedShadowBindingAuditStatus,
  type ProofOwnedShadowBindingRecord,
  type ProofOwnedShadowBindingResult,
  validateProofOwnedShadowBindingAuditResult,
  validateProofOwnedShadowBindingResult
} from "../proof-owned-shadow-binding-record-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION = "0.90" as const;
export const SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME = "ProjectDevelopmentShadowLedgerBindingIntegration" as const;

const COMPACT_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "finalAnswer", "evidenceContent"]);
const FORBIDDEN_SENTINELS = ["RAW_COMMAND_OUTPUT_SENTINEL", "HOST_FINAL_ANSWER_SENTINEL", "RAW_FILE_BODY_SENTINEL"];

export type ShadowLedgerBindingItemStatus = "would_satisfy" | "would_not_satisfy" | "blocked" | "rejected" | "failed";
export type ShadowLedgerBindingResultStatus = "ready" | "partial" | "blocked" | "rejected" | "failed";
export type ShadowLedgerBindingAuditStatus = "passed" | "failed";
export type ShadowLedgerBindingReasonCode =
  | "ready_shadow_record"
  | "matching_projection"
  | "projection_missing"
  | "projection_rejects_shadow_binding"
  | "authority_sufficient"
  | "authority_insufficient"
  | "hash_metadata_present"
  | "hash_metadata_missing"
  | "hash_strategy_mismatch"
  | "target_projection_mismatch"
  | "shadow_record_blocked"
  | "shadow_record_waiting"
  | "shadow_record_failed"
  | "approval_rejected_for_binding"
  | "approval_requires_human_review"
  | "approval_requires_stronger_evidence"
  | "approval_failed"
  | "feedback_repair_required"
  | "feedback_blocked"
  | "feedback_failed"
  | "shadow_binding_audit_failed"
  | "shadow_preview_only";

export type ShadowLedgerBindingPolicy = {
  contract: typeof SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION;
  policyId: string;
  requireShadowBindingAuditPassed: true;
  requireMatchingProjection: true;
  shadowLedgerOnly: true;
  ledgerPreviewOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  shadowBindingIsProofEvidence: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ShadowObligationProjection = {
  projectionId: string;
  obligationId: string;
  targetEvidenceId: string;
  requiredAuthority: ProofOwnedEvidenceBindingCandidateAuthority;
  requiredHashStrategy: ProofOwnedEvidenceBindingCandidateHashStrategy;
  acceptsShadowBinding: boolean;
};

export type ShadowLedgerBindingItem = {
  shadowLedgerBindingItemId: string;
  sourceShadowBindingRecordId: string;
  sourceApprovalDecisionItemId: string;
  sourceCandidateId: string;
  targetEvidenceId: string;
  selectedReadItemId: string;
  selectedReadHashStrategy: ProofOwnedEvidenceBindingCandidateHashStrategy;
  selectedReadHashValue: string;
  expectedAuthority: ProofOwnedEvidenceBindingCandidateAuthority;
  obligationId: string;
  projectionId: string;
  status: ShadowLedgerBindingItemStatus;
  reasonCodes: ShadowLedgerBindingReasonCode[];
  shadowLedgerOnly: true;
  ledgerPreviewOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  shadowBindingIsProofEvidence: false;
};

export type ShadowLedgerBindingResult = {
  contract: typeof SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION;
  resultId: string;
  policyId: string;
  shadowBindingResultId: string;
  shadowBindingAuditStatus: ProofOwnedShadowBindingAuditStatus;
  approvalGateResultId: string;
  approvalGateResultStatus: ProofOwnedBindingApprovalGateResultStatus;
  candidateResultId: string;
  candidateResultStatus: ProofOwnedEvidenceBindingCandidateResultStatus;
  feedbackLoopResultId: string;
  feedbackLoopStatus: ProofOwnedBindingDryRunFeedbackLoopStatus;
  createdAt: string;
  status: ShadowLedgerBindingResultStatus;
  items: ShadowLedgerBindingItem[];
  wouldSatisfyItemIds: string[];
  wouldNotSatisfyItemIds: string[];
  blockedItemIds: string[];
  rejectedItemIds: string[];
  failedItemIds: string[];
  wouldSatisfyObligationIds: string[];
  wouldRemainUnsatisfiedObligationIds: string[];
  checkedShadowBindingRecordIds: string[];
  checkedObligationProjectionIds: string[];
  shadowLedgerOnly: true;
  ledgerPreviewOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  shadowBindingIsProofEvidence: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ShadowLedgerBindingAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION;
  status: ShadowLedgerBindingAuditStatus;
  resultId: string;
  policyId: string;
  checkedShadowBindingRecordIds: string[];
  checkedObligationProjectionIds: string[];
  wouldSatisfyItemIds: string[];
  wouldNotSatisfyItemIds: string[];
  blockedItemIds: string[];
  rejectedItemIds: string[];
  failedItemIds: string[];
  bucketMismatchIds: string[];
  duplicateItemIds: string[];
  sourceMismatchItemIds: string[];
  projectionMismatchItemIds: string[];
  obligationMismatchItemIds: string[];
  invalidBoundaryFlagIds: string[];
  rawContentCarrierIds: string[];
  unsafeMetadataIds: string[];
  notes: string[];
  shadowLedgerOnly: true;
  ledgerPreviewOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  shadowBindingIsProofEvidence: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

const VALID_AUTHORITIES = new Set(["A0", "A1", "A2", "A3", "A4"] as const);
const VALID_HASH_STRATEGIES = new Set(["none", "sha256"] as const);
const VALID_ITEM_STATUSES = new Set(["would_satisfy", "would_not_satisfy", "blocked", "rejected", "failed"] as const);
const VALID_RESULT_STATUSES = new Set(["ready", "partial", "blocked", "rejected", "failed"] as const);
const VALID_AUDIT_STATUSES = new Set(["passed", "failed"] as const);
const VALID_APPROVAL_GATE_RESULT_STATUSES = new Set(["approved", "partial", "rejected", "failed"] as const);
const VALID_CANDIDATE_RESULT_STATUSES = new Set(["ready", "partial", "blocked", "failed"] as const);
const VALID_FEEDBACK_LOOP_STATUSES = new Set(["continue_allowed", "repair_required", "blocked", "failed"] as const);
const VALID_REASON_CODES = new Set([
  "ready_shadow_record",
  "matching_projection",
  "projection_missing",
  "projection_rejects_shadow_binding",
  "authority_sufficient",
  "authority_insufficient",
  "hash_metadata_present",
  "hash_metadata_missing",
  "hash_strategy_mismatch",
  "target_projection_mismatch",
  "shadow_record_blocked",
  "shadow_record_waiting",
  "shadow_record_failed",
  "approval_rejected_for_binding",
  "approval_requires_human_review",
  "approval_requires_stronger_evidence",
  "approval_failed",
  "feedback_repair_required",
  "feedback_blocked",
  "feedback_failed",
  "shadow_binding_audit_failed",
  "shadow_preview_only"
] as const);

const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "requireShadowBindingAuditPassed",
  "requireMatchingProjection",
  "shadowLedgerOnly",
  "ledgerPreviewOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const PROJECTION_KEYS = new Set(["projectionId", "obligationId", "targetEvidenceId", "requiredAuthority", "requiredHashStrategy", "acceptsShadowBinding"]);
const ITEM_KEYS = new Set([
  "shadowLedgerBindingItemId",
  "sourceShadowBindingRecordId",
  "sourceApprovalDecisionItemId",
  "sourceCandidateId",
  "targetEvidenceId",
  "selectedReadItemId",
  "selectedReadHashStrategy",
  "selectedReadHashValue",
  "expectedAuthority",
  "obligationId",
  "projectionId",
  "status",
  "reasonCodes",
  "shadowLedgerOnly",
  "ledgerPreviewOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence"
]);
const RESULT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "policyId",
  "shadowBindingResultId",
  "shadowBindingAuditStatus",
  "approvalGateResultId",
  "approvalGateResultStatus",
  "candidateResultId",
  "candidateResultStatus",
  "feedbackLoopResultId",
  "feedbackLoopStatus",
  "createdAt",
  "status",
  "items",
  "wouldSatisfyItemIds",
  "wouldNotSatisfyItemIds",
  "blockedItemIds",
  "rejectedItemIds",
  "failedItemIds",
  "wouldSatisfyObligationIds",
  "wouldRemainUnsatisfiedObligationIds",
  "checkedShadowBindingRecordIds",
  "checkedObligationProjectionIds",
  "shadowLedgerOnly",
  "ledgerPreviewOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "resultId",
  "policyId",
  "checkedShadowBindingRecordIds",
  "checkedObligationProjectionIds",
  "wouldSatisfyItemIds",
  "wouldNotSatisfyItemIds",
  "blockedItemIds",
  "rejectedItemIds",
  "failedItemIds",
  "bucketMismatchIds",
  "duplicateItemIds",
  "sourceMismatchItemIds",
  "projectionMismatchItemIds",
  "obligationMismatchItemIds",
  "invalidBoundaryFlagIds",
  "rawContentCarrierIds",
  "unsafeMetadataIds",
  "notes",
  "shadowLedgerOnly",
  "ledgerPreviewOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

function requireObj(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${label} must be object`);
  return value as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, allowed: Set<string>, label: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${label} unknown field ${key}`);
  }
}

function rejectSentinels(value: unknown, label: string): void {
  if (typeof value === "string" && FORBIDDEN_SENTINELS.some((sentinel) => value.includes(sentinel))) {
    throw new Error(`${label} contains forbidden sentinel`);
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectSentinels(entry, `${label}[${index}]`));
  } else if (typeof value === "object" && value !== null) {
    Object.entries(value).forEach(([key, entry]) => rejectSentinels(entry, `${label}.${key}`));
  }
}

function rejectRawContentCarrierFields(value: unknown, label: string): void {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectRawContentCarrierFields(entry, `${label}[${index}]`));
  } else if (typeof value === "object" && value !== null) {
    for (const [key, entry] of Object.entries(value)) {
      if (RAW_CONTENT_CARRIER_KEYS.has(key)) throw new Error(`${label}.${key} raw content carrier is not allowed`);
      rejectRawContentCarrierFields(entry, `${label}.${key}`);
    }
  }
}

function assertCompactEnvelope(obj: Record<string, unknown>, label: string): void {
  rejectRawContentCarrierFields(obj, label);
  rejectSentinels(obj, label);
}

function requireCompactId(value: unknown, label: string): string {
  if (typeof value !== "string" || !COMPACT_IDENTIFIER.test(value)) throw new Error(`${label} must be compact id`);
  return value;
}

function requireStr(value: unknown, label: string): string {
  if (typeof value !== "string") throw new Error(`${label} must be string`);
  return value;
}

function requireCompactIdArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be array`);
  return value.map((entry, index) => requireCompactId(entry, `${label}[${index}]`));
}

function requireReasonCodes(value: unknown, label: string): ShadowLedgerBindingReasonCode[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be array`);
  return value.map((entry, index) => requireEnum<ShadowLedgerBindingReasonCode>(entry, VALID_REASON_CODES, `${label}[${index}]`));
}

function requireIsoTimestamp(value: unknown, label: string): string {
  if (typeof value !== "string" || !ISO_TIMESTAMP_WITH_TZ.test(value)) throw new Error(`${label} must be ISO timestamp`);
  return value;
}

function requireContract(value: unknown, label: string): typeof SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME {
  if (value !== SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME) throw new Error(`${label} must be ${SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME}`);
  return SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME;
}

function requireVersion(value: unknown, label: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION;
}

function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be boolean`);
  return value;
}

function requireTrue(value: unknown, label: string): true {
  if (value !== true) throw new Error(`${label} must be true`);
  return true;
}

function requireFalse(value: unknown, label: string): false {
  if (value !== false) throw new Error(`${label} must be false`);
  return false;
}

function requireEnum<T extends string>(value: unknown, allowed: Set<T>, label: string): T {
  if (typeof value !== "string" || !allowed.has(value as T)) throw new Error(`${label} invalid value`);
  return value as T;
}

function parseJsonText(text: string, label: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`${label} invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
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

function rejectDuplicateIds(ids: string[], label: string): void {
  const duplicates = duplicateIds(ids);
  if (duplicates.length > 0) throw new Error(`${label} duplicate id ${duplicates.join(",")}`);
}

function bucketMatches(left: string[], right: string[]): boolean {
  const leftSet = new Set(left);
  const rightSet = new Set(right);
  return leftSet.size === rightSet.size && left.every((entry) => rightSet.has(entry));
}

function safeId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
}

function scanRawContentCarriers(value: unknown): boolean {
  if (Array.isArray(value)) return value.some((entry) => scanRawContentCarriers(entry));
  if (typeof value === "object" && value !== null) {
    return Object.entries(value).some(([key, entry]) => RAW_CONTENT_CARRIER_KEYS.has(key) || scanRawContentCarriers(entry));
  }
  return false;
}

function metadataFlagsUnchanged(value: unknown): boolean {
  if (Array.isArray(value)) return value.every((entry) => metadataFlagsUnchanged(entry));
  if (typeof value === "object" && value !== null) {
    for (const [key, entry] of Object.entries(value)) {
      if (
        [
          "canBindToProof",
          "canWriteLedger",
          "canCloseObligations",
          "finalProofBinding",
          "rawContentIncluded",
          "rawContentAllowed",
          "selectedReadHashIsProof",
          "shadowBindingIsProofEvidence"
        ].includes(key) &&
        entry !== false
      ) {
        return false;
      }
      if (["shadowLedgerOnly", "ledgerPreviewOnly"].includes(key) && entry !== true) return false;
      if (!metadataFlagsUnchanged(entry)) return false;
    }
  }
  return true;
}

function scanUnsafeClaims(values: unknown[], id: string): string[] {
  return values.some((entry) => !metadataFlagsUnchanged(entry) || JSON.stringify(entry).includes("proof-owned evidence binding is implemented")) ? [id] : [];
}

function authorityRank(authority: ProofOwnedEvidenceBindingCandidateAuthority): number {
  return { A0: 0, A1: 1, A2: 2, A3: 3, A4: 4 }[authority];
}

function authoritySufficient(actual: ProofOwnedEvidenceBindingCandidateAuthority, required: ProofOwnedEvidenceBindingCandidateAuthority): boolean {
  return authorityRank(actual) <= authorityRank(required);
}

function projectionFor(record: ProofOwnedShadowBindingRecord, projections: ShadowObligationProjection[]): ShadowObligationProjection | undefined {
  return projections.find((entry) => entry.targetEvidenceId === record.targetEvidenceId);
}

function reasonForDecision(decision: ProofOwnedBindingApprovalDecision): ShadowLedgerBindingReasonCode[] {
  if (decision === "rejected_for_binding") return ["approval_rejected_for_binding"];
  if (decision === "requires_human_review") return ["approval_requires_human_review"];
  if (decision === "requires_stronger_evidence") return ["approval_requires_stronger_evidence"];
  if (decision === "approval_failed") return ["approval_failed"];
  return [];
}

function reasonForFeedback(status: ProofOwnedBindingDryRunFeedbackLoopStatus): ShadowLedgerBindingReasonCode[] {
  if (status === "repair_required") return ["feedback_repair_required"];
  if (status === "blocked") return ["feedback_blocked"];
  if (status === "failed") return ["feedback_failed"];
  return [];
}

function itemStatusFor(items: ShadowLedgerBindingItem[]): ShadowLedgerBindingResultStatus {
  if (items.some((entry) => entry.status === "failed")) return "failed";
  if (items.length > 0 && items.every((entry) => entry.status === "blocked")) return "blocked";
  if (items.length > 0 && items.every((entry) => entry.status === "rejected")) return "rejected";
  if (items.length > 0 && items.every((entry) => entry.status === "would_satisfy")) return "ready";
  if (items.some((entry) => entry.status === "blocked")) return "blocked";
  if (items.some((entry) => entry.status === "rejected")) return "rejected";
  return "partial";
}

function unsatisfiedObligationIds(items: ShadowLedgerBindingItem[], projections: ShadowObligationProjection[]): string[] {
  const satisfied = new Set(items.filter((entry) => entry.status === "would_satisfy").map((entry) => entry.obligationId));
  return uniqueInOrder([
    ...projections.map((entry) => entry.obligationId).filter((entry) => !satisfied.has(entry)),
    ...items.filter((entry) => entry.status !== "would_satisfy").map((entry) => entry.obligationId).filter((entry) => !satisfied.has(entry))
  ]);
}

function satisfiedObligationIds(items: ShadowLedgerBindingItem[]): string[] {
  return uniqueInOrder(items.filter((entry) => entry.status === "would_satisfy").map((entry) => entry.obligationId));
}

export function validateShadowLedgerBindingPolicy(data: unknown): ShadowLedgerBindingPolicy {
  const obj = requireObj(data, "ShadowLedgerBindingPolicy");
  assertCompactEnvelope(obj, "ShadowLedgerBindingPolicy");
  rejectUnknown(obj, POLICY_KEYS, "ShadowLedgerBindingPolicy");
  return {
    contract: requireContract(obj.contract, "ShadowLedgerBindingPolicy.contract"),
    version: requireVersion(obj.version, "ShadowLedgerBindingPolicy.version"),
    policyId: requireCompactId(obj.policyId, "ShadowLedgerBindingPolicy.policyId"),
    requireShadowBindingAuditPassed: requireTrue(obj.requireShadowBindingAuditPassed, "ShadowLedgerBindingPolicy.requireShadowBindingAuditPassed"),
    requireMatchingProjection: requireTrue(obj.requireMatchingProjection, "ShadowLedgerBindingPolicy.requireMatchingProjection"),
    shadowLedgerOnly: requireTrue(obj.shadowLedgerOnly, "ShadowLedgerBindingPolicy.shadowLedgerOnly"),
    ledgerPreviewOnly: requireTrue(obj.ledgerPreviewOnly, "ShadowLedgerBindingPolicy.ledgerPreviewOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ShadowLedgerBindingPolicy.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ShadowLedgerBindingPolicy.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ShadowLedgerBindingPolicy.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ShadowLedgerBindingPolicy.finalProofBinding"),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, "ShadowLedgerBindingPolicy.rawContentIncluded"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ShadowLedgerBindingPolicy.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ShadowLedgerBindingPolicy.selectedReadHashIsProof"),
    shadowBindingIsProofEvidence: requireFalse(obj.shadowBindingIsProofEvidence, "ShadowLedgerBindingPolicy.shadowBindingIsProofEvidence"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ShadowLedgerBindingPolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ShadowLedgerBindingPolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ShadowLedgerBindingPolicy.noRuntimeProofBehavior")
  };
}

export function validateShadowObligationProjection(data: unknown): ShadowObligationProjection {
  const obj = requireObj(data, "ShadowObligationProjection");
  assertCompactEnvelope(obj, "ShadowObligationProjection");
  rejectUnknown(obj, PROJECTION_KEYS, "ShadowObligationProjection");
  return {
    projectionId: requireCompactId(obj.projectionId, "ShadowObligationProjection.projectionId"),
    obligationId: requireCompactId(obj.obligationId, "ShadowObligationProjection.obligationId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "ShadowObligationProjection.targetEvidenceId"),
    requiredAuthority: requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(obj.requiredAuthority, VALID_AUTHORITIES, "ShadowObligationProjection.requiredAuthority"),
    requiredHashStrategy: requireEnum<ProofOwnedEvidenceBindingCandidateHashStrategy>(obj.requiredHashStrategy, VALID_HASH_STRATEGIES, "ShadowObligationProjection.requiredHashStrategy"),
    acceptsShadowBinding: requireBoolean(obj.acceptsShadowBinding, "ShadowObligationProjection.acceptsShadowBinding")
  };
}

function validateProjectionArray(data: unknown): ShadowObligationProjection[] {
  if (!Array.isArray(data)) throw new Error("ShadowObligationProjection[] must be array");
  const projections = data.map((entry, index) => {
    try {
      return validateShadowObligationProjection(entry);
    } catch (error) {
      throw new Error(`ShadowObligationProjection[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  rejectDuplicateIds(projections.map((entry) => entry.projectionId), "ShadowObligationProjection[]");
  return projections;
}

export function validateShadowLedgerBindingItem(data: unknown): ShadowLedgerBindingItem {
  const obj = requireObj(data, "ShadowLedgerBindingItem");
  assertCompactEnvelope(obj, "ShadowLedgerBindingItem");
  rejectUnknown(obj, ITEM_KEYS, "ShadowLedgerBindingItem");
  return {
    shadowLedgerBindingItemId: requireCompactId(obj.shadowLedgerBindingItemId, "ShadowLedgerBindingItem.shadowLedgerBindingItemId"),
    sourceShadowBindingRecordId: requireCompactId(obj.sourceShadowBindingRecordId, "ShadowLedgerBindingItem.sourceShadowBindingRecordId"),
    sourceApprovalDecisionItemId: requireCompactId(obj.sourceApprovalDecisionItemId, "ShadowLedgerBindingItem.sourceApprovalDecisionItemId"),
    sourceCandidateId: requireCompactId(obj.sourceCandidateId, "ShadowLedgerBindingItem.sourceCandidateId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "ShadowLedgerBindingItem.targetEvidenceId"),
    selectedReadItemId: requireCompactId(obj.selectedReadItemId, "ShadowLedgerBindingItem.selectedReadItemId"),
    selectedReadHashStrategy: requireEnum<ProofOwnedEvidenceBindingCandidateHashStrategy>(obj.selectedReadHashStrategy, VALID_HASH_STRATEGIES, "ShadowLedgerBindingItem.selectedReadHashStrategy"),
    selectedReadHashValue: requireStr(obj.selectedReadHashValue, "ShadowLedgerBindingItem.selectedReadHashValue"),
    expectedAuthority: requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, "ShadowLedgerBindingItem.expectedAuthority"),
    obligationId: requireCompactId(obj.obligationId, "ShadowLedgerBindingItem.obligationId"),
    projectionId: requireCompactId(obj.projectionId, "ShadowLedgerBindingItem.projectionId"),
    status: requireEnum<ShadowLedgerBindingItemStatus>(obj.status, VALID_ITEM_STATUSES, "ShadowLedgerBindingItem.status"),
    reasonCodes: requireReasonCodes(obj.reasonCodes, "ShadowLedgerBindingItem.reasonCodes"),
    shadowLedgerOnly: requireTrue(obj.shadowLedgerOnly, "ShadowLedgerBindingItem.shadowLedgerOnly"),
    ledgerPreviewOnly: requireTrue(obj.ledgerPreviewOnly, "ShadowLedgerBindingItem.ledgerPreviewOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ShadowLedgerBindingItem.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ShadowLedgerBindingItem.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ShadowLedgerBindingItem.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ShadowLedgerBindingItem.finalProofBinding"),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, "ShadowLedgerBindingItem.rawContentIncluded"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ShadowLedgerBindingItem.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ShadowLedgerBindingItem.selectedReadHashIsProof"),
    shadowBindingIsProofEvidence: requireFalse(obj.shadowBindingIsProofEvidence, "ShadowLedgerBindingItem.shadowBindingIsProofEvidence")
  };
}

export function validateShadowLedgerBindingResult(data: unknown): ShadowLedgerBindingResult {
  const obj = requireObj(data, "ShadowLedgerBindingResult");
  assertCompactEnvelope(obj, "ShadowLedgerBindingResult");
  rejectUnknown(obj, RESULT_KEYS, "ShadowLedgerBindingResult");
  if (!Array.isArray(obj.items)) throw new Error("ShadowLedgerBindingResult.items must be array");
  const items = obj.items.map((entry, index) => {
    try {
      return validateShadowLedgerBindingItem(entry);
    } catch (error) {
      throw new Error(`ShadowLedgerBindingResult.items[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  rejectDuplicateIds(items.map((entry) => entry.shadowLedgerBindingItemId), "ShadowLedgerBindingResult.items");
  const result: ShadowLedgerBindingResult = {
    contract: requireContract(obj.contract, "ShadowLedgerBindingResult.contract"),
    version: requireVersion(obj.version, "ShadowLedgerBindingResult.version"),
    resultId: requireCompactId(obj.resultId, "ShadowLedgerBindingResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ShadowLedgerBindingResult.policyId"),
    shadowBindingResultId: requireCompactId(obj.shadowBindingResultId, "ShadowLedgerBindingResult.shadowBindingResultId"),
    shadowBindingAuditStatus: requireEnum<ProofOwnedShadowBindingAuditStatus>(obj.shadowBindingAuditStatus, VALID_AUDIT_STATUSES, "ShadowLedgerBindingResult.shadowBindingAuditStatus"),
    approvalGateResultId: requireCompactId(obj.approvalGateResultId, "ShadowLedgerBindingResult.approvalGateResultId"),
    approvalGateResultStatus: requireEnum<ProofOwnedBindingApprovalGateResultStatus>(
      obj.approvalGateResultStatus,
      VALID_APPROVAL_GATE_RESULT_STATUSES,
      "ShadowLedgerBindingResult.approvalGateResultStatus"
    ),
    candidateResultId: requireCompactId(obj.candidateResultId, "ShadowLedgerBindingResult.candidateResultId"),
    candidateResultStatus: requireEnum<ProofOwnedEvidenceBindingCandidateResultStatus>(
      obj.candidateResultStatus,
      VALID_CANDIDATE_RESULT_STATUSES,
      "ShadowLedgerBindingResult.candidateResultStatus"
    ),
    feedbackLoopResultId: requireCompactId(obj.feedbackLoopResultId, "ShadowLedgerBindingResult.feedbackLoopResultId"),
    feedbackLoopStatus: requireEnum<ProofOwnedBindingDryRunFeedbackLoopStatus>(obj.feedbackLoopStatus, VALID_FEEDBACK_LOOP_STATUSES, "ShadowLedgerBindingResult.feedbackLoopStatus"),
    createdAt: requireIsoTimestamp(obj.createdAt, "ShadowLedgerBindingResult.createdAt"),
    status: requireEnum<ShadowLedgerBindingResultStatus>(obj.status, VALID_RESULT_STATUSES, "ShadowLedgerBindingResult.status"),
    items,
    wouldSatisfyItemIds: requireCompactIdArray(obj.wouldSatisfyItemIds, "ShadowLedgerBindingResult.wouldSatisfyItemIds"),
    wouldNotSatisfyItemIds: requireCompactIdArray(obj.wouldNotSatisfyItemIds, "ShadowLedgerBindingResult.wouldNotSatisfyItemIds"),
    blockedItemIds: requireCompactIdArray(obj.blockedItemIds, "ShadowLedgerBindingResult.blockedItemIds"),
    rejectedItemIds: requireCompactIdArray(obj.rejectedItemIds, "ShadowLedgerBindingResult.rejectedItemIds"),
    failedItemIds: requireCompactIdArray(obj.failedItemIds, "ShadowLedgerBindingResult.failedItemIds"),
    wouldSatisfyObligationIds: requireCompactIdArray(obj.wouldSatisfyObligationIds, "ShadowLedgerBindingResult.wouldSatisfyObligationIds"),
    wouldRemainUnsatisfiedObligationIds: requireCompactIdArray(obj.wouldRemainUnsatisfiedObligationIds, "ShadowLedgerBindingResult.wouldRemainUnsatisfiedObligationIds"),
    checkedShadowBindingRecordIds: requireCompactIdArray(obj.checkedShadowBindingRecordIds, "ShadowLedgerBindingResult.checkedShadowBindingRecordIds"),
    checkedObligationProjectionIds: requireCompactIdArray(obj.checkedObligationProjectionIds, "ShadowLedgerBindingResult.checkedObligationProjectionIds"),
    shadowLedgerOnly: requireTrue(obj.shadowLedgerOnly, "ShadowLedgerBindingResult.shadowLedgerOnly"),
    ledgerPreviewOnly: requireTrue(obj.ledgerPreviewOnly, "ShadowLedgerBindingResult.ledgerPreviewOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ShadowLedgerBindingResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ShadowLedgerBindingResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ShadowLedgerBindingResult.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ShadowLedgerBindingResult.finalProofBinding"),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, "ShadowLedgerBindingResult.rawContentIncluded"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ShadowLedgerBindingResult.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ShadowLedgerBindingResult.selectedReadHashIsProof"),
    shadowBindingIsProofEvidence: requireFalse(obj.shadowBindingIsProofEvidence, "ShadowLedgerBindingResult.shadowBindingIsProofEvidence"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ShadowLedgerBindingResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ShadowLedgerBindingResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ShadowLedgerBindingResult.noRuntimeProofBehavior")
  };
  if (!bucketMatches(result.wouldSatisfyItemIds, items.filter((entry) => entry.status === "would_satisfy").map((entry) => entry.shadowLedgerBindingItemId))) {
    throw new Error("ShadowLedgerBindingResult.wouldSatisfyItemIds mismatch");
  }
  if (!bucketMatches(result.wouldNotSatisfyItemIds, items.filter((entry) => entry.status === "would_not_satisfy").map((entry) => entry.shadowLedgerBindingItemId))) {
    throw new Error("ShadowLedgerBindingResult.wouldNotSatisfyItemIds mismatch");
  }
  if (!bucketMatches(result.blockedItemIds, items.filter((entry) => entry.status === "blocked").map((entry) => entry.shadowLedgerBindingItemId))) {
    throw new Error("ShadowLedgerBindingResult.blockedItemIds mismatch");
  }
  if (!bucketMatches(result.rejectedItemIds, items.filter((entry) => entry.status === "rejected").map((entry) => entry.shadowLedgerBindingItemId))) {
    throw new Error("ShadowLedgerBindingResult.rejectedItemIds mismatch");
  }
  if (!bucketMatches(result.failedItemIds, items.filter((entry) => entry.status === "failed").map((entry) => entry.shadowLedgerBindingItemId))) {
    throw new Error("ShadowLedgerBindingResult.failedItemIds mismatch");
  }
  if (!bucketMatches(result.checkedShadowBindingRecordIds, items.map((entry) => entry.sourceShadowBindingRecordId))) {
    throw new Error("ShadowLedgerBindingResult.checkedShadowBindingRecordIds mismatch");
  }
  if (!bucketMatches(result.wouldSatisfyObligationIds, satisfiedObligationIds(items))) {
    throw new Error("ShadowLedgerBindingResult.wouldSatisfyObligationIds mismatch");
  }
  const satisfied = new Set(result.wouldSatisfyObligationIds);
  const unsatisfiedItemObligationIds = uniqueInOrder(items.filter((entry) => entry.status !== "would_satisfy").map((entry) => entry.obligationId).filter((entry) => !satisfied.has(entry)));
  if (result.wouldRemainUnsatisfiedObligationIds.some((entry) => satisfied.has(entry))) {
    throw new Error("ShadowLedgerBindingResult.wouldRemainUnsatisfiedObligationIds includes satisfied obligation");
  }
  if (unsatisfiedItemObligationIds.some((entry) => !result.wouldRemainUnsatisfiedObligationIds.includes(entry))) {
    throw new Error("ShadowLedgerBindingResult.wouldRemainUnsatisfiedObligationIds missing item obligation");
  }
  if (result.status !== itemStatusFor(items)) throw new Error("ShadowLedgerBindingResult.status mismatch");
  return result;
}

export function validateShadowLedgerBindingAuditResult(data: unknown): ShadowLedgerBindingAuditResult {
  const obj = requireObj(data, "ShadowLedgerBindingAuditResult");
  assertCompactEnvelope(obj, "ShadowLedgerBindingAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "ShadowLedgerBindingAuditResult");
  return {
    auditVersion: requireVersion(obj.auditVersion, "ShadowLedgerBindingAuditResult.auditVersion"),
    status: requireEnum<ShadowLedgerBindingAuditStatus>(obj.status, VALID_AUDIT_STATUSES, "ShadowLedgerBindingAuditResult.status"),
    resultId: requireCompactId(obj.resultId, "ShadowLedgerBindingAuditResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ShadowLedgerBindingAuditResult.policyId"),
    checkedShadowBindingRecordIds: requireCompactIdArray(obj.checkedShadowBindingRecordIds, "ShadowLedgerBindingAuditResult.checkedShadowBindingRecordIds"),
    checkedObligationProjectionIds: requireCompactIdArray(obj.checkedObligationProjectionIds, "ShadowLedgerBindingAuditResult.checkedObligationProjectionIds"),
    wouldSatisfyItemIds: requireCompactIdArray(obj.wouldSatisfyItemIds, "ShadowLedgerBindingAuditResult.wouldSatisfyItemIds"),
    wouldNotSatisfyItemIds: requireCompactIdArray(obj.wouldNotSatisfyItemIds, "ShadowLedgerBindingAuditResult.wouldNotSatisfyItemIds"),
    blockedItemIds: requireCompactIdArray(obj.blockedItemIds, "ShadowLedgerBindingAuditResult.blockedItemIds"),
    rejectedItemIds: requireCompactIdArray(obj.rejectedItemIds, "ShadowLedgerBindingAuditResult.rejectedItemIds"),
    failedItemIds: requireCompactIdArray(obj.failedItemIds, "ShadowLedgerBindingAuditResult.failedItemIds"),
    bucketMismatchIds: requireCompactIdArray(obj.bucketMismatchIds, "ShadowLedgerBindingAuditResult.bucketMismatchIds"),
    duplicateItemIds: requireCompactIdArray(obj.duplicateItemIds, "ShadowLedgerBindingAuditResult.duplicateItemIds"),
    sourceMismatchItemIds: requireCompactIdArray(obj.sourceMismatchItemIds, "ShadowLedgerBindingAuditResult.sourceMismatchItemIds"),
    projectionMismatchItemIds: requireCompactIdArray(obj.projectionMismatchItemIds, "ShadowLedgerBindingAuditResult.projectionMismatchItemIds"),
    obligationMismatchItemIds: requireCompactIdArray(obj.obligationMismatchItemIds, "ShadowLedgerBindingAuditResult.obligationMismatchItemIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "ShadowLedgerBindingAuditResult.invalidBoundaryFlagIds"),
    rawContentCarrierIds: requireCompactIdArray(obj.rawContentCarrierIds, "ShadowLedgerBindingAuditResult.rawContentCarrierIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "ShadowLedgerBindingAuditResult.unsafeMetadataIds"),
    notes: requireCompactIdArray(obj.notes, "ShadowLedgerBindingAuditResult.notes"),
    shadowLedgerOnly: requireTrue(obj.shadowLedgerOnly, "ShadowLedgerBindingAuditResult.shadowLedgerOnly"),
    ledgerPreviewOnly: requireTrue(obj.ledgerPreviewOnly, "ShadowLedgerBindingAuditResult.ledgerPreviewOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ShadowLedgerBindingAuditResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ShadowLedgerBindingAuditResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ShadowLedgerBindingAuditResult.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ShadowLedgerBindingAuditResult.finalProofBinding"),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, "ShadowLedgerBindingAuditResult.rawContentIncluded"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ShadowLedgerBindingAuditResult.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ShadowLedgerBindingAuditResult.selectedReadHashIsProof"),
    shadowBindingIsProofEvidence: requireFalse(obj.shadowBindingIsProofEvidence, "ShadowLedgerBindingAuditResult.shadowBindingIsProofEvidence"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ShadowLedgerBindingAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ShadowLedgerBindingAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ShadowLedgerBindingAuditResult.noRuntimeProofBehavior")
  };
}

export function parseShadowLedgerBindingPolicyText(text: string): ShadowLedgerBindingPolicy {
  return validateShadowLedgerBindingPolicy(parseJsonText(text, "ShadowLedgerBindingPolicy"));
}

export function parseShadowObligationProjectionText(text: string): ShadowObligationProjection {
  return validateShadowObligationProjection(parseJsonText(text, "ShadowObligationProjection"));
}

export function parseShadowLedgerBindingItemText(text: string): ShadowLedgerBindingItem {
  return validateShadowLedgerBindingItem(parseJsonText(text, "ShadowLedgerBindingItem"));
}

export function parseShadowLedgerBindingResultText(text: string): ShadowLedgerBindingResult {
  return validateShadowLedgerBindingResult(parseJsonText(text, "ShadowLedgerBindingResult"));
}

export function parseShadowLedgerBindingAuditResultText(text: string): ShadowLedgerBindingAuditResult {
  return validateShadowLedgerBindingAuditResult(parseJsonText(text, "ShadowLedgerBindingAuditResult"));
}

function buildItem(
  record: ProofOwnedShadowBindingRecord,
  projection: ShadowObligationProjection | undefined,
  shadowAudit: ProofOwnedShadowBindingAuditResult,
  feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape
): ShadowLedgerBindingItem {
  let status: ShadowLedgerBindingItemStatus;
  let reasonCodes: ShadowLedgerBindingReasonCode[];
  if (shadowAudit.status !== "passed") {
    status = "failed";
    reasonCodes = ["shadow_binding_audit_failed", "shadow_preview_only"];
  } else if (record.status === "shadow_record_failed") {
    status = "failed";
    reasonCodes = ["shadow_record_failed", ...reasonForDecision(record.sourceApprovalDecision), ...reasonForFeedback(feedback.status), "shadow_preview_only"];
  } else if (record.status === "shadow_record_blocked") {
    status = "blocked";
    reasonCodes = ["shadow_record_blocked", ...reasonForDecision(record.sourceApprovalDecision), ...(projection?.acceptsShadowBinding === false ? ["projection_rejects_shadow_binding" as const] : []), "shadow_preview_only"];
  } else if (record.status === "shadow_record_waiting" || feedback.status === "repair_required") {
    status = "rejected";
    reasonCodes = ["shadow_record_waiting", ...reasonForDecision(record.sourceApprovalDecision), ...reasonForFeedback(feedback.status), "shadow_preview_only"];
  } else if (projection === undefined) {
    status = "would_not_satisfy";
    reasonCodes = ["ready_shadow_record", "projection_missing", "shadow_preview_only"];
  } else if (!projection.acceptsShadowBinding) {
    status = "blocked";
    reasonCodes = ["ready_shadow_record", "projection_rejects_shadow_binding", "shadow_preview_only"];
  } else if (!authoritySufficient(record.expectedAuthority, projection.requiredAuthority)) {
    status = "would_not_satisfy";
    reasonCodes = ["ready_shadow_record", "matching_projection", "authority_insufficient", "shadow_preview_only"];
  } else if (record.selectedReadHashStrategy !== projection.requiredHashStrategy) {
    status = "would_not_satisfy";
    reasonCodes = ["ready_shadow_record", "matching_projection", "hash_strategy_mismatch", "shadow_preview_only"];
  } else if (record.selectedReadHashStrategy === "none" || record.selectedReadHashValue.length === 0) {
    status = "would_not_satisfy";
    reasonCodes = ["ready_shadow_record", "matching_projection", "hash_metadata_missing", "shadow_preview_only"];
  } else {
    status = "would_satisfy";
    reasonCodes = ["ready_shadow_record", "matching_projection", "authority_sufficient", "hash_metadata_present", "shadow_preview_only"];
  }
  return validateShadowLedgerBindingItem({
    shadowLedgerBindingItemId: `${record.shadowRecordId}_shadow_ledger_binding`,
    sourceShadowBindingRecordId: record.shadowRecordId,
    sourceApprovalDecisionItemId: record.sourceApprovalDecisionItemId,
    sourceCandidateId: record.sourceCandidateId,
    targetEvidenceId: record.targetEvidenceId,
    selectedReadItemId: record.selectedReadItemId,
    selectedReadHashStrategy: record.selectedReadHashStrategy,
    selectedReadHashValue: record.selectedReadHashValue,
    expectedAuthority: record.expectedAuthority,
    obligationId: projection?.obligationId ?? "unmapped_obligation",
    projectionId: projection?.projectionId ?? "missing_projection",
    status,
    reasonCodes,
    shadowLedgerOnly: true,
    ledgerPreviewOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false
  });
}

export function buildShadowLedgerBindingResult(
  policyData: unknown,
  shadowBindingResultData: unknown,
  shadowBindingAuditData: unknown,
  approvalGateResultData: unknown,
  candidateResultData: unknown,
  feedbackLoopResultData: unknown,
  obligationProjectionsData: unknown,
  createdAtData: unknown
): ShadowLedgerBindingResult {
  const policy = validateShadowLedgerBindingPolicy(policyData);
  const shadowResult = validateProofOwnedShadowBindingResult(shadowBindingResultData);
  const shadowAudit = validateProofOwnedShadowBindingAuditResult(shadowBindingAuditData);
  const approvalResult = validateProofOwnedBindingApprovalGateResult(approvalGateResultData);
  const candidateResult = validateProofOwnedEvidenceBindingCandidateResult(candidateResultData);
  const feedback = validateProofOwnedBindingDryRunFeedbackLoopResultShape(feedbackLoopResultData);
  const projections = validateProjectionArray(obligationProjectionsData);
  const createdAt = requireIsoTimestamp(createdAtData, "ShadowLedgerBindingResult.createdAt");
  const items = shadowResult.records.map((record) => buildItem(record, projectionFor(record, projections), shadowAudit, feedback));
  return validateShadowLedgerBindingResult({
    contract: SHADOW_LEDGER_BINDING_INTEGRATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
    resultId: `${shadowResult.resultId}_shadow_ledger_binding`,
    policyId: policy.policyId,
    shadowBindingResultId: shadowResult.resultId,
    shadowBindingAuditStatus: shadowAudit.status,
    approvalGateResultId: approvalResult.resultId,
    approvalGateResultStatus: approvalResult.status,
    candidateResultId: candidateResult.resultId,
    candidateResultStatus: candidateResult.status,
    feedbackLoopResultId: feedback.loopResultId,
    feedbackLoopStatus: feedback.status,
    createdAt,
    status: itemStatusFor(items),
    items,
    wouldSatisfyItemIds: items.filter((entry) => entry.status === "would_satisfy").map((entry) => entry.shadowLedgerBindingItemId),
    wouldNotSatisfyItemIds: items.filter((entry) => entry.status === "would_not_satisfy").map((entry) => entry.shadowLedgerBindingItemId),
    blockedItemIds: items.filter((entry) => entry.status === "blocked").map((entry) => entry.shadowLedgerBindingItemId),
    rejectedItemIds: items.filter((entry) => entry.status === "rejected").map((entry) => entry.shadowLedgerBindingItemId),
    failedItemIds: items.filter((entry) => entry.status === "failed").map((entry) => entry.shadowLedgerBindingItemId),
    wouldSatisfyObligationIds: uniqueInOrder(items.filter((entry) => entry.status === "would_satisfy").map((entry) => entry.obligationId)),
    wouldRemainUnsatisfiedObligationIds: unsatisfiedObligationIds(items, projections),
    checkedShadowBindingRecordIds: items.map((entry) => entry.sourceShadowBindingRecordId),
    checkedObligationProjectionIds: projections.map((entry) => entry.projectionId),
    shadowLedgerOnly: true,
    ledgerPreviewOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function rawItemsFrom(data: Record<string, unknown>): Record<string, unknown>[] {
  return Array.isArray(data.items) ? data.items.filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null && !Array.isArray(entry)) : [];
}

function itemByShadowId(result: ProofOwnedShadowBindingResult): Map<string, ProofOwnedShadowBindingRecord> {
  return new Map(result.records.map((entry) => [entry.shadowRecordId, entry]));
}

function projectionById(projections: ShadowObligationProjection[]): Map<string, ShadowObligationProjection> {
  return new Map(projections.map((entry) => [entry.projectionId, entry]));
}

function itemSourceMismatch(
  item: Record<string, unknown>,
  shadowRecords: Map<string, ProofOwnedShadowBindingRecord>,
  shadowResult: ProofOwnedShadowBindingResult,
  shadowAudit: ProofOwnedShadowBindingAuditResult,
  approvalResult: ProofOwnedBindingApprovalGateResult,
  candidateResult: ProofOwnedEvidenceBindingCandidateResult,
  feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape
): boolean {
  const record = shadowRecords.get(safeId(item.sourceShadowBindingRecordId, "source_record_invalid"));
  if (!record) return true;
  return (
    item.sourceApprovalDecisionItemId !== record.sourceApprovalDecisionItemId ||
    item.sourceCandidateId !== record.sourceCandidateId ||
    item.targetEvidenceId !== record.targetEvidenceId ||
    item.selectedReadItemId !== record.selectedReadItemId ||
    item.selectedReadHashStrategy !== record.selectedReadHashStrategy ||
    item.selectedReadHashValue !== record.selectedReadHashValue ||
    item.expectedAuthority !== record.expectedAuthority ||
    shadowResult.approvalGateResultId !== approvalResult.resultId ||
    shadowResult.candidateResultId !== candidateResult.resultId ||
    shadowResult.feedbackLoopResultId !== feedback.loopResultId ||
    shadowAudit.resultId !== shadowResult.resultId ||
    approvalResult.candidateResultId !== candidateResult.resultId ||
    approvalResult.feedbackLoopResultId !== feedback.loopResultId ||
    feedback.candidateResultId !== candidateResult.resultId
  );
}

function itemProjectionMismatch(item: Record<string, unknown>, projections: Map<string, ShadowObligationProjection>): boolean {
  if (item.projectionId === "missing_projection") return false;
  const projection = projections.get(safeId(item.projectionId, "projection_invalid"));
  if (!projection) return true;
  return item.targetEvidenceId !== projection.targetEvidenceId;
}

function itemObligationMismatch(item: Record<string, unknown>, projections: Map<string, ShadowObligationProjection>): boolean {
  if (item.projectionId === "missing_projection") return item.obligationId !== "unmapped_obligation";
  const projection = projections.get(safeId(item.projectionId, "projection_invalid"));
  if (!projection) return true;
  return item.obligationId !== projection.obligationId;
}

function failedAudit(policyData: unknown, resultData: unknown, notes: string[]): ShadowLedgerBindingAuditResult {
  let policyId = "policy_invalid";
  try {
    policyId = validateShadowLedgerBindingPolicy(policyData).policyId;
  } catch {
    policyId = "policy_invalid";
  }
  const resultShape = typeof resultData === "object" && resultData !== null && !Array.isArray(resultData) ? (resultData as Record<string, unknown>) : {};
  return validateShadowLedgerBindingAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
    status: "failed",
    resultId: safeId(resultShape.resultId, "result_invalid"),
    policyId,
    checkedShadowBindingRecordIds: [],
    checkedObligationProjectionIds: [],
    wouldSatisfyItemIds: [],
    wouldNotSatisfyItemIds: [],
    blockedItemIds: [],
    rejectedItemIds: [],
    failedItemIds: [],
    bucketMismatchIds: [],
    duplicateItemIds: [],
    sourceMismatchItemIds: [],
    projectionMismatchItemIds: [],
    obligationMismatchItemIds: [],
    invalidBoundaryFlagIds: [],
    rawContentCarrierIds: scanRawContentCarriers(resultData) || scanRawContentCarriers(policyData) ? ["shadow_ledger_binding_metadata"] : [],
    unsafeMetadataIds: ["shadow_ledger_binding_metadata"],
    notes: notes.map((entry) => safeId(entry.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 80), "audit_note_invalid")),
    shadowLedgerOnly: true,
    ledgerPreviewOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditShadowLedgerBinding(
  policyData: unknown,
  shadowLedgerBindingResultData: unknown,
  shadowBindingResultData: unknown,
  shadowBindingAuditData: unknown,
  approvalGateResultData: unknown,
  candidateResultData: unknown,
  feedbackLoopResultData: unknown,
  obligationProjectionsData: unknown
): ShadowLedgerBindingAuditResult {
  let policy: ShadowLedgerBindingPolicy;
  let shadowResult: ProofOwnedShadowBindingResult;
  let shadowAudit: ProofOwnedShadowBindingAuditResult;
  let approvalResult: ProofOwnedBindingApprovalGateResult;
  let candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  let feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape;
  let projections: ShadowObligationProjection[];
  let resultShape: Record<string, unknown>;
  try {
    policy = validateShadowLedgerBindingPolicy(policyData);
    shadowResult = validateProofOwnedShadowBindingResult(shadowBindingResultData);
    shadowAudit = validateProofOwnedShadowBindingAuditResult(shadowBindingAuditData);
    approvalResult = validateProofOwnedBindingApprovalGateResult(approvalGateResultData);
    candidateResult = validateProofOwnedEvidenceBindingCandidateResult(candidateResultData);
    feedback = validateProofOwnedBindingDryRunFeedbackLoopResultShape(feedbackLoopResultData);
    projections = validateProjectionArray(obligationProjectionsData);
    resultShape = requireObj(shadowLedgerBindingResultData, "ShadowLedgerBindingResult");
  } catch (error) {
    return failedAudit(policyData, shadowLedgerBindingResultData, [error instanceof Error ? error.message : "unknown_error"]);
  }

  const rawItems = rawItemsFrom(resultShape);
  const itemIds = rawItems.map((entry, index) => safeId(entry.shadowLedgerBindingItemId, `shadow_ledger_item_${index}`));
  const checkedRecordIds = rawItems.map((entry, index) => safeId(entry.sourceShadowBindingRecordId, `shadow_record_${index}`));
  const wouldSatisfyIds = rawItems.filter((entry) => entry.status === "would_satisfy").map((entry, index) => safeId(entry.shadowLedgerBindingItemId, `would_satisfy_${index}`));
  const wouldNotSatisfyIds = rawItems.filter((entry) => entry.status === "would_not_satisfy").map((entry, index) => safeId(entry.shadowLedgerBindingItemId, `would_not_satisfy_${index}`));
  const blockedIds = rawItems.filter((entry) => entry.status === "blocked").map((entry, index) => safeId(entry.shadowLedgerBindingItemId, `blocked_${index}`));
  const rejectedIds = rawItems.filter((entry) => entry.status === "rejected").map((entry, index) => safeId(entry.shadowLedgerBindingItemId, `rejected_${index}`));
  const failedIds = rawItems.filter((entry) => entry.status === "failed").map((entry, index) => safeId(entry.shadowLedgerBindingItemId, `failed_${index}`));
  const projectionIds = projections.map((entry) => entry.projectionId);
  const wouldSatisfyObligationIds = uniqueInOrder(rawItems.filter((entry) => entry.status === "would_satisfy").map((entry, index) => safeId(entry.obligationId, `would_satisfy_obligation_${index}`)));
  const satisfiedObligations = new Set(wouldSatisfyObligationIds);
  const wouldRemainUnsatisfiedObligationIds = uniqueInOrder([
    ...projections.map((entry) => entry.obligationId).filter((entry) => !satisfiedObligations.has(entry)),
    ...rawItems.filter((entry) => entry.status !== "would_satisfy").map((entry, index) => safeId(entry.obligationId, `unsatisfied_obligation_${index}`)).filter((entry) => !satisfiedObligations.has(entry))
  ]);
  const rawContentCarrierIds =
    scanRawContentCarriers(shadowLedgerBindingResultData) ||
    scanRawContentCarriers(policyData) ||
    scanRawContentCarriers(shadowBindingResultData) ||
    scanRawContentCarriers(shadowBindingAuditData) ||
    scanRawContentCarriers(approvalGateResultData) ||
    scanRawContentCarriers(candidateResultData) ||
    scanRawContentCarriers(feedbackLoopResultData) ||
    scanRawContentCarriers(obligationProjectionsData)
      ? ["shadow_ledger_binding_metadata"]
      : [];
  const bucketMismatchIds: string[] = [];
  try {
    if (!bucketMatches(requireCompactIdArray(resultShape.wouldSatisfyItemIds, "ShadowLedgerBindingResult.wouldSatisfyItemIds"), wouldSatisfyIds)) {
      bucketMismatchIds.push("would_satisfy_item_ids_mismatch");
    }
    if (!bucketMatches(requireCompactIdArray(resultShape.wouldNotSatisfyItemIds, "ShadowLedgerBindingResult.wouldNotSatisfyItemIds"), wouldNotSatisfyIds)) {
      bucketMismatchIds.push("would_not_satisfy_item_ids_mismatch");
    }
    if (!bucketMatches(requireCompactIdArray(resultShape.blockedItemIds, "ShadowLedgerBindingResult.blockedItemIds"), blockedIds)) bucketMismatchIds.push("blocked_item_ids_mismatch");
    if (!bucketMatches(requireCompactIdArray(resultShape.rejectedItemIds, "ShadowLedgerBindingResult.rejectedItemIds"), rejectedIds)) bucketMismatchIds.push("rejected_item_ids_mismatch");
    if (!bucketMatches(requireCompactIdArray(resultShape.failedItemIds, "ShadowLedgerBindingResult.failedItemIds"), failedIds)) bucketMismatchIds.push("failed_item_ids_mismatch");
    if (!bucketMatches(requireCompactIdArray(resultShape.checkedShadowBindingRecordIds, "ShadowLedgerBindingResult.checkedShadowBindingRecordIds"), checkedRecordIds)) {
      bucketMismatchIds.push("checked_shadow_binding_record_ids_mismatch");
    }
    if (!bucketMatches(requireCompactIdArray(resultShape.checkedObligationProjectionIds, "ShadowLedgerBindingResult.checkedObligationProjectionIds"), projectionIds)) {
      bucketMismatchIds.push("checked_obligation_projection_ids_mismatch");
    }
    if (!bucketMatches(requireCompactIdArray(resultShape.wouldSatisfyObligationIds, "ShadowLedgerBindingResult.wouldSatisfyObligationIds"), wouldSatisfyObligationIds)) {
      bucketMismatchIds.push("would_satisfy_obligation_ids_mismatch");
    }
    if (
      !bucketMatches(
        requireCompactIdArray(resultShape.wouldRemainUnsatisfiedObligationIds, "ShadowLedgerBindingResult.wouldRemainUnsatisfiedObligationIds"),
        wouldRemainUnsatisfiedObligationIds
      )
    ) {
      bucketMismatchIds.push("would_remain_unsatisfied_obligation_ids_mismatch");
    }
  } catch {
    bucketMismatchIds.push("item_bucket_invalid");
  }
  if (resultShape.shadowBindingResultId !== shadowResult.resultId) bucketMismatchIds.push("shadow_binding_result_id_mismatch");
  if (resultShape.shadowBindingAuditStatus !== shadowAudit.status) bucketMismatchIds.push("shadow_binding_audit_status_mismatch");
  if (resultShape.approvalGateResultId !== approvalResult.resultId) bucketMismatchIds.push("approval_gate_result_id_mismatch");
  if (resultShape.candidateResultId !== candidateResult.resultId) bucketMismatchIds.push("candidate_result_id_mismatch");
  if (resultShape.feedbackLoopResultId !== feedback.loopResultId) bucketMismatchIds.push("feedback_loop_result_id_mismatch");

  const shadowRecords = itemByShadowId(shadowResult);
  const projectionsById = projectionById(projections);
  const sourceMismatchItemIds = rawItems
    .filter((entry) => itemSourceMismatch(entry, shadowRecords, shadowResult, shadowAudit, approvalResult, candidateResult, feedback))
    .map((entry, index) => safeId(entry.shadowLedgerBindingItemId, `source_mismatch_${index}`));
  const projectionMismatchItemIds = rawItems
    .filter((entry) => itemProjectionMismatch(entry, projectionsById))
    .map((entry, index) => safeId(entry.shadowLedgerBindingItemId, `projection_mismatch_${index}`));
  const obligationMismatchItemIds = rawItems
    .filter((entry) => itemObligationMismatch(entry, projectionsById))
    .map((entry, index) => safeId(entry.shadowLedgerBindingItemId, `obligation_mismatch_${index}`));
  const invalidBoundaryFlagIds = [
    ...(resultShape.shadowLedgerOnly !== true ||
    resultShape.ledgerPreviewOnly !== true ||
    resultShape.canBindToProof !== false ||
    resultShape.canWriteLedger !== false ||
    resultShape.canCloseObligations !== false ||
    resultShape.finalProofBinding !== false ||
    resultShape.rawContentIncluded !== false ||
    resultShape.rawContentAllowed !== false ||
    resultShape.selectedReadHashIsProof !== false ||
    resultShape.shadowBindingIsProofEvidence !== false
      ? ["result_boundary_flags"]
      : []),
    ...rawItems
      .filter(
        (entry) =>
          entry.shadowLedgerOnly !== true ||
          entry.ledgerPreviewOnly !== true ||
          entry.canBindToProof !== false ||
          entry.canWriteLedger !== false ||
          entry.canCloseObligations !== false ||
          entry.finalProofBinding !== false ||
          entry.rawContentIncluded !== false ||
          entry.rawContentAllowed !== false ||
          entry.selectedReadHashIsProof !== false ||
          entry.shadowBindingIsProofEvidence !== false
      )
      .map((entry, index) => safeId(entry.shadowLedgerBindingItemId, `item_boundary_flags_${index}`))
  ];
  const notes: string[] = [];
  try {
    validateShadowLedgerBindingResult(shadowLedgerBindingResultData);
  } catch (error) {
    notes.push(error instanceof Error ? error.message.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 80) : "result_shape_invalid");
  }
  const unsafeMetadataIds = uniqueInOrder([
    ...scanUnsafeClaims(
      [policyData, shadowLedgerBindingResultData, shadowBindingResultData, shadowBindingAuditData, approvalGateResultData, candidateResultData, feedbackLoopResultData, obligationProjectionsData],
      "shadow_ledger_binding_metadata"
    ),
    ...(!metadataFlagsUnchanged(policyData) ||
    !metadataFlagsUnchanged(shadowLedgerBindingResultData) ||
    !metadataFlagsUnchanged(shadowBindingResultData) ||
    !metadataFlagsUnchanged(shadowBindingAuditData) ||
    !metadataFlagsUnchanged(approvalGateResultData) ||
    !metadataFlagsUnchanged(candidateResultData) ||
    !metadataFlagsUnchanged(feedbackLoopResultData)
      ? ["metadata_flags"]
      : []),
    ...sourceMismatchItemIds,
    ...projectionMismatchItemIds,
    ...obligationMismatchItemIds
  ]);
  const failed =
    bucketMismatchIds.length > 0 ||
    duplicateIds(itemIds).length > 0 ||
    sourceMismatchItemIds.length > 0 ||
    projectionMismatchItemIds.length > 0 ||
    obligationMismatchItemIds.length > 0 ||
    invalidBoundaryFlagIds.length > 0 ||
    rawContentCarrierIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    notes.length > 0;
  return validateShadowLedgerBindingAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_SHADOW_LEDGER_BINDING_INTEGRATION_VERSION,
    status: failed ? "failed" : "passed",
    resultId: safeId(resultShape.resultId, "result_invalid"),
    policyId: policy.policyId,
    checkedShadowBindingRecordIds: uniqueInOrder(checkedRecordIds),
    checkedObligationProjectionIds: uniqueInOrder(projectionIds),
    wouldSatisfyItemIds: uniqueInOrder(wouldSatisfyIds),
    wouldNotSatisfyItemIds: uniqueInOrder(wouldNotSatisfyIds),
    blockedItemIds: uniqueInOrder(blockedIds),
    rejectedItemIds: uniqueInOrder(rejectedIds),
    failedItemIds: uniqueInOrder(failedIds),
    bucketMismatchIds: uniqueInOrder(bucketMismatchIds),
    duplicateItemIds: uniqueInOrder(duplicateIds(itemIds)),
    sourceMismatchItemIds: uniqueInOrder(sourceMismatchItemIds),
    projectionMismatchItemIds: uniqueInOrder(projectionMismatchItemIds),
    obligationMismatchItemIds: uniqueInOrder(obligationMismatchItemIds),
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds),
    rawContentCarrierIds: uniqueInOrder(rawContentCarrierIds),
    unsafeMetadataIds,
    notes: notes.length > 0 ? uniqueInOrder(notes.map((entry) => safeId(entry, "audit_note_invalid"))) : ["compact_shadow_ledger_binding_metadata_only"],
    shadowLedgerOnly: true,
    ledgerPreviewOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
