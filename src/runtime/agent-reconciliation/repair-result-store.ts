import { createHash } from "node:crypto";
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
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
import { loadStoredRepairRecord } from "../agent-repair/repair-store.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import { compareCreatedAtAndId } from "../run-records/record-order.js";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";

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

export async function loadRepairResultRecords(runRoot: string, runId: string): Promise<{ status: "ok"; records: LoadedRepairResultRecord[] } | { status: "failed"; reason: string; message: string }> {
  const directory = resolveContainedRecordPath(runRoot, "repair-result");
  let entries;
  try {
    await assertPhysicalPathContained(runRoot, directory);
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === "ENOENT") return { status: "ok", records: [] };
    return { status: "failed", reason: "repair_result_store_invalid", message: "repair result directory is unreadable" };
  }
  if (entries.some((entry) => !entry.isFile() || (!entry.name.endsWith(".json") && !entry.name.endsWith(".meta.json")))) {
    return { status: "failed", reason: "repair_result_store_invalid", message: "repair result directory has an invalid layout" };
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
    return { status: "failed", reason: "repair_result_store_invalid", message: "repair result directory has a partial record" };
  }
  const records: LoadedRepairResultRecord[] = [];
  for (const id of ids) {
    const loaded = await loadStoredRepairResultRecord({ runRoot, resultRecordId: id });
    if (loaded.status !== "ok" || loaded.record.meta.runId !== runId) return { status: "failed", reason: "repair_result_store_invalid", message: "repair result store has an invalid binding" };
    records.push(loaded.record);
  }
  records.sort((a, b) => compareCreatedAtAndId({ createdAt: a.meta.receivedAt, id: a.meta.resultRecordId }, { createdAt: b.meta.receivedAt, id: b.meta.resultRecordId }));
  return { status: "ok", records };
}
