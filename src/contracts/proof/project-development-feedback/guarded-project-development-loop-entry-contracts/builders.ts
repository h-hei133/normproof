import {
  GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION
} from "./constants.js";
import type {
  GuardedLoopEntryResult
} from "./types.js";
import {
  boundaryFlags,
  guardOnlyFlags,
  nextActionForStatus,
  stageByName,
  stageStatus,
  statusFor,
  validateBuildInput,
  validateGuardedLoopEntryPolicy,
  validateGuardedLoopEntryResult
} from "./validators.js";

export function buildGuardedLoopEntryResult(policyData: unknown, inputData: unknown): GuardedLoopEntryResult {
  const policy = validateGuardedLoopEntryPolicy(policyData);
  const input = validateBuildInput(inputData);
  const normalizedInput = {
    ...input,
    repairItems: input.repairItems ?? [],
    blockedReasons: input.blockedReasons ?? [],
    unsafeMetadataIds: input.unsafeMetadataIds ?? [],
    rawContentCarrierIds: input.rawContentCarrierIds ?? [],
    artifactSummaryMismatchIds: input.artifactSummaryMismatchIds ?? []
  };
  const status = statusFor(normalizedInput);
  return validateGuardedLoopEntryResult({
    contract: GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
    resultId: input.resultId,
    policyId: policy.policyId,
    loopRunId: input.loopRunId,
    hostStepId: input.hostStepId,
    hostStepKind: input.hostStepKind,
    loopCreatedAt: input.loopCreatedAt,
    status,
    nextAction: nextActionForStatus(status),
    stageSummaries: input.stageSummaries,
    repairItems: normalizedInput.repairItems,
    blockedReasons: normalizedInput.blockedReasons,
    unsafeMetadataIds: normalizedInput.unsafeMetadataIds,
    rawContentCarrierIds: normalizedInput.rawContentCarrierIds,
    artifactSummaryMismatchIds: normalizedInput.artifactSummaryMismatchIds,
    shadowArtifactAvailable: stageStatus(stageByName(input.stageSummaries), "sidecar_shadow_artifact") === "valid",
    guardBoundaries: guardOnlyFlags(),
    ...boundaryFlags()
  });
}
