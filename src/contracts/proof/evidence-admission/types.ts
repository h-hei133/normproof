import type { EvidenceAuthority } from "../../base/types.js";

export type EvidenceAdmissionHashStrategy = "none" | "sha256";

export type EvidenceAdmissionAuthority = Extract<EvidenceAuthority, "A0" | "A1">;

export type EvidenceAdmissionPolicy = {
  readonly policyId: string;
  readonly allowedAuthorities: readonly EvidenceAdmissionAuthority[];
  readonly maximumDeclaredEvidenceByteSize: number;
};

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
  policy: EvidenceAdmissionPolicy;
  eligibility: EvidenceAdmissionEligibility;
  candidates: EvidenceCandidate[];
};

export type EvidenceAdmissionAttempt = {
  attemptId: string;
  policy: EvidenceAdmissionPolicy;
  eligibility: EvidenceAdmissionEligibility;
  candidates: EvidenceCandidate[];
  policyFingerprint: string;
  eligibilityFingerprint: string;
  candidateSetFingerprint: string;
  candidateCount: number;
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
  disposition: "admitted";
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
  disposition: "rejected";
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
  attemptId: string;
  policyFingerprint: string;
  eligibilityId: string;
  eligibilityStatus: "eligible" | "ineligible";
  eligibilityFingerprint: string;
  candidateSetFingerprint: string;
  candidateCount: number;
  decision: EvidenceAdmissionDecision;
  admittedEvidencePointers: AdmittedEvidencePointer[];
  rejectedEvidenceItems: RejectedEvidenceItem[];
  issueIds: EvidenceAdmissionResultIssueId[];
  proofBoundary: EvidenceAdmissionProofBoundary;
};

export type EvidenceAdmissionAudit = {
  auditId: string;
  attemptId: string;
  resultId: string;
  status: "passed" | "failed";
  canonicalResultHash: string;
  admittedPointerIds: string[];
  rejectedItemIds: string[];
  issueIds: string[];
  proofBoundary: EvidenceAdmissionProofBoundary;
};

export type EvidenceAdmissionOutput = {
  attempt: EvidenceAdmissionAttempt;
  result: EvidenceAdmissionResult;
  audit: EvidenceAdmissionAudit;
};
