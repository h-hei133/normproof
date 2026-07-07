import {
  auditGuardedLoopEntryResult,
  buildGuardedLoopEntryResult,
  validateGuardedLoopEntryAudit,
  validateGuardedLoopEntryResult,
  type GuardedLoopEntryAudit,
  type GuardedLoopEntryBuildInput,
  type GuardedLoopEntryResult,
  type GuardedLoopEntryStageSummary
} from "../../../contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";
import type {
  MinimalActiveHostFeedbackLoopResult
} from "../minimal-active-host-feedback-loop/index.js";
import { finalizationBlockedReasons } from "./blocked-reasons.js";
import type {
  GuardedProjectDevelopmentLoopEntryInput,
  GuardedProjectDevelopmentLoopEntryOutput
} from "./input.js";
import { compactId, stage, type StageParts } from "./stages.js";

export function buildResult(input: GuardedProjectDevelopmentLoopEntryInput, parts: StageParts): GuardedLoopEntryResult {
  return validateGuardedLoopEntryResult(
    buildGuardedLoopEntryResult(input.guardedLoopEntryPolicy, {
      resultId: `${input.loopRunId}_guarded_loop_entry`,
      loopRunId: input.loopRunId,
      hostStepId: input.hostStepId,
      hostStepKind: input.hostStepKind,
      loopCreatedAt: input.loopCreatedAt,
      stageSummaries: parts.stageSummaries,
      repairItems: parts.repairItems,
      blockedReasons: parts.blockedReasons,
      unsafeMetadataIds: parts.unsafeMetadataIds,
      rawContentCarrierIds: parts.rawContentCarrierIds,
      artifactSummaryMismatchIds: parts.artifactSummaryMismatchIds
    } satisfies GuardedLoopEntryBuildInput)
  );
}

export function buildAudit(input: GuardedProjectDevelopmentLoopEntryInput, result: GuardedLoopEntryResult): GuardedLoopEntryAudit {
  return validateGuardedLoopEntryAudit(auditGuardedLoopEntryResult(input.guardedLoopEntryPolicy, result));
}

export function failedOutput(
  input: GuardedProjectDevelopmentLoopEntryInput,
  feedbackResult: MinimalActiveHostFeedbackLoopResult,
  stageSummaries: GuardedLoopEntryStageSummary[],
  unsafeMetadataId: string
): GuardedProjectDevelopmentLoopEntryOutput {
  const result = buildResult(input, {
    stageSummaries,
    repairItems: [],
    blockedReasons: input.hostStepKind === "finalization_attempt" ? finalizationBlockedReasons(feedbackResult) : [],
    unsafeMetadataIds: [compactId(unsafeMetadataId)],
    rawContentCarrierIds: [],
    artifactSummaryMismatchIds: []
  });
  return {
    guardedLoopEntryResult: result,
    guardedLoopEntryAudit: buildAudit(input, result),
    feedbackResult
  };
}

export function failedSidecarStage() {
  return stage("sidecar_shadow_artifact", "sidecar_shadow_artifact_invalid", "failed", "failed");
}
