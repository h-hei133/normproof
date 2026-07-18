import type { EvidenceAdmissionProofBoundary } from "./types.js";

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
