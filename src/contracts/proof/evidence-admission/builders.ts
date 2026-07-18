import { createHash } from "node:crypto";
import { canonicalEvidenceAdmissionEligibility } from "./canonical.js";
import type { EvidenceAdmissionProofBoundary } from "./types.js";
import type {
  AdmittedEvidencePointer,
  EvidenceAdmissionAttempt,
  EvidenceAdmissionEligibility,
  EvidenceAdmissionPolicy,
  EvidenceAdmissionResult,
  EvidenceCandidate,
  RejectedEvidenceItem
} from "./types.js";

function sha256(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function canonicalPolicyBody(
  policy: Omit<EvidenceAdmissionPolicy, "policyId">
): Omit<EvidenceAdmissionPolicy, "policyId"> {
  return {
    allowedAuthorities: [...policy.allowedAuthorities].sort(),
    maximumDeclaredEvidenceByteSize: policy.maximumDeclaredEvidenceByteSize
  };
}

export function evidenceAdmissionPolicyIdentity(
  policy: Omit<EvidenceAdmissionPolicy, "policyId">
): string {
  return `evidence_admission_policy_${sha256(canonicalPolicyBody(policy))}`;
}

export function evidenceAdmissionPolicyFingerprint(policy: EvidenceAdmissionPolicy): string {
  return sha256({
    policyId: policy.policyId,
    ...canonicalPolicyBody(policy)
  });
}

function canonicalCandidate(candidate: EvidenceCandidate): EvidenceCandidate {
  return {
    candidateId: candidate.candidateId,
    targetEvidenceId: candidate.targetEvidenceId,
    sourceIdentity: candidate.sourceIdentity,
    normalizedPath: candidate.normalizedPath,
    authority: candidate.authority,
    byteSize: candidate.byteSize,
    hashStrategy: candidate.hashStrategy,
    hashValue: candidate.hashValue,
    sourceKind: candidate.sourceKind
  };
}

export function canonicalEvidenceAdmissionCandidates(
  candidates: readonly EvidenceCandidate[]
): EvidenceCandidate[] {
  return candidates.map(canonicalCandidate).sort((left, right) => {
    const leftText = JSON.stringify(left);
    const rightText = JSON.stringify(right);
    return leftText < rightText ? -1 : leftText > rightText ? 1 : 0;
  });
}

export function evidenceAdmissionEligibilityFingerprint(
  eligibility: EvidenceAdmissionEligibility
): string {
  return sha256(canonicalEvidenceAdmissionEligibility(eligibility));
}

export function evidenceAdmissionCandidateSetFingerprint(
  candidates: readonly EvidenceCandidate[]
): string {
  return sha256(canonicalEvidenceAdmissionCandidates(candidates));
}

export function evidenceAdmissionAttemptIdentity(
  attempt: Omit<EvidenceAdmissionAttempt, "attemptId">
): string {
  return `evidence_admission_attempt_${sha256({
    policy: attempt.policy,
    eligibility: canonicalEvidenceAdmissionEligibility(attempt.eligibility),
    candidates: canonicalEvidenceAdmissionCandidates(attempt.candidates),
    policyFingerprint: attempt.policyFingerprint,
    eligibilityFingerprint: attempt.eligibilityFingerprint,
    candidateSetFingerprint: attempt.candidateSetFingerprint,
    candidateCount: attempt.candidateCount
  })}`;
}

export function evidenceAdmissionProofBoundary(): EvidenceAdmissionProofBoundary {
  return {
    eligibilityIsEvidence: false,
    candidateIsEvidence: false,
    admissionResultIsEvidence: false,
    automaticProofProjection: false,
    canMutateRunInputs: false,
    canEvaluateProof: false,
    canCloseObligations: false,
    canWriteVerdict: false,
    canWriteLedger: false,
    canPublishArtifacts: false,
    canReadFiles: false,
    canExecuteCommands: false
  };
}

export function evidenceAdmissionPointerIdentity(
  pointer: Omit<AdmittedEvidencePointer, "admittedEvidencePointerId">
): string {
  return `evidence_pointer_${sha256({
    disposition: pointer.disposition,
    candidateId: pointer.sourceCandidateId,
    targetEvidenceId: pointer.targetEvidenceId,
    sourceIdentity: pointer.sourceIdentity,
    normalizedPath: pointer.normalizedPath,
    authority: pointer.authority,
    byteSize: pointer.byteSize,
    hashStrategy: pointer.hashStrategy,
    hashValue: pointer.hashValue,
    sourceKind: pointer.sourceKind
  })}`;
}

export function evidenceAdmissionRejectionIdentity(
  item: Omit<RejectedEvidenceItem, "rejectionId">
): string {
  return `evidence_rejection_${sha256({
    disposition: item.disposition,
    candidateId: item.candidateId,
    targetEvidenceId: item.targetEvidenceId,
    sourceIdentity: item.sourceIdentity,
    reasonCodes: [...item.reasonCodes].sort()
  })}`;
}

export function evidenceAdmissionResultIdentity(result: Omit<EvidenceAdmissionResult, "resultId">): string {
  return `evidence_admission_${sha256({
    attemptId: result.attemptId,
    policyFingerprint: result.policyFingerprint,
    eligibilityId: result.eligibilityId,
    eligibilityStatus: result.eligibilityStatus,
    eligibilityFingerprint: result.eligibilityFingerprint,
    candidateSetFingerprint: result.candidateSetFingerprint,
    candidateCount: result.candidateCount,
    decision: result.decision,
    admittedEvidencePointers: result.admittedEvidencePointers,
    rejectedEvidenceItems: result.rejectedEvidenceItems,
    issueIds: result.issueIds,
    proofBoundary: result.proofBoundary
  })}`;
}

export function evidenceAdmissionCanonicalResultHash(result: EvidenceAdmissionResult): string {
  return sha256({
    resultId: result.resultId,
    attemptId: result.attemptId,
    policyFingerprint: result.policyFingerprint,
    eligibilityId: result.eligibilityId,
    eligibilityStatus: result.eligibilityStatus,
    eligibilityFingerprint: result.eligibilityFingerprint,
    candidateSetFingerprint: result.candidateSetFingerprint,
    candidateCount: result.candidateCount,
    decision: result.decision,
    admittedEvidencePointers: result.admittedEvidencePointers,
    rejectedEvidenceItems: result.rejectedEvidenceItems,
    issueIds: result.issueIds,
    proofBoundary: result.proofBoundary
  });
}
