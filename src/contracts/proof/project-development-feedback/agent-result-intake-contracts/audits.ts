import {
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION
} from "./constants.js";
import {
  agentResultIntakeProofBoundaryFlags,
  agentResultIntakeRuntimeBoundaryFlags,
  validateAgentResultIntakePolicy,
  validatePostWorkReconciliationAudit,
  validatePostWorkReconciliationResult
} from "./validators.js";
import type {
  AgentResultIntakePolicy,
  AgentResultIntakeProofBoundary,
  PostWorkReconciliationAudit,
  PostWorkReconciliationResult
} from "./types.js";

function invalidBoundaryFlags(boundary: AgentResultIntakeProofBoundary): string[] {
  return Object.entries(boundary).filter(([, value]) => value !== false).map(([key]) => key);
}

export function auditPostWorkReconciliation(policyData: unknown, resultData: unknown): PostWorkReconciliationAudit {
  const policy: AgentResultIntakePolicy = validateAgentResultIntakePolicy(policyData);
  const result: PostWorkReconciliationResult = validatePostWorkReconciliationResult(resultData);
  const invalidBoundaryFlagIds = invalidBoundaryFlags(result.proofBoundary);
  const auditFailureIds = [
    ...(invalidBoundaryFlagIds.length > 0 ? ["unsafe_boundary_flags"] : []),
    ...(result.status === "failed" ? ["reconciliation_failed"] : []),
    ...(result.status === "needs_observation" ? ["post_work_observation_missing"] : []),
    ...(result.status === "blocked" ? ["reconciliation_blocked"] : []),
    ...(result.status === "needs_repair" ? ["reconciliation_needs_repair"] : [])
  ];
  return validatePostWorkReconciliationAudit({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    status: auditFailureIds.length === 0 ? "passed" : "failed",
    reconciliationId: result.reconciliationId,
    intakeId: result.intakeId,
    packetId: result.packetId,
    agentResultId: result.agentResultId,
    policyId: policy.policyId,
    auditFailureIds,
    repairInstructionIds: result.repairInstructionIds,
    blockedReasonIds: result.blockedReasonIds,
    invalidBoundaryFlagIds,
    notes: result.proofAdmissionReady
      ? ["Reconciliation metadata is ready for later admission review."]
      : ["Reconciliation metadata is not ready for later admission review."],
    proofBoundary: agentResultIntakeProofBoundaryFlags(),
    ...agentResultIntakeRuntimeBoundaryFlags()
  });
}
