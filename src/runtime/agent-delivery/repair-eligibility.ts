import { relative } from "node:path";
import type { RepairPacket } from "../../contracts/v2/agent-protocol/index.js";
import { loadLatestGateRecord } from "../agent-gate/gate-store.js";
import {
  loadStoredRepairRecords,
  type RepairRecordMeta
} from "../agent-repair/repair-store.js";
import {
  loadCheckpointRecord,
  loadCheckpointRecordsOrdered
} from "../checkpoint/checkpoint-store.js";
import {
  captureWorkspaceRevision,
  revisionsEqual
} from "../checkpoint/workspace-revision.js";
import { checkTaskDeliveryEligibility, type TaskDeliveryRejected } from "./task-eligibility.js";
import type { DeliverySessionState } from "./types.js";

export type RepairDeliveryRejectedReason =
  | TaskDeliveryRejected["reason"]
  | "gate_missing"
  | "gate_not_repair_required"
  | "repair_missing"
  | "repair_invalid"
  | "repair_not_ready"
  | "repair_packet_identity_mismatch"
  | "repair_stale"
  | "repair_superseded"
  | "checkpoint_mismatch"
  | "workspace_revision_stale";

export type RepairDeliveryEligibilityResult =
  | {
      status: "eligible";
      packetType: "repair";
      packet: RepairPacket;
      meta: RepairRecordMeta;
      proofEvidence: false;
      proofTruth: false;
    }
  | {
      status: "rejected";
      reason: RepairDeliveryRejectedReason;
      message: string;
      proofEvidence: false;
    };

function rejected(
  reason: RepairDeliveryRejectedReason,
  message: string
): Extract<RepairDeliveryEligibilityResult, { status: "rejected" }> {
  return { status: "rejected", reason, message, proofEvidence: false };
}

export async function checkRepairDeliveryEligibility(input: {
  runRoot: string;
  workspaceRoot: string;
  session: DeliverySessionState;
  expectedRepairPacketId?: string;
}): Promise<RepairDeliveryEligibilityResult> {
  const task = await checkTaskDeliveryEligibility({ runRoot: input.runRoot, session: input.session });
  if (task.status !== "eligible") return task;

  const gate = await loadLatestGateRecord(input.runRoot);
  if (gate.status === "missing") return rejected("gate_missing", "no gate record is available");
  if (gate.status === "failed") return rejected("repair_invalid", gate.message);
  if (gate.record.packet.runId !== input.session.runId) {
    return rejected("repair_invalid", "latest gate belongs to another run");
  }
  if (gate.record.packet.status !== "repair_required") {
    return rejected(
      "gate_not_repair_required",
      `latest gate status is ${gate.record.packet.status}`
    );
  }

  const repairs = await loadStoredRepairRecords(input.runRoot, input.session.runId);
  if (repairs.status !== "ok") return rejected("repair_invalid", repairs.message);
  const repair = repairs.records[repairs.records.length - 1];
  if (repair === undefined) return rejected("repair_missing", "no stored repair packet is available");
  if (
    input.expectedRepairPacketId !== undefined
    && repair.packet.repairPacketId !== input.expectedRepairPacketId
  ) {
    return rejected(
      "repair_packet_identity_mismatch",
      "latest repair packet does not match the expected repair packet"
    );
  }
  if (repair.packet.status === "stale") return rejected("repair_stale", "repair packet is stale");
  if (repair.packet.status !== "ready") {
    return rejected("repair_not_ready", `repair packet status is ${repair.packet.status}`);
  }
  if (repair.meta.gateId === undefined) {
    return rejected("repair_invalid", "repair meta is not bound to a gate id");
  }
  if (repair.meta.gateId !== gate.record.meta.gateId) {
    return rejected("repair_superseded", "a newer gate supersedes the repair packet");
  }
  if (
    repair.packet.targetCheckpointId !== gate.record.packet.checkpointId ||
    repair.meta.gateCheckpointId !== gate.record.packet.checkpointId
  ) {
    return rejected("checkpoint_mismatch", "repair packet does not match the latest gate checkpoint");
  }

  const checkpoints = await loadCheckpointRecordsOrdered(input.runRoot, input.session.runId);
  if (checkpoints.status !== "ok") return rejected("checkpoint_mismatch", checkpoints.message);
  const latestCheckpoint = checkpoints.records[checkpoints.records.length - 1];
  if (latestCheckpoint?.checkpointId !== repair.packet.targetCheckpointId) {
    return rejected("repair_superseded", "a newer checkpoint supersedes the repair packet");
  }
  const checkpoint = await loadCheckpointRecord(
    input.runRoot,
    repair.packet.targetCheckpointId,
    input.session.runId
  );
  if (checkpoint.status !== "ok") return rejected("checkpoint_mismatch", checkpoint.message);
  if (!revisionsEqual(repair.packet.targetWorkspaceRevision, checkpoint.record.workspaceRevision)) {
    return rejected("repair_stale", "repair packet workspace revision does not match its checkpoint");
  }

  const ignoredPathPrefixes = [relative(input.workspaceRoot, input.runRoot).replaceAll("\\", "/")];
  const currentRevision = await captureWorkspaceRevision(input.workspaceRoot, { ignoredPathPrefixes });
  if (
    currentRevision.status !== "ok" ||
    !revisionsEqual(currentRevision.revision, repair.packet.targetWorkspaceRevision)
  ) {
    return rejected("workspace_revision_stale", "workspace revision changed after repair creation");
  }
  return {
    status: "eligible",
    packetType: "repair",
    packet: repair.packet,
    meta: repair.meta,
    proofEvidence: false,
    proofTruth: false
  };
}
