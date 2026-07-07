import {
  validateAdmittedEvidencePointer,
  validateProofOwnedEvidenceAdmissionAudit,
  validateProofOwnedEvidenceAdmissionInput,
  validateProofOwnedEvidenceAdmissionPolicy,
  validateProofOwnedEvidenceAdmissionSet,
  validateRejectedEvidenceAdmissionItem
} from "./validators.js";

function parseJson(text: string, label: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`${label} must be valid JSON: ${(error as Error).message}`);
  }
}

export function parseProofOwnedEvidenceAdmissionPolicyText(text: string) {
  return validateProofOwnedEvidenceAdmissionPolicy(parseJson(text, "ProofOwnedEvidenceAdmissionPolicy"));
}

export function parseProofOwnedEvidenceAdmissionInputText(text: string) {
  return validateProofOwnedEvidenceAdmissionInput(parseJson(text, "ProofOwnedEvidenceAdmissionInput"));
}

export function parseProofOwnedEvidenceAdmissionSetText(text: string) {
  return validateProofOwnedEvidenceAdmissionSet(parseJson(text, "ProofOwnedEvidenceAdmissionSet"));
}

export function parseAdmittedEvidencePointerText(text: string) {
  return validateAdmittedEvidencePointer(parseJson(text, "AdmittedEvidencePointer"));
}

export function parseRejectedEvidenceAdmissionItemText(text: string) {
  return validateRejectedEvidenceAdmissionItem(parseJson(text, "RejectedEvidenceAdmissionItem"));
}

export function parseProofOwnedEvidenceAdmissionAuditText(text: string) {
  return validateProofOwnedEvidenceAdmissionAudit(parseJson(text, "ProofOwnedEvidenceAdmissionAudit"));
}
