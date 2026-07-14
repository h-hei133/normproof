import { loadStoredTaskRecord } from "../../../runtime/agent-task/task-store.js";
import { loadCheckpointRecordsOrdered } from "../../../runtime/checkpoint/checkpoint-store.js";
import { loadStoredVerificationResults } from "../../../runtime/verification/verification-store.js";
import { loadLatestGateRecord } from "../../../runtime/agent-gate/gate-store.js";
import { loadStoredRepairRecords } from "../../../runtime/agent-repair/repair-store.js";
import { loadBoundDeliveryRecords } from "../../../runtime/agent-delivery/index.js";
import { observeRepairControlLoop } from "../../../runtime/repair-control/index.js";
import type { SessionProcessProjection } from "../session.js";
import {
  buildDurableProcessProjection,
  toSessionProcessProjection
} from "./durable-projection.js";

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

  // Preserve existing fail-closed checks for gate/repair/checkpoint bindings.
  const checkpoints = await loadCheckpointRecordsOrdered(input.runRoot, input.runId);
  if (checkpoints.status !== "ok") return checkpoints;
  const checkpointIds = new Set(checkpoints.records.map((record) => record.checkpointId));

  const verification = await loadStoredVerificationResults(input.runRoot, input.runId, {
    pointerValidation: "metadata"
  });
  if (verification.status !== "ok") return verification;
  for (const record of verification.records) {
    if (!checkpointIds.has(record.meta.checkpointId)) {
      return {
        status: "failed",
        reason: "verification_checkpoint_mismatch",
        message: "stored verification references an unknown checkpoint"
      };
    }
  }

  const gate = await loadLatestGateRecord(input.runRoot);
  if (gate.status === "failed") return gate;
  if (gate.status === "ok") {
    if (!checkpointIds.has(gate.record.packet.checkpointId)) {
      return {
        status: "failed",
        reason: "gate_checkpoint_mismatch",
        message: "stored gate references an unknown checkpoint"
      };
    }
    for (const recordId of gate.record.meta.selectedVerificationRecordIds) {
      if (!verification.records.some((record) => record.meta.recordId === recordId)) {
        return {
          status: "failed",
          reason: "gate_verification_mismatch",
          message: "stored gate references an unknown verification record"
        };
      }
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

  const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.runId);
  if (deliveries.status !== "ok") return deliveries;

  const repairControl = await observeRepairControlLoop({
    runRoot: input.runRoot,
    runId: input.runId
  });
  if (repairControl.status === "failed") return repairControl;
  const repairControlProjection: Pick<
    SessionProcessProjection,
    | "repairControlLoopId"
    | "repairControlCommittedSequence"
    | "repairControlActiveRoundNumber"
    | "repairControlStateKind"
    | "repairControlStopReason"
    | "repairControlCounters"
    | "repairControlPolicy"
    | "repairControlAdmissionState"
    | "repairControlRestorationStatus"
  > = repairControl.status === "absent"
    ? {
        repairControlLoopId: null,
        repairControlCommittedSequence: null,
        repairControlActiveRoundNumber: null,
        repairControlStateKind: null,
        repairControlStopReason: null,
        repairControlCounters: null,
        repairControlPolicy: null,
        repairControlAdmissionState: "absent",
        repairControlRestorationStatus: "absent"
      }
    : {
        repairControlLoopId: repairControl.loopId,
        repairControlCommittedSequence: repairControl.restored.committedSequence,
        repairControlActiveRoundNumber: repairControl.restored.activeRoundNumber,
        repairControlStateKind: repairControl.restored.stateKind,
        repairControlStopReason: repairControl.restored.stopReason,
        repairControlCounters: repairControl.restored.counters,
        repairControlPolicy: repairControl.restored.policy,
        repairControlAdmissionState: repairControl.restored.admissionState,
        repairControlRestorationStatus: "restored"
      };

  // Full durable projection: bound repair results, attempts, reconciliations, separate verify ids.
  const durable = await buildDurableProcessProjection({
    runRoot: input.runRoot,
    runId: input.runId,
    durableStateRestored: true
  });
  if (durable.status !== "ok") return durable;
  return {
    status: "ok",
    projection: {
      ...toSessionProcessProjection(durable.projection),
      ...repairControlProjection
    }
  };
}
