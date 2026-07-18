import type { EvidenceAuthority } from "../../base/types.js";

export type EvidenceAdmissionHashStrategy = "none" | "sha256";

export type EvidenceAdmissionSourceKind =
  | "filesystem"
  | "command"
  | "runtime"
  | "task"
  | "human_approval"
  | "claim_metadata"
  | "process_metadata";

export type EvidenceAdmissionEligibility = {
  eligibilityId: string;
  eligible: boolean;
  reasonIds: string[];
};

export type EvidenceCandidate = {
  candidateId: string;
  targetEvidenceId: string;
  sourceIdentity: string;
  normalizedPath: string | null;
  authority: EvidenceAuthority;
  byteSize: number;
  hashStrategy: EvidenceAdmissionHashStrategy;
  hashValue: string;
  sourceKind: EvidenceAdmissionSourceKind;
};

export type EvidenceAdmissionInput = {
  eligibility: EvidenceAdmissionEligibility;
  candidates: EvidenceCandidate[];
};

export type EvidenceAdmissionProofBoundary = {
  eligibilityIsEvidence: false;
  candidateIsEvidence: false;
  admissionResultIsEvidence: false;
  automaticProofProjection: false;
  canMutateRunInputs: false;
  canEvaluateProof: false;
  canCloseObligations: false;
  canWriteVerdict: false;
  canWriteLedger: false;
  canPublishArtifacts: false;
  canReadFiles: false;
  canExecuteCommands: false;
};

export type EvidenceAdmissionReasonCode =
  | "admission_ineligible"
  | "identity_invalid"
  | "authority_not_allowed"
  | "source_kind_not_admissible"
  | "hash_metadata_missing"
  | "hash_value_invalid"
  | "byte_size_invalid"
  | "path_invalid"
  | "duplicate_candidate_conflict"
  | "target_evidence_conflict";

export type AdmittedEvidencePointer = {
  admittedEvidencePointerId: string;
  sourceCandidateId: string;
  targetEvidenceId: string;
  sourceIdentity: string;
  normalizedPath: string | null;
  authority: EvidenceAuthority;
  byteSize: number;
  hashStrategy: "sha256";
  hashValue: string;
  sourceKind: EvidenceAdmissionSourceKind;
};

export type RejectedEvidenceItem = {
  rejectionId: string;
  candidateId: string;
  targetEvidenceId: string;
  sourceIdentity: string;
  reasonCodes: EvidenceAdmissionReasonCode[];
};

export type EvidenceAdmissionDecision = "admitted" | "partial" | "rejected" | "ineligible";

export type EvidenceAdmissionResultIssueId = "no_candidates";

export type EvidenceAdmissionResult = {
  resultId: string;
  eligibilityId: string;
  decision: EvidenceAdmissionDecision;
  admittedEvidencePointers: AdmittedEvidencePointer[];
  rejectedEvidenceItems: RejectedEvidenceItem[];
  issueIds: EvidenceAdmissionResultIssueId[];
  proofBoundary: EvidenceAdmissionProofBoundary;
};

export type EvidenceAdmissionAudit = {
  auditId: string;
  resultId: string;
  status: "passed" | "failed";
  canonicalResultHash: string;
  admittedPointerIds: string[];
  rejectedItemIds: string[];
  issueIds: string[];
  proofBoundary: EvidenceAdmissionProofBoundary;
};

export type EvidenceAdmissionOutput = {
  result: EvidenceAdmissionResult;
  audit: EvidenceAdmissionAudit;
};
