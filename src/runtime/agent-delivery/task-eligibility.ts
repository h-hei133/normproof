import type { TaskPacket } from "../../contracts/v2/agent-protocol/index.js";
import {
  loadStoredTaskRecord,
  type TaskRecordMeta
} from "../agent-task/index.js";
import type { DeliverySessionState } from "./types.js";

export type TaskDeliveryEligible = {
  status: "eligible";
  packetType: "task";
  packet: TaskPacket;
  meta: TaskRecordMeta;
  proofEvidence: false;
  proofTruth: false;
};

export type TaskDeliveryRejected = {
  status: "rejected";
  reason:
    | "task_missing"
    | "task_invalid"
    | "task_conflict"
    | "manifest_mismatch"
    | "ownership_missing"
    | "ownership_mismatch"
    | "child_unavailable"
    | "delivery_not_allowed";
  message: string;
  proofEvidence: false;
};

export type TaskDeliveryEligibilityResult = TaskDeliveryEligible | TaskDeliveryRejected;

function rejected(
  reason: TaskDeliveryRejected["reason"],
  message: string
): TaskDeliveryRejected {
  return { status: "rejected", reason, message, proofEvidence: false };
}

export async function checkTaskDeliveryEligibility(input: {
  runRoot: string;
  session: DeliverySessionState;
}): Promise<TaskDeliveryEligibilityResult> {
  const stored = await loadStoredTaskRecord(input.runRoot);
  if (stored.status === "missing") return rejected("task_missing", "stored task packet is missing");
  if (stored.status === "failed") {
    return rejected(
      stored.reason === "task_record_mismatch" ? "task_conflict" : "task_invalid",
      stored.message
    );
  }
  if (
    stored.packet.runId !== input.session.runId ||
    stored.meta.runId !== input.session.runId
  ) {
    return rejected("task_conflict", "stored task record belongs to another run");
  }
  if (stored.meta.manifestHash !== input.session.manifestHash) {
    return rejected("manifest_mismatch", "stored task manifest hash does not match the session");
  }
  const lease = input.session.ownedLease;
  if (lease === null) return rejected("ownership_missing", "active session ownership is missing");
  if (lease.runId !== input.session.runId || lease.sessionId !== input.session.sessionId) {
    return rejected("ownership_mismatch", "session ownership belongs to another run or session");
  }
  if (!Number.isInteger(lease.childProcessId) || (lease.childProcessId ?? 0) <= 0) {
    return rejected("child_unavailable", "owned lease has no bound child process id");
  }
  if (input.session.childSettlementStarted) {
    return rejected("delivery_not_allowed", "child settlement has already started");
  }
  if (!input.session.childInputAvailable) {
    return rejected("child_unavailable", "child input is unavailable");
  }
  return {
    status: "eligible",
    packetType: "task",
    packet: stored.packet,
    meta: stored.meta,
    proofEvidence: false,
    proofTruth: false
  };
}
