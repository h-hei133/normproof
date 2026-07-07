import {
  validateGuardedLoopEntryAudit,
  validateGuardedLoopEntryResult,
  type GuardedLoopEntryAudit,
  type GuardedLoopEntryResult
} from "../guarded-project-development-loop-entry-contracts/index.js";
import {
  GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION
} from "./constants.js";
import type {
  GuardedCommandEntryBuildLoopOutput,
  GuardedCommandEntryOutput,
  GuardedCommandEntryOutputSummary
} from "./types.js";
import {
  auditFailureIds,
  blockedPacket,
  repairPacket,
  requireObj,
  safetyFlags,
  singleObservationFlow,
  stageResultIds,
  validateGuardedCommandEntryInput,
  validateGuardedCommandEntryOutput,
  validateGuardedCommandEntryPolicy
} from "./validators.js";

export function buildGuardedCommandEntryOutput(policyData: unknown, inputData: unknown, loopOutputData: GuardedCommandEntryBuildLoopOutput): GuardedCommandEntryOutput {
  validateGuardedCommandEntryPolicy(policyData);
  const input = validateGuardedCommandEntryInput(inputData);
  const guardedLoopEntryResult = validateGuardedLoopEntryResult(loopOutputData.guardedLoopEntryResult);
  const guardedLoopEntryAudit = validateGuardedLoopEntryAudit(loopOutputData.guardedLoopEntryAudit);
  const feedbackResult = requireObj(loopOutputData.feedbackResult, "GuardedCommandEntryBuildLoopOutput.feedbackResult");
  const shadowArtifactName = typeof loopOutputData.shadowArtifactOutput?.artifactName === "string" ? loopOutputData.shadowArtifactOutput.artifactName : null;
  const shadowArtifactText = typeof loopOutputData.shadowArtifactOutput?.artifactText === "string" ? loopOutputData.shadowArtifactOutput.artifactText : null;
  const repair = repairPacket(input.commandRunId, guardedLoopEntryResult);
  const blocked = blockedPacket(input.commandRunId, guardedLoopEntryResult);
  const failures = auditFailureIds(guardedLoopEntryResult, guardedLoopEntryAudit);
  const summary: GuardedCommandEntryOutputSummary = {
    summaryId: `${input.commandRunId}_summary`,
    commandRunId: input.commandRunId,
    guardedStatus: guardedLoopEntryResult.status,
    nextAction: guardedLoopEntryResult.nextAction,
    shadowArtifactAvailable: shadowArtifactName !== null && shadowArtifactText !== null,
    repairReasonIds: repair.reasonIds,
    blockedReasonIds: blocked.reasonIds,
    auditFailureIds: failures,
    stageResultIds: stageResultIds(guardedLoopEntryResult),
    singleObservationFlow: singleObservationFlow(guardedLoopEntryResult, feedbackResult),
    proofSuccessClaimed: false
  };
  return validateGuardedCommandEntryOutput({
    contract: GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    commandRunId: input.commandRunId,
    createdAt: input.createdAt,
    outputMode: input.outputMode,
    guardedLoopEntryResult,
    guardedLoopEntryAudit,
    feedbackResult,
    shadowArtifactName,
    shadowArtifactText,
    repairPacket: repair,
    blockedPacket: blocked,
    summary,
    safety: safetyFlags(),
    ...safetyFlags()
  });
}
