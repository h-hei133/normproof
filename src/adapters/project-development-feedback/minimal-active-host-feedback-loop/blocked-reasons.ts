import type {
  ProofOwnedEvidenceBindingCandidateAuditStatus,
  ProofOwnedEvidenceBindingCandidateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import type { MinimalActiveHostFeedbackStepKind } from "./input.js";

export type MinimalActiveHostFeedbackLoopStatus = "continue_allowed" | "repair_required" | "blocked" | "failed";
export type MinimalActiveHostFeedbackNextAction = "continue" | "repair" | "stop";

export function deriveStatus(
  hostStepKind: MinimalActiveHostFeedbackStepKind,
  candidateResult: ProofOwnedEvidenceBindingCandidateResult,
  candidateAuditStatus: ProofOwnedEvidenceBindingCandidateAuditStatus
): MinimalActiveHostFeedbackLoopStatus {
  const hasFailed = candidateAuditStatus === "failed" || candidateResult.status === "failed" || candidateResult.failedCandidateIds.length > 0;
  const hasBlocked = candidateAuditStatus === "blocked" || candidateResult.status === "blocked" || candidateResult.blockedCandidateIds.length > 0;
  const hasWaiting = candidateAuditStatus === "partial" || candidateResult.status === "partial" || candidateResult.waitingCandidateIds.length > 0;
  if (hasFailed) return "failed";
  if (hostStepKind === "finalization_attempt" && (hasWaiting || hasBlocked)) return "blocked";
  if (hasBlocked) return "blocked";
  if (hasWaiting) return "repair_required";
  return "continue_allowed";
}

export function nextActionForStatus(status: MinimalActiveHostFeedbackLoopStatus): MinimalActiveHostFeedbackNextAction {
  if (status === "continue_allowed") return "continue";
  if (status === "repair_required") return "repair";
  return "stop";
}
