import type {
  GuardedLoopEntryRepairItem,
  GuardedLoopEntryRepairReason,
  GuardedLoopEntryStageName
} from "../../../contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";
import type {
  ProofOwnedBindingApprovalGateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import type {
  MinimalActiveHostFeedbackLoopResult
} from "../minimal-active-host-feedback-loop/index.js";
import type { SelectedEvidenceReaderResult } from "../selected-evidence-reader-adapter/index.js";
import { compactId } from "./stages.js";

function repairItem(stageName: GuardedLoopEntryStageName, repairReason: GuardedLoopEntryRepairReason, targetId: string): GuardedLoopEntryRepairItem {
  return {
    repairItemId: compactId(`${stageName}_${repairReason}_${targetId}`),
    stageName,
    repairReason,
    targetId: compactId(targetId)
  };
}

export function selectedReadRepairItems(result: SelectedEvidenceReaderResult): GuardedLoopEntryRepairItem[] {
  return result.items.flatMap((item) => {
    if (item.readStatus === "missing") return [repairItem("selected_evidence_read", "missing_selected_evidence", item.itemId)];
    if (item.readStatus === "oversized") return [repairItem("selected_evidence_read", "oversized_selected_evidence", item.itemId)];
    if (item.readStatus === "accepted" && (item.contentHashStrategy === "none" || item.contentHashValue.length === 0)) {
      return [repairItem("selected_evidence_read", "missing_selected_read_hash", item.itemId)];
    }
    return [];
  });
}

export function feedbackRepairItems(result: MinimalActiveHostFeedbackLoopResult): GuardedLoopEntryRepairItem[] {
  if (result.status !== "repair_required") return [];
  if (result.repairItems.length === 0) return [repairItem("feedback", "repair_feedback", result.loopResultId)];
  return result.repairItems.map((item) => {
    if (item.reason === "missing_selected_evidence") return repairItem("feedback", "missing_selected_evidence", item.repairItemId);
    if (item.reason === "oversized_selected_evidence") return repairItem("feedback", "oversized_selected_evidence", item.repairItemId);
    return repairItem("feedback", "repair_feedback", item.repairItemId);
  });
}

export function approvalRepairItems(result: ProofOwnedBindingApprovalGateResult): GuardedLoopEntryRepairItem[] {
  return [
    ...result.humanReviewItemIds.map((id) => repairItem("approval_gate", "human_review_required", id)),
    ...result.strongerEvidenceItemIds.map((id) => repairItem("approval_gate", "stronger_evidence_required", id))
  ];
}
