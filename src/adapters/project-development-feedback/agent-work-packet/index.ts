import {
  AGENT_WORK_PACKET_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
  auditAgentWorkPacket,
  buildAgentPromptProjection,
  buildAgentWorkPacket,
  defaultAgentWorkPacketPolicy,
  validateAgentWorkPacketPolicy,
  type AgentPromptProjection,
  type AgentWorkPacket,
  type AgentWorkPacketAudit,
  type AgentWorkPacketPolicy
} from "../../../contracts/proof/project-development-feedback/agent-work-packet-contracts/index.js";
import {
  validateRuntimeAdmissionEnvelope,
  type RuntimeAdmissionEnvelope
} from "../../../contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/index.js";

export type ProjectDevelopmentAgentWorkPacketInput = {
  runtimeAdmissionEnvelope: RuntimeAdmissionEnvelope;
  policy?: AgentWorkPacketPolicy;
  packetId: string;
  taskSummary: string;
  allowedMutationPaths: string[];
  requiredEvidenceReturnIds: string[];
  requiredVerificationClaims: string[];
  createdAt: string;
};

export type ProjectDevelopmentAgentWorkPacketOutput = {
  packet: AgentWorkPacket;
  promptProjection: AgentPromptProjection;
  audit: AgentWorkPacketAudit;
};

export function projectDevelopmentAgentWorkPacketPolicy(
  overrides: Partial<AgentWorkPacketPolicy> = {}
): AgentWorkPacketPolicy {
  return defaultAgentWorkPacketPolicy(overrides);
}

export function buildProjectDevelopmentAgentWorkPacket(
  input: ProjectDevelopmentAgentWorkPacketInput
): ProjectDevelopmentAgentWorkPacketOutput {
  const runtimeAdmissionEnvelope = validateRuntimeAdmissionEnvelope(input.runtimeAdmissionEnvelope);
  const policy = input.policy ? validateAgentWorkPacketPolicy(input.policy) : projectDevelopmentAgentWorkPacketPolicy();
  const packet = buildAgentWorkPacket(policy, {
    contract: AGENT_WORK_PACKET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
    packetId: input.packetId,
    runtimeAdmissionEnvelope,
    taskSummary: input.taskSummary,
    allowedMutationPaths: input.allowedMutationPaths,
    requiredEvidenceReturnIds: input.requiredEvidenceReturnIds,
    requiredVerificationClaims: input.requiredVerificationClaims,
    createdAt: input.createdAt
  });
  const promptProjection = buildAgentPromptProjection(packet);
  return {
    packet,
    promptProjection,
    audit: auditAgentWorkPacket(policy, packet, promptProjection)
  };
}
