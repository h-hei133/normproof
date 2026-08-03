import { createHash } from "node:crypto";
import { lstat, readFile } from "node:fs/promises";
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
  confirmationMatchesPreparation,
  deriveHandoffRepairBinding,
  handoffPaths,
  loadHandoffHistory,
  loadHandoffConfirmation,
  type HandoffConfirmation,
  type HandoffPreparation,
  type HandoffRepairBinding
} from "../../../runtime/operator-handoff/index.js";
import { assertPhysicalPathContained } from "../../../runtime/run-records/record-paths.js";
import type { SupervisorSession } from "../session.js";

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

async function packetBytesHash(runRoot: string, absolutePath: string): Promise<string | null> {
  try {
    await assertPhysicalPathContained(runRoot, absolutePath);
    const info = await lstat(absolutePath);
    if (!info.isFile() || info.isSymbolicLink()) return null;
    const bytes = await readFile(absolutePath);
    if (bytes.byteLength !== info.size) return null;
    return createHash("sha256").update(bytes).digest("hex");
  } catch {
    return null;
  }
}

async function currentTaskPacket(session: SupervisorSession, runRoot: string): Promise<CurrentPacket | null> {
  const stored = await loadStoredTaskRecord(runRoot);
  if (stored.status !== "ok" || stored.packet.runId !== session.runId) return null;
  const absolutePath = taskRecordPaths(runRoot).packetPath;
  const path = relativePath(runRoot, absolutePath);
  const bytesHash = await packetBytesHash(runRoot, absolutePath);
  if (path === null || bytesHash === null) return null;
  return {
    packetId: stored.packet.runId,
    packetHash: hashTaskPacket(stored.packet),
    packetPath: path,
    packetBytesHash: bytesHash,
    repairBinding: null,
    manifestHash: stored.meta.manifestHash,
    normContextIdentity: session.activeRunBinding?.normContextIdentity ?? null
  };
}

async function currentRepairPacket(session: SupervisorSession, runRoot: string): Promise<CurrentPacket | null> {
  const stored = await loadStoredRepairRecords(runRoot, session.runId);
  if (stored.status !== "ok") return null;
  const selected = session.lastRepairPacketId === null
    ? stored.records.at(-1)
    : stored.records.find((entry) => entry.packet.repairPacketId === session.lastRepairPacketId);
  if (selected === undefined || selected.packet.status !== "ready") return null;
  const path = relativePath(runRoot, selected.resultPath);
  const bytesHash = await packetBytesHash(runRoot, selected.resultPath);
  if (path === null || bytesHash === null) return null;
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
      return null;
    }
  }
  return {
    packetId: selected.packet.repairPacketId,
    packetHash: hashRepairPacket(selected.packet),
    packetPath: path,
    packetBytesHash: bytesHash,
    repairBinding,
    manifestHash: session.activeRunBinding?.manifestHash ?? "",
    normContextIdentity: session.activeRunBinding?.normContextIdentity ?? null
  };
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
  packet: CurrentPacket | null;
  preparations: Array<{ record: HandoffPreparation; path: string }>;
  confirmations: Array<{ record: HandoffConfirmation; path: string }>;
  deliveryStatus: "ok" | "invalid";
  expectedManifestHash?: string;
}): Promise<HandoffStatusEntry> {
  const records = input.preparations
    .filter(({ record }) => record.handoffKind === input.kind)
    .sort((left, right) => left.record.createdAt.localeCompare(right.record.createdAt) || left.record.handoffId.localeCompare(right.record.handoffId));
  if (records.length === 0) return emptyEntry();
  const current = records.find(({ record }) => preparationCurrent(record, input.session, input.packet, input.expectedManifestHash));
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
  if (confirmation !== undefined && !confirmationCurrent(confirmation, preparation, input.session, input.packet, input.expectedManifestHash)) {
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
    currentTaskPacket(input.session, input.runRoot),
    currentRepairPacket(input.session, input.runRoot)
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
