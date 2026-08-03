import { createHash } from "node:crypto";
import { readdir } from "node:fs/promises";
import {
  validateRepairResult,
  type RepairResult
} from "../../contracts/v2/agent-protocol/index.js";
import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireCompactId,
  requireFalse,
  requireHash,
  requireIsoTimestamp,
  requireObj
} from "../../contracts/v2/common.js";
import { loadBoundDeliveryRecords } from "../agent-delivery/delivery-store.js";
import {
  validateTrustedGateBinding,
  type LoadedGateRecord
} from "../agent-gate/gate-store.js";
import {
  loadStoredRepairRecord,
  type LoadedRepairRecord
} from "../agent-repair/repair-store.js";
import { hashRepairPacket } from "../agent-repair/repair-packet-builder.js";
import {
  loadHandoffConfirmation,
  readHandoffPacketBytesHash,
  type HandoffRepairBinding
} from "../operator-handoff/index.js";
import {
  repairDispatchEqual,
  validateRepairDispatchBinding,
  type RepairDispatchBinding
} from "./dispatch.js";
import { loadCheckpointRecord } from "../checkpoint/checkpoint-store.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import { compareCreatedAtAndId } from "../run-records/record-order.js";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";
import { deriveRoundStorageId } from "../repair-control/identity.js";
import {
  deriveRepairRoundId,
  validateStoredRepairRoundIdentity
} from "./reconciliation-attempt.js";

function canonicalHandoffRoundStorageId(
  binding: HandoffRepairBinding | null | undefined
): binding is HandoffRepairBinding {
  try {
    return binding !== null
      && binding !== undefined
      && binding.roundStorageId === deriveRoundStorageId(binding.loopId, binding.roundNumber);
  } catch {
    return false;
  }
}

const META_KEYS = new Set([
  "resultRecordId",
  "runId",
  "sourceDispatch",
  "sourceDeliveryId",
  "sourceSessionId",
  "repairPacketId",
  "repairPacketHash",
  "targetCheckpointId",
  "sourceFileHash",
  "canonicalResultHash",
  "repairRoundId",
  "receivedAt",
  "proofEvidence",
  "proofTruth",
  "finalizationAllowed"
]);

export type RepairResultRecordMeta = {
  resultRecordId: string;
  runId: string;
  sourceDispatch: RepairDispatchBinding;
  sourceDeliveryId: string | null;
  sourceSessionId: string;
  repairPacketId: string;
  repairPacketHash: string;
  targetCheckpointId: string;
  sourceFileHash: string;
  canonicalResultHash: string;
  /** Internal deterministic repair-round identity when derived at intake. */
  repairRoundId: string | null;
  receivedAt: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type LoadedRepairResultRecord = {
  result: RepairResult;
  meta: RepairResultRecordMeta;
  resultPath: string;
  metaPath: string;
};

export function hashCanonicalRepairResult(result: RepairResult): string {
  return createHash("sha256").update(JSON.stringify(result)).digest("hex");
}

export function validateRepairResultRecordMeta(data: unknown): RepairResultRecordMeta {
  rejectRawAndSecretCarriers(data, "RepairResultRecordMeta");
  const obj = requireObj(data, "RepairResultRecordMeta");
  rejectUnknown(obj, META_KEYS, "RepairResultRecordMeta");
  const sourceDeliveryId =
    obj.sourceDeliveryId === null
      ? null
      : requireCompactId(obj.sourceDeliveryId, "RepairResultRecordMeta.sourceDeliveryId");
  const sourceDispatch = obj.sourceDispatch === undefined
    ? sourceDeliveryId === null
      ? (() => { throw new Error("legacy repair result metadata requires sourceDeliveryId"); })()
      : { kind: "supervisor_delivery" as const, deliveryId: sourceDeliveryId }
    : validateRepairDispatchBinding(obj.sourceDispatch);
  if (
    (sourceDispatch.kind === "supervisor_delivery" && sourceDispatch.deliveryId !== sourceDeliveryId)
    || (sourceDispatch.kind === "operator_handoff" && sourceDeliveryId !== null)
  ) {
    throw new Error("RepairResultRecordMeta dispatch and delivery identities conflict");
  }
  return {
    resultRecordId: requireCompactId(obj.resultRecordId, "RepairResultRecordMeta.resultRecordId"),
    runId: requireCompactId(obj.runId, "RepairResultRecordMeta.runId"),
    sourceDispatch,
    sourceDeliveryId,
    sourceSessionId: requireCompactId(obj.sourceSessionId, "RepairResultRecordMeta.sourceSessionId"),
    repairPacketId: requireCompactId(obj.repairPacketId, "RepairResultRecordMeta.repairPacketId"),
    repairPacketHash: requireHash(obj.repairPacketHash, "RepairResultRecordMeta.repairPacketHash"),
    targetCheckpointId: requireCompactId(obj.targetCheckpointId, "RepairResultRecordMeta.targetCheckpointId"),
    sourceFileHash: requireHash(obj.sourceFileHash, "RepairResultRecordMeta.sourceFileHash"),
    canonicalResultHash: requireHash(obj.canonicalResultHash, "RepairResultRecordMeta.canonicalResultHash"),
    repairRoundId:
      obj.repairRoundId === undefined || obj.repairRoundId === null
        ? null
        : requireCompactId(obj.repairRoundId, "RepairResultRecordMeta.repairRoundId"),
    receivedAt: requireIsoTimestamp(obj.receivedAt, "RepairResultRecordMeta.receivedAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "RepairResultRecordMeta.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "RepairResultRecordMeta.proofTruth"),
    finalizationAllowed: requireFalse(obj.finalizationAllowed, "RepairResultRecordMeta.finalizationAllowed")
  };
}

function resultPaths(runRoot: string, resultRecordId: string) {
  return {
    resultPath: resolveContainedRecordPath(runRoot, "repair-result", `${resultRecordId}.json`),
    metaPath: resolveContainedRecordPath(runRoot, "repair-result", `${resultRecordId}.meta.json`)
  };
}

export async function loadStoredRepairResultRecord(input: {
  runRoot: string;
  resultRecordId: string;
}): Promise<{ status: "ok"; record: LoadedRepairResultRecord } | { status: "missing" } | { status: "failed"; reason: string; message: string }> {
  let paths;
  try {
    paths = resultPaths(input.runRoot, input.resultRecordId);
  } catch {
    return { status: "failed", reason: "repair_result_id_invalid", message: "repair result record id is invalid" };
  }
  const resultRead = await readContainedValidatedJsonFile(input.runRoot, paths.resultPath, validateRepairResult);
  const metaRead = await readContainedValidatedJsonFile(input.runRoot, paths.metaPath, validateRepairResultRecordMeta);
  if (resultRead.status === "missing" && metaRead.status === "missing") return { status: "missing" };
  if (resultRead.status !== "ok" || metaRead.status !== "ok") {
    return { status: "failed", reason: "repair_result_record_invalid", message: "repair result record is partial or invalid" };
  }
  const result = resultRead.value;
  const meta = metaRead.value;
  if (
    meta.resultRecordId !== input.resultRecordId ||
    result.runId !== meta.runId ||
    result.repairPacketId !== meta.repairPacketId ||
    result.checkpointId !== meta.targetCheckpointId ||
    hashCanonicalRepairResult(result) !== meta.canonicalResultHash
  ) {
    return { status: "failed", reason: "repair_result_record_mismatch", message: "repair result and metadata are inconsistent" };
  }
  return { status: "ok", record: { result, meta, ...paths } };
}

type StoreRepairResultInputBase = {
  runRoot: string;
  runId: string;
  sessionId: string;
  result: RepairResult;
  sourceFileHash: string;
  receivedAt?: string;
  expectedRepairBinding?: HandoffRepairBinding;
};

export type StoreRepairResultInput =
  | (StoreRepairResultInputBase & {
      deliveryId: string;
      dispatch?: never;
    })
  | (StoreRepairResultInputBase & {
      dispatch: RepairDispatchBinding;
      deliveryId?: never;
    });

export type StoreRepairResultResult =
  | { status: "ok"; record: LoadedRepairResultRecord; reused: boolean; proofEvidence: false; proofTruth: false; finalizationAllowed: false }
  | { status: "failed"; reason: string; message: string; proofEvidence: false };

export async function storeRepairResult(input: StoreRepairResultInput): Promise<StoreRepairResultResult> {
  let result: RepairResult;
  let sourceFileHash: string;
  let dispatch: RepairDispatchBinding;
  try {
    result = validateRepairResult(input.result);
    sourceFileHash = requireHash(input.sourceFileHash, "sourceFileHash");
    requireCompactId(input.runId, "runId");
    requireCompactId(input.sessionId, "sessionId");
    if (input.dispatch !== undefined && input.deliveryId !== undefined) {
      throw new Error("repair result must bind exactly one dispatch source");
    }
    if (input.dispatch === undefined && input.deliveryId === undefined) {
      throw new Error("repair result dispatch binding is required");
    }
    dispatch = input.dispatch === undefined
      ? { kind: "supervisor_delivery", deliveryId: requireCompactId(input.deliveryId, "deliveryId") }
      : validateRepairDispatchBinding(input.dispatch);
    if (new Set(result.completedInstructionKinds).size !== result.completedInstructionKinds.length) {
      throw new Error("RepairResult.completedInstructionKinds must not contain duplicates");
    }
  } catch (error) {
    return { status: "failed", reason: "repair_result_invalid", message: String(error), proofEvidence: false };
  }
  if (result.runId !== input.runId) {
    return { status: "failed", reason: "repair_result_run_mismatch", message: "repair result belongs to another run", proofEvidence: false };
  }
  let repair: LoadedRepairRecord;
  let packetHash: string;
  if (dispatch.kind === "supervisor_delivery") {
    const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.runId);
    if (deliveries.status !== "ok") return { status: "failed", reason: deliveries.reason, message: deliveries.message, proofEvidence: false };
    const delivery = deliveries.records.find((record) => record.attempt.deliveryId === dispatch.deliveryId);
    if (!delivery || delivery.attempt.packetType !== "repair") {
      return { status: "failed", reason: "repair_delivery_missing", message: "repair delivery is missing or invalid", proofEvidence: false };
    }
    if (delivery.outcome !== "sent") {
      return { status: "failed", reason: "repair_delivery_not_sent", message: "only sent repair delivery authorizes intake", proofEvidence: false };
    }
    if (delivery.attempt.sessionId !== input.sessionId) {
      return { status: "failed", reason: "repair_delivery_session_mismatch", message: "repair delivery belongs to another session", proofEvidence: false };
    }
    const { checkRepairResultSourceEligibility } = await import("./repair-source-eligibility.js");
    const eligibility = await checkRepairResultSourceEligibility({
      runRoot: input.runRoot,
      runId: input.runId,
      deliveryId: dispatch.deliveryId
    });
    if (eligibility.status === "rejected") {
      return {
        status: "failed",
        reason: eligibility.reason,
        message: eligibility.message,
        proofEvidence: false
      };
    }
    const loadedRepair = await loadStoredRepairRecord(input.runRoot, delivery.attempt.packetId);
    if (loadedRepair.status !== "ok") return { status: "failed", reason: "repair_source_invalid", message: loadedRepair.status === "failed" ? loadedRepair.message : "repair source is missing", proofEvidence: false };
    repair = loadedRepair.record;
    packetHash = delivery.attempt.packetHash;
  } else {
    const confirmation = await loadHandoffConfirmation(input.runRoot, dispatch.handoffId);
    if (confirmation.status === "missing") {
      return { status: "failed", reason: "repair_handoff_confirmation_missing", message: "operator handoff confirmation is missing", proofEvidence: false };
    }
    if (confirmation.status !== "ok") {
      return { status: "failed", reason: confirmation.reason, message: confirmation.message, proofEvidence: false };
    }
    const claimed = confirmation.record;
    if (
      claimed.confirmationId !== dispatch.confirmationId
      || claimed.handoffKind !== "repair"
      || claimed.runId !== input.runId
      || claimed.sessionId !== input.sessionId
    ) {
      return { status: "failed", reason: "repair_handoff_binding_mismatch", message: "operator handoff confirmation is not bound to the active run and session", proofEvidence: false };
    }
    if (claimed.repairBinding === null || input.expectedRepairBinding === undefined
      || !canonicalHandoffRoundStorageId(claimed.repairBinding)
      || !canonicalHandoffRoundStorageId(input.expectedRepairBinding)
      || JSON.stringify(claimed.repairBinding) !== JSON.stringify(input.expectedRepairBinding)) {
      return { status: "failed", reason: "repair_handoff_generation_mismatch", message: "operator handoff confirmation is not bound to the current repair generation", proofEvidence: false };
    }
    const loadedRepair = await loadStoredRepairRecord(input.runRoot, claimed.packetId);
    if (loadedRepair.status !== "ok") {
      return { status: "failed", reason: "repair_handoff_packet_missing", message: "canonical repair packet for the operator handoff is missing or invalid", proofEvidence: false };
    }
    repair = loadedRepair.record;
    packetHash = hashRepairPacket(repair.packet);
    if (
      repair.packet.runId !== input.runId
      || claimed.packetId !== repair.packet.repairPacketId
      || claimed.packetHash !== packetHash
      || !canonicalHandoffRoundStorageId(claimed.repairBinding)
      || claimed.repairBinding.repairRoundId !== (repair.meta.gateId === undefined ? null : (await import("./reconciliation-attempt.js")).deriveRepairRoundId({ runId: input.runId, sourceGateId: repair.meta.gateId, repairPacketId: repair.packet.repairPacketId }))
    ) {
      return { status: "failed", reason: "repair_handoff_binding_mismatch", message: "operator handoff confirmation is not bound to the canonical repair packet", proofEvidence: false };
    }
    const packetBytes = await readHandoffPacketBytesHash({
      runRoot: input.runRoot,
      packetPath: claimed.packetPath,
      handoffKind: "repair",
      packetId: repair.packet.repairPacketId,
      packetHash
    });
    if (
      packetBytes.status !== "ok"
      || claimed.packetPath !== repair.meta.resultPath
      || claimed.packetBytesHash !== packetBytes.packetBytesHash
    ) {
      return {
        status: "failed",
        reason: "repair_handoff_packet_mismatch",
        message: "operator handoff confirmation is not bound to the current repair packet bytes",
        proofEvidence: false
      };
    }
  }
  const packet = repair.packet;
  if (
    packet.runId !== input.runId ||
    result.repairPacketId !== packet.repairPacketId ||
    result.checkpointId !== packet.targetCheckpointId ||
    packetHash !== hashRepairPacket(packet)
  ) {
    return { status: "failed", reason: "repair_result_binding_mismatch", message: "repair result is not bound to the canonical sent repair", proofEvidence: false };
  }
  const supported = new Set(packet.instructions.map(({ kind }) => kind));
  if (result.completedInstructionKinds.some((kind) => !supported.has(kind))) {
    return { status: "failed", reason: "repair_result_instruction_mismatch", message: "repair result claims an unsupported instruction", proofEvidence: false };
  }
  const dispatchId = dispatch.kind === "supervisor_delivery" ? dispatch.deliveryId : dispatch.confirmationId;
  const resultRecordId = `repair_result_${dispatchId}`;
  const canonicalResultHash = hashCanonicalRepairResult(result);
  let receivedAt: string;
  try {
    receivedAt = input.receivedAt ?? new Date().toISOString();
    requireIsoTimestamp(receivedAt, "receivedAt");
  } catch (error) {
    return { status: "failed", reason: "repair_result_time_invalid", message: String(error), proofEvidence: false };
  }
  let repairRoundId: string | null = null;
  const sourceGateId = repair.meta.gateId;
  if (typeof sourceGateId === "string" && sourceGateId.length > 0) {
    try {
      const { deriveRepairRoundId } = await import("./reconciliation-attempt.js");
      repairRoundId = deriveRepairRoundId({
        runId: input.runId,
        sourceGateId,
        repairPacketId: packet.repairPacketId
      });
    } catch {
      repairRoundId = null;
    }
  }
  const meta: RepairResultRecordMeta = {
    resultRecordId,
    runId: input.runId,
    sourceDispatch: dispatch,
    sourceDeliveryId: dispatch.kind === "supervisor_delivery" ? dispatch.deliveryId : null,
    sourceSessionId: input.sessionId,
    repairPacketId: packet.repairPacketId,
    repairPacketHash: packetHash,
    targetCheckpointId: packet.targetCheckpointId,
    sourceFileHash,
    canonicalResultHash,
    repairRoundId,
    receivedAt,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
  // Duplicate intake authorizes reuse only after full-bound validation.
  const existing = await loadBoundRepairResultRecord({
    runRoot: input.runRoot,
    runId: input.runId,
    resultRecordId
  });
  if (existing.status === "ok") {
    if (
      existing.record.meta.canonicalResultHash === canonicalResultHash &&
      repairDispatchEqual(existing.record.meta.sourceDispatch, dispatch)
    ) {
      return {
        status: "ok",
        record: existing.record,
        reused: true,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      };
    }
    return {
      status: "failed",
      reason: "repair_result_conflict",
      message: "source delivery already has conflicting repair result content",
      proofEvidence: false
    };
  }
  if (existing.status === "failed") {
    // Schema-present but unbound/broken sources fail closed (no schema-only reuse).
    const raw = await loadStoredRepairResultRecord({ runRoot: input.runRoot, resultRecordId });
    if (raw.status === "ok" || raw.status === "failed") {
      return {
        status: "failed",
        reason: existing.reason,
        message: existing.message,
        proofEvidence: false
      };
    }
  }
  // existing.status === "missing" → write new
  let paths;
  try {
    paths = resultPaths(input.runRoot, resultRecordId);
    await writeContainedJsonFileExclusive(input.runRoot, paths.resultPath, result);
    await writeContainedJsonFileExclusive(input.runRoot, paths.metaPath, meta);
  } catch (error) {
    return {
      status: "failed",
      reason: "repair_result_write_failed",
      message: String(error),
      proofEvidence: false
    };
  }
  // Post-write success requires full-bound reload.
  const stored = await loadBoundRepairResultRecord({
    runRoot: input.runRoot,
    runId: input.runId,
    resultRecordId
  });
  if (stored.status !== "ok") {
    return {
      status: "failed",
      reason:
        stored.status === "failed" ? stored.reason : "repair_result_write_failed",
      message:
        stored.status === "failed"
          ? stored.message
          : "stored repair result could not be fully bound after write",
      proofEvidence: false
    };
  }
  return {
    status: "ok",
    record: stored.record,
    reused: false,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

export async function loadRepairResultRecords(
  runRoot: string,
  runId: string
): Promise<
  | { status: "ok"; records: LoadedRepairResultRecord[] }
  | { status: "failed"; reason: string; message: string }
> {
  const bound = await loadBoundRepairResultRecords(runRoot, runId);
  if (bound.status !== "ok") return bound;
  return { status: "ok", records: bound.records.map((entry) => entry.record) };
}

export type BoundRepairResultRecord = {
  record: LoadedRepairResultRecord;
  repairRoundId: string;
  sourceGateId: string;
  repair: LoadedRepairRecord;
  sourceGate: LoadedGateRecord;
  targetCheckpoint: import("../../contracts/v2/checkpoint/index.js").CheckpointRecord;
};

/**
 * Full canonical binding for one accepted repair result:
 * run → sent delivery → session → packet/hash → target checkpoint → source Gate → round id.
 */
export async function bindRepairResultRecord(input: {
  runRoot: string;
  runId: string;
  record: LoadedRepairResultRecord;
}): Promise<
  | { status: "ok"; bound: BoundRepairResultRecord }
  | { status: "failed"; reason: string; message: string }
> {
  const { record, runRoot, runId } = input;
  if (
    record.meta.proofEvidence !== false ||
    record.meta.proofTruth !== false ||
    record.meta.finalizationAllowed !== false
  ) {
    return {
      status: "failed",
      reason: "repair_result_proof_flag_invalid",
      message: "repair result proof flags must remain false"
    };
  }
  if (record.meta.runId !== runId || record.result.runId !== runId) {
    return {
      status: "failed",
      reason: "repair_result_run_mismatch",
      message: "repair result belongs to another run"
    };
  }
  if (hashCanonicalRepairResult(record.result) !== record.meta.canonicalResultHash) {
    return {
      status: "failed",
      reason: "repair_result_record_mismatch",
      message: "canonical result hash does not match the stored result body"
    };
  }

  const sourceDispatch = record.meta.sourceDispatch;
  if (sourceDispatch.kind === "supervisor_delivery") {
    const deliveries = await loadBoundDeliveryRecords(runRoot, runId);
    if (deliveries.status !== "ok") {
      return { status: "failed", reason: deliveries.reason, message: deliveries.message };
    }
    const delivery = deliveries.records.find(
      (r) => r.attempt.deliveryId === sourceDispatch.deliveryId
    );
    if (
      !delivery ||
      delivery.outcome !== "sent" ||
      delivery.attempt.packetType !== "repair" ||
      delivery.attempt.packetId !== record.meta.repairPacketId ||
      delivery.attempt.packetHash !== record.meta.repairPacketHash ||
      delivery.attempt.sessionId !== record.meta.sourceSessionId
    ) {
      return {
        status: "failed",
        reason: "repair_result_delivery_mismatch",
        message: "repair result is not bound to a canonical sent repair delivery"
      };
    }
  } else {
    const confirmation = await loadHandoffConfirmation(
      runRoot,
      sourceDispatch.handoffId
    );
    if (confirmation.status !== "ok") {
      return {
        status: "failed",
        reason: confirmation.status === "missing"
          ? "repair_handoff_confirmation_missing"
          : confirmation.reason,
        message: confirmation.status === "missing"
          ? "operator handoff confirmation is missing"
          : confirmation.message
      };
    }
    const claimed = confirmation.record;
    if (
      claimed.confirmationId !== sourceDispatch.confirmationId
      || claimed.handoffKind !== "repair"
      || claimed.runId !== runId
      || claimed.sessionId !== record.meta.sourceSessionId
      || claimed.packetId !== record.meta.repairPacketId
      || claimed.packetHash !== record.meta.repairPacketHash
    ) {
      return {
        status: "failed",
        reason: "repair_result_handoff_mismatch",
        message: "repair result is not bound to the exact operator handoff confirmation"
      };
    }
  }

  const repair = await loadStoredRepairRecord(runRoot, record.meta.repairPacketId);
  if (repair.status !== "ok") {
    return {
      status: "failed",
      reason: "repair_result_packet_missing",
      message: "canonical repair packet is missing or invalid"
    };
  }
  const packetHash = hashRepairPacket(repair.record.packet);
  if (
    repair.record.packet.runId !== runId ||
    repair.record.packet.repairPacketId !== record.meta.repairPacketId ||
    repair.record.packet.targetCheckpointId !== record.meta.targetCheckpointId ||
    packetHash !== record.meta.repairPacketHash ||
    repair.record.meta.gateCheckpointId !== record.meta.targetCheckpointId
  ) {
    return {
      status: "failed",
      reason: "repair_result_packet_mismatch",
      message: "repair result does not bind to the canonical repair packet"
    };
  }

  const targetCheckpoint = await loadCheckpointRecord(
    runRoot,
    record.meta.targetCheckpointId,
    runId
  );
  if (targetCheckpoint.status !== "ok") {
    return {
      status: "failed",
      reason: "repair_result_checkpoint_missing",
      message: targetCheckpoint.message
    };
  }

  const sourceGateId = repair.record.meta.gateId;
  if (typeof sourceGateId !== "string" || sourceGateId.length === 0) {
    return {
      status: "failed",
      reason: "repair_source_gate_missing",
      message: "repair metadata does not bind a source Gate identity"
    };
  }
  const gate = await validateTrustedGateBinding({
    runRoot,
    runId,
    gateId: sourceGateId,
    expectedCheckpointId: repair.record.packet.targetCheckpointId
  });
  if (gate.status !== "ok") {
    return {
      status: "failed",
      reason:
        gate.reason === "gate_checkpoint_mismatch"
          ? "repair_source_gate_checkpoint_mismatch"
          : gate.reason === "gate_workspace_mismatch"
            ? "repair_source_gate_workspace_mismatch"
            : gate.reason.startsWith("gate_verification")
              ? "repair_source_gate_verification_mismatch"
              : "repair_source_gate_missing",
      message: gate.message
    };
  }
  if (
    gate.record.meta.gateId !== repair.record.meta.gateId ||
    repair.record.meta.gateCheckpointId !== gate.record.packet.checkpointId
  ) {
    return {
      status: "failed",
      reason: "repair_source_gate_mismatch",
      message: "repair metadata Gate binding is inconsistent with the loaded Gate"
    };
  }

  let derivedRound: string;
  try {
    derivedRound = deriveRepairRoundId({
      runId,
      sourceGateId,
      repairPacketId: record.meta.repairPacketId
    });
  } catch (error) {
    return {
      status: "failed",
      reason: "repair_round_source_incomplete",
      message: String(error)
    };
  }
  if (record.meta.sourceDispatch.kind === "operator_handoff") {
    const confirmation = await loadHandoffConfirmation(
      runRoot,
      record.meta.sourceDispatch.handoffId
    );
    if (
      confirmation.status !== "ok"
      || confirmation.record.confirmationId !== record.meta.sourceDispatch.confirmationId
      || confirmation.record.repairBinding === null
      || !canonicalHandoffRoundStorageId(confirmation.record.repairBinding)
      || confirmation.record.repairBinding.repairRoundId !== derivedRound
      || confirmation.record.runId !== runId
      || confirmation.record.sessionId !== record.meta.sourceSessionId
    ) {
      return {
        status: "failed",
        reason: "repair_result_handoff_generation_mismatch",
        message: "operator handoff confirmation does not bind to the canonical repair round"
      };
    }
    const packetBytes = await readHandoffPacketBytesHash({
      runRoot,
      packetPath: confirmation.record.packetPath,
      handoffKind: "repair",
      packetId: repair.record.packet.repairPacketId,
      packetHash
    });
    if (
      packetBytes.status !== "ok"
      || confirmation.record.packetPath !== repair.record.meta.resultPath
      || confirmation.record.packetBytesHash !== packetBytes.packetBytesHash
    ) {
      return {
        status: "failed",
        reason: "repair_result_handoff_packet_mismatch",
        message: "operator handoff confirmation does not bind to the current repair packet bytes"
      };
    }
  }
  if (record.meta.repairRoundId !== null) {
    const identity = validateStoredRepairRoundIdentity({
      repairRoundId: record.meta.repairRoundId,
      runId,
      sourceGateId,
      repairPacketId: record.meta.repairPacketId,
      ...(record.meta.sourceDeliveryId === null
        ? {}
        : { sourceDeliveryId: record.meta.sourceDeliveryId })
    });
    if (identity.status !== "ok") return identity;
  }
  // Normalize in memory when pre-field records omit the stored round id.
  const normalized: LoadedRepairResultRecord = {
    ...record,
    meta: { ...record.meta, repairRoundId: derivedRound }
  };
  return {
    status: "ok",
    bound: {
      record: normalized,
      repairRoundId: derivedRound,
      sourceGateId,
      repair: repair.record,
      sourceGate: gate.record,
      targetCheckpoint: targetCheckpoint.record
    }
  };
}

export async function loadBoundRepairResultRecord(input: {
  runRoot: string;
  runId: string;
  resultRecordId: string;
}): Promise<
  | { status: "ok"; bound: BoundRepairResultRecord; record: LoadedRepairResultRecord }
  | { status: "missing" }
  | { status: "failed"; reason: string; message: string }
> {
  const loaded = await loadStoredRepairResultRecord({
    runRoot: input.runRoot,
    resultRecordId: input.resultRecordId
  });
  if (loaded.status === "missing") return { status: "missing" };
  if (loaded.status !== "ok") return loaded;
  const bound = await bindRepairResultRecord({
    runRoot: input.runRoot,
    runId: input.runId,
    record: loaded.record
  });
  if (bound.status !== "ok") return bound;
  return { status: "ok", bound: bound.bound, record: bound.bound.record };
}

export async function loadBoundRepairResultRecords(
  runRoot: string,
  runId: string
): Promise<
  | { status: "ok"; records: BoundRepairResultRecord[] }
  | { status: "failed"; reason: string; message: string }
> {
  const directory = resolveContainedRecordPath(runRoot, "repair-result");
  let entries;
  try {
    await assertPhysicalPathContained(runRoot, directory);
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "ENOENT"
    ) {
      return { status: "ok", records: [] };
    }
    return {
      status: "failed",
      reason: "repair_result_store_invalid",
      message: "repair result directory is unreadable"
    };
  }
  if (
    entries.some(
      (entry) =>
        !entry.isFile() ||
        (!entry.name.endsWith(".json") && !entry.name.endsWith(".meta.json"))
    )
  ) {
    return {
      status: "failed",
      reason: "repair_result_store_invalid",
      message: "repair result directory has an invalid layout"
    };
  }
  const ids = entries
    .filter((entry) => entry.name.endsWith(".json") && !entry.name.endsWith(".meta.json"))
    .map((entry) => entry.name.slice(0, -5))
    .sort();
  const metaIds = new Set(
    entries
      .filter((entry) => entry.name.endsWith(".meta.json"))
      .map((entry) => entry.name.slice(0, -10))
  );
  if (ids.some((id) => !metaIds.delete(id)) || metaIds.size > 0) {
    return {
      status: "failed",
      reason: "repair_result_store_invalid",
      message: "repair result directory has a partial record"
    };
  }
  const records: BoundRepairResultRecord[] = [];
  for (const id of ids) {
    const bound = await loadBoundRepairResultRecord({ runRoot, runId, resultRecordId: id });
    if (bound.status === "missing") {
      return {
        status: "failed",
        reason: "repair_result_store_invalid",
        message: "repair result directory has a partial record"
      };
    }
    if (bound.status !== "ok") {
      return { status: "failed", reason: bound.reason, message: bound.message };
    }
    records.push(bound.bound);
  }
  records.sort((a, b) =>
    compareCreatedAtAndId(
      { createdAt: a.record.meta.receivedAt, id: a.record.meta.resultRecordId },
      { createdAt: b.record.meta.receivedAt, id: b.record.meta.resultRecordId }
    )
  );
  return { status: "ok", records };
}
