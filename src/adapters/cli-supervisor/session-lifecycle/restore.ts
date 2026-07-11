import { join } from "node:path";
import { loadLatestGateRecord } from "../../../runtime/agent-gate/gate-store.js";
import { loadStoredRepairRecords } from "../../../runtime/agent-repair/repair-store.js";
import { loadStoredTaskRecord } from "../../../runtime/agent-task/task-store.js";
import { loadCheckpointRecordsOrdered } from "../../../runtime/checkpoint/checkpoint-store.js";
import { loadStoredVerificationResults } from "../../../runtime/verification/verification-store.js";
import { loadBoundDeliveryRecords } from "../../../runtime/agent-delivery/delivery-store.js";
import {
  loadBoundReconciliationAttempts,
  loadBoundReconciliationRecords,
  loadRepairResultRecords
} from "../../../runtime/agent-reconciliation/index.js";
import { projectRepairRoundAbnormalStatus, type SessionProcessProjection } from "../session.js";

export type RestoreSessionProjectionResult =
  | { status: "ok"; projection: SessionProcessProjection }
  | { status: "failed"; reason: string; message: string };

function sameStrings(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export async function restoreSessionProjection(input: {
  runRoot: string;
  runId: string;
  taskManifestHash: string;
  allowedCommandIds: string[];
}): Promise<RestoreSessionProjectionResult> {
  const task = await loadStoredTaskRecord(input.runRoot);
  if (task.status === "missing") {
    return { status: "failed", reason: "task_record_missing", message: "stored task record is missing" };
  }
  if (task.status === "failed") return task;
  if (
    task.packet.runId !== input.runId ||
    task.meta.runId !== input.runId ||
    task.meta.manifestHash !== input.taskManifestHash ||
    !sameStrings(
      task.meta.commandMappings.map(({ commandId }) => commandId),
      input.allowedCommandIds
    )
  ) {
    return {
      status: "failed",
      reason: "task_record_mismatch",
      message: "stored task record does not match the active manifest"
    };
  }

  const checkpoints = await loadCheckpointRecordsOrdered(input.runRoot, input.runId);
  if (checkpoints.status !== "ok") return checkpoints;
  const checkpointIds = new Set(checkpoints.records.map(({ checkpointId }) => checkpointId));
  if (checkpoints.records.some((record) => record.taskManifestHash !== input.taskManifestHash)) {
    return {
      status: "failed",
      reason: "checkpoint_manifest_mismatch",
      message: "stored checkpoint belongs to another task manifest"
    };
  }

  const verification = await loadStoredVerificationResults(input.runRoot, input.runId, {
    pointerValidation: "metadata"
  });
  if (verification.status !== "ok") return verification;
  const allowedCommands = new Set(input.allowedCommandIds);
  for (const record of verification.records) {
    if (!allowedCommands.has(record.meta.commandId)) {
      return {
        status: "failed",
        reason: "verification_command_mismatch",
        message: `stored verification command is not in the task mapping: ${record.meta.commandId}`
      };
    }
    if (!checkpointIds.has(record.meta.checkpointId)) {
      return {
        status: "failed",
        reason: "verification_checkpoint_mismatch",
        message: `stored verification references an unknown checkpoint: ${record.meta.checkpointId}`
      };
    }
  }

  const gate = await loadLatestGateRecord(input.runRoot);
  if (gate.status === "failed") return gate;
  if (gate.status === "ok") {
    if (gate.record.packet.runId !== input.runId) {
      return { status: "failed", reason: "gate_run_mismatch", message: "stored gate belongs to another run" };
    }
    if (!checkpointIds.has(gate.record.packet.checkpointId)) {
      return {
        status: "failed",
        reason: "gate_checkpoint_mismatch",
        message: "stored gate references an unknown checkpoint"
      };
    }
    const verificationIds = new Set(verification.records.map(({ meta }) => meta.recordId));
    if (gate.record.meta.selectedVerificationRecordIds.some((id) => !verificationIds.has(id))) {
      return {
        status: "failed",
        reason: "gate_verification_mismatch",
        message: "stored gate references an unknown verification record"
      };
    }
  }

  const repairs = await loadStoredRepairRecords(input.runRoot, input.runId);
  if (repairs.status !== "ok") return repairs;
  if (repairs.records.length > 0 && gate.status === "missing") {
    return { status: "failed", reason: "repair_gate_mismatch", message: "stored repair has no gate record" };
  }
  for (const record of repairs.records) {
    if (!checkpointIds.has(record.packet.targetCheckpointId)) {
      return {
        status: "failed",
        reason: "repair_checkpoint_mismatch",
        message: "stored repair references an unknown checkpoint"
      };
    }
  }

  const latestCheckpoint = checkpoints.records.at(-1);
  const latestVerification = verification.records.at(-1);
  const latestRepair = repairs.records.at(-1);
  const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.runId);
  if (deliveries.status !== "ok") return deliveries;
  const repairResults = await loadRepairResultRecords(input.runRoot, input.runId);
  if (repairResults.status !== "ok") return repairResults;
  for (const result of repairResults.records) {
    const delivery = deliveries.records.find(
      (record) => record.attempt.deliveryId === result.meta.sourceDeliveryId
    );
    if (
      !delivery ||
      delivery.outcome !== "sent" ||
      delivery.attempt.packetType !== "repair" ||
      delivery.attempt.packetId !== result.meta.repairPacketId ||
      delivery.attempt.packetHash !== result.meta.repairPacketHash
    ) {
      return {
        status: "failed",
        reason: "repair_result_delivery_mismatch",
        message: "stored repair result does not bind to a canonical sent delivery"
      };
    }
  }
  const latestDelivery = deliveries.records.at(-1);
  const latestRepairResult = repairResults.records.at(-1);
  // Audit every stored reconciliation through full canonical binding.
  const reconciliations = await loadBoundReconciliationRecords(input.runRoot, input.runId);
  if (reconciliations.status !== "ok") return reconciliations;
  // Audit every stored early-reconcile attempt separately from canonical outcomes.
  const attempts = await loadBoundReconciliationAttempts(input.runRoot, input.runId);
  if (attempts.status !== "ok") return attempts;
  const latestReconciliation = reconciliations.records.at(-1);
  const latestAttempt = attempts.records.at(-1);
  const reconcilForLatestResult =
    latestRepairResult === undefined
      ? null
      : reconciliations.records.find(
          (r) => r.record.resultRecordId === latestRepairResult.meta.resultRecordId
        ) ?? null;
  const currentRepairRoundId =
    reconcilForLatestResult?.record.repairRoundId ??
    latestRepairResult?.meta.repairRoundId ??
    latestAttempt?.record.repairRoundId ??
    latestReconciliation?.record.repairRoundId ??
    null;
  const hasCanonicalForLatestResult = reconcilForLatestResult !== null;
  const { repairRoundAwaitingReconciliation, repairRoundStoppedBeforeReconciliation } =
    projectRepairRoundAbnormalStatus({
      hasLatestRepairResult: latestRepairResult !== undefined,
      hasCanonicalForLatestResult,
      hasAnyAttempt: latestAttempt !== undefined
    });
  // Prefer the latest checkpoint from durable store (includes post-repair).
  const effectiveCheckpoint = latestCheckpoint;
  const reconcilGateStatus = reconcilForLatestResult?.record.resultingGateStatus ?? null;
  return {
    status: "ok",
    projection: {
      durableStateRestored: true,
      checkpointCount: checkpoints.records.length,
      lastCheckpoint: effectiveCheckpoint
        ? {
            id: effectiveCheckpoint.checkpointId,
            createdAt: effectiveCheckpoint.createdAt,
            stored: true,
            recordPath: join(
              input.runRoot,
              "checkpoints",
              `${effectiveCheckpoint.checkpointId}.json`
            )
          }
        : null,
      lastVerificationId: latestVerification?.meta.commandId ?? null,
      lastGateStatus:
        reconcilGateStatus ?? (gate.status === "ok" ? gate.record.packet.status : null),
      lastRepairPacketId: latestRepair?.packet.repairPacketId ?? null,
      lastRepairResultRecordId: latestRepairResult?.meta.resultRecordId ?? null,
      lastReconciliationResultRecordId: reconcilForLatestResult?.record.resultRecordId ?? null,
      lastReconciliationStatus: reconcilForLatestResult?.record.status ?? null,
      lastReconciliationCheckpointId:
        reconcilForLatestResult?.record.postRepairCheckpointId ?? null,
      lastReconciliationGateStatus: reconcilForLatestResult?.record.resultingGateStatus ?? null,
      lastReconciliationAttemptStatus: latestAttempt?.record.status ?? null,
      lastReconciliationAttemptReason: latestAttempt?.record.reason ?? null,
      lastReconciliationAttemptId: latestAttempt?.record.attemptId ?? null,
      currentRepairRoundId,
      repairRoundAwaitingReconciliation,
      repairRoundStoppedBeforeReconciliation,
      lastDeliveryId: latestDelivery?.attempt.deliveryId ?? null,
      lastDeliveryPacketType: latestDelivery?.attempt.packetType ?? null,
      lastDeliveryStatus: latestDelivery?.outcome ?? null,
      proofArtifactsWritten: false
    }
  };
}
