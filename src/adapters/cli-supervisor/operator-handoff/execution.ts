import { hostname, userInfo } from "node:os";
import { relative } from "node:path";
import {
  loadStoredTaskRecord,
  hashTaskPacket,
  taskRecordPaths
} from "../../../runtime/agent-task/index.js";
import {
  loadStoredRepairRecords,
  type LoadedRepairRecord
} from "../../../runtime/agent-repair/repair-store.js";
import { hashRepairPacket } from "../../../runtime/agent-repair/repair-packet-builder.js";
import {
  loadBoundDeliveryRecords,
  type LoadedDeliveryRecord
} from "../../../runtime/agent-delivery/index.js";
import {
  confirmHandoff,
  deriveHandoffRepairBinding,
  loadHandoffPreparation,
  prepareHandoff,
  type HandoffKind,
  type HandoffPreparation,
  type HandoffRepairBinding,
  type StoredHandoffFailure,
  type StoredHandoffOk
} from "../../../runtime/operator-handoff/index.js";
import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
import type { SupervisorSession } from "../session.js";
import type { DurableMutationOutcome } from "../session-lifecycle/mutation-finalizer.js";

export type HandoffPublicState = "prepared" | "confirmed" | "reused" | "blocked" | "stale" | "invalid";

export type HandoffPublicDetail = {
  handoffId: string;
  confirmationId: string | null;
  kind: HandoffKind;
  state: HandoffPublicState;
  packetId: string;
  packetHash: string;
  packetPath: string;
  repairBinding: HandoffRepairBinding | null;
  reused: boolean;
  nextOperatorAction: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type HandoffActionResult = {
  operation: "prepare_handoff" | "confirm_handoff";
  status: HandoffPublicState;
  reason: string | null;
  message: string;
  detail: HandoffPublicDetail | null;
  mutationPerformed: boolean;
  durableMutationOutcome: DurableMutationOutcome;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

type PacketSelection = {
  kind: HandoffKind;
  packetId: string;
  packetHash: string;
  packetPath: string;
  repairBinding: HandoffRepairBinding | null;
};

type HandoffExecutionInput = {
  session: SupervisorSession;
  runRoot: string | null;
  taskManifestHash?: string;
  runNormContext?: Readonly<RunNormContext>;
};

const proofFlags = {
  proofEvidence: false as const,
  proofTruth: false as const,
  finalizationAllowed: false as const
};

function currentHostIdentity(): string {
  return hostname().slice(0, 256) || "unknown-host";
}

function currentUserIdentity(): string {
  try {
    return userInfo().username.slice(0, 256) || "unknown-user";
  } catch {
    return "unknown-user";
  }
}

function relativePacketPath(runRoot: string, path: string): string | null {
  const candidate = relative(runRoot, path).replaceAll("\\", "/");
  if (candidate === "" || candidate.startsWith("../") || candidate.startsWith("/")) return null;
  return candidate;
}

function resultFailure(
  operation: HandoffActionResult["operation"],
  input: {
    reason: string;
    message: string;
    status?: HandoffPublicState;
    durableMutationOutcome?: DurableMutationOutcome;
  }
): HandoffActionResult {
  return {
    operation,
    status: input.status ?? stateForReason(input.reason),
    reason: input.reason,
    message: input.message,
    detail: null,
    mutationPerformed: false,
    durableMutationOutcome: input.durableMutationOutcome ?? "not_started",
    ...proofFlags
  };
}

function stateForReason(reason: string): HandoffPublicState {
  if (reason.includes("stale") || reason === "handoff_foreign_session" || reason === "handoff_superseded") return "stale";
  if (
    reason.includes("missing")
    || reason.includes("required")
    || reason.includes("conflict")
    || reason.includes("delivery")
    || reason.includes("foreign")
  ) return "blocked";
  return "invalid";
}

function detail(input: {
  preparation: HandoffPreparation;
  confirmationId?: string | null;
  state: HandoffPublicState;
  reused: boolean;
  nextOperatorAction: string;
}): HandoffPublicDetail {
  return {
    handoffId: input.preparation.handoffId,
    confirmationId: input.confirmationId ?? null,
    kind: input.preparation.handoffKind,
    state: input.state,
    packetId: input.preparation.packetId,
    packetHash: input.preparation.packetHash,
    packetPath: input.preparation.packetPath,
    repairBinding: input.preparation.repairBinding,
    reused: input.reused,
    nextOperatorAction: input.nextOperatorAction.slice(0, 512),
    ...proofFlags
  };
}

function success(
  operation: HandoffActionResult["operation"],
  input: {
    preparation: HandoffPreparation;
    confirmationId?: string | null;
    state: HandoffPublicState;
    reused: boolean;
    message: string;
    nextOperatorAction: string;
  }
): HandoffActionResult {
  return {
    operation,
    status: input.state,
    reason: null,
    message: input.message,
    detail: detail(input),
    mutationPerformed: !input.reused,
    durableMutationOutcome: input.reused ? "not_started" : "completed",
    ...proofFlags
  };
}

function failureFromStore(
  operation: HandoffActionResult["operation"],
  result: StoredHandoffFailure
): HandoffActionResult {
  return resultFailure(operation, {
    reason: result.reason,
    message: result.message,
    durableMutationOutcome: result.mutation
  });
}

function currentNormContextIdentity(input: HandoffExecutionInput): string | null {
  return input.runNormContext?.normContextIdentity
    ?? input.session.activeRunBinding?.normContextIdentity
    ?? null;
}

function currentManifestHash(input: HandoffExecutionInput, fallback?: string): string | undefined {
  return input.taskManifestHash ?? input.runNormContext?.manifestHash ?? fallback;
}

async function selectTaskPacket(input: HandoffExecutionInput, runRoot: string): Promise<PacketSelection | HandoffActionResult> {
  const stored = await loadStoredTaskRecord(runRoot);
  if (stored.status === "missing") return resultFailure("prepare_handoff", { reason: "task_missing", message: "canonical task packet is missing" });
  if (stored.status === "failed") return resultFailure("prepare_handoff", { reason: stored.reason, message: stored.message });
  if (stored.packet.runId !== input.session.runId || stored.meta.runId !== input.session.runId) {
    return resultFailure("prepare_handoff", { reason: "task_run_mismatch", message: "canonical task packet belongs to another run" });
  }
  const manifestHash = currentManifestHash(input, stored.meta.manifestHash);
  if (manifestHash !== stored.meta.manifestHash) {
    return resultFailure("prepare_handoff", { reason: "task_manifest_mismatch", message: "canonical task packet manifest binding is stale" });
  }
  const path = relativePacketPath(runRoot, taskRecordPaths(runRoot).packetPath);
  if (path === null) return resultFailure("prepare_handoff", { reason: "packet_path_invalid", message: "canonical task packet path is outside the run root" });
  return {
    kind: "task",
    packetId: stored.packet.runId,
    packetHash: hashTaskPacket(stored.packet),
    packetPath: path,
    repairBinding: null
  };
}

export function latestRepairRecord(records: LoadedRepairRecord[], expectedPacketId: string | null): LoadedRepairRecord | null {
  if (expectedPacketId !== null) return records.find((entry) => entry.packet.repairPacketId === expectedPacketId) ?? null;
  return records.at(-1) ?? null;
}

function repairHandoffStateGuard(session: SupervisorSession): HandoffActionResult | null {
  if (session.childInputQuarantined) {
    return resultFailure("prepare_handoff", {
      status: "blocked",
      reason: "repair_control_quarantined",
      message: "repair handoff is blocked while child input is quarantined"
    });
  }
  if (
    !session.durableStateValid
    || session.mutationsBlocked
    || (session.repairControlLoopId !== null && session.repairControlRestorationStatus !== "restored")
    || session.repairRoundStoppedBeforeReconciliation
  ) {
    return resultFailure("prepare_handoff", {
      status: "blocked",
      reason: "repair_control_recovery_blocked",
      message: session.durableStateInvalidReason
        ?? "repair handoff is blocked while repair control requires recovery"
    });
  }
  if (session.repairControlStateKind === "stopped" || session.repairControlStopReason !== null) {
    return resultFailure("prepare_handoff", {
      status: "blocked",
      reason: "repair_control_terminal",
      message: "repair handoff is unavailable because repair control is terminal"
    });
  }
  if (
    session.repairControlStateKind !== null
    && session.repairControlStateKind !== "delivery_ready"
    && !(
      session.repairControlStateKind === "waiting_for_result"
      && session.repairControlReadiness?.reason === "repair_handoff_required"
    )
  ) {
    return resultFailure("prepare_handoff", {
      status: "blocked",
      reason: "repair_handoff_not_required",
      message: "the current repair-control state does not require repair handoff"
    });
  }
  return null;
}

async function selectRepairPacket(input: HandoffExecutionInput, runRoot: string): Promise<PacketSelection | HandoffActionResult> {
  const stateGuard = repairHandoffStateGuard(input.session);
  if (stateGuard !== null) return stateGuard;
  const stored = await loadStoredRepairRecords(runRoot, input.session.runId);
  if (stored.status !== "ok") return resultFailure("prepare_handoff", { reason: stored.reason, message: stored.message });
  const selected = latestRepairRecord(stored.records, input.session.lastRepairPacketId);
  if (selected === null) return resultFailure("prepare_handoff", { reason: "repair_missing", message: "current repair packet is missing" });
  if (selected.packet.status !== "ready") return resultFailure("prepare_handoff", { reason: "repair_not_ready", message: "current repair packet is not ready for handoff" });
  if (
    input.session.repairControlLoopId === null
    || input.session.repairControlActiveRoundNumber === null
    || input.session.currentRepairRoundId === null
  ) {
    return resultFailure("prepare_handoff", { reason: "repair_generation_missing", message: "current repair-control generation is unavailable" });
  }
  const path = relativePacketPath(runRoot, selected.resultPath);
  if (path === null) return resultFailure("prepare_handoff", { reason: "packet_path_invalid", message: "canonical repair packet path is outside the run root" });
  let roundStorageId: string;
  try {
    roundStorageId = deriveHandoffRepairBinding({
      loopId: input.session.repairControlLoopId,
      roundNumber: input.session.repairControlActiveRoundNumber,
      repairRoundId: input.session.currentRepairRoundId
    }).roundStorageId;
  } catch (error) {
    return resultFailure("prepare_handoff", { reason: "repair_generation_invalid", message: String(error) });
  }
  return {
    kind: "repair",
    packetId: selected.packet.repairPacketId,
    packetHash: hashRepairPacket(selected.packet),
    packetPath: path,
    repairBinding: {
      loopId: input.session.repairControlLoopId,
      roundStorageId,
      roundNumber: input.session.repairControlActiveRoundNumber,
      repairRoundId: input.session.currentRepairRoundId
    }
  };
}

async function selectPacket(input: HandoffExecutionInput, kind: HandoffKind, runRoot: string): Promise<PacketSelection | HandoffActionResult> {
  return kind === "task" ? selectTaskPacket(input, runRoot) : selectRepairPacket(input, runRoot);
}

async function deliveryConflict(input: {
  runRoot: string;
  runId: string;
  sessionId: string;
  packetType: HandoffKind;
  packetHash: string;
}): Promise<{ status: "ok" } | { status: "failed"; reason: string; message: string }> {
  const loaded = await loadBoundDeliveryRecords(input.runRoot, input.runId);
  if (loaded.status !== "ok") return { status: "failed", reason: "handoff_delivery_state_invalid", message: loaded.message };
  const matches = loaded.records.filter((entry: LoadedDeliveryRecord) =>
    entry.attempt.sessionId === input.sessionId
    && entry.attempt.packetType === input.packetType
    && entry.attempt.packetHash === input.packetHash
  );
  if (matches.some((entry) => entry.outcome === "sent" || entry.outcome === "unknown" || entry.outcome === "partially_persisted")) {
    return { status: "failed", reason: "handoff_delivery_conflict", message: "a current Supervisor delivery already owns this packet" };
  }
  return { status: "ok" };
}

export async function executePrepareHandoff(input: HandoffExecutionInput & { handoffKind: HandoffKind }): Promise<HandoffActionResult> {
  if (input.runRoot === null) return resultFailure("prepare_handoff", { reason: "run_root_missing", message: "run root is required for operator handoff" });
  const selected = await selectPacket(input, input.handoffKind, input.runRoot);
  if ("operation" in selected) return selected;
  const conflict = await deliveryConflict({
    runRoot: input.runRoot,
    runId: input.session.runId,
    sessionId: input.session.sessionId,
    packetType: selected.kind,
    packetHash: selected.packetHash
  });
  if (conflict.status !== "ok") {
    return resultFailure("prepare_handoff", { reason: conflict.reason, message: conflict.message });
  }
  const manifestHash = currentManifestHash(input);
  if (manifestHash === undefined) return resultFailure("prepare_handoff", { reason: "task_manifest_hash_missing", message: "task manifest hash is required for operator handoff" });
  const prepared = await prepareHandoff({
    runRoot: input.runRoot,
    runId: input.session.runId,
    sessionId: input.session.sessionId,
    handoffKind: selected.kind,
    manifestHash,
    normContextIdentity: currentNormContextIdentity(input),
    packetId: selected.packetId,
    packetHash: selected.packetHash,
    packetPath: selected.packetPath,
    repairBinding: selected.repairBinding,
    hostIdentity: currentHostIdentity(),
    userIdentity: currentUserIdentity()
  });
  if (prepared.status !== "ok") return failureFromStore("prepare_handoff", prepared);
  const state = prepared.reused ? "reused" : "prepared";
  return success("prepare_handoff", {
    preparation: prepared.record,
    state,
    reused: prepared.reused,
    message: prepared.reused ? "operator handoff preparation already exists" : "operator handoff preparation stored",
    nextOperatorAction: `open ${prepared.record.packetPath}, transfer the packet to the Agent, then run /np confirm handoff ${prepared.record.handoffId}; preparation is not delivery and is not proof truth`
  });
}

export async function executeConfirmHandoff(input: HandoffExecutionInput & { handoffId: string }): Promise<HandoffActionResult> {
  if (input.runRoot === null) return resultFailure("confirm_handoff", { reason: "run_root_missing", message: "run root is required for operator handoff" });
  if (!/^handoff_[a-f0-9]{64}$/u.test(input.handoffId)) {
    return resultFailure("confirm_handoff", { reason: "handoff_id_invalid", message: "handoff id is malformed" });
  }
  const preparation = await loadHandoffPreparation(input.runRoot, input.handoffId);
  if (preparation.status === "missing") return resultFailure("confirm_handoff", { reason: "handoff_missing", message: "handoff preparation is missing" });
  if (preparation.status !== "ok") return resultFailure("confirm_handoff", { reason: preparation.reason, message: preparation.message });
  const current = await selectPacket(input, preparation.record.handoffKind, input.runRoot);
  if ("operation" in current) return { ...current, operation: "confirm_handoff", status: "stale", reason: current.reason ?? "handoff_stale" };
  if (
    current.packetId !== preparation.record.packetId
    || current.packetHash !== preparation.record.packetHash
    || current.packetPath !== preparation.record.packetPath
    || JSON.stringify(current.repairBinding) !== JSON.stringify(preparation.record.repairBinding)
  ) {
    return resultFailure("confirm_handoff", { reason: "handoff_stale", message: "current canonical packet or repair generation no longer matches the preparation" });
  }
  const conflict = await deliveryConflict({
    runRoot: input.runRoot,
    runId: input.session.runId,
    sessionId: input.session.sessionId,
    packetType: preparation.record.handoffKind,
    packetHash: preparation.record.packetHash
  });
  if (conflict.status !== "ok") return resultFailure("confirm_handoff", { reason: "handoff_superseded", message: "a Supervisor delivery superseded this handoff preparation" });
  const confirmed = await confirmHandoff({
    runRoot: input.runRoot,
    handoffId: input.handoffId,
    sessionId: input.session.sessionId,
    hostIdentity: currentHostIdentity(),
    userIdentity: currentUserIdentity(),
    expectedRunId: input.session.runId,
    expectedManifestHash: currentManifestHash(input, preparation.record.manifestHash),
    expectedNormContextIdentity: currentNormContextIdentity(input),
    expectedPacketId: current.packetId,
    expectedPacketHash: current.packetHash,
    expectedRepairBinding: current.repairBinding
  });
  if (confirmed.status !== "ok") return failureFromStore("confirm_handoff", confirmed);
  const state = confirmed.reused ? "reused" : "confirmed";
  return success("confirm_handoff", {
    preparation: preparation.record,
    confirmationId: confirmed.record.confirmationId,
    state,
    reused: confirmed.reused,
    message: confirmed.reused ? "operator handoff confirmation already exists" : "operator handoff confirmation stored",
    nextOperatorAction: "operator transfer is recorded as a claim only; Agent receipt, Agent execution, repair success, and proof completion remain unestablished"
  });
}
