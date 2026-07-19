import {
  buildProofEvidenceProjection,
  type BuildProofEvidenceProjectionInput,
  type ProofEvidenceProjection,
  type ProofProjectedEvidence
} from "../proof-evidence-projection/index.js";

export type ProofPreviewProjectedEvidence = ProofProjectedEvidence;
export type ProofPreviewProjection = ProofEvidenceProjection;
export type BuildProofPreviewProjectionInput = BuildProofEvidenceProjectionInput;

export function buildProofPreviewProjection(
  input: BuildProofPreviewProjectionInput
): ProofPreviewProjection {
  return buildProofEvidenceProjection(input, "proof_preview");
}
