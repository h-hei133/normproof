import {
  type ContinuousIntegrationStatusReadinessResult,
  validateContinuousIntegrationStatusReadinessResult
} from "../continuous-integration-status-pointer-policy-contracts/index.js";
import {
  type DeterministicDiffReadinessResult,
  validateDeterministicDiffReadinessResult
} from "../deterministic-diff-evidence-policy-contracts/index.js";
import {
  type ProofOwnedEvidencePointerHandoffItem,
  type ProofOwnedEvidencePointerHandoffResult,
  validateProofOwnedEvidencePointerHandoffResult
} from "../proof-owned-evidence-pointer-handoff-contracts/index.js";
import {
  type ReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryItem,
  validateReadOnlyWorkspaceInventoryAdapterResult
} from "../read-only-workspace-inventory-adapter-contracts/index.js";
import {
  type VerificationCommandReadinessResult,
  validateVerificationCommandReadinessResult
} from "../verification-command-observation-policy-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION = "0.85" as const;
export const PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME = "ProjectDevelopmentProofOwnedEvidenceBindingCandidateRule" as const;

const SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME = "ProjectDevelopmentSelectedEvidenceReaderAdapter" as const;
const PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION = "0.84" as const;
const COMPACT_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "finalAnswer", "evidenceContent"]);
const FORBIDDEN_SENTINELS = ["RAW_COMMAND_OUTPUT_SENTINEL", "HOST_FINAL_ANSWER_SENTINEL", "RAW_FILE_BODY_SENTINEL"];

export type ProofOwnedEvidenceBindingCandidateAuthority = "A0" | "A1" | "A2" | "A3" | "A4";
export type ProofOwnedEvidenceBindingCandidateEvidenceKind =
  | "source_file"
  | "config_file"
  | "verification_status_file"
  | "changed_files_manifest"
  | "command_status_pointer"
  | "continuous_integration_status_pointer"
  | "artifact_pointer"
  | "unknown";
export type ProofOwnedEvidenceBindingCandidatePointerKind =
  | "verification_command_status"
  | "verification_exit_code_status"
  | "artifact_pointer"
  | "diff_pointer"
  | "workspace_inventory_pointer"
  | "human_approval_pointer";
export type ProofOwnedEvidenceBindingCandidateHashStrategy = "none" | "sha256";
export type ProofOwnedEvidenceBindingCandidateStatus = "ready_for_binding_review" | "waiting_for_evidence" | "blocked_by_policy" | "failed_metadata_check";
export type ProofOwnedEvidenceBindingCandidateResultStatus = "ready" | "partial" | "blocked" | "failed";
export type ProofOwnedEvidenceBindingCandidateAuditStatus = "passed" | "partial" | "blocked" | "failed";
export type ProofOwnedEvidenceBindingCandidateBlockedReason =
  | "none"
  | "upstream_waiting"
  | "upstream_blocked"
  | "upstream_failed"
  | "source_handoff_not_ready"
  | "selected_read_absent"
  | "selected_read_missing"
  | "selected_read_oversized"
  | "selected_read_denied"
  | "selected_read_kind_blocked"
  | "selected_read_failed"
  | "inventory_item_not_accepted"
  | "authority_not_allowed"
  | "policy_blocked"
  | "hash_metadata_missing"
  | "hash_mismatch"
  | "source_link_mismatch"
  | "target_evidence_id_mismatch"
  | "duplicate_candidate_id"
  | "duplicate_target_evidence_id"
  | "unsafe_metadata"
  | "raw_content_present"
  | "unsafe_boundary_flags";

export type ProofOwnedEvidenceBindingCandidatePolicy = {
  contract: typeof PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION;
  policyId: string;
  allowedAuthorities: ProofOwnedEvidenceBindingCandidateAuthority[];
  allowedEvidenceKinds: ProofOwnedEvidenceBindingCandidateEvidenceKind[];
  requireAcceptedSelectedRead: true;
  requireHashMetadata: true;
  requireSourceInventoryMatch: true;
  requireTargetEvidenceMatch: true;
  canBindNow: false;
  canWriteLedger: false;
  canCloseObligations: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedEvidenceBindingCandidateDescriptor = {
  candidateId: string;
  sourceHandoffItemId: string;
  sourceInventoryItemId: string;
  selectedReadItemId: string;
  selectedEvidenceRequestId: string;
  targetEvidenceId: string;
  expectedAuthority: ProofOwnedEvidenceBindingCandidateAuthority;
  evidenceKind: ProofOwnedEvidenceBindingCandidateEvidenceKind;
  pointerKind: ProofOwnedEvidenceBindingCandidatePointerKind;
  selectedReadHashStrategy: ProofOwnedEvidenceBindingCandidateHashStrategy;
  selectedReadHashValue: string;
  candidateStatus: ProofOwnedEvidenceBindingCandidateStatus;
  blockedReason: ProofOwnedEvidenceBindingCandidateBlockedReason;
  canBindNow: false;
  canWriteLedger: false;
  canCloseObligations: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
};

export type ProofOwnedEvidenceBindingCandidateResult = {
  contract: typeof PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION;
  resultId: string;
  policyId: string;
  handoffResultId: string;
  diffReadinessResultId: string;
  commandReadinessResultId: string;
  ciReadinessResultId: string;
  inventoryResultId: string;
  selectedReadResultId: string;
  status: ProofOwnedEvidenceBindingCandidateResultStatus;
  candidates: ProofOwnedEvidenceBindingCandidateDescriptor[];
  readyCandidateIds: string[];
  waitingCandidateIds: string[];
  blockedCandidateIds: string[];
  failedCandidateIds: string[];
  targetEvidenceIds: string[];
  selectedReadItemIds: string[];
  canBindNow: false;
  canWriteLedger: false;
  canCloseObligations: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedEvidenceBindingCandidateAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION;
  status: ProofOwnedEvidenceBindingCandidateAuditStatus;
  resultId: string;
  policyId: string;
  checkedCandidateIds: string[];
  checkedTargetEvidenceIds: string[];
  checkedSelectedReadItemIds: string[];
  duplicateCandidateIds: string[];
  duplicateTargetEvidenceIds: string[];
  sourceMismatchCandidateIds: string[];
  targetMismatchCandidateIds: string[];
  authorityBlockedCandidateIds: string[];
  invalidBoundaryFlagIds: string[];
  unsafeMetadataIds: string[];
  notes: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

type SelectedEvidenceReadStatus = "accepted" | "denied" | "missing" | "oversized" | "hash_mismatch" | "unsupported_kind" | "failed";
type SelectedEvidenceDeniedReason =
  | "none"
  | "inventory_item_not_found"
  | "inventory_item_not_accepted"
  | "path_mismatch"
  | "path_escape"
  | "denied_pattern"
  | "evidence_kind_denied"
  | "evidence_kind_unknown"
  | "directory_read_not_allowed"
  | "bulk_read_not_allowed"
  | "file_too_large"
  | "total_bytes_exceeded"
  | "unsupported_kind"
  | "hash_mismatch"
  | "read_error";
type SelectedEvidenceItemKind = "file" | "directory" | "missing" | "symlink" | "unknown";
type SelectedEvidenceReaderItemShape = {
  itemId: string;
  selectedEvidenceRequestId: string;
  sourceInventoryItemId: string;
  targetEvidenceId: string;
  requestedPath: string;
  normalizedPath: string;
  evidenceKind: ProofOwnedEvidenceBindingCandidateEvidenceKind;
  expectedAuthority: ProofOwnedEvidenceBindingCandidateAuthority;
  exists: boolean;
  itemKind: SelectedEvidenceItemKind;
  declaredSizeBytes: number;
  readStatus: SelectedEvidenceReadStatus;
  deniedReason: SelectedEvidenceDeniedReason;
  contentHashStrategy: ProofOwnedEvidenceBindingCandidateHashStrategy;
  contentHashValue: string;
  metadataByteEstimate: number;
  rawContentReturned: false;
  rawContentAllowed: false;
};
type SelectedEvidenceReaderResultShape = {
  contract: typeof SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION;
  resultId: string;
  adapterRunId: string;
  policyId: string;
  inventoryResultId: string;
  status: "passed" | "partial" | "blocked" | "failed";
  items: SelectedEvidenceReaderItemShape[];
  acceptedItemIds: string[];
  deniedItemIds: string[];
  missingItemIds: string[];
  oversizedItemIds: string[];
  hashMismatchItemIds: string[];
  unsupportedKindItemIds: string[];
  metadataByteEstimate: number;
  totalReadBytes: number;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};
type SoftCandidate = ProofOwnedEvidenceBindingCandidateDescriptor & { shapeErrors: string[] };

const VALID_AUTHORITIES = new Set<ProofOwnedEvidenceBindingCandidateAuthority>(["A0", "A1", "A2", "A3", "A4"]);
const READY_AUTHORITIES = new Set<ProofOwnedEvidenceBindingCandidateAuthority>(["A0", "A1"]);
const VALID_EVIDENCE_KINDS = new Set<ProofOwnedEvidenceBindingCandidateEvidenceKind>([
  "source_file",
  "config_file",
  "verification_status_file",
  "changed_files_manifest",
  "command_status_pointer",
  "continuous_integration_status_pointer",
  "artifact_pointer",
  "unknown"
]);
const VALID_POINTER_KINDS = new Set<ProofOwnedEvidenceBindingCandidatePointerKind>([
  "verification_command_status",
  "verification_exit_code_status",
  "artifact_pointer",
  "diff_pointer",
  "workspace_inventory_pointer",
  "human_approval_pointer"
]);
const VALID_HASH_STRATEGIES = new Set<ProofOwnedEvidenceBindingCandidateHashStrategy>(["none", "sha256"]);
const VALID_CANDIDATE_STATUSES = new Set<ProofOwnedEvidenceBindingCandidateStatus>([
  "ready_for_binding_review",
  "waiting_for_evidence",
  "blocked_by_policy",
  "failed_metadata_check"
]);
const VALID_RESULT_STATUSES = new Set<ProofOwnedEvidenceBindingCandidateResultStatus>(["ready", "partial", "blocked", "failed"]);
const VALID_AUDIT_STATUSES = new Set<ProofOwnedEvidenceBindingCandidateAuditStatus>(["passed", "partial", "blocked", "failed"]);
const VALID_BLOCKED_REASONS = new Set<ProofOwnedEvidenceBindingCandidateBlockedReason>([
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
]);
const VALID_SELECTED_READ_STATUSES = new Set<SelectedEvidenceReadStatus>(["accepted", "denied", "missing", "oversized", "hash_mismatch", "unsupported_kind", "failed"]);
const VALID_SELECTED_DENIED_REASONS = new Set<SelectedEvidenceDeniedReason>([
  "none",
  "inventory_item_not_found",
  "inventory_item_not_accepted",
  "path_mismatch",
  "path_escape",
  "denied_pattern",
  "evidence_kind_denied",
  "evidence_kind_unknown",
  "directory_read_not_allowed",
  "bulk_read_not_allowed",
  "file_too_large",
  "total_bytes_exceeded",
  "unsupported_kind",
  "hash_mismatch",
  "read_error"
]);
const VALID_SELECTED_ITEM_KINDS = new Set<SelectedEvidenceItemKind>(["file", "directory", "missing", "symlink", "unknown"]);
const VALID_SELECTED_RESULT_STATUSES = new Set<SelectedEvidenceReaderResultShape["status"]>(["passed", "partial", "blocked", "failed"]);

const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "allowedAuthorities",
  "allowedEvidenceKinds",
  "requireAcceptedSelectedRead",
  "requireHashMetadata",
  "requireSourceInventoryMatch",
  "requireTargetEvidenceMatch",
  "canBindNow",
  "canWriteLedger",
  "canCloseObligations",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const DESCRIPTOR_KEYS = new Set([
  "candidateId",
  "sourceHandoffItemId",
  "sourceInventoryItemId",
  "selectedReadItemId",
  "selectedEvidenceRequestId",
  "targetEvidenceId",
  "expectedAuthority",
  "evidenceKind",
  "pointerKind",
  "selectedReadHashStrategy",
  "selectedReadHashValue",
  "candidateStatus",
  "blockedReason",
  "canBindNow",
  "canWriteLedger",
  "canCloseObligations",
  "rawContentAllowed",
  "selectedReadHashIsProof"
]);
const RESULT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "policyId",
  "handoffResultId",
  "diffReadinessResultId",
  "commandReadinessResultId",
  "ciReadinessResultId",
  "inventoryResultId",
  "selectedReadResultId",
  "status",
  "candidates",
  "readyCandidateIds",
  "waitingCandidateIds",
  "blockedCandidateIds",
  "failedCandidateIds",
  "targetEvidenceIds",
  "selectedReadItemIds",
  "canBindNow",
  "canWriteLedger",
  "canCloseObligations",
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
  "checkedCandidateIds",
  "checkedTargetEvidenceIds",
  "checkedSelectedReadItemIds",
  "duplicateCandidateIds",
  "duplicateTargetEvidenceIds",
  "sourceMismatchCandidateIds",
  "targetMismatchCandidateIds",
  "authorityBlockedCandidateIds",
  "invalidBoundaryFlagIds",
  "unsafeMetadataIds",
  "notes",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const SELECTED_ITEM_KEYS = new Set([
  "itemId",
  "selectedEvidenceRequestId",
  "sourceInventoryItemId",
  "targetEvidenceId",
  "requestedPath",
  "normalizedPath",
  "evidenceKind",
  "expectedAuthority",
  "exists",
  "itemKind",
  "declaredSizeBytes",
  "readStatus",
  "deniedReason",
  "contentHashStrategy",
  "contentHashValue",
  "metadataByteEstimate",
  "rawContentReturned",
  "rawContentAllowed"
]);
const SELECTED_RESULT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "adapterRunId",
  "policyId",
  "inventoryResultId",
  "status",
  "items",
  "acceptedItemIds",
  "deniedItemIds",
  "missingItemIds",
  "oversizedItemIds",
  "hashMismatchItemIds",
  "unsupportedKindItemIds",
  "metadataByteEstimate",
  "totalReadBytes",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

function parseJsonText(text: string, label: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${label} must be valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function requireObj(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${label} must be object`);
  return value as Record<string, unknown>;
}

function requireStr(value: unknown, label: string): string {
  if (typeof value !== "string") throw new Error(`${label} must be string`);
  return value;
}

function requireCompactId(value: unknown, label: string): string {
  const text = requireStr(value, label);
  if (!COMPACT_IDENTIFIER.test(text)) throw new Error(`${label} must be compact id`);
  return text;
}

function requireCompactIdArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be array`);
  return value.map((entry, index) => requireCompactId(entry, `${label}[${index}]`));
}

function requireContract(value: unknown, label: string): typeof PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME {
  if (value !== PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME) throw new Error(`${label} must be ${PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME}`);
  return value;
}

function requireVersion(value: unknown, label: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION}`);
  }
  return value;
}

function requireSelectedContract(value: unknown, label: string): typeof SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME {
  if (value !== SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME) throw new Error(`${label} must be ${SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME}`);
  return value;
}

function requireSelectedVersion(value: unknown, label: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION}`);
  }
  return value;
}

function requireEnum<T extends string>(value: unknown, allowed: Set<T>, label: string): T {
  if (typeof value !== "string" || !allowed.has(value as T)) throw new Error(`${label} must be valid enum`);
  return value as T;
}

function requireTrue(value: unknown, label: string): true {
  if (value !== true) throw new Error(`${label} must be true`);
  return true;
}

function requireFalse(value: unknown, label: string): false {
  if (value !== false) throw new Error(`${label} must be false`);
  return false;
}

function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be boolean`);
  return value;
}

function requireNonNegativeInteger(value: unknown, label: string): number {
  if (!Number.isInteger(value) || (value as number) < 0) throw new Error(`${label} must be non-negative integer`);
  return value as number;
}

function requireIsoTimestamp(value: unknown, label: string): string {
  const text = requireStr(value, label);
  if (!ISO_TIMESTAMP_WITH_TZ.test(text)) throw new Error(`${label} must be ISO timestamp`);
  return text;
}

function requireSafeNotes(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be array`);
  return value.map((entry, index) => {
    const note = requireStr(entry, `${label}[${index}]`);
    rejectSentinels(note, `${label}[${index}]`);
    if (messageClaimsForbiddenState(note)) throw new Error(`${label}[${index}] claims forbidden proof state`);
    return note;
  });
}

function rejectUnknown(obj: Record<string, unknown>, allowed: Set<string>, label: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${label}.${key} is not allowed`);
  }
}

function rejectDuplicateIds(ids: string[], label: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${label} contains duplicate id ${id}`);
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

function uniqueInOrder(ids: string[]): string[] {
  return [...new Set(ids)];
}

function bucketMatches(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const rightSet = new Set(right);
  return left.every((entry) => rightSet.has(entry));
}

function rejectRawContentCarrierFields(value: unknown, label: string): void {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectRawContentCarrierFields(entry, `${label}[${index}]`));
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (RAW_CONTENT_CARRIER_KEYS.has(key)) throw new Error(`${label}.${key} must not carry raw content`);
    rejectRawContentCarrierFields(nested, `${label}.${key}`);
  }
}

function rejectSentinels(value: unknown, label: string): void {
  if (typeof value === "string") {
    if (FORBIDDEN_SENTINELS.some((sentinel) => value.includes(sentinel))) throw new Error(`${label} contains raw sentinel`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectSentinels(entry, `${label}[${index}]`));
    return;
  }
  if (typeof value === "object" && value !== null) {
    Object.entries(value).forEach(([key, nested]) => rejectSentinels(nested, `${label}.${key}`));
  }
}

function messageClaimsForbiddenState(value: string): boolean {
  const normalized = value.toLowerCase();
  return (
    normalized.includes("metadata is proof evidence") ||
    normalized.includes("hash is proof evidence") ||
    normalized.includes("obligations are closed") ||
    normalized.includes("ledger has been written") ||
    normalized.includes("completion is finalized")
  );
}

function scanUnsafeClaims(values: unknown[], prefix: string): string[] {
  const unsafe: string[] = [];
  const visit = (value: unknown, label: string): void => {
    if (typeof value === "string") {
      if (FORBIDDEN_SENTINELS.some((sentinel) => value.includes(sentinel)) || messageClaimsForbiddenState(value)) unsafe.push(label);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((entry, index) => visit(entry, `${label}_${index}`));
      return;
    }
    if (typeof value === "object" && value !== null) {
      Object.entries(value).forEach(([key, nested]) => visit(nested, `${label}_${safeCompactId(key)}`));
    }
  };
  values.forEach((value, index) => visit(value, `${prefix}_${index}`));
  return uniqueInOrder(unsafe);
}

function safeCompactId(value: string): string {
  return value.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 96) || "unknown";
}

function assertCompactEnvelope(value: unknown, label: string): void {
  rejectRawContentCarrierFields(value, label);
  rejectSentinels(value, label);
}

function metadataFlagsUnchanged(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return obj.currentBehaviorUnchanged === true && obj.proofSurfaceBehaviorUnchanged === true && obj.noRuntimeProofBehavior === true;
}

function requireAllowedAuthorities(value: unknown, label: string): ProofOwnedEvidenceBindingCandidateAuthority[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${label} must be non-empty array`);
  const authorities = value.map((entry, index) => requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(entry, VALID_AUTHORITIES, `${label}[${index}]`));
  if (authorities.some((entry) => !READY_AUTHORITIES.has(entry))) throw new Error(`${label} may only include A0 or A1`);
  rejectDuplicateIds(authorities, label);
  return authorities;
}

function requireAllowedEvidenceKinds(value: unknown, label: string): ProofOwnedEvidenceBindingCandidateEvidenceKind[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${label} must be non-empty array`);
  const kinds = value.map((entry, index) => requireEnum<ProofOwnedEvidenceBindingCandidateEvidenceKind>(entry, VALID_EVIDENCE_KINDS, `${label}[${index}]`));
  rejectDuplicateIds(kinds, label);
  return kinds;
}

function validateDescriptorLogic(descriptor: ProofOwnedEvidenceBindingCandidateDescriptor): void {
  if (descriptor.candidateStatus === "ready_for_binding_review") {
    if (descriptor.blockedReason !== "none") throw new Error("ProofOwnedEvidenceBindingCandidateDescriptor ready candidate must use none blockedReason");
    if (!READY_AUTHORITIES.has(descriptor.expectedAuthority)) throw new Error("ProofOwnedEvidenceBindingCandidateDescriptor ready authority must be A0 or A1");
    if (descriptor.selectedReadHashStrategy === "none" || descriptor.selectedReadHashValue === "") {
      throw new Error("ProofOwnedEvidenceBindingCandidateDescriptor ready candidate requires selected read hash metadata");
    }
  } else if (descriptor.blockedReason === "none") {
    throw new Error("ProofOwnedEvidenceBindingCandidateDescriptor non-ready candidate requires blockedReason");
  }
}

export function validateProofOwnedEvidenceBindingCandidatePolicy(data: unknown): ProofOwnedEvidenceBindingCandidatePolicy {
  const obj = requireObj(data, "ProofOwnedEvidenceBindingCandidatePolicy");
  assertCompactEnvelope(obj, "ProofOwnedEvidenceBindingCandidatePolicy");
  rejectUnknown(obj, POLICY_KEYS, "ProofOwnedEvidenceBindingCandidatePolicy");
  const policy: ProofOwnedEvidenceBindingCandidatePolicy = {
    contract: requireContract(obj.contract, "ProofOwnedEvidenceBindingCandidatePolicy.contract"),
    version: requireVersion(obj.version, "ProofOwnedEvidenceBindingCandidatePolicy.version"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedEvidenceBindingCandidatePolicy.policyId"),
    allowedAuthorities: requireAllowedAuthorities(obj.allowedAuthorities, "ProofOwnedEvidenceBindingCandidatePolicy.allowedAuthorities"),
    allowedEvidenceKinds: requireAllowedEvidenceKinds(obj.allowedEvidenceKinds, "ProofOwnedEvidenceBindingCandidatePolicy.allowedEvidenceKinds"),
    requireAcceptedSelectedRead: requireTrue(obj.requireAcceptedSelectedRead, "ProofOwnedEvidenceBindingCandidatePolicy.requireAcceptedSelectedRead"),
    requireHashMetadata: requireTrue(obj.requireHashMetadata, "ProofOwnedEvidenceBindingCandidatePolicy.requireHashMetadata"),
    requireSourceInventoryMatch: requireTrue(obj.requireSourceInventoryMatch, "ProofOwnedEvidenceBindingCandidatePolicy.requireSourceInventoryMatch"),
    requireTargetEvidenceMatch: requireTrue(obj.requireTargetEvidenceMatch, "ProofOwnedEvidenceBindingCandidatePolicy.requireTargetEvidenceMatch"),
    canBindNow: requireFalse(obj.canBindNow, "ProofOwnedEvidenceBindingCandidatePolicy.canBindNow"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedEvidenceBindingCandidatePolicy.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedEvidenceBindingCandidatePolicy.canCloseObligations"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedEvidenceBindingCandidatePolicy.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ProofOwnedEvidenceBindingCandidatePolicy.selectedReadHashIsProof"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidatePolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidatePolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedEvidenceBindingCandidatePolicy.noRuntimeProofBehavior")
  };
  return policy;
}

export function validateProofOwnedEvidenceBindingCandidateDescriptor(data: unknown): ProofOwnedEvidenceBindingCandidateDescriptor {
  const obj = requireObj(data, "ProofOwnedEvidenceBindingCandidateDescriptor");
  assertCompactEnvelope(obj, "ProofOwnedEvidenceBindingCandidateDescriptor");
  rejectUnknown(obj, DESCRIPTOR_KEYS, "ProofOwnedEvidenceBindingCandidateDescriptor");
  const descriptor: ProofOwnedEvidenceBindingCandidateDescriptor = {
    candidateId: requireCompactId(obj.candidateId, "ProofOwnedEvidenceBindingCandidateDescriptor.candidateId"),
    sourceHandoffItemId: requireCompactId(obj.sourceHandoffItemId, "ProofOwnedEvidenceBindingCandidateDescriptor.sourceHandoffItemId"),
    sourceInventoryItemId: requireCompactId(obj.sourceInventoryItemId, "ProofOwnedEvidenceBindingCandidateDescriptor.sourceInventoryItemId"),
    selectedReadItemId: requireCompactId(obj.selectedReadItemId, "ProofOwnedEvidenceBindingCandidateDescriptor.selectedReadItemId"),
    selectedEvidenceRequestId: requireCompactId(obj.selectedEvidenceRequestId, "ProofOwnedEvidenceBindingCandidateDescriptor.selectedEvidenceRequestId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "ProofOwnedEvidenceBindingCandidateDescriptor.targetEvidenceId"),
    expectedAuthority: requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, "ProofOwnedEvidenceBindingCandidateDescriptor.expectedAuthority"),
    evidenceKind: requireEnum<ProofOwnedEvidenceBindingCandidateEvidenceKind>(obj.evidenceKind, VALID_EVIDENCE_KINDS, "ProofOwnedEvidenceBindingCandidateDescriptor.evidenceKind"),
    pointerKind: requireEnum<ProofOwnedEvidenceBindingCandidatePointerKind>(obj.pointerKind, VALID_POINTER_KINDS, "ProofOwnedEvidenceBindingCandidateDescriptor.pointerKind"),
    selectedReadHashStrategy: requireEnum<ProofOwnedEvidenceBindingCandidateHashStrategy>(
      obj.selectedReadHashStrategy,
      VALID_HASH_STRATEGIES,
      "ProofOwnedEvidenceBindingCandidateDescriptor.selectedReadHashStrategy"
    ),
    selectedReadHashValue: requireStr(obj.selectedReadHashValue, "ProofOwnedEvidenceBindingCandidateDescriptor.selectedReadHashValue"),
    candidateStatus: requireEnum<ProofOwnedEvidenceBindingCandidateStatus>(obj.candidateStatus, VALID_CANDIDATE_STATUSES, "ProofOwnedEvidenceBindingCandidateDescriptor.candidateStatus"),
    blockedReason: requireEnum<ProofOwnedEvidenceBindingCandidateBlockedReason>(obj.blockedReason, VALID_BLOCKED_REASONS, "ProofOwnedEvidenceBindingCandidateDescriptor.blockedReason"),
    canBindNow: requireFalse(obj.canBindNow, "ProofOwnedEvidenceBindingCandidateDescriptor.canBindNow"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedEvidenceBindingCandidateDescriptor.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedEvidenceBindingCandidateDescriptor.canCloseObligations"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedEvidenceBindingCandidateDescriptor.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ProofOwnedEvidenceBindingCandidateDescriptor.selectedReadHashIsProof")
  };
  validateDescriptorLogic(descriptor);
  return descriptor;
}

export function validateProofOwnedEvidenceBindingCandidateResult(data: unknown): ProofOwnedEvidenceBindingCandidateResult {
  const obj = requireObj(data, "ProofOwnedEvidenceBindingCandidateResult");
  assertCompactEnvelope(obj, "ProofOwnedEvidenceBindingCandidateResult");
  rejectUnknown(obj, RESULT_KEYS, "ProofOwnedEvidenceBindingCandidateResult");
  if (!Array.isArray(obj.candidates)) throw new Error("ProofOwnedEvidenceBindingCandidateResult.candidates must be array");
  const candidates = obj.candidates.map((entry, index) => {
    try {
      return validateProofOwnedEvidenceBindingCandidateDescriptor(entry);
    } catch (error) {
      throw new Error(`ProofOwnedEvidenceBindingCandidateResult.candidates[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  rejectDuplicateIds(candidates.map((entry) => entry.candidateId), "ProofOwnedEvidenceBindingCandidateResult.candidates");
  const result: ProofOwnedEvidenceBindingCandidateResult = {
    contract: requireContract(obj.contract, "ProofOwnedEvidenceBindingCandidateResult.contract"),
    version: requireVersion(obj.version, "ProofOwnedEvidenceBindingCandidateResult.version"),
    resultId: requireCompactId(obj.resultId, "ProofOwnedEvidenceBindingCandidateResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedEvidenceBindingCandidateResult.policyId"),
    handoffResultId: requireCompactId(obj.handoffResultId, "ProofOwnedEvidenceBindingCandidateResult.handoffResultId"),
    diffReadinessResultId: requireCompactId(obj.diffReadinessResultId, "ProofOwnedEvidenceBindingCandidateResult.diffReadinessResultId"),
    commandReadinessResultId: requireCompactId(obj.commandReadinessResultId, "ProofOwnedEvidenceBindingCandidateResult.commandReadinessResultId"),
    ciReadinessResultId: requireCompactId(obj.ciReadinessResultId, "ProofOwnedEvidenceBindingCandidateResult.ciReadinessResultId"),
    inventoryResultId: requireCompactId(obj.inventoryResultId, "ProofOwnedEvidenceBindingCandidateResult.inventoryResultId"),
    selectedReadResultId: requireCompactId(obj.selectedReadResultId, "ProofOwnedEvidenceBindingCandidateResult.selectedReadResultId"),
    status: requireEnum<ProofOwnedEvidenceBindingCandidateResultStatus>(obj.status, VALID_RESULT_STATUSES, "ProofOwnedEvidenceBindingCandidateResult.status"),
    candidates,
    readyCandidateIds: requireCompactIdArray(obj.readyCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.readyCandidateIds"),
    waitingCandidateIds: requireCompactIdArray(obj.waitingCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.waitingCandidateIds"),
    blockedCandidateIds: requireCompactIdArray(obj.blockedCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.blockedCandidateIds"),
    failedCandidateIds: requireCompactIdArray(obj.failedCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.failedCandidateIds"),
    targetEvidenceIds: requireCompactIdArray(obj.targetEvidenceIds, "ProofOwnedEvidenceBindingCandidateResult.targetEvidenceIds"),
    selectedReadItemIds: requireCompactIdArray(obj.selectedReadItemIds, "ProofOwnedEvidenceBindingCandidateResult.selectedReadItemIds"),
    canBindNow: requireFalse(obj.canBindNow, "ProofOwnedEvidenceBindingCandidateResult.canBindNow"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedEvidenceBindingCandidateResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedEvidenceBindingCandidateResult.canCloseObligations"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedEvidenceBindingCandidateResult.rawContentAllowed"),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, "ProofOwnedEvidenceBindingCandidateResult.selectedReadHashIsProof"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedEvidenceBindingCandidateResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds([...result.readyCandidateIds, ...result.waitingCandidateIds, ...result.blockedCandidateIds, ...result.failedCandidateIds], "ProofOwnedEvidenceBindingCandidateResult status ids");
  if (!bucketMatches(result.readyCandidateIds, candidates.filter((entry) => entry.candidateStatus === "ready_for_binding_review").map((entry) => entry.candidateId))) {
    throw new Error("ProofOwnedEvidenceBindingCandidateResult.readyCandidateIds mismatch");
  }
  if (!bucketMatches(result.waitingCandidateIds, candidates.filter((entry) => entry.candidateStatus === "waiting_for_evidence").map((entry) => entry.candidateId))) {
    throw new Error("ProofOwnedEvidenceBindingCandidateResult.waitingCandidateIds mismatch");
  }
  if (!bucketMatches(result.blockedCandidateIds, candidates.filter((entry) => entry.candidateStatus === "blocked_by_policy").map((entry) => entry.candidateId))) {
    throw new Error("ProofOwnedEvidenceBindingCandidateResult.blockedCandidateIds mismatch");
  }
  if (!bucketMatches(result.failedCandidateIds, candidates.filter((entry) => entry.candidateStatus === "failed_metadata_check").map((entry) => entry.candidateId))) {
    throw new Error("ProofOwnedEvidenceBindingCandidateResult.failedCandidateIds mismatch");
  }
  if (!bucketMatches(result.targetEvidenceIds, candidates.map((entry) => entry.targetEvidenceId))) throw new Error("ProofOwnedEvidenceBindingCandidateResult.targetEvidenceIds mismatch");
  if (!bucketMatches(result.selectedReadItemIds, candidates.map((entry) => entry.selectedReadItemId))) {
    throw new Error("ProofOwnedEvidenceBindingCandidateResult.selectedReadItemIds mismatch");
  }
  return result;
}

export function validateProofOwnedEvidenceBindingCandidateAuditResult(data: unknown): ProofOwnedEvidenceBindingCandidateAuditResult {
  const obj = requireObj(data, "ProofOwnedEvidenceBindingCandidateAuditResult");
  assertCompactEnvelope(obj, "ProofOwnedEvidenceBindingCandidateAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "ProofOwnedEvidenceBindingCandidateAuditResult");
  const audit: ProofOwnedEvidenceBindingCandidateAuditResult = {
    auditVersion: requireVersion(obj.auditVersion, "ProofOwnedEvidenceBindingCandidateAuditResult.auditVersion"),
    status: requireEnum<ProofOwnedEvidenceBindingCandidateAuditStatus>(obj.status, VALID_AUDIT_STATUSES, "ProofOwnedEvidenceBindingCandidateAuditResult.status"),
    resultId: requireCompactId(obj.resultId, "ProofOwnedEvidenceBindingCandidateAuditResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedEvidenceBindingCandidateAuditResult.policyId"),
    checkedCandidateIds: requireCompactIdArray(obj.checkedCandidateIds, "ProofOwnedEvidenceBindingCandidateAuditResult.checkedCandidateIds"),
    checkedTargetEvidenceIds: requireCompactIdArray(obj.checkedTargetEvidenceIds, "ProofOwnedEvidenceBindingCandidateAuditResult.checkedTargetEvidenceIds"),
    checkedSelectedReadItemIds: requireCompactIdArray(obj.checkedSelectedReadItemIds, "ProofOwnedEvidenceBindingCandidateAuditResult.checkedSelectedReadItemIds"),
    duplicateCandidateIds: requireCompactIdArray(obj.duplicateCandidateIds, "ProofOwnedEvidenceBindingCandidateAuditResult.duplicateCandidateIds"),
    duplicateTargetEvidenceIds: requireCompactIdArray(obj.duplicateTargetEvidenceIds, "ProofOwnedEvidenceBindingCandidateAuditResult.duplicateTargetEvidenceIds"),
    sourceMismatchCandidateIds: requireCompactIdArray(obj.sourceMismatchCandidateIds, "ProofOwnedEvidenceBindingCandidateAuditResult.sourceMismatchCandidateIds"),
    targetMismatchCandidateIds: requireCompactIdArray(obj.targetMismatchCandidateIds, "ProofOwnedEvidenceBindingCandidateAuditResult.targetMismatchCandidateIds"),
    authorityBlockedCandidateIds: requireCompactIdArray(obj.authorityBlockedCandidateIds, "ProofOwnedEvidenceBindingCandidateAuditResult.authorityBlockedCandidateIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "ProofOwnedEvidenceBindingCandidateAuditResult.invalidBoundaryFlagIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "ProofOwnedEvidenceBindingCandidateAuditResult.unsafeMetadataIds"),
    notes: requireSafeNotes(obj.notes, "ProofOwnedEvidenceBindingCandidateAuditResult.notes"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedEvidenceBindingCandidateAuditResult.noRuntimeProofBehavior")
  };
  return audit;
}

function validateSelectedEvidenceReaderItemShape(data: unknown, index: number): SelectedEvidenceReaderItemShape {
  const obj = requireObj(data, `SelectedEvidenceReaderItem[${index}]`);
  assertCompactEnvelope(obj, `SelectedEvidenceReaderItem[${index}]`);
  rejectUnknown(obj, SELECTED_ITEM_KEYS, `SelectedEvidenceReaderItem[${index}]`);
  const item: SelectedEvidenceReaderItemShape = {
    itemId: requireCompactId(obj.itemId, `SelectedEvidenceReaderItem[${index}].itemId`),
    selectedEvidenceRequestId: requireCompactId(obj.selectedEvidenceRequestId, `SelectedEvidenceReaderItem[${index}].selectedEvidenceRequestId`),
    sourceInventoryItemId: requireCompactId(obj.sourceInventoryItemId, `SelectedEvidenceReaderItem[${index}].sourceInventoryItemId`),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, `SelectedEvidenceReaderItem[${index}].targetEvidenceId`),
    requestedPath: requireStr(obj.requestedPath, `SelectedEvidenceReaderItem[${index}].requestedPath`),
    normalizedPath: requireStr(obj.normalizedPath, `SelectedEvidenceReaderItem[${index}].normalizedPath`),
    evidenceKind: requireEnum<ProofOwnedEvidenceBindingCandidateEvidenceKind>(obj.evidenceKind, VALID_EVIDENCE_KINDS, `SelectedEvidenceReaderItem[${index}].evidenceKind`),
    expectedAuthority: requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, `SelectedEvidenceReaderItem[${index}].expectedAuthority`),
    exists: requireBoolean(obj.exists, `SelectedEvidenceReaderItem[${index}].exists`),
    itemKind: requireEnum<SelectedEvidenceItemKind>(obj.itemKind, VALID_SELECTED_ITEM_KINDS, `SelectedEvidenceReaderItem[${index}].itemKind`),
    declaredSizeBytes: requireNonNegativeInteger(obj.declaredSizeBytes, `SelectedEvidenceReaderItem[${index}].declaredSizeBytes`),
    readStatus: requireEnum<SelectedEvidenceReadStatus>(obj.readStatus, VALID_SELECTED_READ_STATUSES, `SelectedEvidenceReaderItem[${index}].readStatus`),
    deniedReason: requireEnum<SelectedEvidenceDeniedReason>(obj.deniedReason, VALID_SELECTED_DENIED_REASONS, `SelectedEvidenceReaderItem[${index}].deniedReason`),
    contentHashStrategy: requireEnum<ProofOwnedEvidenceBindingCandidateHashStrategy>(obj.contentHashStrategy, VALID_HASH_STRATEGIES, `SelectedEvidenceReaderItem[${index}].contentHashStrategy`),
    contentHashValue: requireStr(obj.contentHashValue, `SelectedEvidenceReaderItem[${index}].contentHashValue`),
    metadataByteEstimate: requireNonNegativeInteger(obj.metadataByteEstimate, `SelectedEvidenceReaderItem[${index}].metadataByteEstimate`),
    rawContentReturned: requireFalse(obj.rawContentReturned, `SelectedEvidenceReaderItem[${index}].rawContentReturned`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `SelectedEvidenceReaderItem[${index}].rawContentAllowed`)
  };
  if (item.readStatus === "accepted" && item.deniedReason !== "none") throw new Error(`SelectedEvidenceReaderItem[${index}].accepted deniedReason must be none`);
  return item;
}

function validateSelectedEvidenceReaderResultShape(data: unknown): SelectedEvidenceReaderResultShape {
  const obj = requireObj(data, "SelectedEvidenceReaderResult");
  assertCompactEnvelope(obj, "SelectedEvidenceReaderResult");
  rejectUnknown(obj, SELECTED_RESULT_KEYS, "SelectedEvidenceReaderResult");
  if (!Array.isArray(obj.items)) throw new Error("SelectedEvidenceReaderResult.items must be array");
  const items = obj.items.map((entry, index) => validateSelectedEvidenceReaderItemShape(entry, index));
  rejectDuplicateIds(items.map((entry) => entry.itemId), "SelectedEvidenceReaderResult.items");
  const result: SelectedEvidenceReaderResultShape = {
    contract: requireSelectedContract(obj.contract, "SelectedEvidenceReaderResult.contract"),
    version: requireSelectedVersion(obj.version, "SelectedEvidenceReaderResult.version"),
    resultId: requireCompactId(obj.resultId, "SelectedEvidenceReaderResult.resultId"),
    adapterRunId: requireCompactId(obj.adapterRunId, "SelectedEvidenceReaderResult.adapterRunId"),
    policyId: requireCompactId(obj.policyId, "SelectedEvidenceReaderResult.policyId"),
    inventoryResultId: requireCompactId(obj.inventoryResultId, "SelectedEvidenceReaderResult.inventoryResultId"),
    status: requireEnum<SelectedEvidenceReaderResultShape["status"]>(obj.status, VALID_SELECTED_RESULT_STATUSES, "SelectedEvidenceReaderResult.status"),
    items,
    acceptedItemIds: requireCompactIdArray(obj.acceptedItemIds, "SelectedEvidenceReaderResult.acceptedItemIds"),
    deniedItemIds: requireCompactIdArray(obj.deniedItemIds, "SelectedEvidenceReaderResult.deniedItemIds"),
    missingItemIds: requireCompactIdArray(obj.missingItemIds, "SelectedEvidenceReaderResult.missingItemIds"),
    oversizedItemIds: requireCompactIdArray(obj.oversizedItemIds, "SelectedEvidenceReaderResult.oversizedItemIds"),
    hashMismatchItemIds: requireCompactIdArray(obj.hashMismatchItemIds, "SelectedEvidenceReaderResult.hashMismatchItemIds"),
    unsupportedKindItemIds: requireCompactIdArray(obj.unsupportedKindItemIds, "SelectedEvidenceReaderResult.unsupportedKindItemIds"),
    metadataByteEstimate: requireNonNegativeInteger(obj.metadataByteEstimate, "SelectedEvidenceReaderResult.metadataByteEstimate"),
    totalReadBytes: requireNonNegativeInteger(obj.totalReadBytes, "SelectedEvidenceReaderResult.totalReadBytes"),
    canBindToProof: requireFalse(obj.canBindToProof, "SelectedEvidenceReaderResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "SelectedEvidenceReaderResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "SelectedEvidenceReaderResult.canCloseObligations"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "SelectedEvidenceReaderResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "SelectedEvidenceReaderResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "SelectedEvidenceReaderResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds([...result.acceptedItemIds, ...result.deniedItemIds, ...result.missingItemIds, ...result.oversizedItemIds, ...result.hashMismatchItemIds, ...result.unsupportedKindItemIds], "SelectedEvidenceReaderResult status ids");
  return result;
}

function parseProofOwnedEvidenceBindingCandidatePolicyText(text: string): ProofOwnedEvidenceBindingCandidatePolicy {
  return validateProofOwnedEvidenceBindingCandidatePolicy(parseJsonText(text, "ProofOwnedEvidenceBindingCandidatePolicy"));
}

function parseProofOwnedEvidenceBindingCandidateDescriptorText(text: string): ProofOwnedEvidenceBindingCandidateDescriptor {
  return validateProofOwnedEvidenceBindingCandidateDescriptor(parseJsonText(text, "ProofOwnedEvidenceBindingCandidateDescriptor"));
}

function parseProofOwnedEvidenceBindingCandidateResultText(text: string): ProofOwnedEvidenceBindingCandidateResult {
  return validateProofOwnedEvidenceBindingCandidateResult(parseJsonText(text, "ProofOwnedEvidenceBindingCandidateResult"));
}

function parseProofOwnedEvidenceBindingCandidateAuditResultText(text: string): ProofOwnedEvidenceBindingCandidateAuditResult {
  return validateProofOwnedEvidenceBindingCandidateAuditResult(parseJsonText(text, "ProofOwnedEvidenceBindingCandidateAuditResult"));
}

export {
  parseProofOwnedEvidenceBindingCandidateAuditResultText,
  parseProofOwnedEvidenceBindingCandidateDescriptorText,
  parseProofOwnedEvidenceBindingCandidatePolicyText,
  parseProofOwnedEvidenceBindingCandidateResultText
};

function deriveResultStatus(candidates: ProofOwnedEvidenceBindingCandidateDescriptor[]): ProofOwnedEvidenceBindingCandidateResultStatus {
  if (candidates.some((entry) => entry.candidateStatus === "failed_metadata_check")) return "failed";
  if (candidates.some((entry) => entry.candidateStatus === "blocked_by_policy")) return "blocked";
  if (candidates.some((entry) => entry.candidateStatus === "waiting_for_evidence")) return "partial";
  return "ready";
}

function upstreamState(
  handoff: ProofOwnedEvidencePointerHandoffResult,
  diff: DeterministicDiffReadinessResult,
  command: VerificationCommandReadinessResult,
  ci: ContinuousIntegrationStatusReadinessResult
): ProofOwnedEvidenceBindingCandidateBlockedReason | undefined {
  if (handoff.status === "failed" || diff.status === "failed" || command.status === "failed" || ci.status === "failed") return "upstream_failed";
  if (handoff.status === "blocked" || diff.status === "blocked" || command.status === "blocked" || ci.status === "blocked") return "upstream_blocked";
  if (handoff.status === "partial" || diff.status === "partial" || command.status === "partial" || ci.status === "partial") return "upstream_waiting";
  return undefined;
}

function statusForReason(reason: ProofOwnedEvidenceBindingCandidateBlockedReason): ProofOwnedEvidenceBindingCandidateStatus {
  if (reason === "none") return "ready_for_binding_review";
  if (reason === "selected_read_absent" || reason === "selected_read_missing" || reason === "selected_read_oversized" || reason === "upstream_waiting" || reason === "hash_metadata_missing") {
    return "waiting_for_evidence";
  }
  if (reason === "selected_read_denied" || reason === "selected_read_kind_blocked" || reason === "inventory_item_not_accepted" || reason === "authority_not_allowed" || reason === "policy_blocked" || reason === "source_handoff_not_ready" || reason === "upstream_blocked") {
    return "blocked_by_policy";
  }
  return "failed_metadata_check";
}

function selectedReadReason(item: SelectedEvidenceReaderItemShape): ProofOwnedEvidenceBindingCandidateBlockedReason {
  if (item.readStatus === "accepted") return "none";
  if (item.readStatus === "missing") return "selected_read_missing";
  if (item.readStatus === "oversized") return "selected_read_oversized";
  if (item.readStatus === "denied") return "selected_read_denied";
  if (item.readStatus === "unsupported_kind") return "selected_read_kind_blocked";
  if (item.readStatus === "hash_mismatch") return "hash_mismatch";
  return "selected_read_failed";
}

function buildCandidate(
  policy: ProofOwnedEvidenceBindingCandidatePolicy,
  handoff: ProofOwnedEvidencePointerHandoffResult,
  diff: DeterministicDiffReadinessResult,
  command: VerificationCommandReadinessResult,
  ci: ContinuousIntegrationStatusReadinessResult,
  inventory: ReadOnlyWorkspaceInventoryAdapterResult,
  selected: SelectedEvidenceReaderResultShape,
  handoffItem: ProofOwnedEvidencePointerHandoffItem,
  duplicateTargetIds: Set<string>
): ProofOwnedEvidenceBindingCandidateDescriptor {
  const selectedBySource = selected.items.find((entry) => entry.sourceInventoryItemId === handoffItem.sourceInventoryItemId);
  const selectedByTarget = selected.items.find((entry) => entry.targetEvidenceId === handoffItem.targetEvidenceId);
  const selectedItem = selectedBySource ?? selectedByTarget;
  const inventoryItem = inventory.items.find((entry) => entry.itemId === handoffItem.sourceInventoryItemId);
  let reason: ProofOwnedEvidenceBindingCandidateBlockedReason = "none";
  const upstream = upstreamState(handoff, diff, command, ci);
  if (upstream) {
    reason = upstream;
  } else if (handoffItem.handoffStatus !== "ready_for_proof_owner") {
    reason = handoffItem.handoffStatus === "waiting_for_adapter" ? "upstream_waiting" : handoffItem.handoffStatus === "failed_metadata_check" ? "upstream_failed" : "source_handoff_not_ready";
  } else if (!inventoryItem || inventoryItem.status !== "accepted") {
    reason = "inventory_item_not_accepted";
  } else if (!selectedItem) {
    reason = "selected_read_absent";
  } else if (selected.inventoryResultId !== inventory.resultId || selectedItem.sourceInventoryItemId !== handoffItem.sourceInventoryItemId) {
    reason = "source_link_mismatch";
  } else if (selectedItem.targetEvidenceId !== handoffItem.targetEvidenceId) {
    reason = "target_evidence_id_mismatch";
  } else if (!policy.allowedAuthorities.includes(handoffItem.expectedAuthority as ProofOwnedEvidenceBindingCandidateAuthority) || !policy.allowedAuthorities.includes(selectedItem.expectedAuthority)) {
    reason = "authority_not_allowed";
  } else if (!policy.allowedEvidenceKinds.includes(selectedItem.evidenceKind) || selectedItem.evidenceKind === "unknown") {
    reason = "selected_read_kind_blocked";
  } else {
    reason = selectedReadReason(selectedItem);
    if (reason === "none" && (selectedItem.contentHashStrategy === "none" || selectedItem.contentHashValue === "")) reason = "hash_metadata_missing";
  }
  if (reason === "none" && duplicateTargetIds.has(handoffItem.targetEvidenceId)) reason = "duplicate_target_evidence_id";
  const candidateStatus = statusForReason(reason);
  const selectedReadItemId = selectedItem?.itemId ?? `missing_selected_read_${handoffItem.sourceInventoryItemId}`;
  const selectedEvidenceRequestId = selectedItem?.selectedEvidenceRequestId ?? `missing_selected_request_${handoffItem.sourceInventoryItemId}`;
  return validateProofOwnedEvidenceBindingCandidateDescriptor({
    candidateId: `binding_candidate_${handoffItem.handoffItemId}`,
    sourceHandoffItemId: handoffItem.handoffItemId,
    sourceInventoryItemId: handoffItem.sourceInventoryItemId,
    selectedReadItemId,
    selectedEvidenceRequestId,
    targetEvidenceId: handoffItem.targetEvidenceId,
    expectedAuthority: selectedItem?.expectedAuthority ?? (handoffItem.expectedAuthority as ProofOwnedEvidenceBindingCandidateAuthority),
    evidenceKind: selectedItem?.evidenceKind ?? "unknown",
    pointerKind: handoffItem.pointerKind,
    selectedReadHashStrategy: selectedItem?.contentHashStrategy ?? "none",
    selectedReadHashValue: selectedItem?.contentHashValue ?? "",
    candidateStatus,
    blockedReason: reason,
    canBindNow: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false
  });
}

export function buildProofOwnedEvidenceBindingCandidateResult(
  policyData: unknown,
  handoffResultData: unknown,
  diffReadinessData: unknown,
  commandReadinessData: unknown,
  ciReadinessData: unknown,
  inventoryResultData: unknown,
  selectedReadResultData: unknown
): ProofOwnedEvidenceBindingCandidateResult {
  const policy = validateProofOwnedEvidenceBindingCandidatePolicy(policyData);
  const handoff = validateProofOwnedEvidencePointerHandoffResult(handoffResultData);
  const diff = validateDeterministicDiffReadinessResult(diffReadinessData);
  const command = validateVerificationCommandReadinessResult(commandReadinessData);
  const ci = validateContinuousIntegrationStatusReadinessResult(ciReadinessData);
  const inventory = validateReadOnlyWorkspaceInventoryAdapterResult(inventoryResultData);
  const selected = validateSelectedEvidenceReaderResultShape(selectedReadResultData);
  const duplicateTargets = new Set(duplicateIds(handoff.items.map((entry) => entry.targetEvidenceId)));
  const candidates = handoff.items.map((handoffItem) => buildCandidate(policy, handoff, diff, command, ci, inventory, selected, handoffItem, duplicateTargets));
  const status = deriveResultStatus(candidates);
  return validateProofOwnedEvidenceBindingCandidateResult({
    contract: PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    resultId: `${handoff.handoffResultId}_binding_candidates`,
    policyId: policy.policyId,
    handoffResultId: handoff.handoffResultId,
    diffReadinessResultId: diff.readinessResultId,
    commandReadinessResultId: command.readinessResultId,
    ciReadinessResultId: ci.readinessResultId,
    inventoryResultId: inventory.resultId,
    selectedReadResultId: selected.resultId,
    status,
    candidates,
    readyCandidateIds: candidates.filter((entry) => entry.candidateStatus === "ready_for_binding_review").map((entry) => entry.candidateId),
    waitingCandidateIds: candidates.filter((entry) => entry.candidateStatus === "waiting_for_evidence").map((entry) => entry.candidateId),
    blockedCandidateIds: candidates.filter((entry) => entry.candidateStatus === "blocked_by_policy").map((entry) => entry.candidateId),
    failedCandidateIds: candidates.filter((entry) => entry.candidateStatus === "failed_metadata_check").map((entry) => entry.candidateId),
    targetEvidenceIds: candidates.map((entry) => entry.targetEvidenceId),
    selectedReadItemIds: candidates.map((entry) => entry.selectedReadItemId),
    canBindNow: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function softCandidate(data: unknown, index: number): SoftCandidate {
  try {
    return { ...validateProofOwnedEvidenceBindingCandidateDescriptor(data), shapeErrors: [] };
  } catch (error) {
    const obj = typeof data === "object" && data !== null ? data as Record<string, unknown> : {};
    const candidateId = typeof obj.candidateId === "string" && COMPACT_IDENTIFIER.test(obj.candidateId) ? obj.candidateId : `invalid_candidate_${index}`;
    return {
      candidateId,
      sourceHandoffItemId: typeof obj.sourceHandoffItemId === "string" && COMPACT_IDENTIFIER.test(obj.sourceHandoffItemId) ? obj.sourceHandoffItemId : `invalid_handoff_${index}`,
      sourceInventoryItemId: typeof obj.sourceInventoryItemId === "string" && COMPACT_IDENTIFIER.test(obj.sourceInventoryItemId) ? obj.sourceInventoryItemId : `invalid_inventory_${index}`,
      selectedReadItemId: typeof obj.selectedReadItemId === "string" && COMPACT_IDENTIFIER.test(obj.selectedReadItemId) ? obj.selectedReadItemId : `invalid_selected_read_${index}`,
      selectedEvidenceRequestId: typeof obj.selectedEvidenceRequestId === "string" && COMPACT_IDENTIFIER.test(obj.selectedEvidenceRequestId) ? obj.selectedEvidenceRequestId : `invalid_selected_request_${index}`,
      targetEvidenceId: typeof obj.targetEvidenceId === "string" && COMPACT_IDENTIFIER.test(obj.targetEvidenceId) ? obj.targetEvidenceId : `invalid_target_${index}`,
      expectedAuthority: typeof obj.expectedAuthority === "string" && (VALID_AUTHORITIES as Set<string>).has(obj.expectedAuthority) ? obj.expectedAuthority as ProofOwnedEvidenceBindingCandidateAuthority : "A4",
      evidenceKind: typeof obj.evidenceKind === "string" && (VALID_EVIDENCE_KINDS as Set<string>).has(obj.evidenceKind) ? obj.evidenceKind as ProofOwnedEvidenceBindingCandidateEvidenceKind : "unknown",
      pointerKind: typeof obj.pointerKind === "string" && (VALID_POINTER_KINDS as Set<string>).has(obj.pointerKind) ? obj.pointerKind as ProofOwnedEvidenceBindingCandidatePointerKind : "workspace_inventory_pointer",
      selectedReadHashStrategy: typeof obj.selectedReadHashStrategy === "string" && (VALID_HASH_STRATEGIES as Set<string>).has(obj.selectedReadHashStrategy) ? obj.selectedReadHashStrategy as ProofOwnedEvidenceBindingCandidateHashStrategy : "none",
      selectedReadHashValue: typeof obj.selectedReadHashValue === "string" ? obj.selectedReadHashValue : "",
      candidateStatus: typeof obj.candidateStatus === "string" && (VALID_CANDIDATE_STATUSES as Set<string>).has(obj.candidateStatus) ? obj.candidateStatus as ProofOwnedEvidenceBindingCandidateStatus : "failed_metadata_check",
      blockedReason: typeof obj.blockedReason === "string" && (VALID_BLOCKED_REASONS as Set<string>).has(obj.blockedReason) ? obj.blockedReason as ProofOwnedEvidenceBindingCandidateBlockedReason : "unsafe_metadata",
      canBindNow: false,
      canWriteLedger: false,
      canCloseObligations: false,
      rawContentAllowed: false,
      selectedReadHashIsProof: false,
      shapeErrors: [error instanceof Error ? error.message.replace(/\s+/g, "_").slice(0, 96) : "invalid_candidate_shape"]
    };
  }
}

function failedAuditFromUnknown(policyData: unknown, resultData: unknown, notes: string[]): ProofOwnedEvidenceBindingCandidateAuditResult {
  const policyId = typeof policyData === "object" && policyData !== null && typeof (policyData as Record<string, unknown>).policyId === "string"
    ? safeCompactId((policyData as Record<string, unknown>).policyId as string)
    : "unknown_policy";
  const resultId = typeof resultData === "object" && resultData !== null && typeof (resultData as Record<string, unknown>).resultId === "string"
    ? safeCompactId((resultData as Record<string, unknown>).resultId as string)
    : "unknown_result";
  return validateProofOwnedEvidenceBindingCandidateAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    status: "failed",
    resultId,
    policyId,
    checkedCandidateIds: [],
    checkedTargetEvidenceIds: [],
    checkedSelectedReadItemIds: [],
    duplicateCandidateIds: [],
    duplicateTargetEvidenceIds: [],
    sourceMismatchCandidateIds: [],
    targetMismatchCandidateIds: [],
    authorityBlockedCandidateIds: [],
    invalidBoundaryFlagIds: [],
    unsafeMetadataIds: ["contract_shape"],
    notes: uniqueInOrder(notes),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditProofOwnedEvidenceBindingCandidates(
  policyData: unknown,
  candidateResultData: unknown,
  handoffResultData: unknown,
  diffReadinessData: unknown,
  commandReadinessData: unknown,
  ciReadinessData: unknown,
  inventoryResultData: unknown,
  selectedReadResultData: unknown
): ProofOwnedEvidenceBindingCandidateAuditResult {
  let policy: ProofOwnedEvidenceBindingCandidatePolicy;
  let resultShape: Record<string, unknown>;
  let handoff: ProofOwnedEvidencePointerHandoffResult;
  let inventory: ReadOnlyWorkspaceInventoryAdapterResult;
  let selected: SelectedEvidenceReaderResultShape;
  try {
    policy = validateProofOwnedEvidenceBindingCandidatePolicy(policyData);
    validateDeterministicDiffReadinessResult(diffReadinessData);
    validateVerificationCommandReadinessResult(commandReadinessData);
    validateContinuousIntegrationStatusReadinessResult(ciReadinessData);
    handoff = validateProofOwnedEvidencePointerHandoffResult(handoffResultData);
    inventory = validateReadOnlyWorkspaceInventoryAdapterResult(inventoryResultData);
    selected = validateSelectedEvidenceReaderResultShape(selectedReadResultData);
    resultShape = requireObj(candidateResultData, "ProofOwnedEvidenceBindingCandidateResult");
    assertCompactEnvelope(resultShape, "ProofOwnedEvidenceBindingCandidateResult");
    rejectUnknown(resultShape, RESULT_KEYS, "ProofOwnedEvidenceBindingCandidateResult");
    requireContract(resultShape.contract, "ProofOwnedEvidenceBindingCandidateResult.contract");
    requireVersion(resultShape.version, "ProofOwnedEvidenceBindingCandidateResult.version");
    requireCompactId(resultShape.resultId, "ProofOwnedEvidenceBindingCandidateResult.resultId");
    requireCompactId(resultShape.policyId, "ProofOwnedEvidenceBindingCandidateResult.policyId");
    requireEnum<ProofOwnedEvidenceBindingCandidateResultStatus>(resultShape.status, VALID_RESULT_STATUSES, "ProofOwnedEvidenceBindingCandidateResult.status");
    requireFalse(resultShape.canBindNow, "ProofOwnedEvidenceBindingCandidateResult.canBindNow");
    requireFalse(resultShape.canWriteLedger, "ProofOwnedEvidenceBindingCandidateResult.canWriteLedger");
    requireFalse(resultShape.canCloseObligations, "ProofOwnedEvidenceBindingCandidateResult.canCloseObligations");
    requireFalse(resultShape.rawContentAllowed, "ProofOwnedEvidenceBindingCandidateResult.rawContentAllowed");
    requireFalse(resultShape.selectedReadHashIsProof, "ProofOwnedEvidenceBindingCandidateResult.selectedReadHashIsProof");
    requireTrue(resultShape.currentBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateResult.currentBehaviorUnchanged");
    requireTrue(resultShape.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidenceBindingCandidateResult.proofSurfaceBehaviorUnchanged");
    requireTrue(resultShape.noRuntimeProofBehavior, "ProofOwnedEvidenceBindingCandidateResult.noRuntimeProofBehavior");
    if (!Array.isArray(resultShape.candidates)) throw new Error("ProofOwnedEvidenceBindingCandidateResult.candidates must be array");
  } catch (error) {
    return failedAuditFromUnknown(policyData, candidateResultData, [
      "contract_shape_invalid",
      error instanceof Error ? error.message.replace(/\s+/g, "_").slice(0, 120) : "unknown_error"
    ]);
  }

  const rawCandidates = resultShape.candidates as unknown[];
  const candidates = rawCandidates.map((entry, index) => softCandidate(entry, index));
  const candidateIds = candidates.map((entry) => entry.candidateId);
  const targetEvidenceIds = candidates.map((entry) => entry.targetEvidenceId);
  const selectedReadItemIds = candidates.map((entry) => entry.selectedReadItemId);
  const duplicateCandidateIds = duplicateIds(candidateIds);
  const duplicateTargetEvidenceIds = duplicateIds(targetEvidenceIds);
  const handoffById = new Map(handoff.items.map((entry) => [entry.handoffItemId, entry]));
  const inventoryById = new Map(inventory.items.map((entry) => [entry.itemId, entry]));
  const selectedById = new Map(selected.items.map((entry) => [entry.itemId, entry]));
  const sourceMismatchCandidateIds = candidates
    .filter((entry) => {
      if (entry.candidateStatus === "waiting_for_evidence") return false;
      const handoffItem = handoffById.get(entry.sourceHandoffItemId);
      const inventoryItem = inventoryById.get(entry.sourceInventoryItemId);
      const selectedItem = selectedById.get(entry.selectedReadItemId);
      return !handoffItem || !inventoryItem || !selectedItem || handoffItem.sourceInventoryItemId !== entry.sourceInventoryItemId || selectedItem.sourceInventoryItemId !== entry.sourceInventoryItemId;
    })
    .map((entry) => entry.candidateId);
  const targetMismatchCandidateIds = candidates
    .filter((entry) => {
      const handoffItem = handoffById.get(entry.sourceHandoffItemId);
      const selectedItem = selectedById.get(entry.selectedReadItemId);
      return (handoffItem && handoffItem.targetEvidenceId !== entry.targetEvidenceId) || (selectedItem && selectedItem.targetEvidenceId !== entry.targetEvidenceId);
    })
    .map((entry) => entry.candidateId);
  const authorityBlockedCandidateIds = candidates
    .filter((entry) => entry.candidateStatus === "ready_for_binding_review" && !policy.allowedAuthorities.includes(entry.expectedAuthority))
    .map((entry) => entry.candidateId);
  const invalidBoundaryFlagIds = [
    ...(resultShape.canBindNow !== false || resultShape.canWriteLedger !== false || resultShape.canCloseObligations !== false || resultShape.rawContentAllowed !== false || resultShape.selectedReadHashIsProof !== false ? ["result_boundary_flags"] : []),
    ...candidates.filter((entry) => entry.canBindNow !== false || entry.canWriteLedger !== false || entry.canCloseObligations !== false || entry.rawContentAllowed !== false || entry.selectedReadHashIsProof !== false).map((entry) => entry.candidateId)
  ];
  const unsafeMetadataIds = uniqueInOrder([
    ...scanUnsafeClaims([policyData, candidateResultData, handoffResultData, diffReadinessData, commandReadinessData, ciReadinessData, inventoryResultData, selectedReadResultData], "binding_candidate_metadata"),
    ...(!metadataFlagsUnchanged(policyData) || !metadataFlagsUnchanged(candidateResultData) || !metadataFlagsUnchanged(handoffResultData) || !metadataFlagsUnchanged(diffReadinessData) || !metadataFlagsUnchanged(commandReadinessData) || !metadataFlagsUnchanged(ciReadinessData) || !metadataFlagsUnchanged(inventoryResultData) || !metadataFlagsUnchanged(selectedReadResultData) ? ["metadata_flags"] : []),
    ...candidates.filter((entry) => entry.shapeErrors.length > 0).map((entry) => entry.candidateId)
  ]);
  const notes: string[] = [];
  try {
    const readyCandidateIds = requireCompactIdArray(resultShape.readyCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.readyCandidateIds");
    const waitingCandidateIds = requireCompactIdArray(resultShape.waitingCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.waitingCandidateIds");
    const blockedCandidateIds = requireCompactIdArray(resultShape.blockedCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.blockedCandidateIds");
    const failedCandidateIds = requireCompactIdArray(resultShape.failedCandidateIds, "ProofOwnedEvidenceBindingCandidateResult.failedCandidateIds");
    const resultTargetEvidenceIds = requireCompactIdArray(resultShape.targetEvidenceIds, "ProofOwnedEvidenceBindingCandidateResult.targetEvidenceIds");
    const resultSelectedReadItemIds = requireCompactIdArray(resultShape.selectedReadItemIds, "ProofOwnedEvidenceBindingCandidateResult.selectedReadItemIds");
    rejectDuplicateIds([...readyCandidateIds, ...waitingCandidateIds, ...blockedCandidateIds, ...failedCandidateIds], "ProofOwnedEvidenceBindingCandidateResult status ids");
    if (!bucketMatches(readyCandidateIds, candidates.filter((entry) => entry.candidateStatus === "ready_for_binding_review").map((entry) => entry.candidateId))) notes.push("ready_candidate_ids_mismatch");
    if (!bucketMatches(waitingCandidateIds, candidates.filter((entry) => entry.candidateStatus === "waiting_for_evidence").map((entry) => entry.candidateId))) notes.push("waiting_candidate_ids_mismatch");
    if (!bucketMatches(blockedCandidateIds, candidates.filter((entry) => entry.candidateStatus === "blocked_by_policy").map((entry) => entry.candidateId))) notes.push("blocked_candidate_ids_mismatch");
    if (!bucketMatches(failedCandidateIds, candidates.filter((entry) => entry.candidateStatus === "failed_metadata_check").map((entry) => entry.candidateId))) notes.push("failed_candidate_ids_mismatch");
    if (!bucketMatches(resultTargetEvidenceIds, targetEvidenceIds)) notes.push("target_evidence_ids_mismatch");
    if (!bucketMatches(resultSelectedReadItemIds, selectedReadItemIds)) notes.push("selected_read_item_ids_mismatch");
  } catch {
    notes.push("candidate_result_bucket_invalid");
  }
  const failed =
    duplicateCandidateIds.length > 0 ||
    duplicateTargetEvidenceIds.length > 0 ||
    sourceMismatchCandidateIds.length > 0 ||
    targetMismatchCandidateIds.length > 0 ||
    authorityBlockedCandidateIds.length > 0 ||
    invalidBoundaryFlagIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    notes.length > 0;
  const blocked = !failed && candidates.some((entry) => entry.candidateStatus === "blocked_by_policy");
  const partial = !failed && !blocked && candidates.some((entry) => entry.candidateStatus === "waiting_for_evidence");
  const status: ProofOwnedEvidenceBindingCandidateAuditStatus = failed ? "failed" : blocked ? "blocked" : partial ? "partial" : "passed";
  return validateProofOwnedEvidenceBindingCandidateAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
    status,
    resultId: requireCompactId(resultShape.resultId, "ProofOwnedEvidenceBindingCandidateResult.resultId"),
    policyId: policy.policyId,
    checkedCandidateIds: uniqueInOrder(candidateIds),
    checkedTargetEvidenceIds: uniqueInOrder(targetEvidenceIds),
    checkedSelectedReadItemIds: uniqueInOrder(selectedReadItemIds),
    duplicateCandidateIds: uniqueInOrder(duplicateCandidateIds),
    duplicateTargetEvidenceIds: uniqueInOrder(duplicateTargetEvidenceIds),
    sourceMismatchCandidateIds: uniqueInOrder(sourceMismatchCandidateIds),
    targetMismatchCandidateIds: uniqueInOrder(targetMismatchCandidateIds),
    authorityBlockedCandidateIds: uniqueInOrder(authorityBlockedCandidateIds),
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds),
    unsafeMetadataIds,
    notes: notes.length > 0 ? uniqueInOrder(notes) : ["compact_candidate_metadata_only"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
