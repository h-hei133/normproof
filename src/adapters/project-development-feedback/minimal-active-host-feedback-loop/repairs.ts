import type {
  ProofOwnedEvidenceBindingCandidateBlockedReason,
  ProofOwnedEvidenceBindingCandidateDescriptor,
  ProofOwnedEvidenceBindingCandidateResult,
  ProofOwnedEvidenceBindingCandidateStatus
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";

export type MinimalActiveHostFeedbackRepairReason =
  | "missing_selected_evidence"
  | "oversized_selected_evidence"
  | "denied_selected_evidence"
  | "source_link_mismatch"
  | "target_evidence_mismatch"
  | "authority_not_allowed"
  | "hash_mismatch"
  | "unsafe_metadata";
export type MinimalActiveHostFeedbackRepairAction = "provide_selected_evidence" | "revise_selection_or_policy" | "fix_metadata";

export type MinimalActiveHostFeedbackRepairItem = {
  repairItemId: string;
  candidateId: string;
  selectedEvidenceRequestId: string;
  sourceInventoryItemId: string;
  targetEvidenceId: string;
  reason: MinimalActiveHostFeedbackRepairReason;
  sourceCandidateStatus: ProofOwnedEvidenceBindingCandidateStatus | "input_validation_failed";
  sourceBlockedReason: ProofOwnedEvidenceBindingCandidateBlockedReason | "compact_input_invalid";
  nextAction: MinimalActiveHostFeedbackRepairAction;
  proofEvidenceRole: "none";
  rawContentAllowed: false;
};

export function failedInputRepairItem(): MinimalActiveHostFeedbackRepairItem {
  return {
    repairItemId: "repair_input_metadata",
    candidateId: "input_metadata",
    selectedEvidenceRequestId: "input_metadata",
    sourceInventoryItemId: "input_metadata",
    targetEvidenceId: "input_metadata",
    reason: "unsafe_metadata",
    sourceCandidateStatus: "input_validation_failed",
    sourceBlockedReason: "compact_input_invalid",
    nextAction: "fix_metadata",
    proofEvidenceRole: "none",
    rawContentAllowed: false
  };
}

function repairReasonForCandidate(candidate: ProofOwnedEvidenceBindingCandidateDescriptor): MinimalActiveHostFeedbackRepairReason {
  switch (candidate.blockedReason) {
    case "selected_read_absent":
    case "selected_read_missing":
    case "hash_metadata_missing":
    case "upstream_waiting":
      return "missing_selected_evidence";
    case "selected_read_oversized":
      return "oversized_selected_evidence";
    case "selected_read_denied":
    case "selected_read_kind_blocked":
    case "inventory_item_not_accepted":
    case "policy_blocked":
    case "source_handoff_not_ready":
    case "upstream_blocked":
      return "denied_selected_evidence";
    case "source_link_mismatch":
      return "source_link_mismatch";
    case "target_evidence_id_mismatch":
      return "target_evidence_mismatch";
    case "authority_not_allowed":
      return "authority_not_allowed";
    case "hash_mismatch":
      return "hash_mismatch";
    default:
      return "unsafe_metadata";
  }
}

function repairActionForReason(reason: MinimalActiveHostFeedbackRepairReason): MinimalActiveHostFeedbackRepairAction {
  if (reason === "missing_selected_evidence") return "provide_selected_evidence";
  if (reason === "oversized_selected_evidence" || reason === "denied_selected_evidence" || reason === "authority_not_allowed") {
    return "revise_selection_or_policy";
  }
  return "fix_metadata";
}

export function repairItemsForCandidates(candidateResult: ProofOwnedEvidenceBindingCandidateResult): MinimalActiveHostFeedbackRepairItem[] {
  return candidateResult.candidates
    .filter((candidate) => candidate.candidateStatus !== "ready_for_binding_review")
    .map((candidate) => {
      const reason = repairReasonForCandidate(candidate);
      return {
        repairItemId: `repair_${candidate.candidateId}`,
        candidateId: candidate.candidateId,
        selectedEvidenceRequestId: candidate.selectedEvidenceRequestId,
        sourceInventoryItemId: candidate.sourceInventoryItemId,
        targetEvidenceId: candidate.targetEvidenceId,
        reason,
        sourceCandidateStatus: candidate.candidateStatus,
        sourceBlockedReason: candidate.blockedReason,
        nextAction: repairActionForReason(reason),
        proofEvidenceRole: "none",
        rawContentAllowed: false
      };
    });
}
