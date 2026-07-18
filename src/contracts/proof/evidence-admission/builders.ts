import { createHash } from "node:crypto";
import type { EvidenceAdmissionProofBoundary } from "./types.js";
import type {
  AdmittedEvidencePointer,
  EvidenceAdmissionResult,
  RejectedEvidenceItem
} from "./types.js";

function sha256(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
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
    candidateId: item.candidateId,
    targetEvidenceId: item.targetEvidenceId,
    sourceIdentity: item.sourceIdentity,
    reasonCodes: [...item.reasonCodes].sort()
  })}`;
}

export function evidenceAdmissionResultIdentity(result: Omit<EvidenceAdmissionResult, "resultId">): string {
  return `evidence_admission_${sha256({
    eligibilityId: result.eligibilityId,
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
    eligibilityId: result.eligibilityId,
    decision: result.decision,
    admittedEvidencePointers: result.admittedEvidencePointers,
    rejectedEvidenceItems: result.rejectedEvidenceItems,
    issueIds: result.issueIds,
    proofBoundary: result.proofBoundary
  });
}
