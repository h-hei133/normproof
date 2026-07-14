import { loadBoundDeliveryRecords } from "../agent-delivery/delivery-store.js";
import { loadStoredRepairRecords } from "../agent-repair/repair-store.js";
import { loadRepairResultRecords } from "./repair-result-store.js";
import { loadBoundReconciliationRecords } from "./reconciliation-binding.js";

export type RepairSourceEligibilityResult =
  | { status: "eligible" }
  | { status: "rejected"; reason: string; message: string };

/**
 * Determine whether a sent repair delivery still belongs to the currently open repair round.
 * Later sent repairs, accepted results, reconciliations, or repair packets supersede older sources.
 */
export async function checkRepairResultSourceEligibility(input: {
  runRoot: string;
  runId: string;
  deliveryId: string;
}): Promise<RepairSourceEligibilityResult> {
  const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.runId);
  if (deliveries.status !== "ok") {
    return { status: "rejected", reason: deliveries.reason, message: deliveries.message };
  }
  const delivery = deliveries.records.find((r) => r.attempt.deliveryId === input.deliveryId);
  if (!delivery || delivery.attempt.packetType !== "repair") {
    return {
      status: "rejected",
      reason: "repair_delivery_missing",
      message: "repair delivery is missing or is not a repair delivery"
    };
  }
  if (delivery.outcome !== "sent") {
    return {
      status: "rejected",
      reason: "repair_delivery_not_sent",
      message: "only sent repair delivery authorizes repair result intake"
    };
  }

  const sentRepairs = deliveries.records.filter(
    (r) => r.attempt.packetType === "repair" && r.outcome === "sent"
  );
  const laterSent = sentRepairs.find(
    (r) =>
      r.attempt.deliveryId !== input.deliveryId &&
      (r.attempt.attemptedAt > delivery.attempt.attemptedAt ||
        (r.attempt.attemptedAt === delivery.attempt.attemptedAt &&
          r.attempt.deliveryId > input.deliveryId))
  );
  if (laterSent) {
    return {
      status: "rejected",
      reason: "repair_source_superseded",
      message: "a later sent repair delivery supersedes this repair source"
    };
  }

  const repairs = await loadStoredRepairRecords(input.runRoot, input.runId);
  if (repairs.status !== "ok") {
    return { status: "rejected", reason: repairs.reason, message: repairs.message };
  }
  const sourcePacket = repairs.records.find(
    (r) => r.packet.repairPacketId === delivery.attempt.packetId
  );
  if (!sourcePacket) {
    return {
      status: "rejected",
      reason: "repair_source_invalid",
      message: "canonical repair packet for the delivery is missing"
    };
  }
  const laterRepair = repairs.records.find((r) => {
    if (r.packet.repairPacketId === delivery.attempt.packetId) return false;
    return r.meta.createdAt > sourcePacket.meta.createdAt;
  });
  if (laterRepair) {
    return {
      status: "rejected",
      reason: "repair_source_superseded",
      message: "a later repair packet supersedes this repair source"
    };
  }

  const results = await loadRepairResultRecords(input.runRoot, input.runId);
  if (results.status !== "ok") {
    return { status: "rejected", reason: results.reason, message: results.message };
  }
  const laterResult = results.records.find((r) => {
    if (r.meta.sourceDeliveryId === input.deliveryId) return false;
    return r.meta.receivedAt > delivery.attempt.attemptedAt;
  });
  if (laterResult) {
    return {
      status: "rejected",
      reason: "repair_source_superseded",
      message: "a later accepted repair result supersedes this repair source"
    };
  }

  const reconciliations = await loadBoundReconciliationRecords(input.runRoot, input.runId);
  if (reconciliations.status !== "ok") {
    return {
      status: "rejected",
      reason: reconciliations.reason,
      message: reconciliations.message
    };
  }
  const laterReconciliation = reconciliations.records.find((r) => {
    if (r.record.sourceDeliveryId === input.deliveryId) return false;
    const sourceDelivery = deliveries.records.find(
      (candidate) => candidate.attempt.deliveryId === r.record.sourceDeliveryId
    );
    // A bound reconciliation should always have a canonical source delivery. If
    // the snapshot cannot resolve it, keep intake fail-closed rather than treating
    // an unknown source chronology as eligible.
    if (!sourceDelivery) return true;
    return (
      sourceDelivery.attempt.attemptedAt > delivery.attempt.attemptedAt ||
      (sourceDelivery.attempt.attemptedAt === delivery.attempt.attemptedAt &&
        sourceDelivery.attempt.deliveryId > input.deliveryId)
    );
  });
  if (laterReconciliation) {
    return {
      status: "rejected",
      reason: "repair_source_superseded",
      message: "a later reconciliation supersedes this repair source"
    };
  }

  return { status: "eligible" };
}
