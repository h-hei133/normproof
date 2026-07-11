import { loadStoredTaskRecord } from "../agent-task/index.js";
import { loadStoredRepairRecord } from "../agent-repair/repair-store.js";
import { buildRepairProjection, buildTaskProjection } from "./packet-projection.js";
import type { LoadedDeliveryRecord } from "./delivery-store.js";

export type BoundDeliveryRecord = LoadedDeliveryRecord;

export type BindDeliveryHistoryResult =
  | { status: "ok"; records: BoundDeliveryRecord[] }
  | { status: "failed"; reason: string; message: string };

function fail(reason: string, message: string): BindDeliveryHistoryResult {
  return { status: "failed", reason, message };
}

/**
 * Bind loaded delivery records to canonical task/repair packets.
 * Read-only: does not modify packets or delivery records.
 */
export async function bindLoadedDeliveryRecords(input: {
  runRoot: string;
  expectedRunId: string;
  records: LoadedDeliveryRecord[];
}): Promise<BindDeliveryHistoryResult> {
  const bound: BoundDeliveryRecord[] = [];
  for (const record of input.records) {
    const attempt = record.attempt;
    if (attempt.runId !== input.expectedRunId) {
      return fail("delivery_run_mismatch", "delivery attempt belongs to another run");
    }

    if (attempt.packetType === "task") {
      if (attempt.packetId !== input.expectedRunId) {
        return fail(
          "delivery_packet_mismatch",
          "task delivery packet id does not match the active run id"
        );
      }
      const stored = await loadStoredTaskRecord(input.runRoot);
      if (stored.status === "missing") {
        return fail("delivery_canonical_missing", "canonical task packet is missing");
      }
      if (stored.status === "failed") {
        return fail("delivery_canonical_invalid", stored.message);
      }
      if (stored.packet.runId !== input.expectedRunId || stored.meta.runId !== input.expectedRunId) {
        return fail("delivery_canonical_mismatch", "canonical task packet belongs to another run");
      }
      const projection = buildTaskProjection(stored.packet);
      if (projection.status !== "ok") {
        return fail("delivery_canonical_invalid", projection.message);
      }
      if (attempt.packetHash !== projection.packetHash) {
        return fail(
          "delivery_packet_hash_mismatch",
          "delivery packet hash does not match the canonical task packet"
        );
      }
      if (attempt.projectionHash !== projection.projectionHash) {
        return fail(
          "delivery_projection_hash_mismatch",
          "delivery projection hash does not match the canonical task projection"
        );
      }
      if (attempt.projectionByteSize !== projection.projectionByteSize) {
        return fail(
          "delivery_projection_size_mismatch",
          "delivery projection byte size does not match the canonical task projection"
        );
      }
      bound.push(record);
      continue;
    }

    if (attempt.packetType !== "repair") {
      return fail("delivery_packet_type_invalid", "delivery packet type is unsupported");
    }
    const storedRepair = await loadStoredRepairRecord(input.runRoot, attempt.packetId);
    if (storedRepair.status !== "ok") {
      if (storedRepair.reason === "repair_packet_missing") {
        return fail("delivery_canonical_missing", storedRepair.message);
      }
      return fail("delivery_canonical_invalid", storedRepair.message);
    }
    if (storedRepair.record.packet.runId !== input.expectedRunId) {
      return fail(
        "delivery_canonical_mismatch",
        "canonical repair packet belongs to another run"
      );
    }
    if (attempt.packetId !== storedRepair.record.packet.repairPacketId) {
      return fail("delivery_packet_mismatch", "repair delivery packet id is inconsistent");
    }
    const projection = buildRepairProjection(storedRepair.record.packet);
    if (projection.status !== "ok") {
      return fail("delivery_canonical_invalid", projection.message);
    }
    if (attempt.packetHash !== projection.packetHash) {
      return fail(
        "delivery_packet_hash_mismatch",
        "delivery packet hash does not match the canonical repair packet"
      );
    }
    if (attempt.projectionHash !== projection.projectionHash) {
      return fail(
        "delivery_projection_hash_mismatch",
        "delivery projection hash does not match the canonical repair projection"
      );
    }
    if (attempt.projectionByteSize !== projection.projectionByteSize) {
      return fail(
        "delivery_projection_size_mismatch",
        "delivery projection byte size does not match the canonical repair projection"
      );
    }
    bound.push(record);
  }
  return { status: "ok", records: bound };
}
