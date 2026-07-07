import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION
} from "./constants.js";
import {
  findProofOwnedEvidenceAdmissionRawContentCarrierIds,
  proofOwnedEvidenceAdmissionBoundaryFlags,
  proofOwnedEvidenceAdmissionRuntimeBoundaryFlags,
  validateProofOwnedEvidenceAdmissionAudit,
  validateProofOwnedEvidenceAdmissionPolicy,
  validateProofOwnedEvidenceAdmissionSet
} from "./validators.js";
import type {
  ProofOwnedEvidenceAdmissionAudit,
  ProofOwnedEvidenceAdmissionPolicy,
  ProofOwnedEvidenceAdmissionProofBoundary,
  ProofOwnedEvidenceAdmissionSet
} from "./types.js";

function invalidBoundaryFlags(boundary: ProofOwnedEvidenceAdmissionProofBoundary): string[] {
  return Object.entries(boundary)
    .filter(([, value]) => value !== false)
    .map(([key]) => key);
}

function rawInvalidBoundaryFlags(data: unknown): string[] {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return [];
  const boundary = (data as { proofBoundary?: unknown }).proofBoundary;
  if (typeof boundary !== "object" || boundary === null || Array.isArray(boundary)) return [];
  return Object.entries(boundary as Record<string, unknown>)
    .filter(([, value]) => value !== false)
    .map(([key]) => key);
}

function bucketMismatchIds(set: ProofOwnedEvidenceAdmissionSet): string[] {
  const mismatchIds: string[] = [];
  if (set.admissionDecision === "admitted" && (set.admittedEvidencePointers.length === 0 || set.rejectedAdmissionItems.length > 0)) {
    mismatchIds.push("admitted_decision_bucket_mismatch");
  }
  if (set.admissionDecision === "rejected" && set.rejectedAdmissionItems.length === 0) {
    mismatchIds.push("rejected_decision_bucket_mismatch");
  }
  if (set.admissionDecision === "needs_observation" && set.admittedEvidencePointers.length > 0) {
    mismatchIds.push("needs_observation_decision_bucket_mismatch");
  }
  if (set.admissionDecision === "failed" && set.admittedEvidencePointers.length > 0) {
    mismatchIds.push("failed_decision_bucket_mismatch");
  }
  return mismatchIds;
}

export function auditProofOwnedEvidenceAdmissionSet(policyData: unknown, setData: unknown): ProofOwnedEvidenceAdmissionAudit {
  const policy: ProofOwnedEvidenceAdmissionPolicy = validateProofOwnedEvidenceAdmissionPolicy(policyData);
  const rawBoundaryFlagIds = rawInvalidBoundaryFlags(setData);
  const safeSetData = typeof setData === "object" && setData !== null && !Array.isArray(setData)
    ? { ...setData, proofBoundary: proofOwnedEvidenceAdmissionBoundaryFlags() }
    : setData;
  const set: ProofOwnedEvidenceAdmissionSet = validateProofOwnedEvidenceAdmissionSet(safeSetData);
  const invalidBoundaryFlagIds = [...new Set([...rawBoundaryFlagIds, ...invalidBoundaryFlags(set.proofBoundary)])];
  const mismatchIds = bucketMismatchIds(set);
  const rawContentCarrierIds = findProofOwnedEvidenceAdmissionRawContentCarrierIds(set);
  const status = invalidBoundaryFlagIds.length === 0 && mismatchIds.length === 0 && rawContentCarrierIds.length === 0
    ? "passed"
    : "failed";

  return validateProofOwnedEvidenceAdmissionAudit({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
    status,
    admissionSetId: set.admissionSetId,
    policyId: policy.policyId,
    reconciliationId: set.reconciliationId,
    intakeId: set.intakeId,
    admittedEvidencePointerIds: set.admittedEvidencePointers.map((item) => item.admittedEvidencePointerId),
    rejectedAdmissionItemIds: set.rejectedAdmissionItems.map((item) => item.rejectedAdmissionItemId),
    invalidBoundaryFlagIds,
    bucketMismatchIds: mismatchIds,
    rawContentCarrierIds,
    notes: set.admissionDecision === "admitted"
      ? ["Admission set contains metadata pointers for later controlled proof re-evaluation input."]
      : ["Admission set did not admit proof evidence."],
    proofBoundary: set.proofBoundary,
    ...proofOwnedEvidenceAdmissionRuntimeBoundaryFlags()
  });
}
