import {
  validateAgentPromptProjection,
  validateAgentWorkPacket,
  type AgentPromptProjection,
  type AgentWorkPacket
} from "../../../contracts/proof/project-development-feedback/agent-work-packet-contracts/index.js";
import {
  auditPostWorkReconciliation,
  buildAgentResultIntake,
  buildPostWorkReconciliationResult,
  defaultAgentResultIntakePolicy,
  validateAgentResultIntakePolicy,
  validateAgentStructuredResult,
  type AgentResultIntake,
  type AgentResultIntakePolicy,
  type AgentStructuredResult,
  type PostWorkReconciliationAudit,
  type PostWorkReconciliationResult
} from "../../../contracts/proof/project-development-feedback/agent-result-intake-contracts/index.js";
import {
  validateReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryAdapterResult
} from "../../../contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  validateSelectedEvidenceReaderResultShape,
  type SelectedEvidenceReaderResultShape
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";

export type ProjectDevelopmentAgentResultReconciliationInput = {
  packet: AgentWorkPacket;
  promptProjection: AgentPromptProjection;
  agentResult: AgentStructuredResult;
  postWorkInventoryResult: ReadOnlyWorkspaceInventoryAdapterResult | null;
  postWorkSelectedReadResult: SelectedEvidenceReaderResultShape | null;
  policy?: AgentResultIntakePolicy;
  intakeId: string;
  reconciliationId: string;
  createdAt: string;
};

export type ProjectDevelopmentAgentResultReconciliationOutput = {
  intake: AgentResultIntake;
  reconciliation: PostWorkReconciliationResult;
  audit: PostWorkReconciliationAudit;
};

export function projectDevelopmentAgentResultIntakePolicy(
  overrides: Partial<AgentResultIntakePolicy> = {}
): AgentResultIntakePolicy {
  return defaultAgentResultIntakePolicy(overrides);
}

export function runProjectDevelopmentAgentResultReconciliation(
  input: ProjectDevelopmentAgentResultReconciliationInput
): ProjectDevelopmentAgentResultReconciliationOutput {
  const packet = validateAgentWorkPacket(input.packet);
  const promptProjection = validateAgentPromptProjection(input.promptProjection);
  const agentResult = validateAgentStructuredResult(input.agentResult);
  const postWorkInventoryResult = input.postWorkInventoryResult === null
    ? null
    : validateReadOnlyWorkspaceInventoryAdapterResult(input.postWorkInventoryResult);
  const postWorkSelectedReadResult = input.postWorkSelectedReadResult === null
    ? null
    : validateSelectedEvidenceReaderResultShape(input.postWorkSelectedReadResult);
  const policy = input.policy
    ? validateAgentResultIntakePolicy(input.policy)
    : projectDevelopmentAgentResultIntakePolicy();
  const intake = buildAgentResultIntake({
    contract: policy.contract,
    version: policy.version,
    intakeId: input.intakeId,
    packet,
    promptProjection,
    agentResult,
    postWorkInventoryResult,
    postWorkSelectedReadResult,
    createdAt: input.createdAt
  });
  const reconciliation = buildPostWorkReconciliationResult(policy, intake, input.reconciliationId, input.createdAt);
  return {
    intake,
    reconciliation,
    audit: auditPostWorkReconciliation(policy, reconciliation)
  };
}
