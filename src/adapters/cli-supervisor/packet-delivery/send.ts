import type { Writable } from "node:stream";
import {
  beginDeliveryAttempt,
  buildRepairProjection,
  buildTaskProjection,
  checkRepairDeliveryEligibility,
  checkTaskDeliveryEligibility,
  completeDeliveryAttempt,
  type DeliveryOwnershipState
} from "../../../runtime/agent-delivery/index.js";
import { confirmLiveSessionOwnership } from "../session-lifecycle/lease.js";
import type { SupervisorSession } from "../session.js";

/** Hard internal ceiling for child write wait (not a public config surface). */
export const MAX_CHILD_WRITE_DEADLINE_MS = 30_000;
/** Default bounded wait for child input write settlement. */
export const DEFAULT_CHILD_WRITE_DEADLINE_MS = 5_000;

export type ChildPacketWriteResult =
  | { status: "sent" }
  | {
      status: "failed";
      reason: "child_input_closed" | "child_input_error" | "child_settlement_started";
      message: string;
    }
  | {
      status: "unknown";
      reason: "write_outcome_unknown";
      message: string;
    };

export function validateChildWriteDeadlineMs(value: number | undefined): number {
  const selected = value ?? DEFAULT_CHILD_WRITE_DEADLINE_MS;
  if (
    !Number.isFinite(selected) ||
    !Number.isSafeInteger(selected) ||
    selected <= 0 ||
    selected > MAX_CHILD_WRITE_DEADLINE_MS
  ) {
    throw new Error(
      `child write deadline must be a positive safe integer no greater than ${MAX_CHILD_WRITE_DEADLINE_MS}`
    );
  }
  return selected;
}

export async function writePacketToChild(input: {
  stdin: Writable | null;
  projection: string;
  settlementSignal?: AbortSignal;
  /** Internal only; must stay below MAX_CHILD_WRITE_DEADLINE_MS. */
  writeDeadlineMs?: number;
}): Promise<ChildPacketWriteResult> {
  const stdin = input.stdin;
  if (
    stdin === null ||
    stdin.destroyed ||
    stdin.writableEnded ||
    stdin.writable === false
  ) {
    return { status: "failed", reason: "child_input_closed", message: "child input is unavailable" };
  }
  if (input.settlementSignal?.aborted) {
    return {
      status: "failed",
      reason: "child_settlement_started",
      message: "child settlement has already started"
    };
  }

  let writeDeadlineMs: number;
  try {
    writeDeadlineMs = validateChildWriteDeadlineMs(input.writeDeadlineMs);
  } catch (error) {
    return {
      status: "failed",
      reason: "child_input_error",
      message: error instanceof Error ? error.message : String(error)
    };
  }

  return new Promise<ChildPacketWriteResult>((resolve) => {
    let settled = false;
    let writeReturned = false;
    let callbackDone = false;
    let drainDone = false;
    let deadlineTimer: NodeJS.Timeout | null = null;

    const cleanup = () => {
      if (deadlineTimer !== null) {
        clearTimeout(deadlineTimer);
        deadlineTimer = null;
      }
      stdin.off("error", onError);
      stdin.off("close", onClose);
      stdin.off("drain", onDrain);
      input.settlementSignal?.removeEventListener("abort", onAbort);
    };
    const finish = (result: ChildPacketWriteResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };
    const maybeSent = () => {
      if (writeReturned && callbackDone && drainDone) finish({ status: "sent" });
    };
    const onError = (error: Error) => {
      finish({ status: "failed", reason: "child_input_error", message: String(error) });
    };
    const onClose = () => {
      finish({ status: "failed", reason: "child_input_closed", message: "child input closed during write" });
    };
    const onDrain = () => {
      drainDone = true;
      maybeSent();
    };
    const onAbort = () => {
      finish({
        status: "failed",
        reason: "child_settlement_started",
        message: "child settlement started during write"
      });
    };
    const onDeadline = () => {
      deadlineTimer = null;
      finish({
        status: "unknown",
        reason: "write_outcome_unknown",
        message: "partial child input cannot be ruled out"
      });
    };

    stdin.once("error", onError);
    stdin.once("close", onClose);
    input.settlementSignal?.addEventListener("abort", onAbort, { once: true });
    // Start the deadline immediately before the child input write.
    deadlineTimer = setTimeout(onDeadline, writeDeadlineMs);
    try {
      const accepted = stdin.write(input.projection, (error?: Error | null) => {
        if (error) {
          finish({ status: "failed", reason: "child_input_error", message: String(error) });
          return;
        }
        callbackDone = true;
        maybeSent();
      });
      writeReturned = true;
      drainDone = accepted;
      if (!accepted) stdin.once("drain", onDrain);
      maybeSent();
    } catch (error) {
      finish({ status: "failed", reason: "child_input_error", message: String(error) });
    }
  });
}

export type PacketSendSummary = {
  deliveryId: string;
  packetType: "task" | "repair";
  deliveryStatus: "sent" | "failed" | "unknown";
};

export type PacketSendResult =
  | {
      status: "ok";
      delivery: PacketSendSummary & { deliveryStatus: "sent" };
      packetId: string;
      packetHash: string;
      projectionHash: string;
      proofEvidence: false;
      proofTruth: false;
    }
  | {
      status: "failed";
      reason: string;
      message: string;
      delivery?: PacketSendSummary;
      proofEvidence: false;
    };

export async function sendPacketToChild(input: {
  packetType: "task" | "repair";
  expectedRepairPacketId?: string;
  session: SupervisorSession;
  runRoot: string;
  workspaceRoot: string;
  manifestHash: string;
  ownership: DeliveryOwnershipState | null;
  stdin: Writable | null;
  settlementSignal?: AbortSignal;
  childInputAvailable: boolean;
  /** Internal only; validated against MAX_CHILD_WRITE_DEADLINE_MS. */
  writeDeadlineMs?: number;
}): Promise<PacketSendResult> {
  const deliverySession = {
    runId: input.session.runId,
    sessionId: input.session.sessionId,
    manifestHash: input.manifestHash,
    ownedLease: input.ownership,
    childSettlementStarted: input.settlementSignal?.aborted ?? false,
    childInputAvailable: input.childInputAvailable
  };
  const eligibility = input.packetType === "task"
    ? await checkTaskDeliveryEligibility({ runRoot: input.runRoot, session: deliverySession })
    : await checkRepairDeliveryEligibility({
        runRoot: input.runRoot,
        workspaceRoot: input.workspaceRoot,
        session: deliverySession,
        expectedRepairPacketId: input.expectedRepairPacketId
      });
  if (eligibility.status !== "eligible") {
    return {
      status: "failed",
      reason: eligibility.reason,
      message: eligibility.message,
      proofEvidence: false
    };
  }
  const projection = input.packetType === "task"
    ? buildTaskProjection(eligibility.packet)
    : buildRepairProjection(eligibility.packet);
  if (projection.status !== "ok") return projection;
  const ownership = input.ownership;
  const childProcessId = ownership?.childProcessId;
  if (ownership === null || ownership.leaseToken.length === 0) {
    return {
      status: "failed",
      reason: "ownership_missing",
      message: "active session ownership handle is missing",
      proofEvidence: false
    };
  }
  if (childProcessId === undefined) {
    return {
      status: "failed",
      reason: "child_unavailable",
      message: "child process id is unavailable",
      proofEvidence: false
    };
  }
  // Durable lease is authority; in-memory ownership is only a convenience projection.
  const liveOwnership = await confirmLiveSessionOwnership({
    runRoot: input.runRoot,
    expected: {
      leaseToken: ownership.leaseToken,
      runId: input.session.runId,
      sessionId: input.session.sessionId,
      childProcessId
    }
  });
  if (liveOwnership.status !== "ok") {
    return {
      status: "failed",
      reason: liveOwnership.reason,
      message: liveOwnership.message,
      proofEvidence: false
    };
  }
  if (input.settlementSignal?.aborted) {
    return {
      status: "failed",
      reason: "child_unavailable",
      message: "child settlement started before delivery attempt creation",
      proofEvidence: false
    };
  }
  const begun = await beginDeliveryAttempt({
    runRoot: input.runRoot,
    runId: input.session.runId,
    sessionId: input.session.sessionId,
    childProcessId,
    packetType: projection.packetType,
    packetId: projection.packetId,
    packetHash: projection.packetHash,
    projectionHash: projection.projectionHash,
    projectionByteSize: projection.projectionByteSize
  });
  if (begun.status !== "ok") return { ...begun, proofEvidence: false };
  const write = await writePacketToChild({
    stdin: input.stdin,
    projection: projection.projection,
    settlementSignal: input.settlementSignal,
    writeDeadlineMs: input.writeDeadlineMs
  });
  if (write.status === "unknown") {
    // Leave attempt-only storage; do not write a failed result.
    return {
      status: "failed",
      reason: write.reason,
      message: write.message,
      delivery: {
        deliveryId: begun.attempt.deliveryId,
        packetType: begun.attempt.packetType,
        deliveryStatus: "unknown"
      },
      proofEvidence: false
    };
  }
  const completion = await completeDeliveryAttempt({
    runRoot: input.runRoot,
    attempt: begun.attempt,
    status: write.status === "sent" ? "sent" : "failed",
    ...(write.status === "failed" ? { errorCode: write.reason } : {})
  });
  if (completion.status !== "ok") {
    return {
      status: "failed",
      reason: completion.reason,
      message: completion.message,
      delivery: {
        deliveryId: begun.attempt.deliveryId,
        packetType: begun.attempt.packetType,
        deliveryStatus: "unknown"
      },
      proofEvidence: false
    };
  }
  if (write.status === "failed") {
    return {
      status: "failed",
      reason: write.reason,
      message: write.message,
      delivery: {
        deliveryId: begun.attempt.deliveryId,
        packetType: begun.attempt.packetType,
        deliveryStatus: "failed"
      },
      proofEvidence: false
    };
  }
  return {
    status: "ok",
    delivery: {
      deliveryId: begun.attempt.deliveryId,
      packetType: begun.attempt.packetType,
      deliveryStatus: "sent"
    },
    packetId: projection.packetId,
    packetHash: projection.packetHash,
    projectionHash: projection.projectionHash,
    proofEvidence: false,
    proofTruth: false
  };
}
