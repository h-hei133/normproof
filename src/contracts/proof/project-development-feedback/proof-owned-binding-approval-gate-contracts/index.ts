import {
  type ProofOwnedEvidenceBindingCandidateAuthority,
  type ProofOwnedEvidenceBindingCandidateBlockedReason,
  type ProofOwnedEvidenceBindingCandidateDescriptor,
  type ProofOwnedEvidenceBindingCandidateHashStrategy,
  type ProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateResultStatus,
  type ProofOwnedEvidenceBindingCandidateStatus,
  validateProofOwnedEvidenceBindingCandidateResult
} from "../proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  type ProofOwnedBindingDryRunAuditResult,
  type ProofOwnedBindingDryRunAuditStatus,
  type ProofOwnedBindingDryRunFeedbackLoopResultShape,
  type ProofOwnedBindingDryRunFeedbackLoopStatus,
  type ProofOwnedBindingDryRunItem,
  type ProofOwnedBindingDryRunItemStatus,
  type ProofOwnedBindingDryRunResult,
  type ProofOwnedBindingDryRunResultStatus,
  validateProofOwnedBindingDryRunAuditResult,
  validateProofOwnedBindingDryRunFeedbackLoopResultShape,
  validateProofOwnedBindingDryRunResult
} from "../proof-owned-binding-dry-run-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION = "0.88" as const;
export const PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME = "ProjectDevelopmentProofOwnedBindingApprovalGate" as const;

const COMPACT_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "finalAnswer", "evidenceContent"]);
const FORBIDDEN_SENTINELS = ["RAW_COMMAND_OUTPUT_SENTINEL", "HOST_FINAL_ANSWER_SENTINEL", "RAW_FILE_BODY_SENTINEL"];
const READY_AUTHORITIES = new Set<ProofOwnedEvidenceBindingCandidateAuthority>(["A0", "A1"]);
const HUMAN_REVIEW_AUTHORITIES = new Set<ProofOwnedEvidenceBindingCandidateAuthority>(["A2", "A3", "A4"]);

export type ProofOwnedBindingApprovalDecision =
  | "approved_for_shadow_binding"
  | "rejected_for_binding"
  | "requires_human_review"
  | "requires_stronger_evidence"
  | "approval_failed";
export type ProofOwnedBindingApprovalGateResultStatus = "approved" | "partial" | "rejected" | "failed";
export type ProofOwnedBindingApprovalGateAuditStatus = "passed" | "failed";
export type ProofOwnedBindingApprovalDecisionCode =
  | "dry_run_accepted"
  | "dry_run_not_accepted"
  | "dry_run_audit_passed"
  | "dry_run_audit_failed"
  | "candidate_ready"
  | "candidate_not_ready"
  | "feedback_continue_allowed"
  | "feedback_requires_attention"
  | "hash_metadata_present"
  | "hash_metadata_missing"
  | "authority_allowed"
  | "authority_requires_human_review"
  | "authority_requires_stronger_evidence"
  | "source_target_links_clean"
  | "source_target_link_issue"
  | "policy_blocked"
  | "missing_or_oversized_selected_evidence"
  | "raw_content_absent"
  | "approval_boundary_safe"
  | "upstream_link_mismatch";

export type ProofOwnedBindingApprovalGatePolicy = {
  contract: typeof PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION;
  policyId: string;
  allowedAuthorities: ProofOwnedEvidenceBindingCandidateAuthority[];
  requireAcceptedDryRun: true;
  requirePassedDryRunAudit: true;
  requireFeedbackContinueAllowed: true;
  requireReadyCandidate: true;
  requireHashMetadata: true;
  requireCleanSourceTargetLinks: true;
  approvalGateOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedBindingApprovalDecisionItem = {
  decisionItemId: string;
  dryRunItemId: string;
  candidateId: string;
  dryRunResultId: string;
  candidateResultId: string;
  feedbackLoopResultId: string;
  sourceInventoryItemId: string;
  selectedReadItemId: string;
  selectedEvidenceRequestId: string;
  targetEvidenceId: string;
  expectedAuthority: ProofOwnedEvidenceBindingCandidateAuthority;
  candidateStatus: ProofOwnedEvidenceBindingCandidateStatus;
  candidateBlockedReason: ProofOwnedEvidenceBindingCandidateBlockedReason;
  feedbackStatus: ProofOwnedBindingDryRunFeedbackLoopStatus;
  dryRunStatus: ProofOwnedBindingDryRunItemStatus;
  selectedReadHashStrategy: ProofOwnedEvidenceBindingCandidateHashStrategy;
  selectedReadHashValue: string;
  decision: ProofOwnedBindingApprovalDecision;
  decisionCodes: ProofOwnedBindingApprovalDecisionCode[];
  authorityAllowed: boolean;
  hashMetadataPresent: boolean;
  sourceTargetLinksClean: boolean;
  feedbackAllowsApproval: boolean;
  dryRunAccepted: boolean;
  dryRunAuditPassed: boolean;
  upstreamLinksClean: boolean;
  approvalGateOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentAllowed: false;
};

export type ProofOwnedBindingApprovalGateResult = {
  contract: typeof PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION;
  resultId: string;
  policyId: string;
  dryRunResultId: string;
  dryRunResultStatus: ProofOwnedBindingDryRunResultStatus;
  dryRunAuditStatus: ProofOwnedBindingDryRunAuditStatus;
  candidateResultId: string;
  candidateResultStatus: ProofOwnedEvidenceBindingCandidateResultStatus;
  feedbackLoopResultId: string;
  feedbackLoopStatus: ProofOwnedBindingDryRunFeedbackLoopStatus;
  createdAt: string;
  status: ProofOwnedBindingApprovalGateResultStatus;
  items: ProofOwnedBindingApprovalDecisionItem[];
  approvedItemIds: string[];
  rejectedItemIds: string[];
  humanReviewItemIds: string[];
  strongerEvidenceItemIds: string[];
  failedItemIds: string[];
  checkedDryRunItemIds: string[];
  checkedCandidateIds: string[];
  targetEvidenceIds: string[];
  selectedReadItemIds: string[];
  approvalGateOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedBindingApprovalGateAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION;
  status: ProofOwnedBindingApprovalGateAuditStatus;
  resultId: string;
  policyId: string;
  checkedDecisionItemIds: string[];
  checkedDryRunItemIds: string[];
  checkedCandidateIds: string[];
  approvedItemIds: string[];
  rejectedItemIds: string[];
  humanReviewItemIds: string[];
  strongerEvidenceItemIds: string[];
  failedItemIds: string[];
  bucketMismatchIds: string[];
  duplicateDecisionItemIds: string[];
  invalidApprovedItemIds: string[];
  invalidBoundaryFlagIds: string[];
  rawContentCarrierIds: string[];
  unsafeMetadataIds: string[];
  notes: string[];
  approvalGateOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "allowedAuthorities",
  "requireAcceptedDryRun",
  "requirePassedDryRunAudit",
  "requireFeedbackContinueAllowed",
  "requireReadyCandidate",
  "requireHashMetadata",
  "requireCleanSourceTargetLinks",
  "approvalGateOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const ITEM_KEYS = new Set([
  "decisionItemId",
  "dryRunItemId",
  "candidateId",
  "dryRunResultId",
  "candidateResultId",
  "feedbackLoopResultId",
  "sourceInventoryItemId",
  "selectedReadItemId",
  "selectedEvidenceRequestId",
  "targetEvidenceId",
  "expectedAuthority",
  "candidateStatus",
  "candidateBlockedReason",
  "feedbackStatus",
  "dryRunStatus",
  "selectedReadHashStrategy",
  "selectedReadHashValue",
  "decision",
  "decisionCodes",
  "authorityAllowed",
  "hashMetadataPresent",
  "sourceTargetLinksClean",
  "feedbackAllowsApproval",
  "dryRunAccepted",
  "dryRunAuditPassed",
  "upstreamLinksClean",
  "approvalGateOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentAllowed"
]);
const RESULT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "policyId",
  "dryRunResultId",
  "dryRunResultStatus",
  "dryRunAuditStatus",
  "candidateResultId",
  "candidateResultStatus",
  "feedbackLoopResultId",
  "feedbackLoopStatus",
  "createdAt",
  "status",
  "items",
  "approvedItemIds",
  "rejectedItemIds",
  "humanReviewItemIds",
  "strongerEvidenceItemIds",
  "failedItemIds",
  "checkedDryRunItemIds",
  "checkedCandidateIds",
  "targetEvidenceIds",
  "selectedReadItemIds",
  "approvalGateOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "resultId",
  "policyId",
  "checkedDecisionItemIds",
  "checkedDryRunItemIds",
  "checkedCandidateIds",
  "approvedItemIds",
  "rejectedItemIds",
  "humanReviewItemIds",
  "strongerEvidenceItemIds",
  "failedItemIds",
  "bucketMismatchIds",
  "duplicateDecisionItemIds",
  "invalidApprovedItemIds",
  "invalidBoundaryFlagIds",
  "rawContentCarrierIds",
  "unsafeMetadataIds",
  "notes",
  "approvalGateOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const VALID_AUTHORITIES: ProofOwnedEvidenceBindingCandidateAuthority[] = ["A0", "A1", "A2", "A3", "A4"];
const VALID_CANDIDATE_STATUSES: ProofOwnedEvidenceBindingCandidateStatus[] = ["ready_for_binding_review", "waiting_for_evidence", "blocked_by_policy", "failed_metadata_check"];
const VALID_CANDIDATE_BLOCKED_REASONS: ProofOwnedEvidenceBindingCandidateBlockedReason[] = [
  "none",
  "upstream_waiting",
  "upstream_blocked",
  "upstream_failed",
  "source_handoff_not_ready",
  "selected_read_absent",
  "selected_read_missing",
  "selected_read_oversized",
  "selected_read_denied",
  "selected_read_kind_blocked",
  "selected_read_failed",
  "inventory_item_not_accepted",
  "authority_not_allowed",
  "policy_blocked",
  "hash_metadata_missing",
  "hash_mismatch",
  "source_link_mismatch",
  "target_evidence_id_mismatch",
  "duplicate_candidate_id",
  "duplicate_target_evidence_id",
  "unsafe_metadata",
  "raw_content_present",
  "unsafe_boundary_flags"
];
const VALID_HASH_STRATEGIES: ProofOwnedEvidenceBindingCandidateHashStrategy[] = ["none", "sha256"];
const VALID_FEEDBACK_STATUSES: ProofOwnedBindingDryRunFeedbackLoopStatus[] = ["continue_allowed", "repair_required", "blocked", "failed"];
const VALID_DRY_RUN_ITEM_STATUSES: ProofOwnedBindingDryRunItemStatus[] = [
  "accepted_for_dry_run",
  "rejected_by_policy",
  "rejected_by_authority",
  "rejected_by_hash",
  "rejected_by_source_link",
  "rejected_by_target_link",
  "rejected_by_missing_evidence",
  "rejected_by_unsafe_metadata"
];
const VALID_DRY_RUN_RESULT_STATUSES: ProofOwnedBindingDryRunResultStatus[] = ["accepted", "partial", "rejected", "failed"];
const VALID_DRY_RUN_AUDIT_STATUSES: ProofOwnedBindingDryRunAuditStatus[] = ["passed", "failed"];
const VALID_CANDIDATE_RESULT_STATUSES: ProofOwnedEvidenceBindingCandidateResultStatus[] = ["ready", "partial", "blocked", "failed"];
const VALID_DECISIONS: ProofOwnedBindingApprovalDecision[] = [
  "approved_for_shadow_binding",
  "rejected_for_binding",
  "requires_human_review",
  "requires_stronger_evidence",
  "approval_failed"
];
const VALID_RESULT_STATUSES: ProofOwnedBindingApprovalGateResultStatus[] = ["approved", "partial", "rejected", "failed"];
const VALID_AUDIT_STATUSES: ProofOwnedBindingApprovalGateAuditStatus[] = ["passed", "failed"];
const VALID_DECISION_CODES: ProofOwnedBindingApprovalDecisionCode[] = [
  "dry_run_accepted",
  "dry_run_not_accepted",
  "dry_run_audit_passed",
  "dry_run_audit_failed",
  "candidate_ready",
  "candidate_not_ready",
  "feedback_continue_allowed",
  "feedback_requires_attention",
  "hash_metadata_present",
  "hash_metadata_missing",
  "authority_allowed",
  "authority_requires_human_review",
  "authority_requires_stronger_evidence",
  "source_target_links_clean",
  "source_target_link_issue",
  "policy_blocked",
  "missing_or_oversized_selected_evidence",
  "raw_content_absent",
  "approval_boundary_safe",
  "upstream_link_mismatch"
];

function requireObj(value: unknown, context: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${context} must be object`);
  }
  rejectRawContentCarrierFields(value, context);
  rejectSentinels(value, context);
  return value as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, keys: Set<string>, context: string): void {
  for (const key of Object.keys(obj)) {
    if (!keys.has(key)) throw new Error(`${context} unknown field ${key}`);
  }
}

function rejectDuplicateIds(ids: string[], context: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${context} duplicate id ${id}`);
    seen.add(id);
  }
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

function requireCompactId(value: unknown, context: string): string {
  if (typeof value !== "string" || !COMPACT_IDENTIFIER.test(value)) {
    throw new Error(`${context} must be compact id`);
  }
  return value;
}

function safeId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
}

function requireCompactIdArray(value: unknown, context: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${context} must be array`);
  return value.map((entry, index) => requireCompactId(entry, `${context}[${index}]`));
}

function requireDecisionCodes(value: unknown, context: string): ProofOwnedBindingApprovalDecisionCode[] {
  if (!Array.isArray(value)) throw new Error(`${context} must be array`);
  return value.map((entry, index) => requireEnum<ProofOwnedBindingApprovalDecisionCode>(entry, VALID_DECISION_CODES, `${context}[${index}]`));
}

function requireStr(value: unknown, context: string): string {
  if (typeof value !== "string") throw new Error(`${context} must be string`);
  rejectSentinels(value, context);
  return value;
}

function requireIsoTimestamp(value: unknown, context: string): string {
  const text = requireStr(value, context);
  if (!ISO_TIMESTAMP_WITH_TZ.test(text)) throw new Error(`${context} must be ISO timestamp`);
  return text;
}

function requireBoolean(value: unknown, context: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${context} must be boolean`);
  return value;
}

function requireTrue(value: unknown, context: string): true {
  if (value !== true) throw new Error(`${context} must be true`);
  return true;
}

function requireFalse(value: unknown, context: string): false {
  if (value !== false) throw new Error(`${context} must be false`);
  return false;
}

function requireEnum<T extends string>(value: unknown, allowed: readonly T[], context: string): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new Error(`${context} must be one of ${allowed.join(",")}`);
  }
  return value as T;
}

function requireContract(value: unknown, context: string): typeof PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME {
  if (value !== PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME) throw new Error(`${context} must be ${PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME}`);
  return PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME;
}

function requireVersion(value: unknown, context: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION) {
    throw new Error(`${context} must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION;
}

function requireAllowedAuthorities(value: unknown, context: string): ProofOwnedEvidenceBindingCandidateAuthority[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${context} must be non-empty array`);
  const authorities = value.map((entry, index) => requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(entry, VALID_AUTHORITIES, `${context}[${index}]`));
  rejectDuplicateIds(authorities, context);
  if (authorities.some((entry) => !READY_AUTHORITIES.has(entry))) {
    throw new Error(`${context} may only include A0 or A1`);
  }
  return authorities;
}

function rejectRawContentCarrierFields(value: unknown, context: string): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectRawContentCarrierFields(entry, `${context}[${index}]`));
    return;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (RAW_CONTENT_CARRIER_KEYS.has(key)) {
      throw new Error(`${context} contains raw content carrier ${key}`);
    }
    rejectRawContentCarrierFields(child, `${context}.${key}`);
  }
}

function rejectSentinels(value: unknown, context: string): void {
  if (typeof value === "string") {
    if (FORBIDDEN_SENTINELS.some((sentinel) => value.includes(sentinel))) {
      throw new Error(`${context} contains forbidden sentinel`);
    }
    return;
  }
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectSentinels(entry, `${context}[${index}]`));
    return;
  }
  Object.values(value).forEach((entry) => rejectSentinels(entry, context));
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
    if (obj.rawContentAllowed === true) unsafe.add(`${label}_rawContentAllowed`);
    if ("approvalGateOnly" in obj && obj.approvalGateOnly !== true) unsafe.add(`${label}_approvalGateOnly`);
    Object.values(obj).forEach(scan);
  };
  values.forEach(scan);
  return [...unsafe];
}

function metadataFlagsUnchanged(value: unknown): boolean {
  return scanUnsafeClaims([value], "metadata").length === 0;
}

function bucketMatches(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((entry) => right.includes(entry));
}

function uniqueInOrder<T>(values: T[]): T[] {
  return [...new Set(values)];
}

function parseJsonText(text: string, context: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${context} invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function assertCompactEnvelope(obj: Record<string, unknown>, context: string): void {
  rejectRawContentCarrierFields(obj, context);
  rejectSentinels(obj, context);
}

export function validateProofOwnedBindingApprovalGatePolicy(data: unknown): ProofOwnedBindingApprovalGatePolicy {
  const obj = requireObj(data, "ProofOwnedBindingApprovalGatePolicy");
  assertCompactEnvelope(obj, "ProofOwnedBindingApprovalGatePolicy");
  rejectUnknown(obj, POLICY_KEYS, "ProofOwnedBindingApprovalGatePolicy");
  return {
    contract: requireContract(obj.contract, "ProofOwnedBindingApprovalGatePolicy.contract"),
    version: requireVersion(obj.version, "ProofOwnedBindingApprovalGatePolicy.version"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedBindingApprovalGatePolicy.policyId"),
    allowedAuthorities: requireAllowedAuthorities(obj.allowedAuthorities, "ProofOwnedBindingApprovalGatePolicy.allowedAuthorities"),
    requireAcceptedDryRun: requireTrue(obj.requireAcceptedDryRun, "ProofOwnedBindingApprovalGatePolicy.requireAcceptedDryRun"),
    requirePassedDryRunAudit: requireTrue(obj.requirePassedDryRunAudit, "ProofOwnedBindingApprovalGatePolicy.requirePassedDryRunAudit"),
    requireFeedbackContinueAllowed: requireTrue(obj.requireFeedbackContinueAllowed, "ProofOwnedBindingApprovalGatePolicy.requireFeedbackContinueAllowed"),
    requireReadyCandidate: requireTrue(obj.requireReadyCandidate, "ProofOwnedBindingApprovalGatePolicy.requireReadyCandidate"),
    requireHashMetadata: requireTrue(obj.requireHashMetadata, "ProofOwnedBindingApprovalGatePolicy.requireHashMetadata"),
    requireCleanSourceTargetLinks: requireTrue(obj.requireCleanSourceTargetLinks, "ProofOwnedBindingApprovalGatePolicy.requireCleanSourceTargetLinks"),
    approvalGateOnly: requireTrue(obj.approvalGateOnly, "ProofOwnedBindingApprovalGatePolicy.approvalGateOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedBindingApprovalGatePolicy.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedBindingApprovalGatePolicy.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedBindingApprovalGatePolicy.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedBindingApprovalGatePolicy.finalProofBinding"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedBindingApprovalGatePolicy.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedBindingApprovalGatePolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedBindingApprovalGatePolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedBindingApprovalGatePolicy.noRuntimeProofBehavior")
  };
}

export function validateProofOwnedBindingApprovalDecisionItem(data: unknown): ProofOwnedBindingApprovalDecisionItem {
  const obj = requireObj(data, "ProofOwnedBindingApprovalDecisionItem");
  assertCompactEnvelope(obj, "ProofOwnedBindingApprovalDecisionItem");
  rejectUnknown(obj, ITEM_KEYS, "ProofOwnedBindingApprovalDecisionItem");
  const item: ProofOwnedBindingApprovalDecisionItem = {
    decisionItemId: requireCompactId(obj.decisionItemId, "ProofOwnedBindingApprovalDecisionItem.decisionItemId"),
    dryRunItemId: requireCompactId(obj.dryRunItemId, "ProofOwnedBindingApprovalDecisionItem.dryRunItemId"),
    candidateId: requireCompactId(obj.candidateId, "ProofOwnedBindingApprovalDecisionItem.candidateId"),
    dryRunResultId: requireCompactId(obj.dryRunResultId, "ProofOwnedBindingApprovalDecisionItem.dryRunResultId"),
    candidateResultId: requireCompactId(obj.candidateResultId, "ProofOwnedBindingApprovalDecisionItem.candidateResultId"),
    feedbackLoopResultId: requireCompactId(obj.feedbackLoopResultId, "ProofOwnedBindingApprovalDecisionItem.feedbackLoopResultId"),
    sourceInventoryItemId: requireCompactId(obj.sourceInventoryItemId, "ProofOwnedBindingApprovalDecisionItem.sourceInventoryItemId"),
    selectedReadItemId: requireCompactId(obj.selectedReadItemId, "ProofOwnedBindingApprovalDecisionItem.selectedReadItemId"),
    selectedEvidenceRequestId: requireCompactId(obj.selectedEvidenceRequestId, "ProofOwnedBindingApprovalDecisionItem.selectedEvidenceRequestId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "ProofOwnedBindingApprovalDecisionItem.targetEvidenceId"),
    expectedAuthority: requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, "ProofOwnedBindingApprovalDecisionItem.expectedAuthority"),
    candidateStatus: requireEnum<ProofOwnedEvidenceBindingCandidateStatus>(obj.candidateStatus, VALID_CANDIDATE_STATUSES, "ProofOwnedBindingApprovalDecisionItem.candidateStatus"),
    candidateBlockedReason: requireEnum<ProofOwnedEvidenceBindingCandidateBlockedReason>(obj.candidateBlockedReason, VALID_CANDIDATE_BLOCKED_REASONS, "ProofOwnedBindingApprovalDecisionItem.candidateBlockedReason"),
    feedbackStatus: requireEnum<ProofOwnedBindingDryRunFeedbackLoopStatus>(obj.feedbackStatus, VALID_FEEDBACK_STATUSES, "ProofOwnedBindingApprovalDecisionItem.feedbackStatus"),
    dryRunStatus: requireEnum<ProofOwnedBindingDryRunItemStatus>(obj.dryRunStatus, VALID_DRY_RUN_ITEM_STATUSES, "ProofOwnedBindingApprovalDecisionItem.dryRunStatus"),
    selectedReadHashStrategy: requireEnum<ProofOwnedEvidenceBindingCandidateHashStrategy>(obj.selectedReadHashStrategy, VALID_HASH_STRATEGIES, "ProofOwnedBindingApprovalDecisionItem.selectedReadHashStrategy"),
    selectedReadHashValue: requireStr(obj.selectedReadHashValue, "ProofOwnedBindingApprovalDecisionItem.selectedReadHashValue"),
    decision: requireEnum<ProofOwnedBindingApprovalDecision>(obj.decision, VALID_DECISIONS, "ProofOwnedBindingApprovalDecisionItem.decision"),
    decisionCodes: requireDecisionCodes(obj.decisionCodes, "ProofOwnedBindingApprovalDecisionItem.decisionCodes"),
    authorityAllowed: requireBoolean(obj.authorityAllowed, "ProofOwnedBindingApprovalDecisionItem.authorityAllowed"),
    hashMetadataPresent: requireBoolean(obj.hashMetadataPresent, "ProofOwnedBindingApprovalDecisionItem.hashMetadataPresent"),
    sourceTargetLinksClean: requireBoolean(obj.sourceTargetLinksClean, "ProofOwnedBindingApprovalDecisionItem.sourceTargetLinksClean"),
    feedbackAllowsApproval: requireBoolean(obj.feedbackAllowsApproval, "ProofOwnedBindingApprovalDecisionItem.feedbackAllowsApproval"),
    dryRunAccepted: requireBoolean(obj.dryRunAccepted, "ProofOwnedBindingApprovalDecisionItem.dryRunAccepted"),
    dryRunAuditPassed: requireBoolean(obj.dryRunAuditPassed, "ProofOwnedBindingApprovalDecisionItem.dryRunAuditPassed"),
    upstreamLinksClean: requireBoolean(obj.upstreamLinksClean, "ProofOwnedBindingApprovalDecisionItem.upstreamLinksClean"),
    approvalGateOnly: requireTrue(obj.approvalGateOnly, "ProofOwnedBindingApprovalDecisionItem.approvalGateOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedBindingApprovalDecisionItem.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedBindingApprovalDecisionItem.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedBindingApprovalDecisionItem.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedBindingApprovalDecisionItem.finalProofBinding"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedBindingApprovalDecisionItem.rawContentAllowed")
  };
  if (
    item.decision === "approved_for_shadow_binding" &&
    (!item.dryRunAccepted ||
      !item.dryRunAuditPassed ||
      !item.authorityAllowed ||
      !item.hashMetadataPresent ||
      !item.sourceTargetLinksClean ||
      !item.feedbackAllowsApproval ||
      !item.upstreamLinksClean ||
      item.candidateStatus !== "ready_for_binding_review")
  ) {
    throw new Error("ProofOwnedBindingApprovalDecisionItem approved decision requires all approval gates");
  }
  return item;
}

export function validateProofOwnedBindingApprovalGateResult(data: unknown): ProofOwnedBindingApprovalGateResult {
  const obj = requireObj(data, "ProofOwnedBindingApprovalGateResult");
  assertCompactEnvelope(obj, "ProofOwnedBindingApprovalGateResult");
  rejectUnknown(obj, RESULT_KEYS, "ProofOwnedBindingApprovalGateResult");
  if (!Array.isArray(obj.items)) throw new Error("ProofOwnedBindingApprovalGateResult.items must be array");
  const items = obj.items.map((entry, index) => {
    try {
      return validateProofOwnedBindingApprovalDecisionItem(entry);
    } catch (error) {
      throw new Error(`ProofOwnedBindingApprovalGateResult.items[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  rejectDuplicateIds(items.map((entry) => entry.decisionItemId), "ProofOwnedBindingApprovalGateResult.items");
  const result: ProofOwnedBindingApprovalGateResult = {
    contract: requireContract(obj.contract, "ProofOwnedBindingApprovalGateResult.contract"),
    version: requireVersion(obj.version, "ProofOwnedBindingApprovalGateResult.version"),
    resultId: requireCompactId(obj.resultId, "ProofOwnedBindingApprovalGateResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedBindingApprovalGateResult.policyId"),
    dryRunResultId: requireCompactId(obj.dryRunResultId, "ProofOwnedBindingApprovalGateResult.dryRunResultId"),
    dryRunResultStatus: requireEnum<ProofOwnedBindingDryRunResultStatus>(obj.dryRunResultStatus, VALID_DRY_RUN_RESULT_STATUSES, "ProofOwnedBindingApprovalGateResult.dryRunResultStatus"),
    dryRunAuditStatus: requireEnum<ProofOwnedBindingDryRunAuditStatus>(obj.dryRunAuditStatus, VALID_DRY_RUN_AUDIT_STATUSES, "ProofOwnedBindingApprovalGateResult.dryRunAuditStatus"),
    candidateResultId: requireCompactId(obj.candidateResultId, "ProofOwnedBindingApprovalGateResult.candidateResultId"),
    candidateResultStatus: requireEnum<ProofOwnedEvidenceBindingCandidateResultStatus>(obj.candidateResultStatus, VALID_CANDIDATE_RESULT_STATUSES, "ProofOwnedBindingApprovalGateResult.candidateResultStatus"),
    feedbackLoopResultId: requireCompactId(obj.feedbackLoopResultId, "ProofOwnedBindingApprovalGateResult.feedbackLoopResultId"),
    feedbackLoopStatus: requireEnum<ProofOwnedBindingDryRunFeedbackLoopStatus>(obj.feedbackLoopStatus, VALID_FEEDBACK_STATUSES, "ProofOwnedBindingApprovalGateResult.feedbackLoopStatus"),
    createdAt: requireIsoTimestamp(obj.createdAt, "ProofOwnedBindingApprovalGateResult.createdAt"),
    status: requireEnum<ProofOwnedBindingApprovalGateResultStatus>(obj.status, VALID_RESULT_STATUSES, "ProofOwnedBindingApprovalGateResult.status"),
    items,
    approvedItemIds: requireCompactIdArray(obj.approvedItemIds, "ProofOwnedBindingApprovalGateResult.approvedItemIds"),
    rejectedItemIds: requireCompactIdArray(obj.rejectedItemIds, "ProofOwnedBindingApprovalGateResult.rejectedItemIds"),
    humanReviewItemIds: requireCompactIdArray(obj.humanReviewItemIds, "ProofOwnedBindingApprovalGateResult.humanReviewItemIds"),
    strongerEvidenceItemIds: requireCompactIdArray(obj.strongerEvidenceItemIds, "ProofOwnedBindingApprovalGateResult.strongerEvidenceItemIds"),
    failedItemIds: requireCompactIdArray(obj.failedItemIds, "ProofOwnedBindingApprovalGateResult.failedItemIds"),
    checkedDryRunItemIds: requireCompactIdArray(obj.checkedDryRunItemIds, "ProofOwnedBindingApprovalGateResult.checkedDryRunItemIds"),
    checkedCandidateIds: requireCompactIdArray(obj.checkedCandidateIds, "ProofOwnedBindingApprovalGateResult.checkedCandidateIds"),
    targetEvidenceIds: requireCompactIdArray(obj.targetEvidenceIds, "ProofOwnedBindingApprovalGateResult.targetEvidenceIds"),
    selectedReadItemIds: requireCompactIdArray(obj.selectedReadItemIds, "ProofOwnedBindingApprovalGateResult.selectedReadItemIds"),
    approvalGateOnly: requireTrue(obj.approvalGateOnly, "ProofOwnedBindingApprovalGateResult.approvalGateOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedBindingApprovalGateResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedBindingApprovalGateResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedBindingApprovalGateResult.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedBindingApprovalGateResult.finalProofBinding"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedBindingApprovalGateResult.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedBindingApprovalGateResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedBindingApprovalGateResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedBindingApprovalGateResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds(
    [...result.approvedItemIds, ...result.rejectedItemIds, ...result.humanReviewItemIds, ...result.strongerEvidenceItemIds, ...result.failedItemIds],
    "ProofOwnedBindingApprovalGateResult decision ids"
  );
  if (!bucketMatches(result.approvedItemIds, items.filter((entry) => entry.decision === "approved_for_shadow_binding").map((entry) => entry.decisionItemId))) {
    throw new Error("ProofOwnedBindingApprovalGateResult.approvedItemIds mismatch");
  }
  if (!bucketMatches(result.rejectedItemIds, items.filter((entry) => entry.decision === "rejected_for_binding").map((entry) => entry.decisionItemId))) {
    throw new Error("ProofOwnedBindingApprovalGateResult.rejectedItemIds mismatch");
  }
  if (!bucketMatches(result.humanReviewItemIds, items.filter((entry) => entry.decision === "requires_human_review").map((entry) => entry.decisionItemId))) {
    throw new Error("ProofOwnedBindingApprovalGateResult.humanReviewItemIds mismatch");
  }
  if (!bucketMatches(result.strongerEvidenceItemIds, items.filter((entry) => entry.decision === "requires_stronger_evidence").map((entry) => entry.decisionItemId))) {
    throw new Error("ProofOwnedBindingApprovalGateResult.strongerEvidenceItemIds mismatch");
  }
  if (!bucketMatches(result.failedItemIds, items.filter((entry) => entry.decision === "approval_failed").map((entry) => entry.decisionItemId))) {
    throw new Error("ProofOwnedBindingApprovalGateResult.failedItemIds mismatch");
  }
  if (!bucketMatches(result.checkedDryRunItemIds, items.map((entry) => entry.dryRunItemId))) throw new Error("ProofOwnedBindingApprovalGateResult.checkedDryRunItemIds mismatch");
  if (!bucketMatches(result.checkedCandidateIds, items.map((entry) => entry.candidateId))) throw new Error("ProofOwnedBindingApprovalGateResult.checkedCandidateIds mismatch");
  if (!bucketMatches(result.targetEvidenceIds, items.map((entry) => entry.targetEvidenceId))) throw new Error("ProofOwnedBindingApprovalGateResult.targetEvidenceIds mismatch");
  if (!bucketMatches(result.selectedReadItemIds, items.map((entry) => entry.selectedReadItemId))) throw new Error("ProofOwnedBindingApprovalGateResult.selectedReadItemIds mismatch");
  const expectedStatus = resultStatusFor(items);
  if (result.status !== expectedStatus) throw new Error("ProofOwnedBindingApprovalGateResult.status mismatch");
  return result;
}

export function validateProofOwnedBindingApprovalGateAuditResult(data: unknown): ProofOwnedBindingApprovalGateAuditResult {
  const obj = requireObj(data, "ProofOwnedBindingApprovalGateAuditResult");
  assertCompactEnvelope(obj, "ProofOwnedBindingApprovalGateAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "ProofOwnedBindingApprovalGateAuditResult");
  return {
    auditVersion: requireVersion(obj.auditVersion, "ProofOwnedBindingApprovalGateAuditResult.auditVersion"),
    status: requireEnum<ProofOwnedBindingApprovalGateAuditStatus>(obj.status, VALID_AUDIT_STATUSES, "ProofOwnedBindingApprovalGateAuditResult.status"),
    resultId: requireCompactId(obj.resultId, "ProofOwnedBindingApprovalGateAuditResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedBindingApprovalGateAuditResult.policyId"),
    checkedDecisionItemIds: requireCompactIdArray(obj.checkedDecisionItemIds, "ProofOwnedBindingApprovalGateAuditResult.checkedDecisionItemIds"),
    checkedDryRunItemIds: requireCompactIdArray(obj.checkedDryRunItemIds, "ProofOwnedBindingApprovalGateAuditResult.checkedDryRunItemIds"),
    checkedCandidateIds: requireCompactIdArray(obj.checkedCandidateIds, "ProofOwnedBindingApprovalGateAuditResult.checkedCandidateIds"),
    approvedItemIds: requireCompactIdArray(obj.approvedItemIds, "ProofOwnedBindingApprovalGateAuditResult.approvedItemIds"),
    rejectedItemIds: requireCompactIdArray(obj.rejectedItemIds, "ProofOwnedBindingApprovalGateAuditResult.rejectedItemIds"),
    humanReviewItemIds: requireCompactIdArray(obj.humanReviewItemIds, "ProofOwnedBindingApprovalGateAuditResult.humanReviewItemIds"),
    strongerEvidenceItemIds: requireCompactIdArray(obj.strongerEvidenceItemIds, "ProofOwnedBindingApprovalGateAuditResult.strongerEvidenceItemIds"),
    failedItemIds: requireCompactIdArray(obj.failedItemIds, "ProofOwnedBindingApprovalGateAuditResult.failedItemIds"),
    bucketMismatchIds: requireCompactIdArray(obj.bucketMismatchIds, "ProofOwnedBindingApprovalGateAuditResult.bucketMismatchIds"),
    duplicateDecisionItemIds: requireCompactIdArray(obj.duplicateDecisionItemIds, "ProofOwnedBindingApprovalGateAuditResult.duplicateDecisionItemIds"),
    invalidApprovedItemIds: requireCompactIdArray(obj.invalidApprovedItemIds, "ProofOwnedBindingApprovalGateAuditResult.invalidApprovedItemIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "ProofOwnedBindingApprovalGateAuditResult.invalidBoundaryFlagIds"),
    rawContentCarrierIds: requireCompactIdArray(obj.rawContentCarrierIds, "ProofOwnedBindingApprovalGateAuditResult.rawContentCarrierIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "ProofOwnedBindingApprovalGateAuditResult.unsafeMetadataIds"),
    notes: requireCompactIdArray(obj.notes, "ProofOwnedBindingApprovalGateAuditResult.notes"),
    approvalGateOnly: requireTrue(obj.approvalGateOnly, "ProofOwnedBindingApprovalGateAuditResult.approvalGateOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedBindingApprovalGateAuditResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedBindingApprovalGateAuditResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedBindingApprovalGateAuditResult.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedBindingApprovalGateAuditResult.finalProofBinding"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedBindingApprovalGateAuditResult.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedBindingApprovalGateAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedBindingApprovalGateAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedBindingApprovalGateAuditResult.noRuntimeProofBehavior")
  };
}

export function parseProofOwnedBindingApprovalGatePolicyText(text: string): ProofOwnedBindingApprovalGatePolicy {
  return validateProofOwnedBindingApprovalGatePolicy(parseJsonText(text, "ProofOwnedBindingApprovalGatePolicy"));
}

export function parseProofOwnedBindingApprovalDecisionItemText(text: string): ProofOwnedBindingApprovalDecisionItem {
  return validateProofOwnedBindingApprovalDecisionItem(parseJsonText(text, "ProofOwnedBindingApprovalDecisionItem"));
}

export function parseProofOwnedBindingApprovalGateResultText(text: string): ProofOwnedBindingApprovalGateResult {
  return validateProofOwnedBindingApprovalGateResult(parseJsonText(text, "ProofOwnedBindingApprovalGateResult"));
}

export function parseProofOwnedBindingApprovalGateAuditResultText(text: string): ProofOwnedBindingApprovalGateAuditResult {
  return validateProofOwnedBindingApprovalGateAuditResult(parseJsonText(text, "ProofOwnedBindingApprovalGateAuditResult"));
}

function candidateById(candidateResult: ProofOwnedEvidenceBindingCandidateResult): Map<string, ProofOwnedEvidenceBindingCandidateDescriptor> {
  return new Map(candidateResult.candidates.map((entry) => [entry.candidateId, entry]));
}

function missingOrOversized(reason: ProofOwnedEvidenceBindingCandidateBlockedReason): boolean {
  return reason === "selected_read_absent" || reason === "selected_read_missing" || reason === "selected_read_oversized";
}

function sourceOrTargetIssue(reason: ProofOwnedEvidenceBindingCandidateBlockedReason, dryRunStatus: ProofOwnedBindingDryRunItemStatus): boolean {
  return (
    reason === "source_link_mismatch" ||
    reason === "target_evidence_id_mismatch" ||
    dryRunStatus === "rejected_by_source_link" ||
    dryRunStatus === "rejected_by_target_link"
  );
}

function policyBlocked(reason: ProofOwnedEvidenceBindingCandidateBlockedReason, dryRunStatus: ProofOwnedBindingDryRunItemStatus): boolean {
  return reason === "policy_blocked" || dryRunStatus === "rejected_by_policy";
}

function decisionFor(
  dryRun: ProofOwnedBindingDryRunResult,
  dryRunAudit: ProofOwnedBindingDryRunAuditResult,
  feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape,
  item: ProofOwnedBindingDryRunItem,
  authorityAllowed: boolean,
  hashMetadataPresent: boolean,
  sourceTargetLinksClean: boolean,
  feedbackAllowsApproval: boolean,
  dryRunAccepted: boolean,
  upstreamLinksClean: boolean
): ProofOwnedBindingApprovalDecision {
  if (dryRunAudit.status !== "passed" || !upstreamLinksClean || item.dryRunStatus === "rejected_by_unsafe_metadata" || feedback.status === "failed") return "approval_failed";
  if (HUMAN_REVIEW_AUTHORITIES.has(item.expectedAuthority) || dryRun.status === "partial" || feedback.status === "repair_required") return "requires_human_review";
  if (sourceOrTargetIssue(item.candidateBlockedReason, item.dryRunStatus) || policyBlocked(item.candidateBlockedReason, item.dryRunStatus) || feedback.status === "blocked") {
    return "rejected_for_binding";
  }
  if (missingOrOversized(item.candidateBlockedReason) || item.dryRunStatus === "rejected_by_hash" || !hashMetadataPresent || (!authorityAllowed && READY_AUTHORITIES.has(item.expectedAuthority))) {
    return "requires_stronger_evidence";
  }
  if (!dryRunAccepted) return "rejected_for_binding";
  if (
    item.candidateStatus === "ready_for_binding_review" &&
    authorityAllowed &&
    hashMetadataPresent &&
    sourceTargetLinksClean &&
    feedbackAllowsApproval &&
    dryRunAccepted
  ) {
    return "approved_for_shadow_binding";
  }
  return "requires_human_review";
}

function codesFor(item: ProofOwnedBindingDryRunItem, decision: ProofOwnedBindingApprovalDecision, dryRunAuditPassed: boolean, feedbackAllowsApproval: boolean, upstreamLinksClean: boolean): ProofOwnedBindingApprovalDecisionCode[] {
  const codes: ProofOwnedBindingApprovalDecisionCode[] = [
    item.dryRunStatus === "accepted_for_dry_run" ? "dry_run_accepted" : "dry_run_not_accepted",
    dryRunAuditPassed ? "dry_run_audit_passed" : "dry_run_audit_failed",
    item.candidateStatus === "ready_for_binding_review" ? "candidate_ready" : "candidate_not_ready",
    feedbackAllowsApproval ? "feedback_continue_allowed" : "feedback_requires_attention",
    item.hashMetadataPresent ? "hash_metadata_present" : "hash_metadata_missing",
    READY_AUTHORITIES.has(item.expectedAuthority) ? "authority_allowed" : "authority_requires_human_review",
    item.sourceTargetLinksClean ? "source_target_links_clean" : "source_target_link_issue",
    "raw_content_absent",
    "approval_boundary_safe"
  ];
  if (!upstreamLinksClean) codes.push("upstream_link_mismatch");
  if (policyBlocked(item.candidateBlockedReason, item.dryRunStatus)) codes.push("policy_blocked");
  if (missingOrOversized(item.candidateBlockedReason)) codes.push("missing_or_oversized_selected_evidence");
  if (decision === "requires_stronger_evidence" && !codes.includes("authority_requires_human_review") && !READY_AUTHORITIES.has(item.expectedAuthority)) {
    codes.push("authority_requires_stronger_evidence");
  }
  return uniqueInOrder(codes);
}

function buildDecisionItem(
  policy: ProofOwnedBindingApprovalGatePolicy,
  dryRun: ProofOwnedBindingDryRunResult,
  dryRunAudit: ProofOwnedBindingDryRunAuditResult,
  candidateResult: ProofOwnedEvidenceBindingCandidateResult,
  feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape,
  item: ProofOwnedBindingDryRunItem,
  candidates: Map<string, ProofOwnedEvidenceBindingCandidateDescriptor>
): ProofOwnedBindingApprovalDecisionItem {
  const candidate = candidates.get(item.candidateId);
  const authorityAllowed = policy.allowedAuthorities.includes(item.expectedAuthority) && READY_AUTHORITIES.has(item.expectedAuthority);
  const hashMetadataPresent = item.hashMetadataPresent && item.selectedReadHashStrategy !== "none" && item.selectedReadHashValue.length > 0;
  const upstreamLinksClean =
    !!candidate &&
    dryRun.candidateResultId === candidateResult.resultId &&
    dryRun.feedbackLoopResultId === feedback.loopResultId &&
    feedback.candidateResultId === candidateResult.resultId &&
    item.candidateResultId === candidateResult.resultId &&
    item.feedbackLoopResultId === feedback.loopResultId &&
    candidateResult.targetEvidenceIds.includes(item.targetEvidenceId) &&
    candidateResult.selectedReadItemIds.includes(item.selectedReadItemId);
  const sourceTargetLinksClean = item.sourceTargetLinksClean && !sourceOrTargetIssue(item.candidateBlockedReason, item.dryRunStatus);
  const feedbackAllowsApproval = feedback.status === "continue_allowed" && feedback.continueAllowed && item.feedbackStatus === "continue_allowed";
  const dryRunAccepted = item.dryRunStatus === "accepted_for_dry_run" && dryRun.acceptedItemIds.includes(item.dryRunItemId);
  const dryRunAuditPassed = dryRunAudit.status === "passed" && dryRunAudit.resultId === dryRun.resultId;
  const decision = decisionFor(dryRun, dryRunAudit, feedback, item, authorityAllowed, hashMetadataPresent, sourceTargetLinksClean, feedbackAllowsApproval, dryRunAccepted, upstreamLinksClean);
  return validateProofOwnedBindingApprovalDecisionItem({
    decisionItemId: `${item.candidateId}_approval_gate`,
    dryRunItemId: item.dryRunItemId,
    candidateId: item.candidateId,
    dryRunResultId: dryRun.resultId,
    candidateResultId: candidateResult.resultId,
    feedbackLoopResultId: feedback.loopResultId,
    sourceInventoryItemId: item.sourceInventoryItemId,
    selectedReadItemId: item.selectedReadItemId,
    selectedEvidenceRequestId: item.selectedEvidenceRequestId,
    targetEvidenceId: item.targetEvidenceId,
    expectedAuthority: item.expectedAuthority,
    candidateStatus: item.candidateStatus,
    candidateBlockedReason: item.candidateBlockedReason,
    feedbackStatus: feedback.status,
    dryRunStatus: item.dryRunStatus,
    selectedReadHashStrategy: item.selectedReadHashStrategy,
    selectedReadHashValue: item.selectedReadHashValue,
    decision,
    decisionCodes: codesFor(item, decision, dryRunAuditPassed, feedbackAllowsApproval, upstreamLinksClean),
    authorityAllowed,
    hashMetadataPresent,
    sourceTargetLinksClean,
    feedbackAllowsApproval,
    dryRunAccepted,
    dryRunAuditPassed,
    upstreamLinksClean,
    approvalGateOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false
  });
}

function resultStatusFor(items: ProofOwnedBindingApprovalDecisionItem[]): ProofOwnedBindingApprovalGateResultStatus {
  if (items.some((entry) => entry.decision === "approval_failed")) return "failed";
  if (items.length > 0 && items.every((entry) => entry.decision === "approved_for_shadow_binding")) return "approved";
  if (items.length > 0 && items.every((entry) => entry.decision === "rejected_for_binding")) return "rejected";
  return "partial";
}

export function buildProofOwnedBindingApprovalGateResult(
  policyData: unknown,
  dryRunResultData: unknown,
  dryRunAuditData: unknown,
  candidateResultData: unknown,
  feedbackLoopResultData: unknown,
  createdAtData: unknown
): ProofOwnedBindingApprovalGateResult {
  const policy = validateProofOwnedBindingApprovalGatePolicy(policyData);
  const dryRun = validateProofOwnedBindingDryRunResult(dryRunResultData);
  const dryRunAudit = validateProofOwnedBindingDryRunAuditResult(dryRunAuditData);
  const candidateResult = validateProofOwnedEvidenceBindingCandidateResult(candidateResultData);
  const feedback = validateProofOwnedBindingDryRunFeedbackLoopResultShape(feedbackLoopResultData);
  const createdAt = requireIsoTimestamp(createdAtData, "ProofOwnedBindingApprovalGateResult.createdAt");
  const candidates = candidateById(candidateResult);
  const items = dryRun.items.map((entry) => buildDecisionItem(policy, dryRun, dryRunAudit, candidateResult, feedback, entry, candidates));
  return validateProofOwnedBindingApprovalGateResult({
    contract: PROOF_OWNED_BINDING_APPROVAL_GATE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION,
    resultId: `${dryRun.resultId}_approval_gate`,
    policyId: policy.policyId,
    dryRunResultId: dryRun.resultId,
    dryRunResultStatus: dryRun.status,
    dryRunAuditStatus: dryRunAudit.status,
    candidateResultId: candidateResult.resultId,
    candidateResultStatus: candidateResult.status,
    feedbackLoopResultId: feedback.loopResultId,
    feedbackLoopStatus: feedback.status,
    createdAt,
    status: resultStatusFor(items),
    items,
    approvedItemIds: items.filter((entry) => entry.decision === "approved_for_shadow_binding").map((entry) => entry.decisionItemId),
    rejectedItemIds: items.filter((entry) => entry.decision === "rejected_for_binding").map((entry) => entry.decisionItemId),
    humanReviewItemIds: items.filter((entry) => entry.decision === "requires_human_review").map((entry) => entry.decisionItemId),
    strongerEvidenceItemIds: items.filter((entry) => entry.decision === "requires_stronger_evidence").map((entry) => entry.decisionItemId),
    failedItemIds: items.filter((entry) => entry.decision === "approval_failed").map((entry) => entry.decisionItemId),
    checkedDryRunItemIds: items.map((entry) => entry.dryRunItemId),
    checkedCandidateIds: items.map((entry) => entry.candidateId),
    targetEvidenceIds: items.map((entry) => entry.targetEvidenceId),
    selectedReadItemIds: items.map((entry) => entry.selectedReadItemId),
    approvalGateOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function rawItemsFrom(data: Record<string, unknown>): Record<string, unknown>[] {
  return Array.isArray(data.items) ? data.items.filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === "object" && !Array.isArray(entry)) : [];
}

function failedAudit(policyData: unknown, resultData: unknown, notes: string[]): ProofOwnedBindingApprovalGateAuditResult {
  const resultShape = resultData && typeof resultData === "object" && !Array.isArray(resultData) ? (resultData as Record<string, unknown>) : {};
  const policyShape = policyData && typeof policyData === "object" && !Array.isArray(policyData) ? (policyData as Record<string, unknown>) : {};
  return validateProofOwnedBindingApprovalGateAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION,
    status: "failed",
    resultId: safeId(resultShape.resultId, "result_invalid"),
    policyId: safeId(policyShape.policyId, "policy_invalid"),
    checkedDecisionItemIds: [],
    checkedDryRunItemIds: [],
    checkedCandidateIds: [],
    approvedItemIds: [],
    rejectedItemIds: [],
    humanReviewItemIds: [],
    strongerEvidenceItemIds: [],
    failedItemIds: [],
    bucketMismatchIds: [],
    duplicateDecisionItemIds: [],
    invalidApprovedItemIds: [],
    invalidBoundaryFlagIds: [],
    rawContentCarrierIds: scanRawContentCarriers(resultData) || scanRawContentCarriers(policyData) ? ["approval_gate_metadata"] : [],
    unsafeMetadataIds: uniqueInOrder(scanUnsafeClaims([policyData, resultData], "approval_gate_metadata")),
    notes: notes.length > 0 ? uniqueInOrder(notes.map((entry) => safeId(entry.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 80), "audit_note_invalid"))) : ["audit_input_invalid"],
    approvalGateOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditProofOwnedBindingApprovalGate(
  policyData: unknown,
  approvalResultData: unknown,
  dryRunResultData: unknown,
  dryRunAuditData: unknown,
  candidateResultData: unknown,
  feedbackLoopResultData: unknown
): ProofOwnedBindingApprovalGateAuditResult {
  let policy: ProofOwnedBindingApprovalGatePolicy;
  let dryRun: ProofOwnedBindingDryRunResult;
  let dryRunAudit: ProofOwnedBindingDryRunAuditResult;
  let candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  let feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape;
  let resultShape: Record<string, unknown>;
  try {
    policy = validateProofOwnedBindingApprovalGatePolicy(policyData);
    dryRun = validateProofOwnedBindingDryRunResult(dryRunResultData);
    dryRunAudit = validateProofOwnedBindingDryRunAuditResult(dryRunAuditData);
    candidateResult = validateProofOwnedEvidenceBindingCandidateResult(candidateResultData);
    feedback = validateProofOwnedBindingDryRunFeedbackLoopResultShape(feedbackLoopResultData);
    resultShape = requireObj(approvalResultData, "ProofOwnedBindingApprovalGateResult");
  } catch (error) {
    return failedAudit(policyData, approvalResultData, [error instanceof Error ? error.message : "unknown_error"]);
  }

  const rawItems = rawItemsFrom(resultShape);
  const decisionItemIds = rawItems.map((entry, index) => safeId(entry.decisionItemId, `decision_item_${index}`));
  const dryRunItemIds = rawItems.map((entry, index) => safeId(entry.dryRunItemId, `dry_run_item_${index}`));
  const candidateIds = rawItems.map((entry, index) => safeId(entry.candidateId, `candidate_${index}`));
  const approvedIds = rawItems.filter((entry) => entry.decision === "approved_for_shadow_binding").map((entry, index) => safeId(entry.decisionItemId, `approved_item_${index}`));
  const rejectedIds = rawItems.filter((entry) => entry.decision === "rejected_for_binding").map((entry, index) => safeId(entry.decisionItemId, `rejected_item_${index}`));
  const humanReviewIds = rawItems.filter((entry) => entry.decision === "requires_human_review").map((entry, index) => safeId(entry.decisionItemId, `human_review_item_${index}`));
  const strongerEvidenceIds = rawItems.filter((entry) => entry.decision === "requires_stronger_evidence").map((entry, index) => safeId(entry.decisionItemId, `stronger_evidence_item_${index}`));
  const failedIds = rawItems.filter((entry) => entry.decision === "approval_failed").map((entry, index) => safeId(entry.decisionItemId, `failed_item_${index}`));
  const rawContentCarrierIds =
    scanRawContentCarriers(approvalResultData) ||
    scanRawContentCarriers(policyData) ||
    scanRawContentCarriers(dryRunResultData) ||
    scanRawContentCarriers(dryRunAuditData) ||
    scanRawContentCarriers(candidateResultData) ||
    scanRawContentCarriers(feedbackLoopResultData)
      ? ["approval_gate_metadata"]
      : [];
  const bucketMismatchIds: string[] = [];
  try {
    const resultApprovedIds = requireCompactIdArray(resultShape.approvedItemIds, "ProofOwnedBindingApprovalGateResult.approvedItemIds");
    const resultRejectedIds = requireCompactIdArray(resultShape.rejectedItemIds, "ProofOwnedBindingApprovalGateResult.rejectedItemIds");
    const resultHumanReviewIds = requireCompactIdArray(resultShape.humanReviewItemIds, "ProofOwnedBindingApprovalGateResult.humanReviewItemIds");
    const resultStrongerEvidenceIds = requireCompactIdArray(resultShape.strongerEvidenceItemIds, "ProofOwnedBindingApprovalGateResult.strongerEvidenceItemIds");
    const resultFailedIds = requireCompactIdArray(resultShape.failedItemIds, "ProofOwnedBindingApprovalGateResult.failedItemIds");
    if (!bucketMatches(resultApprovedIds, approvedIds)) bucketMismatchIds.push("approved_item_ids_mismatch");
    if (!bucketMatches(resultRejectedIds, rejectedIds)) bucketMismatchIds.push("rejected_item_ids_mismatch");
    if (!bucketMatches(resultHumanReviewIds, humanReviewIds)) bucketMismatchIds.push("human_review_item_ids_mismatch");
    if (!bucketMatches(resultStrongerEvidenceIds, strongerEvidenceIds)) bucketMismatchIds.push("stronger_evidence_item_ids_mismatch");
    if (!bucketMatches(resultFailedIds, failedIds)) bucketMismatchIds.push("failed_item_ids_mismatch");
  } catch {
    bucketMismatchIds.push("decision_bucket_invalid");
  }

  const duplicateDecisionItemIds = duplicateIds(decisionItemIds);
  const invalidApprovedItemIds = rawItems
    .filter((entry) => {
      if (entry.decision !== "approved_for_shadow_binding") return false;
      return (
        entry.dryRunAccepted !== true ||
        entry.dryRunAuditPassed !== true ||
        entry.authorityAllowed !== true ||
        entry.hashMetadataPresent !== true ||
        entry.sourceTargetLinksClean !== true ||
        entry.feedbackAllowsApproval !== true ||
        entry.upstreamLinksClean !== true ||
        entry.candidateStatus !== "ready_for_binding_review"
      );
    })
    .map((entry, index) => safeId(entry.decisionItemId, `invalid_approved_item_${index}`));
  const invalidBoundaryFlagIds = [
    ...(resultShape.approvalGateOnly !== true ||
    resultShape.canBindToProof !== false ||
    resultShape.canWriteLedger !== false ||
    resultShape.canCloseObligations !== false ||
    resultShape.finalProofBinding !== false ||
    resultShape.rawContentAllowed !== false
      ? ["result_boundary_flags"]
      : []),
    ...rawItems
      .filter(
        (entry) =>
          entry.approvalGateOnly !== true ||
          entry.canBindToProof !== false ||
          entry.canWriteLedger !== false ||
          entry.canCloseObligations !== false ||
          entry.finalProofBinding !== false ||
          entry.rawContentAllowed !== false
      )
      .map((entry, index) => safeId(entry.decisionItemId, `item_boundary_flags_${index}`))
  ];
  const notes: string[] = [];
  try {
    validateProofOwnedBindingApprovalGateResult(approvalResultData);
  } catch (error) {
    notes.push(error instanceof Error ? error.message.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 80) : "result_shape_invalid");
  }
  if (resultShape.dryRunResultId !== dryRun.resultId) bucketMismatchIds.push("dry_run_result_id_mismatch");
  if (resultShape.candidateResultId !== candidateResult.resultId) bucketMismatchIds.push("candidate_result_id_mismatch");
  if (resultShape.feedbackLoopResultId !== feedback.loopResultId) bucketMismatchIds.push("feedback_loop_result_id_mismatch");
  if (dryRunAudit.resultId !== dryRun.resultId) bucketMismatchIds.push("dry_run_audit_result_id_mismatch");
  if (dryRun.candidateResultId !== candidateResult.resultId) bucketMismatchIds.push("dry_run_candidate_result_id_mismatch");
  if (dryRun.feedbackLoopResultId !== feedback.loopResultId) bucketMismatchIds.push("dry_run_feedback_loop_result_id_mismatch");
  if (feedback.candidateResultId !== candidateResult.resultId) bucketMismatchIds.push("feedback_candidate_result_id_mismatch");
  if (!bucketMatches(dryRunItemIds, dryRun.items.map((entry) => entry.dryRunItemId))) bucketMismatchIds.push("dry_run_item_ids_mismatch");
  if (!bucketMatches(candidateIds, dryRun.items.map((entry) => entry.candidateId))) bucketMismatchIds.push("candidate_ids_mismatch");
  const unsafeMetadataIds = uniqueInOrder([
    ...scanUnsafeClaims([policyData, approvalResultData, dryRunResultData, dryRunAuditData, candidateResultData, feedbackLoopResultData], "approval_gate_metadata"),
    ...(!metadataFlagsUnchanged(policyData) ||
    !metadataFlagsUnchanged(approvalResultData) ||
    !metadataFlagsUnchanged(dryRunResultData) ||
    !metadataFlagsUnchanged(dryRunAuditData) ||
    !metadataFlagsUnchanged(candidateResultData) ||
    !metadataFlagsUnchanged(feedbackLoopResultData)
      ? ["metadata_flags"]
      : []),
    ...invalidApprovedItemIds
  ]);
  const failed =
    bucketMismatchIds.length > 0 ||
    duplicateDecisionItemIds.length > 0 ||
    invalidApprovedItemIds.length > 0 ||
    invalidBoundaryFlagIds.length > 0 ||
    rawContentCarrierIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    notes.length > 0;
  return validateProofOwnedBindingApprovalGateAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_APPROVAL_GATE_VERSION,
    status: failed ? "failed" : "passed",
    resultId: safeId(resultShape.resultId, "result_invalid"),
    policyId: policy.policyId,
    checkedDecisionItemIds: uniqueInOrder(decisionItemIds),
    checkedDryRunItemIds: uniqueInOrder(dryRunItemIds),
    checkedCandidateIds: uniqueInOrder(candidateIds),
    approvedItemIds: uniqueInOrder(approvedIds),
    rejectedItemIds: uniqueInOrder(rejectedIds),
    humanReviewItemIds: uniqueInOrder(humanReviewIds),
    strongerEvidenceItemIds: uniqueInOrder(strongerEvidenceIds),
    failedItemIds: uniqueInOrder(failedIds),
    bucketMismatchIds: uniqueInOrder(bucketMismatchIds),
    duplicateDecisionItemIds: uniqueInOrder(duplicateDecisionItemIds),
    invalidApprovedItemIds: uniqueInOrder(invalidApprovedItemIds),
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds),
    rawContentCarrierIds: uniqueInOrder(rawContentCarrierIds),
    unsafeMetadataIds,
    notes: notes.length > 0 ? uniqueInOrder(notes.map((entry) => safeId(entry, "audit_note_invalid"))) : ["compact_approval_gate_metadata_only"],
    approvalGateOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
