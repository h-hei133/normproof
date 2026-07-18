import type {
  EvidenceAdmissionDecision,
  EvidenceAdmissionHashStrategy,
  EvidenceAdmissionReasonCode,
  EvidenceAdmissionResultIssueId,
  EvidenceAdmissionSourceKind
} from "./types.js";

export const EVIDENCE_ADMISSION_MAX_CANDIDATES = 256;
export const EVIDENCE_ADMISSION_MAX_ID_LENGTH = 256;
export const EVIDENCE_ADMISSION_MAX_SOURCE_IDENTITY_LENGTH = 512;
export const EVIDENCE_ADMISSION_MAX_PATH_LENGTH = 4096;
export const EVIDENCE_ADMISSION_MAX_BYTE_SIZE = 64 * 1024 * 1024;

export const EVIDENCE_ADMISSION_HASH_STRATEGIES = new Set<EvidenceAdmissionHashStrategy>([
  "none",
  "sha256"
]);

export const EVIDENCE_ADMISSION_SOURCE_KINDS = new Set<EvidenceAdmissionSourceKind>([
  "filesystem",
  "command",
  "runtime",
  "task",
  "human_approval",
  "claim_metadata",
  "process_metadata"
]);

export const EVIDENCE_ADMISSION_DECISIONS = new Set<EvidenceAdmissionDecision>([
  "admitted",
  "partial",
  "rejected",
  "ineligible"
]);

export const EVIDENCE_ADMISSION_REASON_CODES = new Set<EvidenceAdmissionReasonCode>([
  "admission_ineligible",
  "identity_invalid",
  "authority_not_allowed",
  "source_kind_not_admissible",
  "hash_metadata_missing",
  "hash_value_invalid",
  "byte_size_invalid",
  "path_invalid",
  "duplicate_candidate_conflict",
  "target_evidence_conflict"
]);

export const EVIDENCE_ADMISSION_RESULT_ISSUE_IDS = new Set<EvidenceAdmissionResultIssueId>([
  "no_candidates"
]);
