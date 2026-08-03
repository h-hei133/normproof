import { relative } from "node:path";
import {
  hashTaskPacket,
  loadStoredTaskRecord,
  taskRecordPaths
} from "../../../runtime/agent-task/index.js";
import { hashRepairPacket } from "../../../runtime/agent-repair/repair-packet-builder.js";
import { loadStoredRepairRecords } from "../../../runtime/agent-repair/repair-store.js";
import { loadBoundDeliveryRecords } from "../../../runtime/agent-delivery/index.js";
import {
  MAX_HANDOFF_RECORD_BYTE_LIMIT,
  confirmationMatchesPreparation,
  deriveHandoffRepairBinding,
  handoffPaths,
  loadHandoffHistory,
  loadHandoffConfirmation,
  observeHandoffPacket,
  type HandoffConfirmation,
  type HandoffPreparation,
  type HandoffRepairBinding
} from "../../../runtime/operator-handoff/index.js";
import type { SupervisorSession } from "../session.js";
import { latestRepairRecord } from "./execution.js";

export type HandoffStatusState = "none" | "prepared" | "confirmed" | "stale" | "invalid" | "conflicting";

export type HandoffStatusEntry = {
  state: HandoffStatusState;
  handoffId: string | null;
  confirmationId: string | null;
  packetId: string | null;
  packetHash: string | null;
  reason: string | null;
  nextOperatorAction: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type HandoffStatusProjection = {
  task: HandoffStatusEntry;
  repair: HandoffStatusEntry;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

type CurrentPacket = {
  packetId: string;
  packetHash: string;
  packetPath: string;
  packetBytesHash: string;
  repairBinding: HandoffRepairBinding | null;
  manifestHash: string;
  normContextIdentity: string | null;
};

type CurrentPacketState =
  | { status: "ok"; packet: CurrentPacket }
  | { status: "none" }
  | { status: "invalid"; reason: string };

const flags = {
  proofEvidence: false as const,
  proofTruth: false as const,
  finalizationAllowed: false as const
};

export function emptyHandoffStatusProjection(): HandoffStatusProjection {
  return { task: emptyEntry(), repair: emptyEntry(), ...flags };
}

function emptyEntry(): HandoffStatusEntry {
  return {
    state: "none",
    handoffId: null,
    confirmationId: null,
    packetId: null,
    packetHash: null,
    reason: null,
    nextOperatorAction: "prepare an explicit operator handoff when a canonical packet is ready",
    ...flags
  };
}

function relativePath(runRoot: string, absolutePath: string): string | null {
  const path = relative(runRoot, absolutePath).replaceAll("\\", "/");
  return path === "" || path.startsWith("../") || path.startsWith("/") ? null : path;
}

function packetObservationReason(kind: "task" | "repair", result: Awaited<ReturnType<typeof observeHandoffPacket>>): string {
  if (result.status === "missing") return `${kind}_packet_missing`;
  if (result.status === "changed") return `${kind}_packet_changed`;
  if (result.status === "unsafe") return `${kind}_packet_unsafe`;
  return `${kind}_packet_invalid`;
}

async function currentTaskPacket(
  session: SupervisorSession,
  runRoot: string,
  expectedManifestHash?: string
): Promise<CurrentPacketState> {
  const stored = await loadStoredTaskRecord(runRoot, { maximumBytes: MAX_HANDOFF_RECORD_BYTE_LIMIT });
  if (stored.status === "missing") return { status: "invalid", reason: "task_record_missing" };
  if (stored.status === "failed") return { status: "invalid", reason: stored.reason };
  if (stored.packet.runId !== session.runId || stored.meta.runId !== session.runId) {
    return { status: "invalid", reason: "task_run_mismatch" };
  }
  if (expectedManifestHash !== undefined && stored.meta.manifestHash !== expectedManifestHash) {
    return { status: "invalid", reason: "task_manifest_mismatch" };
  }
  const absolutePath = taskRecordPaths(runRoot).packetPath;
  const path = relativePath(runRoot, absolutePath);
  if (path === null) return { status: "invalid", reason: "task_packet_unsafe" };
  const packetHash = hashTaskPacket(stored.packet);
  const observed = await observeHandoffPacket({
    runRoot,
    packetPath: path,
    handoffKind: "task",
    packetId: stored.packet.runId,
    packetHash
  });
  if (observed.status !== "ok") return { status: "invalid", reason: packetObservationReason("task", observed) };
  return { status: "ok", packet: {
    packetId: stored.packet.runId,
    packetHash,
    packetPath: path,
    packetBytesHash: observed.packetBytesHash,
    repairBinding: null,
    manifestHash: stored.meta.manifestHash,
    normContextIdentity: session.activeRunBinding?.normContextIdentity ?? null
  }};
}

function repairHandoffRequired(session: SupervisorSession): boolean {
  return session.repairControlStateKind === "delivery_ready"
    || (
      session.repairControlStateKind === "waiting_for_result"
      && session.repairControlReadiness?.reason === "repair_handoff_required"
    );
}

async function currentRepairPacket(
  session: SupervisorSession,
  runRoot: string,
  expectedManifestHash?: string
): Promise<CurrentPacketState> {
  const stored = await loadStoredRepairRecords(runRoot, session.runId, { maximumBytes: MAX_HANDOFF_RECORD_BYTE_LIMIT });
  if (stored.status !== "ok") return { status: "invalid", reason: "repair_record_invalid" };
  const required = repairHandoffRequired(session);
  const readyRecords = stored.records.filter((entry) => entry.packet.status === "ready");
  if (session.lastRepairPacketId === null && required && readyRecords.length > 1) {
    return { status: "invalid", reason: "repair_packet_ambiguous" };
  }
  const selected = latestRepairRecord(stored.records, session.lastRepairPacketId);
  if (selected === null || selected.packet.status !== "ready") {
    return required
      ? { status: "invalid", reason: "repair_packet_missing" }
      : { status: "none" };
  }
  const path = relativePath(runRoot, selected.resultPath);
  if (path === null) return { status: "invalid", reason: "repair_packet_unsafe" };
  let repairBinding: HandoffRepairBinding | null = null;
  if (
    session.repairControlLoopId !== null
    && session.repairControlActiveRoundNumber !== null
    && session.currentRepairRoundId !== null
  ) {
    try {
      repairBinding = deriveHandoffRepairBinding({
        loopId: session.repairControlLoopId,
        roundNumber: session.repairControlActiveRoundNumber,
        repairRoundId: session.currentRepairRoundId
      });
    } catch {
      return { status: "invalid", reason: "repair_generation_invalid" };
    }
  } else if (required) {
    return { status: "invalid", reason: "repair_generation_missing" };
  }
  const packetHash = hashRepairPacket(selected.packet);
  const observed = await observeHandoffPacket({
    runRoot,
    packetPath: path,
    handoffKind: "repair",
    packetId: selected.packet.repairPacketId,
    packetHash
  });
  if (observed.status !== "ok") {
    return { status: "invalid", reason: packetObservationReason("repair", observed) };
  }
  return { status: "ok", packet: {
    packetId: selected.packet.repairPacketId,
    packetHash,
    packetPath: path,
    packetBytesHash: observed.packetBytesHash,
    repairBinding,
    manifestHash: expectedManifestHash ?? session.activeRunBinding?.manifestHash ?? "",
    normContextIdentity: session.activeRunBinding?.normContextIdentity ?? null
  }};
}

function preparationCurrent(
  preparation: HandoffPreparation,
  session: SupervisorSession,
  packet: CurrentPacket | null,
  expectedManifestHash?: string
): boolean {
  return packet !== null
    && preparation.runId === session.runId
    && preparation.sessionId === session.sessionId
    && (expectedManifestHash === undefined || preparation.manifestHash === expectedManifestHash)
    && preparation.manifestHash === packet.manifestHash
    && preparation.packetId === packet.packetId
    && preparation.packetHash === packet.packetHash
    && preparation.packetBytesHash === packet.packetBytesHash
    && preparation.packetPath === packet.packetPath
    && JSON.stringify(preparation.repairBinding) === JSON.stringify(packet.repairBinding)
    && (session.activeRunBinding === null || preparation.normContextIdentity === session.activeRunBinding.normContextIdentity);
}

function confirmationCurrent(
  confirmation: HandoffConfirmation,
  preparation: HandoffPreparation,
  session: SupervisorSession,
  packet: CurrentPacket | null,
  expectedManifestHash?: string
): boolean {
  return confirmationMatchesPreparation(confirmation, preparation)
    && confirmation.sessionId === session.sessionId
    && confirmation.runId === session.runId
    && confirmation.packetId === preparation.packetId
    && confirmation.packetHash === preparation.packetHash
    && confirmation.packetBytesHash === preparation.packetBytesHash
    && preparationCurrent(preparation, session, packet, expectedManifestHash);
}

async function inspectKind(input: {
  runRoot: string;
  session: SupervisorSession;
  kind: "task" | "repair";
  packet: CurrentPacketState;
  preparations: Array<{ record: HandoffPreparation; path: string }>;
  confirmations: Array<{ record: HandoffConfirmation; path: string }>;
  deliveryStatus: "ok" | "invalid";
  expectedManifestHash?: string;
}): Promise<HandoffStatusEntry> {
  if (input.packet.status === "invalid") {
    return {
      ...emptyEntry(),
      state: "invalid",
      reason: input.packet.reason,
      nextOperatorAction: `inspect the canonical ${input.kind} state before continuing`
    };
  }
  const packet = input.packet.status === "ok" ? input.packet.packet : null;
  const records = input.preparations
    .filter(({ record }) => record.handoffKind === input.kind)
    .sort((left, right) => left.record.createdAt.localeCompare(right.record.createdAt) || left.record.handoffId.localeCompare(right.record.handoffId));
  if (records.length === 0) return emptyEntry();
  const current = records.find(({ record }) => preparationCurrent(record, input.session, packet, input.expectedManifestHash));
  const selected = current ?? records.at(-1)!;
  const preparation = selected.record;
  const base = {
    handoffId: preparation.handoffId,
    packetId: preparation.packetId,
    packetHash: preparation.packetHash,
    proofEvidence: false as const,
    proofTruth: false as const
  };
  if (input.deliveryStatus === "invalid") {
    return { ...emptyEntry(), ...base, state: "invalid", reason: "handoff_delivery_state_invalid", nextOperatorAction: "inspect the conflicting delivery records before continuing" };
  }
  if (current === undefined) {
    return {
      ...emptyEntry(),
      ...base,
      state: "stale",
      reason: preparation.sessionId === input.session.sessionId ? "handoff_stale" : "handoff_foreign_session",
      nextOperatorAction: "prepare a new handoff for the active session and packet"
    };
  }
  const confirmation = input.confirmations.find(({ record }) => record.handoffId === preparation.handoffId)?.record;
  if (confirmation !== undefined && !confirmationCurrent(confirmation, preparation, input.session, packet, input.expectedManifestHash)) {
    return { ...emptyEntry(), ...base, state: "stale", confirmationId: confirmation.confirmationId, reason: "handoff_stale", nextOperatorAction: "prepare and confirm a new current handoff" };
  }
  const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.session.runId);
  if (deliveries.status !== "ok") {
    return { ...emptyEntry(), ...base, state: "invalid", reason: "handoff_delivery_state_invalid", nextOperatorAction: "inspect the delivery store before continuing" };
  }
  const conflicting = deliveries.records.some((entry) =>
    entry.attempt.sessionId === input.session.sessionId
    && entry.attempt.packetType === input.kind
    && entry.attempt.packetHash === preparation.packetHash
    && (entry.outcome === "sent" || entry.outcome === "unknown" || entry.outcome === "partially_persisted")
  );
  if (conflicting) {
    return {
      ...emptyEntry(),
      ...base,
      confirmationId: confirmation?.confirmationId ?? null,
      state: confirmation === undefined ? "stale" : "conflicting",
      reason: "handoff_delivery_conflict",
      nextOperatorAction: "use the existing Supervisor delivery state; do not confirm this handoff"
    };
  }
  return {
    ...emptyEntry(),
    ...base,
    confirmationId: confirmation?.confirmationId ?? null,
    state: confirmation === undefined ? "prepared" : "confirmed",
    reason: null,
    nextOperatorAction: confirmation === undefined
      ? `transfer ${preparation.packetPath} to the Agent, then run /np confirm handoff ${preparation.handoffId}`
      : "wait for an explicit Agent result; confirmation does not establish receipt or proof"
  };
}

export async function inspectHandoffStatus(input: {
  runRoot: string;
  session: SupervisorSession;
  taskManifestHash?: string;
}): Promise<HandoffStatusProjection> {
  const empty = emptyHandoffStatusProjection();
  const history = await loadHandoffHistory(input.runRoot);
  if (history.status !== "ok") {
    return {
      task: { ...emptyEntry(), state: "invalid", reason: history.reason, nextOperatorAction: "inspect the handoff store before continuing" },
      repair: { ...emptyEntry(), state: "invalid", reason: history.reason, nextOperatorAction: "inspect the handoff store before continuing" },
      ...flags
    };
  }
  const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.session.runId);
  const deliveryStatus = deliveries.status === "ok" ? "ok" : "invalid";
  const [taskPacket, repairPacket] = await Promise.all([
    currentTaskPacket(input.session, input.runRoot, input.taskManifestHash),
    currentRepairPacket(input.session, input.runRoot, input.taskManifestHash)
  ]);
  return {
    task: await inspectKind({
      runRoot: input.runRoot,
      session: input.session,
      kind: "task",
      packet: taskPacket,
      preparations: history.history.preparations,
      confirmations: history.history.confirmations,
      deliveryStatus,
      expectedManifestHash: input.taskManifestHash
    }),
    repair: await inspectKind({
      runRoot: input.runRoot,
      session: input.session,
      kind: "repair",
      packet: repairPacket,
      preparations: history.history.preparations,
      confirmations: history.history.confirmations,
      deliveryStatus,
      expectedManifestHash: input.taskManifestHash
    }),
    ...flags
  };
}
