import type {
  ProofOwnedEvidenceBindingCandidateAuditStatus,
  ProofOwnedEvidenceBindingCandidateAuthority,
  ProofOwnedEvidenceBindingCandidateBlockedReason,
  ProofOwnedEvidenceBindingCandidateEvidenceKind,
  ProofOwnedEvidenceBindingCandidateHashStrategy,
  ProofOwnedEvidenceBindingCandidatePointerKind,
  ProofOwnedEvidenceBindingCandidateResultStatus,
  ProofOwnedEvidenceBindingCandidateStatus,
  SelectedEvidenceDeniedReason,
  SelectedEvidenceItemKind,
  SelectedEvidenceReaderResultShape,
  SelectedEvidenceReadStatus
} from "./types.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION = "0.85" as const;
export const PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME = "ProjectDevelopmentProofOwnedEvidenceBindingCandidateRule" as const;

export const SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME = "ProjectDevelopmentSelectedEvidenceReaderAdapter" as const;
export const PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION = "0.84" as const;
export const COMPACT_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
export const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
export const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "finalAnswer", "evidenceContent"]);
export const FORBIDDEN_SENTINELS = ["RAW_COMMAND_OUTPUT_SENTINEL", "HOST_FINAL_ANSWER_SENTINEL", "RAW_FILE_BODY_SENTINEL"];
export const VALID_AUTHORITIES = new Set<ProofOwnedEvidenceBindingCandidateAuthority>(["A0", "A1", "A2", "A3", "A4"]);
export const READY_AUTHORITIES = new Set<ProofOwnedEvidenceBindingCandidateAuthority>(["A0", "A1"]);
export const VALID_EVIDENCE_KINDS = new Set<ProofOwnedEvidenceBindingCandidateEvidenceKind>([
  "source_file",
  "config_file",
  "verification_status_file",
  "changed_files_manifest",
  "command_status_pointer",
  "continuous_integration_status_pointer",
  "artifact_pointer",
  "unknown"
]);
export const VALID_POINTER_KINDS = new Set<ProofOwnedEvidenceBindingCandidatePointerKind>([
  "verification_command_status",
  "verification_exit_code_status",
  "artifact_pointer",
  "diff_pointer",
  "workspace_inventory_pointer",
  "human_approval_pointer"
]);
export const VALID_HASH_STRATEGIES = new Set<ProofOwnedEvidenceBindingCandidateHashStrategy>(["none", "sha256"]);
export const VALID_CANDIDATE_STATUSES = new Set<ProofOwnedEvidenceBindingCandidateStatus>([
  "ready_for_binding_review",
  "waiting_for_evidence",
  "blocked_by_policy",
  "failed_metadata_check"
]);
export const VALID_RESULT_STATUSES = new Set<ProofOwnedEvidenceBindingCandidateResultStatus>(["ready", "partial", "blocked", "failed"]);
export const VALID_AUDIT_STATUSES = new Set<ProofOwnedEvidenceBindingCandidateAuditStatus>(["passed", "partial", "blocked", "failed"]);
export const VALID_BLOCKED_REASONS = new Set<ProofOwnedEvidenceBindingCandidateBlockedReason>([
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
export const VALID_SELECTED_READ_STATUSES = new Set<SelectedEvidenceReadStatus>(["accepted", "denied", "missing", "oversized", "hash_mismatch", "unsupported_kind", "failed"]);
export const VALID_SELECTED_DENIED_REASONS = new Set<SelectedEvidenceDeniedReason>([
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
export const VALID_SELECTED_ITEM_KINDS = new Set<SelectedEvidenceItemKind>(["file", "directory", "missing", "symlink", "unknown"]);
export const VALID_SELECTED_RESULT_STATUSES = new Set<SelectedEvidenceReaderResultShape["status"]>(["passed", "partial", "blocked", "failed"]);

export const POLICY_KEYS = new Set([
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
export const DESCRIPTOR_KEYS = new Set([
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
export const RESULT_KEYS = new Set([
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
export const AUDIT_KEYS = new Set([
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
export const SELECTED_ITEM_KEYS = new Set([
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
export const SELECTED_RESULT_KEYS = new Set([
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
