import {
  AGENT_PROTOCOL_VERSION,
  validateRepairPacket,
  type GateResult,
  type RepairInstruction,
  type RepairPacket
} from "../../contracts/v2/agent-protocol/index.js";
import type { WorkspaceRevision } from "../../contracts/v2/common.js";

export type BuildRepairPacketInput = {
  runId: string;
  gate: GateResult;
  targetCheckpointId: string;
  targetWorkspaceRevision: WorkspaceRevision;
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  openObligationIds: string[];
  repairPacketId?: string;
};

export type BuildRepairPacketOk = {
  status: "ok";
  packet: RepairPacket;
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  openObligationIds: string[];
  proofEvidence: false;
  proofTruth: false;
};

export type BuildRepairPacketFailed = {
  status: "failed";
  reason: "gate_not_repair_required" | "invalid_repair_packet";
  message: string;
  proofEvidence: false;
};

export type BuildRepairPacketResult = BuildRepairPacketOk | BuildRepairPacketFailed;

function buildInstructions(
  missingEvidenceIds: string[],
  failedEvidenceIds: string[]
): RepairInstruction[] {
  const instructions: RepairInstruction[] = [];
  for (const evidenceId of missingEvidenceIds) {
    instructions.push({
      kind: "run_verification_command",
      target: evidenceId
    });
  }
  for (const evidenceId of failedEvidenceIds) {
    instructions.push({
      kind: "fix_failed_test",
      target: evidenceId
    });
  }
  if (instructions.length === 0) {
    instructions.push({
      kind: "clarify_completion_claim",
      target: "gate_repair_required"
    });
  }
  return instructions;
}

/**
 * Build a repair_packet process record from a repair_required gate_result.
 * Does not execute repairs or inject agent messages.
 */
export function buildRepairPacket(input: BuildRepairPacketInput): BuildRepairPacketResult {
  if (input.gate.status !== "repair_required") {
    return {
      status: "failed",
      reason: "gate_not_repair_required",
      message: `gate status is ${input.gate.status}; repair packets require repair_required`,
      proofEvidence: false
    };
  }

  const missingEvidenceIds = [...input.missingEvidenceIds];
  const failedEvidenceIds = [...input.failedEvidenceIds];
  const requiredEvidenceIds = [...new Set([...missingEvidenceIds, ...failedEvidenceIds])];
  const repairPacketId =
    input.repairPacketId ??
    `repair_${input.targetCheckpointId}`.replaceAll("-", "_");

  const instructions = buildInstructions(missingEvidenceIds, failedEvidenceIds);
  const constraints = [
    "process_record_only",
    "not_proof_truth",
    "do_not_auto_execute",
    "do_not_inject_agent"
  ];

  try {
    const packet = validateRepairPacket({
      type: "normproof.repair_packet",
      version: AGENT_PROTOCOL_VERSION,
      runId: input.runId,
      repairPacketId,
      targetCheckpointId: input.targetCheckpointId,
      targetWorkspaceRevision: input.targetWorkspaceRevision,
      status: "ready",
      instructions,
      requiredEvidenceIds,
      constraints,
      completionRule: "do_not_claim_complete_until_gate_passes"
    });
    return {
      status: "ok",
      packet,
      missingEvidenceIds,
      failedEvidenceIds,
      openObligationIds: [...input.openObligationIds],
      proofEvidence: false,
      proofTruth: false
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "failed",
      reason: "invalid_repair_packet",
      message,
      proofEvidence: false
    };
  }
}
