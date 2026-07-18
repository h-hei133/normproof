import type {
  AdmittedEvidencePointer,
  ProofOwnedEvidenceAdmissionDecision,
  ProofOwnedEvidenceAdmissionPolicy,
  RejectedEvidenceAdmissionItem,
  RejectedEvidenceAdmissionReasonCode
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.js";
import type {
  AgentEvidenceReturn,
  AgentResultIntake,
  PostWorkReconciliationResult
} from "../../../contracts/proof/project-development-feedback/agent-result-intake-contracts/index.js";
import type {
  ProofOwnedEvidenceBindingCandidateResult,
  SelectedEvidenceReaderItemShape,
  SelectedEvidenceReaderResultShape
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import type {
  ProofOwnedBindingApprovalGateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import type {
  ShadowLedgerBindingResult
} from "../../../contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";

export type EligibleItem = {
  item: SelectedEvidenceReaderItemShape;
  evidenceReturn: AgentEvidenceReturn;
};

export function acceptedEvidenceReturnFor(
  reconciliation: PostWorkReconciliationResult,
  intake: AgentResultIntake,
  item: SelectedEvidenceReaderItemShape
): AgentEvidenceReturn | null {
  return intake.agentResult.evidenceReturns.find((evidenceReturn) =>
    reconciliation.acceptedEvidenceReturnIds.includes(evidenceReturn.evidenceReturnId)
    && evidenceReturn.claimStatus === "returned"
    && evidenceReturn.observedEvidenceId === item.itemId
  ) ?? null;
}

function candidateIsReady(
  candidateResult: ProofOwnedEvidenceBindingCandidateResult,
  item: SelectedEvidenceReaderItemShape
): boolean {
  const candidate = candidateResult.candidates.find((entry) =>
    entry.selectedReadItemId === item.itemId
    && entry.targetEvidenceId === item.targetEvidenceId
  );
  return candidateResult.status === "ready"
    && candidate?.candidateStatus === "ready_for_binding_review";
}

function approvalIsReady(
  approvalGateResult: ProofOwnedBindingApprovalGateResult,
  item: SelectedEvidenceReaderItemShape
): boolean {
  return approvalGateResult.status === "approved"
    && approvalGateResult.items.some((approval) =>
      approval.selectedReadItemId === item.itemId
      && approval.targetEvidenceId === item.targetEvidenceId
      && approval.decision === "approved_for_shadow_binding"
    );
}

export function workflowReason(
  policy: ProofOwnedEvidenceAdmissionPolicy,
  reconciliation: PostWorkReconciliationResult,
  intake: AgentResultIntake,
  selectedReadResult: SelectedEvidenceReaderResultShape,
  candidateResult: ProofOwnedEvidenceBindingCandidateResult,
  approvalGateResult: ProofOwnedBindingApprovalGateResult,
  shadowLedgerPreviewResult: ShadowLedgerBindingResult,
  item: SelectedEvidenceReaderItemShape
): RejectedEvidenceAdmissionReasonCode | null {
  if (reconciliation.status !== "accepted_for_review" || !reconciliation.proofAdmissionReady) {
    return "reconciliation_not_ready";
  }
  if (selectedReadResult.status !== "passed") return "selected_read_result_not_passed";
  if (item.readStatus !== "accepted" || item.rawContentReturned || item.rawContentAllowed) {
    return "selected_read_item_not_accepted";
  }
  const evidenceReturn = acceptedEvidenceReturnFor(reconciliation, intake, item);
  if (!evidenceReturn) return "source_evidence_return_not_accepted";
  if (evidenceReturn.targetEvidenceId !== item.targetEvidenceId) {
    return "target_evidence_id_mismatch";
  }
  if (!candidateIsReady(candidateResult, item)) return "candidate_not_ready";
  if (!approvalIsReady(approvalGateResult, item)) return "approval_gate_not_approved";
  if (!policy.allowedShadowLedgerPreviewStatuses.includes(shadowLedgerPreviewResult.status)) {
    return "shadow_ledger_preview_not_ready";
  }
  return null;
}

export function compatibilityDecision(
  reconciliation: PostWorkReconciliationResult,
  selectedReadResult: SelectedEvidenceReaderResultShape | null,
  candidateResult: ProofOwnedEvidenceBindingCandidateResult,
  approvalGateResult: ProofOwnedBindingApprovalGateResult,
  shadowLedgerPreviewResult: ShadowLedgerBindingResult,
  admitted: readonly AdmittedEvidencePointer[],
  rejected: readonly RejectedEvidenceAdmissionItem[]
): ProofOwnedEvidenceAdmissionDecision {
  if (reconciliation.status === "failed"
      || candidateResult.status === "failed"
      || approvalGateResult.status === "failed"
      || shadowLedgerPreviewResult.status === "failed") return "failed";
  if (selectedReadResult === null
      || selectedReadResult.status === "blocked"
      || selectedReadResult.status === "failed") return "needs_observation";
  if (admitted.length > 0 && rejected.length === 0) return "admitted";
  return "rejected";
}
