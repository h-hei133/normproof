import type {
  ProofOwnedEvidenceBindingCandidateAuditStatus
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  deriveStatus,
  nextActionForStatus,
  type MinimalActiveHostFeedbackLoopStatus,
  type MinimalActiveHostFeedbackNextAction
} from "./blocked-reasons.js";
import {
  type MinimalActiveHostFeedbackLoopInput,
  safeCompactId,
  validateLoopInput
} from "./input.js";
import type { MinimalActiveHostFeedbackObservedMetadata } from "./observed-metadata.js";
import {
  failedInputRepairItem,
  repairItemsForCandidates,
  type MinimalActiveHostFeedbackRepairItem
} from "./repairs.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_VERSION = "0.86" as const;
export const MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_CONTRACT_NAME = "ProjectDevelopmentMinimalActiveHostFeedbackLoop" as const;

export type MinimalActiveHostFeedbackLoopResult = {
  contract: typeof MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_VERSION;
  loopResultId: string;
  loopRunId: string;
  hostStepId: string;
  hostStepKind: MinimalActiveHostFeedbackLoopInput["hostStepKind"];
  status: MinimalActiveHostFeedbackLoopStatus;
  nextAction: MinimalActiveHostFeedbackNextAction;
  inventoryResultId: string;
  selectedReadResultId: string;
  candidateResultId: string;
  candidateAuditStatus: ProofOwnedEvidenceBindingCandidateAuditStatus | "not_run";
  repairItems: MinimalActiveHostFeedbackRepairItem[];
  continueAllowed: boolean;
  finalizationAllowed: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

function resultShell(
  input: MinimalActiveHostFeedbackLoopInput,
  status: MinimalActiveHostFeedbackLoopStatus,
  nextAction: MinimalActiveHostFeedbackNextAction,
  repairItems: MinimalActiveHostFeedbackRepairItem[],
  ids: {
    inventoryResultId?: string;
    selectedReadResultId?: string;
    candidateResultId?: string;
    candidateAuditStatus?: ProofOwnedEvidenceBindingCandidateAuditStatus | "not_run";
  } = {}
): MinimalActiveHostFeedbackLoopResult {
  const loopRunId = safeCompactId(input?.loopRunId, "loop_run_invalid");
  const hostStepId = safeCompactId(input?.hostStepId, "host_step_invalid");
  const hostStepKind =
    input?.hostStepKind === "work_step" || input?.hostStepKind === "repair_step" || input?.hostStepKind === "finalization_attempt"
      ? input.hostStepKind
      : "work_step";
  return {
    contract: MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_MINIMAL_ACTIVE_HOST_FEEDBACK_LOOP_VERSION,
    loopResultId: `${loopRunId}_result`,
    loopRunId,
    hostStepId,
    hostStepKind,
    status,
    nextAction,
    inventoryResultId: ids.inventoryResultId ?? "not_available",
    selectedReadResultId: ids.selectedReadResultId ?? "not_available",
    candidateResultId: ids.candidateResultId ?? "not_available",
    candidateAuditStatus: ids.candidateAuditStatus ?? "not_run",
    repairItems,
    continueAllowed: status === "continue_allowed",
    finalizationAllowed: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function failedInputResult(input: MinimalActiveHostFeedbackLoopInput): MinimalActiveHostFeedbackLoopResult {
  return resultShell(input, "failed", "stop", [failedInputRepairItem()]);
}

export function buildMinimalActiveHostFeedbackLoopFailedResult(input: MinimalActiveHostFeedbackLoopInput): MinimalActiveHostFeedbackLoopResult {
  return failedInputResult(input);
}

export function buildMinimalActiveHostFeedbackLoopResultFromObservedMetadata(
  input: MinimalActiveHostFeedbackLoopInput,
  observed: MinimalActiveHostFeedbackObservedMetadata
): MinimalActiveHostFeedbackLoopResult {
  let validated: ReturnType<typeof validateLoopInput>;
  try {
    validated = validateLoopInput(input);
  } catch {
    return failedInputResult(input);
  }

  try {
    const status = deriveStatus(validated.hostStepKind, observed.candidateResult, observed.candidateAuditStatus);
    const repairItems = repairItemsForCandidates(observed.candidateResult);
    const feedbackRepairItems =
      status === "continue_allowed"
        ? []
        : repairItems.length > 0
          ? repairItems
          : failedInputResult(input).repairItems;
    return resultShell(input, status, nextActionForStatus(status), feedbackRepairItems, {
      inventoryResultId: observed.inventoryResult.resultId,
      selectedReadResultId: observed.selectedReadResult.resultId,
      candidateResultId: observed.candidateResult.resultId,
      candidateAuditStatus: observed.candidateAuditStatus
    });
  } catch {
    return failedInputResult(input);
  }
}
