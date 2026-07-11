import { createHash } from "node:crypto";
import { validateByteLimit } from "../run-records/byte-limits.js";
import type { PacketProjectionOptions, PacketProjectionResult } from "./types.js";

export const DEFAULT_PACKET_PROJECTION_BYTE_LIMIT = 256 * 1024;

export function hashProjection(projection: string): string {
  return createHash("sha256").update(projection).digest("hex");
}

export function finalizeProjection(input: {
  packetType: "task" | "repair";
  packetId: string;
  packetHash: string;
  header: string;
  canonicalPacketJson: string;
  options?: PacketProjectionOptions;
}): PacketProjectionResult {
  const limit = validateByteLimit(
    input.options?.maxProjectionBytes,
    DEFAULT_PACKET_PROJECTION_BYTE_LIMIT,
    "maxProjectionBytes"
  );
  if (limit.status !== "ok") {
    return {
      status: "failed",
      reason: "projection_limit_invalid",
      message: limit.message,
      proofEvidence: false
    };
  }
  const projection = `${input.header}\n${input.canonicalPacketJson}\n`;
  const projectionByteSize = Buffer.byteLength(projection, "utf8");
  if (projectionByteSize > limit.value) {
    return {
      status: "failed",
      reason: "projection_oversized",
      message: `packet projection is ${projectionByteSize} bytes; limit is ${limit.value}`,
      proofEvidence: false
    };
  }
  return {
    status: "ok",
    packetType: input.packetType,
    packetId: input.packetId,
    packetHash: input.packetHash,
    projection,
    projectionHash: hashProjection(projection),
    projectionByteSize,
    proofEvidence: false,
    proofTruth: false
  };
}
