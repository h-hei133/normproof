import type {
  ProofOwnedEvidenceBindingCandidateAuditResult,
  ProofOwnedEvidenceBindingCandidateDescriptor,
  ProofOwnedEvidenceBindingCandidatePolicy,
  ProofOwnedEvidenceBindingCandidateResult
} from "./types.js";
import {
  validateProofOwnedEvidenceBindingCandidateAuditResult,
  validateProofOwnedEvidenceBindingCandidateDescriptor,
  validateProofOwnedEvidenceBindingCandidatePolicy,
  validateProofOwnedEvidenceBindingCandidateResult
} from "./validators.js";

function parseJsonText(text: string, label: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${label} must be valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function parseProofOwnedEvidenceBindingCandidatePolicyText(text: string): ProofOwnedEvidenceBindingCandidatePolicy {
  return validateProofOwnedEvidenceBindingCandidatePolicy(parseJsonText(text, "ProofOwnedEvidenceBindingCandidatePolicy"));
}

export function parseProofOwnedEvidenceBindingCandidateDescriptorText(text: string): ProofOwnedEvidenceBindingCandidateDescriptor {
  return validateProofOwnedEvidenceBindingCandidateDescriptor(parseJsonText(text, "ProofOwnedEvidenceBindingCandidateDescriptor"));
}

export function parseProofOwnedEvidenceBindingCandidateResultText(text: string): ProofOwnedEvidenceBindingCandidateResult {
  return validateProofOwnedEvidenceBindingCandidateResult(parseJsonText(text, "ProofOwnedEvidenceBindingCandidateResult"));
}

export function parseProofOwnedEvidenceBindingCandidateAuditResultText(text: string): ProofOwnedEvidenceBindingCandidateAuditResult {
  return validateProofOwnedEvidenceBindingCandidateAuditResult(parseJsonText(text, "ProofOwnedEvidenceBindingCandidateAuditResult"));
}
