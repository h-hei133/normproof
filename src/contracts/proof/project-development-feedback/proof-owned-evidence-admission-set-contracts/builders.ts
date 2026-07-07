import {
  ADMISSIBLE_AUTHORITIES,
  ADMISSIBLE_SHADOW_LEDGER_STATUSES,
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
  PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME
} from "./constants.js";
import {
  proofOwnedEvidenceAdmissionBoundaryFlags,
  proofOwnedEvidenceAdmissionRuntimeBoundaryFlags,
  validateProofOwnedEvidenceAdmissionInput,
  validateProofOwnedEvidenceAdmissionPolicy,
  validateProofOwnedEvidenceAdmissionSet
} from "./validators.js";
import type {
  AdmittedEvidencePointer,
  ProofOwnedEvidenceAdmissionDecision,
  ProofOwnedEvidenceAdmissionInput,
  ProofOwnedEvidenceAdmissionPolicy,
  ProofOwnedEvidenceAdmissionSet,
  RejectedEvidenceAdmissionItem,
  RejectedEvidenceAdmissionReasonCode
} from "./types.js";
import type {
  AgentEvidenceReturn
} from "../agent-result-intake-contracts/index.js";
import type {
  ProofOwnedEvidenceBindingCandidateDescriptor,
  SelectedEvidenceReaderItemShape
} from "../proof-owned-evidence-binding-candidate-contracts/index.js";
import type {
  ProofOwnedBindingApprovalDecisionItem
} from "../proof-owned-binding-approval-gate-contracts/index.js";

export function defaultProofOwnedEvidenceAdmissionPolicy(overrides: Partial<ProofOwnedEvidenceAdmissionPolicy> = {}): ProofOwnedEvidenceAdmissionPolicy {
  return validateProofOwnedEvidenceAdmissionPolicy({
    contract: PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
    policyId: "proof_owned_evidence_admission_policy",
    requiresAcceptedReconciliation: true,
    requiresProofAdmissionReady: true,
    requiresPassedSelectedReadResult: true,
    requiresAcceptedSelectedReadItem: true,
    requiresHashMetadata: true,
    allowedAuthorities: [...ADMISSIBLE_AUTHORITIES],
    requiresAcceptedSourceEvidenceReturn: true,
    requiresReadyCandidate: true,
    requiresApprovedShadowBindingGate: true,
    allowedShadowLedgerPreviewStatuses: [...ADMISSIBLE_SHADOW_LEDGER_STATUSES],
    proofBoundary: proofOwnedEvidenceAdmissionBoundaryFlags(),
    ...proofOwnedEvidenceAdmissionRuntimeBoundaryFlags(),
    ...overrides
  });
}

function pointerId(itemId: string): string {
  return `admitted_${itemId}`;
}

function rejectedId(itemId: string, reasonCode: RejectedEvidenceAdmissionReasonCode): string {
  return `rejected_${itemId}_${reasonCode}`;
}

function acceptedEvidenceReturnFor(input: ProofOwnedEvidenceAdmissionInput, item: SelectedEvidenceReaderItemShape): AgentEvidenceReturn | null {
  return input.intake.agentResult.evidenceReturns.find((evidenceReturn) =>
    input.reconciliation.acceptedEvidenceReturnIds.includes(evidenceReturn.evidenceReturnId)
    && evidenceReturn.claimStatus === "returned"
    && evidenceReturn.observedEvidenceId === item.itemId
  ) ?? null;
}

function candidateFor(input: ProofOwnedEvidenceAdmissionInput, item: SelectedEvidenceReaderItemShape): ProofOwnedEvidenceBindingCandidateDescriptor | null {
  return input.candidateResult.candidates.find((candidate) =>
    candidate.selectedReadItemId === item.itemId
    && candidate.targetEvidenceId === item.targetEvidenceId
  ) ?? null;
}

function approvalFor(input: ProofOwnedEvidenceAdmissionInput, item: SelectedEvidenceReaderItemShape): ProofOwnedBindingApprovalDecisionItem | null {
  return input.approvalGateResult.items.find((approval) =>
    approval.selectedReadItemId === item.itemId
    && approval.targetEvidenceId === item.targetEvidenceId
    && approval.decision === "approved_for_shadow_binding"
  ) ?? null;
}

function reasonForItem(input: ProofOwnedEvidenceAdmissionInput, item: SelectedEvidenceReaderItemShape): RejectedEvidenceAdmissionReasonCode | null {
  if (input.reconciliation.status !== "accepted_for_review" || !input.reconciliation.proofAdmissionReady) return "reconciliation_not_ready";
  if (input.postWorkSelectedReadResult?.status !== "passed") return "selected_read_result_not_passed";
  if (item.readStatus !== "accepted" || item.rawContentReturned !== false || item.rawContentAllowed !== false) return "selected_read_item_not_accepted";
  if (!input.policy.allowedAuthorities.includes(item.expectedAuthority)) return "authority_not_allowed";
  if (item.contentHashStrategy === "none" || item.contentHashValue.length === 0) return "hash_metadata_missing";

  const evidenceReturn = acceptedEvidenceReturnFor(input, item);
  if (!evidenceReturn) return "source_evidence_return_not_accepted";
  if (evidenceReturn.targetEvidenceId !== item.targetEvidenceId) return "target_evidence_id_mismatch";

  const candidate = candidateFor(input, item);
  if (!candidate || input.candidateResult.status !== "ready" || candidate.candidateStatus !== "ready_for_binding_review") return "candidate_not_ready";
  if (input.approvalGateResult.status !== "approved" || !approvalFor(input, item)) return "approval_gate_not_approved";
  if (!input.policy.allowedShadowLedgerPreviewStatuses.includes(input.shadowLedgerPreviewResult.status)) return "shadow_ledger_preview_not_ready";
  return null;
}

function admittedPointer(input: ProofOwnedEvidenceAdmissionInput, item: SelectedEvidenceReaderItemShape, evidenceReturn: AgentEvidenceReturn): AdmittedEvidencePointer {
  return {
    admittedEvidencePointerId: pointerId(item.itemId),
    targetEvidenceId: item.targetEvidenceId,
    sourceSelectedReadItemId: item.itemId,
    sourceEvidenceReturnId: evidenceReturn.evidenceReturnId,
    normalizedPath: item.normalizedPath,
    authority: item.expectedAuthority,
    byteSize: item.declaredSizeBytes,
    hashStrategy: item.contentHashStrategy,
    hashValue: item.contentHashValue,
    admissionReason: "accepted_observed_selected_read",
    runInputsProjection: {
      projectionKind: "metadata_only",
      mayConvertLater: true,
      mutatesRunInputs: false,
      writesVerdict: false,
      writesLedger: false,
      closesObligations: false,
      runsProofReevaluation: false
    }
  };
}

function rejectedItem(item: SelectedEvidenceReaderItemShape, sourceEvidenceReturnId: string, reasonCode: RejectedEvidenceAdmissionReasonCode): RejectedEvidenceAdmissionItem {
  return {
    rejectedAdmissionItemId: rejectedId(item.itemId, reasonCode),
    targetEvidenceId: item.targetEvidenceId,
    sourceSelectedReadItemId: item.itemId,
    sourceEvidenceReturnId,
    reasonCode
  };
}

function decisionFor(input: ProofOwnedEvidenceAdmissionInput, admitted: AdmittedEvidencePointer[], rejected: RejectedEvidenceAdmissionItem[]): ProofOwnedEvidenceAdmissionDecision {
  if (input.reconciliation.status === "failed" || input.candidateResult.status === "failed" || input.approvalGateResult.status === "failed" || input.shadowLedgerPreviewResult.status === "failed") return "failed";
  if (input.postWorkSelectedReadResult === null || input.postWorkSelectedReadResult.status === "blocked" || input.postWorkSelectedReadResult.status === "failed") return "needs_observation";
  if (admitted.length > 0 && rejected.length === 0) return "admitted";
  return "rejected";
}

export function buildProofOwnedEvidenceAdmissionSet(inputData: unknown): ProofOwnedEvidenceAdmissionSet {
  const input = validateProofOwnedEvidenceAdmissionInput(inputData);
  const items = input.postWorkSelectedReadResult?.items ?? [];
  const admittedEvidencePointers: AdmittedEvidencePointer[] = [];
  const rejectedAdmissionItems: RejectedEvidenceAdmissionItem[] = [];

  for (const item of items) {
    const reasonCode = reasonForItem(input, item);
    const evidenceReturn = acceptedEvidenceReturnFor(input, item);
    if (reasonCode) {
      rejectedAdmissionItems.push(rejectedItem(item, evidenceReturn?.evidenceReturnId ?? "missing_source_evidence_return", reasonCode));
    } else if (evidenceReturn) {
      admittedEvidencePointers.push(admittedPointer(input, item, evidenceReturn));
    }
  }

  return validateProofOwnedEvidenceAdmissionSet({
    contract: PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
    admissionSetId: input.admissionSetId,
    reconciliationId: input.reconciliation.reconciliationId,
    intakeId: input.reconciliation.intakeId,
    packetId: input.reconciliation.packetId,
    agentResultId: input.reconciliation.agentResultId,
    admissionDecision: decisionFor(input, admittedEvidencePointers, rejectedAdmissionItems),
    admittedEvidencePointers,
    rejectedAdmissionItems,
    admissionReadySource: {
      reconciliationId: input.reconciliation.reconciliationId,
      proofAdmissionReady: input.reconciliation.proofAdmissionReady,
      postWorkSelectedReadResultId: input.postWorkSelectedReadResult?.resultId ?? null,
      candidateResultId: input.candidateResult.resultId,
      approvalGateResultId: input.approvalGateResult.resultId,
      shadowLedgerPreviewResultId: input.shadowLedgerPreviewResult.resultId
    },
    createdAt: input.createdAt,
    proofBoundary: proofOwnedEvidenceAdmissionBoundaryFlags(),
    ...proofOwnedEvidenceAdmissionRuntimeBoundaryFlags()
  });
}
