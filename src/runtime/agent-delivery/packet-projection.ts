import {
  validateRepairPacket,
  validateTaskPacket
} from "../../contracts/v2/agent-protocol/index.js";
import { hashRepairPacket } from "../agent-repair/repair-packet-builder.js";
import { hashTaskPacket } from "../agent-task/index.js";
import { finalizeProjection } from "./projection-hash.js";
import type { PacketProjectionOptions, PacketProjectionResult } from "./types.js";

export function buildTaskProjection(
  data: unknown,
  options?: PacketProjectionOptions
): PacketProjectionResult {
  try {
    const packet = validateTaskPacket(data);
    return finalizeProjection({
      packetType: "task",
      packetId: packet.runId,
      packetHash: hashTaskPacket(packet),
      header: `NORMPROOF TASK PACKET runId=${packet.runId}`,
      canonicalPacketJson: JSON.stringify(packet, null, 2),
      options
    });
  } catch (error) {
    return {
      status: "failed",
      reason: "task_packet_invalid",
      message: String(error),
      proofEvidence: false
    };
  }
}

export function buildRepairProjection(
  data: unknown,
  options?: PacketProjectionOptions
): PacketProjectionResult {
  try {
    const packet = validateRepairPacket(data);
    return finalizeProjection({
      packetType: "repair",
      packetId: packet.repairPacketId,
      packetHash: hashRepairPacket(packet),
      header: `NORMPROOF REPAIR PACKET repairPacketId=${packet.repairPacketId}`,
      canonicalPacketJson: JSON.stringify(packet, null, 2),
      options
    });
  } catch (error) {
    return {
      status: "failed",
      reason: "repair_packet_invalid",
      message: String(error),
      proofEvidence: false
    };
  }
}
