import {
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION
} from "./constants.js";
import {
  agentWorkPacketProofBoundaryFlags,
  agentWorkPacketRuntimeBoundaryFlags,
  findAgentWorkPacketRawContentCarrierIds,
  validateAgentPromptProjection,
  validateAgentWorkPacket,
  validateAgentWorkPacketAudit,
  validateAgentWorkPacketPolicy
} from "./validators.js";
import type { AgentWorkPacketAudit, AgentWorkPacketProofBoundary } from "./types.js";

function invalidBoundaryFlagIds(boundary: AgentWorkPacketProofBoundary): string[] {
  return Object.entries(boundary)
    .filter(([, value]) => value !== false)
    .map(([key]) => `agent_work_packet_proof_boundary.${key}`);
}

export function auditAgentWorkPacket(policyData: unknown, packetData: unknown, projectionData: unknown): AgentWorkPacketAudit {
  const policy = validateAgentWorkPacketPolicy(policyData);
  const rawPacket = packetData as Record<string, unknown>;
  const rawProjection = projectionData as Record<string, unknown>;
  const invalidBoundaryFlags = [
    ...invalidBoundaryFlagIds((rawPacket?.proofBoundary ?? {}) as AgentWorkPacketProofBoundary),
    ...invalidBoundaryFlagIds((rawProjection?.proofBoundary ?? {}) as AgentWorkPacketProofBoundary)
  ];
  const rawContentCarrierIds = [
    ...findAgentWorkPacketRawContentCarrierIds(packetData),
    ...findAgentWorkPacketRawContentCarrierIds(projectionData)
  ].filter((id) => !id.endsWith(".promptText"));
  const auditFailureIds: string[] = [];
  let packetId = "unknown";
  let projectionId = "unknown";

  try {
    const packet = validateAgentWorkPacket(packetData);
    const projection = validateAgentPromptProjection(projectionData);
    packetId = packet.packetId;
    projectionId = projection.projectionId;
    if (projection.packetId !== packet.packetId) auditFailureIds.push("projection_packet_mismatch");
    if (projection.projectionId !== packet.promptProjectionId) auditFailureIds.push("projection_id_mismatch");
  } catch (error) {
    auditFailureIds.push(error instanceof Error ? error.message : "validation_failed");
  }

  if (invalidBoundaryFlags.length > 0) auditFailureIds.push("unsafe_boundary_flags");
  if (rawContentCarrierIds.length > 0) auditFailureIds.push("raw_content_carriers");

  return validateAgentWorkPacketAudit({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
    status: auditFailureIds.length === 0 ? "passed" : "failed",
    packetId,
    projectionId,
    policyId: policy.policyId,
    invalidBoundaryFlagIds: invalidBoundaryFlags,
    auditFailureIds,
    rawContentCarrierIds,
    notes: auditFailureIds.length === 0 ? ["agent_work_packet_metadata_only"] : ["agent_work_packet_audit_failed"],
    proofBoundary: agentWorkPacketProofBoundaryFlags(),
    ...agentWorkPacketRuntimeBoundaryFlags()
  });
}
