import type {
  ContinuousIntegrationStatusReadinessResult
} from "../continuous-integration-status-pointer-policy-contracts/index.js";
import type {
  DeterministicDiffReadinessResult
} from "../deterministic-diff-evidence-policy-contracts/index.js";
import type {
  ProofOwnedEvidencePointerHandoffItem,
  ProofOwnedEvidencePointerHandoffResult
} from "../proof-owned-evidence-pointer-handoff-contracts/index.js";
import type {
  ReadOnlyWorkspaceInventoryAdapterResult
} from "../read-only-workspace-inventory-adapter-contracts/index.js";
import type {
  VerificationCommandReadinessResult
} from "../verification-command-observation-policy-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
  PROOF_OWNED_EVIDENCE_BINDING_CANDIDATE_CONTRACT_NAME,
  SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME
} from "./constants.js";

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

export type SelectedEvidenceReadStatus = "accepted" | "denied" | "missing" | "oversized" | "hash_mismatch" | "unsupported_kind" | "failed";
export type SelectedEvidenceDeniedReason =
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
export type SelectedEvidenceItemKind = "file" | "directory" | "missing" | "symlink" | "unknown";
export type SelectedEvidenceReaderItemShape = {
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
export type SelectedEvidenceReaderResultShape = {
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
export type SoftCandidate = ProofOwnedEvidenceBindingCandidateDescriptor & { shapeErrors: string[] };
