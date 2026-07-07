import {
  PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
  PROOF_BOUNDARY_KEYS
} from "./constants.js";
import type {
  SelfDevelopmentWorkflowCommandAudit,
  SelfDevelopmentWorkflowCommandPolicy,
  SelfDevelopmentWorkflowCommandResult
} from "./types.js";
import {
  selfDevelopmentWorkflowCommandBoundaryFlags,
  validateSelfDevelopmentWorkflowCommandAudit,
  validateSelfDevelopmentWorkflowCommandPolicy,
  validateSelfDevelopmentWorkflowCommandResult
} from "./validators.js";
import { defaultSelfDevelopmentWorkflowCommandPolicy } from "./builders.js";

function rawInvalidBoundaryFlags(data: unknown): string[] {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return [];
  const boundary = (data as Record<string, unknown>).proofBoundary;
  if (typeof boundary !== "object" || boundary === null || Array.isArray(boundary)) return [];
  return Object.entries(boundary as Record<string, unknown>)
    .filter(([key, value]) => PROOF_BOUNDARY_KEYS.has(key) && value !== selfDevelopmentWorkflowCommandBoundaryFlags()[key as keyof ReturnType<typeof selfDevelopmentWorkflowCommandBoundaryFlags>])
    .map(([key]) => key);
}

export function auditSelfDevelopmentWorkflowCommand(
  resultData: unknown,
  policyData?: unknown
): SelfDevelopmentWorkflowCommandAudit {
  const policy: SelfDevelopmentWorkflowCommandPolicy = policyData
    ? validateSelfDevelopmentWorkflowCommandPolicy(policyData)
    : defaultSelfDevelopmentWorkflowCommandPolicy();
  const invalidBoundaryFlagIds = rawInvalidBoundaryFlags(resultData);
  const safeResultData = typeof resultData === "object" && resultData !== null && !Array.isArray(resultData)
    ? { ...resultData, proofBoundary: selfDevelopmentWorkflowCommandBoundaryFlags() }
    : resultData;
  const result: SelfDevelopmentWorkflowCommandResult = validateSelfDevelopmentWorkflowCommandResult(safeResultData);
  const status = invalidBoundaryFlagIds.length === 0 ? "passed" : "failed";

  return validateSelfDevelopmentWorkflowCommandAudit({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_SELF_DEVELOPMENT_WORKFLOW_COMMAND_VERSION,
    status,
    commandId: result.commandId,
    mode: result.mode,
    policyId: policy.policyId,
    blockedReasonIds: result.blockedReasonIds,
    invalidBoundaryFlagIds,
    notes: result.status === "blocked"
      ? ["Self-development workflow command returned a blocked step result."]
      : ["Self-development workflow command audit preserves proof truth boundaries."],
    proofBoundary: selfDevelopmentWorkflowCommandBoundaryFlags(),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noArtifactWrite: true
  });
}
