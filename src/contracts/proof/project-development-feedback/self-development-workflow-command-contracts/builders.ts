import {
  PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
  PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME,
  SELF_DEVELOPMENT_WORKFLOW_COMMAND_MODES
} from "./constants.js";
import type {
  SelfDevelopmentWorkflowCommandMode,
  SelfDevelopmentWorkflowCommandPolicy,
  SelfDevelopmentWorkflowCommandProofBoundary,
  SelfDevelopmentWorkflowCommandResult,
  SelfDevelopmentWorkflowCommandResultStatus
} from "./types.js";
import {
  selfDevelopmentWorkflowCommandBoundaryFlags,
  validateSelfDevelopmentWorkflowCommandPolicy,
  validateSelfDevelopmentWorkflowCommandResult
} from "./validators.js";

export type BuildSelfDevelopmentWorkflowCommandResultInput = {
  commandId: string;
  mode: SelfDevelopmentWorkflowCommandMode;
  status: SelfDevelopmentWorkflowCommandResultStatus;
  resultPayload: Record<string, unknown>;
  blockedReasonIds: string[];
  createdAt: string;
  proofBoundary?: SelfDevelopmentWorkflowCommandProofBoundary;
};

export function defaultSelfDevelopmentWorkflowCommandPolicy(
  overrides: Partial<SelfDevelopmentWorkflowCommandPolicy> = {}
): SelfDevelopmentWorkflowCommandPolicy {
  return validateSelfDevelopmentWorkflowCommandPolicy({
    contract: PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
    policyId: "self_development_workflow_command_policy",
    deterministicJson: true,
    requiresExplicitStepMode: true,
    allowedModes: [...SELF_DEVELOPMENT_WORKFLOW_COMMAND_MODES],
    proofBoundary: selfDevelopmentWorkflowCommandBoundaryFlags(),
    ...overrides
  });
}

export function buildSelfDevelopmentWorkflowCommandResult(
  input: BuildSelfDevelopmentWorkflowCommandResultInput
): SelfDevelopmentWorkflowCommandResult {
  return validateSelfDevelopmentWorkflowCommandResult({
    contract: PROJECT_DEVELOPMENT_SELF_DEVELOPMENT_WORKFLOW_COMMAND_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
    commandId: input.commandId,
    mode: input.mode,
    status: input.status,
    resultPayload: input.resultPayload,
    blockedReasonIds: input.blockedReasonIds,
    createdAt: input.createdAt,
    proofBoundary: input.proofBoundary ?? selfDevelopmentWorkflowCommandBoundaryFlags(),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noArtifactWrite: true
  });
}
