import { createHash } from "node:crypto";
import {
  AGENT_RESULT_STATUSES,
  AGENT_WORK_PACKET_CONTRACT_NAME,
  EXPECTED_AGENT_RESULT_CONTRACT_NAME,
  EXPECTED_AGENT_RESULT_CONTRACT_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
  REQUIRED_AGENT_RESULT_FIELDS
} from "./constants.js";
import {
  agentWorkPacketProofBoundaryFlags,
  agentWorkPacketRuntimeBoundaryFlags,
  validateAgentPromptProjection,
  validateAgentWorkPacket,
  validateAgentWorkPacketInput,
  validateAgentWorkPacketPolicy
} from "./validators.js";
import type {
  AgentPromptProjection,
  AgentWorkPacket,
  AgentWorkPacketPolicy,
  AgentWorkPacketStatus
} from "./types.js";
import type { RuntimeAdmissionStatus } from "../runtime-admission-envelope-contracts/index.js";

function packetStatus(status: RuntimeAdmissionStatus): AgentWorkPacketStatus {
  if (status === "continue") return "ready_for_agent";
  if (status === "repair") return "repair_packet_ready";
  if (status === "blocked") return "blocked_packet";
  return "failed_packet";
}

function repairInstructions(status: RuntimeAdmissionStatus): string[] {
  if (status === "continue") return [];
  if (status === "repair") return ["Return needs_repair with evidence returns and verification claims after addressing repair ids."];
  if (status === "blocked") return ["Return blocked with blocked reasons. Do not continue outside allowed scope."];
  return ["Return failed with failure notes. Do not continue outside allowed scope."];
}

export function defaultAgentWorkPacketPolicy(overrides: Partial<AgentWorkPacketPolicy> = {}): AgentWorkPacketPolicy {
  return validateAgentWorkPacketPolicy({
    contract: AGENT_WORK_PACKET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
    policyId: "agent_work_packet_policy_v095",
    deterministicJson: true,
    requiresRuntimeAdmissionEnvelope: true,
    jsonPacketIsTruth: true,
    promptIsProjection: true,
    expectedResultContract: {
      contract: EXPECTED_AGENT_RESULT_CONTRACT_NAME,
      version: EXPECTED_AGENT_RESULT_CONTRACT_VERSION
    },
    requiredResultFields: [...REQUIRED_AGENT_RESULT_FIELDS],
    allowedResultStatuses: [...AGENT_RESULT_STATUSES],
    proofBoundary: agentWorkPacketProofBoundaryFlags(),
    ...agentWorkPacketRuntimeBoundaryFlags(),
    ...overrides
  });
}

export function buildAgentWorkPacket(policyData: unknown, inputData: unknown): AgentWorkPacket {
  const policy = validateAgentWorkPacketPolicy(policyData);
  const input = validateAgentWorkPacketInput(inputData);
  const envelope = input.runtimeAdmissionEnvelope;
  return validateAgentWorkPacket({
    contract: AGENT_WORK_PACKET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
    packetId: input.packetId,
    sourceEnvelopeId: envelope.envelopeId,
    sourceCommandRunId: envelope.commandRunId,
    admissionStatus: envelope.admissionStatus,
    nextAction: envelope.nextAction,
    packetStatus: packetStatus(envelope.admissionStatus),
    taskSummary: input.taskSummary,
    allowedScope: [
      "Use only the allowed mutation paths and required evidence return ids in this packet.",
      "Return an agent result matching the expected result contract."
    ],
    forbiddenScope: [
      "Do not execute the agent from this packet.",
      "Do not write ledger artifacts or close obligations.",
      "Do not treat packet metadata, prompt text, or agent output as proof evidence."
    ],
    repairInstructions: repairInstructions(envelope.admissionStatus),
    expectedResultContract: policy.expectedResultContract,
    requiredResultFields: policy.requiredResultFields,
    allowedResultStatuses: policy.allowedResultStatuses,
    requiredEvidenceReturnIds: input.requiredEvidenceReturnIds,
    allowedMutationPaths: input.allowedMutationPaths,
    requiredVerificationClaims: input.requiredVerificationClaims,
    proofBoundary: agentWorkPacketProofBoundaryFlags(),
    promptProjectionId: `${input.packetId}_prompt_projection`,
    createdAt: input.createdAt,
    ...agentWorkPacketRuntimeBoundaryFlags()
  });
}

function list(values: string[]): string {
  return values.length === 0 ? "- none" : values.map((value) => `- ${value}`).join("\n");
}

function promptText(packet: AgentWorkPacket): string {
  return [
    `Task summary:\n${packet.taskSummary}`,
    `Current admission status:\n${packet.admissionStatus}`,
    `Next action:\n${packet.nextAction}`,
    `Allowed scope:\n${list(packet.allowedScope)}`,
    `Forbidden scope:\n${list(packet.forbiddenScope)}`,
    `Repair instructions:\n${list(packet.repairInstructions)}`,
    `Required result fields:\n${list(packet.requiredResultFields)}`,
    `Required evidence return ids:\n${list(packet.requiredEvidenceReturnIds)}`,
    `Allowed mutation paths:\n${list(packet.allowedMutationPaths)}`,
    `Required verification claims:\n${list(packet.requiredVerificationClaims)}`,
    `Proof boundary:\nPacket metadata, prompt text, and agent output are not proof evidence. The packet cannot bind proof, write ledger, close obligations, execute commands, validate command output, validate diffs, or invoke Continuous Integration.`,
    `Expected result status values:\n${list(packet.allowedResultStatuses)}`
  ].join("\n\n");
}

export function buildAgentPromptProjection(packetData: unknown): AgentPromptProjection {
  const packet = validateAgentWorkPacket(packetData);
  const text = promptText(packet);
  return validateAgentPromptProjection({
    contract: AGENT_WORK_PACKET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
    projectionId: packet.promptProjectionId,
    packetId: packet.packetId,
    promptText: text,
    promptHashStrategy: "sha256",
    promptHashValue: createHash("sha256").update(text, "utf8").digest("hex"),
    promptDerivedFromPacket: true,
    noExtraTaskSemantics: true,
    proofBoundary: agentWorkPacketProofBoundaryFlags(),
    createdAt: packet.createdAt
  });
}
