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
  requireObj,
  requireStr
} from "../../contracts/v2/common.js";
import { loadBoundDeliveryRecords } from "../agent-delivery/delivery-store.js";
import { loadStoredGateRecord } from "../agent-gate/gate-store.js";
import { loadStoredRepairRecord } from "../agent-repair/repair-store.js";
import { loadCheckpointRecord } from "../checkpoint/checkpoint-store.js";
import { revisionsEqual } from "../checkpoint/workspace-revision.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import { compareCreatedAtAndId } from "../run-records/record-order.js";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";
import { loadStoredVerificationResults } from "../verification/verification-store.js";
import { deriveRepairRoundId } from "./reconciliation-attempt.js";

const META_KEYS = new Set([
  "resultRecordId",
  "runId",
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
  sourceDeliveryId: string;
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
  return {
    resultRecordId: requireCompactId(obj.resultRecordId, "RepairResultRecordMeta.resultRecordId"),
    runId: requireCompactId(obj.runId, "RepairResultRecordMeta.runId"),
    sourceDeliveryId: requireCompactId(obj.sourceDeliveryId, "RepairResultRecordMeta.sourceDeliveryId"),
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

export type StoreRepairResultInput = {
  runRoot: string;
  runId: string;
  sessionId: string;
  deliveryId: string;
  result: RepairResult;
  sourceFileHash: string;
  receivedAt?: string;
};

export type StoreRepairResultResult =
  | { status: "ok"; record: LoadedRepairResultRecord; reused: boolean; proofEvidence: false; proofTruth: false; finalizationAllowed: false }
  | { status: "failed"; reason: string; message: string; proofEvidence: false };

export async function storeRepairResult(input: StoreRepairResultInput): Promise<StoreRepairResultResult> {
  let result: RepairResult;
  let sourceFileHash: string;
  try {
    result = validateRepairResult(input.result);
    sourceFileHash = requireHash(input.sourceFileHash, "sourceFileHash");
    requireCompactId(input.runId, "runId");
    requireCompactId(input.sessionId, "sessionId");
    requireCompactId(input.deliveryId, "deliveryId");
    if (new Set(result.completedInstructionKinds).size !== result.completedInstructionKinds.length) {
      throw new Error("RepairResult.completedInstructionKinds must not contain duplicates");
    }
  } catch (error) {
    return { status: "failed", reason: "repair_result_invalid", message: String(error), proofEvidence: false };
  }
  if (result.runId !== input.runId) {
    return { status: "failed", reason: "repair_result_run_mismatch", message: "repair result belongs to another run", proofEvidence: false };
  }
  const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.runId);
  if (deliveries.status !== "ok") return { status: "failed", reason: deliveries.reason, message: deliveries.message, proofEvidence: false };
  const delivery = deliveries.records.find((record) => record.attempt.deliveryId === input.deliveryId);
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
    deliveryId: input.deliveryId
  });
  if (eligibility.status === "rejected") {
    return {
      status: "failed",
      reason: eligibility.reason,
      message: eligibility.message,
      proofEvidence: false
    };
  }
  const repair = await loadStoredRepairRecord(input.runRoot, delivery.attempt.packetId);
  if (repair.status !== "ok") return { status: "failed", reason: "repair_source_invalid", message: repair.status === "failed" ? repair.message : "repair source is missing", proofEvidence: false };
  const packet = repair.record.packet;
  if (
    packet.runId !== input.runId ||
    result.repairPacketId !== packet.repairPacketId ||
    result.checkpointId !== packet.targetCheckpointId ||
    delivery.attempt.packetHash !== createHash("sha256").update(JSON.stringify(packet)).digest("hex")
  ) {
    return { status: "failed", reason: "repair_result_binding_mismatch", message: "repair result is not bound to the canonical sent repair", proofEvidence: false };
  }
  const supported = new Set(packet.instructions.map(({ kind }) => kind));
  if (result.completedInstructionKinds.some((kind) => !supported.has(kind))) {
    return { status: "failed", reason: "repair_result_instruction_mismatch", message: "repair result claims an unsupported instruction", proofEvidence: false };
  }
  const resultRecordId = `repair_result_${input.deliveryId}`;
  const canonicalResultHash = hashCanonicalRepairResult(result);
  let receivedAt: string;
  try {
    receivedAt = input.receivedAt ?? new Date().toISOString();
    requireIsoTimestamp(receivedAt, "receivedAt");
  } catch (error) {
    return { status: "failed", reason: "repair_result_time_invalid", message: String(error), proofEvidence: false };
  }
  let repairRoundId: string | null = null;
  const sourceGateId = repair.record.meta.gateId;
  if (typeof sourceGateId === "string" && sourceGateId.length > 0) {
    try {
      const { deriveRepairRoundId } = await import("./reconciliation-attempt.js");
      repairRoundId = deriveRepairRoundId({
        runId: input.runId,
        sourceGateId,
        repairPacketId: packet.repairPacketId,
        sourceDeliveryId: input.deliveryId
      });
    } catch {
      repairRoundId = null;
    }
  }
  const meta: RepairResultRecordMeta = {
    resultRecordId,
    runId: input.runId,
    sourceDeliveryId: input.deliveryId,
    sourceSessionId: input.sessionId,
    repairPacketId: packet.repairPacketId,
    repairPacketHash: delivery.attempt.packetHash,
    targetCheckpointId: packet.targetCheckpointId,
    sourceFileHash,
    canonicalResultHash,
    repairRoundId,
    receivedAt,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
  const existing = await loadStoredRepairResultRecord({ runRoot: input.runRoot, resultRecordId });
  if (existing.status === "ok") {
    if (existing.record.meta.canonicalResultHash === canonicalResultHash && existing.record.meta.sourceDeliveryId === input.deliveryId) {
      return { status: "ok", record: existing.record, reused: true, proofEvidence: false, proofTruth: false, finalizationAllowed: false };
    }
    return { status: "failed", reason: "repair_result_conflict", message: "source delivery already has conflicting repair result content", proofEvidence: false };
  }
  if (existing.status === "failed") return { status: "failed", reason: existing.reason, message: existing.message, proofEvidence: false };
  let paths;
  try {
    paths = resultPaths(input.runRoot, resultRecordId);
    await writeContainedJsonFileExclusive(input.runRoot, paths.resultPath, result);
    await writeContainedJsonFileExclusive(input.runRoot, paths.metaPath, meta);
  } catch (error) {
    return { status: "failed", reason: "repair_result_write_failed", message: String(error), proofEvidence: false };
  }
  const stored = await loadStoredRepairResultRecord({ runRoot: input.runRoot, resultRecordId });
  if (stored.status !== "ok") return { status: "failed", reason: "repair_result_write_failed", message: "stored repair result could not be validated", proofEvidence: false };
  return { status: "ok", record: stored.record, reused: false, proofEvidence: false, proofTruth: false, finalizationAllowed: false };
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

  const deliveries = await loadBoundDeliveryRecords(runRoot, runId);
  if (deliveries.status !== "ok") {
    return { status: "failed", reason: deliveries.reason, message: deliveries.message };
  }
  const delivery = deliveries.records.find(
    (r) => r.attempt.deliveryId === record.meta.sourceDeliveryId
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

  const repair = await loadStoredRepairRecord(runRoot, record.meta.repairPacketId);
  if (repair.status !== "ok") {
    return {
      status: "failed",
      reason: "repair_result_packet_missing",
      message: "canonical repair packet is missing or invalid"
    };
  }
  const packetHash = createHash("sha256")
    .update(JSON.stringify(repair.record.packet))
    .digest("hex");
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
  const gate = await loadStoredGateRecord(runRoot, sourceGateId);
  if (gate.status !== "ok") {
    return {
      status: "failed",
      reason: "repair_source_gate_missing",
      message: gate.status === "failed" ? gate.message : "source Gate is missing"
    };
  }
  if (gate.record.meta.gateId !== sourceGateId) {
    return {
      status: "failed",
      reason: "repair_source_gate_mismatch",
      message: "loaded Gate identity does not match repair metadata"
    };
  }
  if (gate.record.packet.runId !== runId) {
    return {
      status: "failed",
      reason: "repair_source_gate_run_mismatch",
      message: "source Gate belongs to another run"
    };
  }
  if (gate.record.packet.checkpointId !== repair.record.packet.targetCheckpointId) {
    return {
      status: "failed",
      reason: "repair_source_gate_checkpoint_mismatch",
      message: "source Gate checkpoint does not equal the repair target checkpoint"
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

  // Source Gate workspace and verification bindings must remain valid.
  const gateCheckpoint = await loadCheckpointRecord(
    runRoot,
    gate.record.packet.checkpointId,
    runId
  );
  if (gateCheckpoint.status !== "ok") {
    return {
      status: "failed",
      reason: "repair_source_gate_checkpoint_missing",
      message: gateCheckpoint.message
    };
  }
  if (gate.record.packet.checkpointId === targetCheckpoint.record.checkpointId) {
    if (
      !revisionsEqual(
        gateCheckpoint.record.workspaceRevision,
        targetCheckpoint.record.workspaceRevision
      )
    ) {
      return {
        status: "failed",
        reason: "repair_source_gate_workspace_mismatch",
        message: "source Gate checkpoint workspace revision is inconsistent"
      };
    }
  }
  const verification = await loadStoredVerificationResults(runRoot, runId, {
    pointerValidation: "metadata"
  });
  if (verification.status !== "ok") {
    return {
      status: "failed",
      reason: "repair_source_gate_verification_unreadable",
      message: verification.message
    };
  }
  for (const recordId of gate.record.meta.selectedVerificationRecordIds) {
    const found = verification.records.find((r) => r.meta.recordId === recordId);
    if (!found) {
      return {
        status: "failed",
        reason: "repair_source_gate_verification_mismatch",
        message: "source Gate references a missing verification record"
      };
    }
    if (found.meta.runId !== runId) {
      return {
        status: "failed",
        reason: "repair_source_gate_verification_mismatch",
        message: "source Gate verification record belongs to another run"
      };
    }
    if (found.meta.checkpointId !== gate.record.packet.checkpointId) {
      return {
        status: "failed",
        reason: "repair_source_gate_verification_mismatch",
        message: "source Gate verification record is not bound to the Gate checkpoint"
      };
    }
    if (
      !revisionsEqual(
        found.meta.checkpointWorkspaceRevision,
        gateCheckpoint.record.workspaceRevision
      )
    ) {
      return {
        status: "failed",
        reason: "repair_source_gate_workspace_mismatch",
        message: "source Gate verification workspace binding is inconsistent with the checkpoint"
      };
    }
  }

  let derivedRound: string;
  try {
    derivedRound = deriveRepairRoundId({
      runId,
      sourceGateId,
      repairPacketId: record.meta.repairPacketId,
      sourceDeliveryId: record.meta.sourceDeliveryId
    });
  } catch (error) {
    return {
      status: "failed",
      reason: "repair_round_source_incomplete",
      message: String(error)
    };
  }
  if (record.meta.repairRoundId !== null && record.meta.repairRoundId !== derivedRound) {
    return {
      status: "failed",
      reason: "repair_round_mismatch",
      message: "stored repair-round identity does not match derived canonical bindings"
    };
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
      sourceGateId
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
