import type {
  GuardedLoopEntryBlockedReason,
  GuardedLoopEntryHostStepKind,
  GuardedLoopEntryStageName
} from "../../../contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";
import type {
  ProofOwnedEvidenceBindingCandidateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import type {
  ProofOwnedBindingDryRunResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.js";
import type {
  ProofOwnedBindingApprovalGateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import type {
  MinimalActiveHostFeedbackLoopResult
} from "../minimal-active-host-feedback-loop/index.js";
import type { ProjectDevelopmentShadowBindingBuilderOutput } from "../shadow-binding-builder/index.js";
import type { ProjectDevelopmentShadowLedgerBindingIntegrationOutput } from "../shadow-ledger-binding-integration/index.js";
import { compactId } from "./stages.js";

function blockedReason(
  stageName: GuardedLoopEntryStageName,
  blockedReasonValue: GuardedLoopEntryBlockedReason["blockedReason"],
  targetId: string
): GuardedLoopEntryBlockedReason {
  return {
    blockedReasonId: compactId(`${stageName}_${blockedReasonValue}_${targetId}`),
    stageName,
    blockedReason: blockedReasonValue,
    targetId: compactId(targetId)
  };
}

export function finalizationBlockedReasons(feedbackResult: MinimalActiveHostFeedbackLoopResult): GuardedLoopEntryBlockedReason[] {
  return [blockedReason("feedback", "finalization_attempt", feedbackResult.loopResultId)];
}

export function blockedReasonsFor(input: {
  hostStepKind: GuardedLoopEntryHostStepKind;
  feedbackResult: MinimalActiveHostFeedbackLoopResult;
  candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  dryRunResult: ProofOwnedBindingDryRunResult;
  approvalGateResult: ProofOwnedBindingApprovalGateResult;
  shadowBindingResult?: ProjectDevelopmentShadowBindingBuilderOutput["shadowBindingResult"];
  shadowLedgerBindingResult?: ProjectDevelopmentShadowLedgerBindingIntegrationOutput["shadowLedgerBindingResult"];
}): GuardedLoopEntryBlockedReason[] {
  return [
    ...(input.hostStepKind === "finalization_attempt" ? [blockedReason("feedback", "finalization_attempt", input.feedbackResult.loopResultId)] : []),
    ...(input.hostStepKind === "finalization_attempt" ? [blockedReason("feedback", "proof_binding_unavailable", input.feedbackResult.loopResultId)] : []),
    ...(input.hostStepKind === "finalization_attempt" ? [blockedReason("feedback", "ledger_writing_unavailable", input.feedbackResult.loopResultId)] : []),
    ...(input.candidateResult.status === "blocked" ? [blockedReason("binding_candidate", "candidate_blocked", input.candidateResult.resultId)] : []),
    ...(input.dryRunResult.status === "rejected" ? [blockedReason("dry_run", "dry_run_rejected", input.dryRunResult.resultId)] : []),
    ...(input.approvalGateResult.status === "rejected" ? [blockedReason("approval_gate", "approval_rejected", input.approvalGateResult.resultId)] : []),
    ...(input.shadowBindingResult?.status === "blocked" ? [blockedReason("shadow_binding", "shadow_binding_blocked", input.shadowBindingResult.resultId)] : []),
    ...(["blocked", "rejected"].includes(input.shadowLedgerBindingResult?.status ?? "")
      ? [blockedReason("shadow_ledger_binding", "shadow_ledger_blocked", input.shadowLedgerBindingResult?.resultId ?? "shadow_ledger_missing")]
      : [])
  ];
}
