import { randomBytes } from "node:crypto";
import { readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  validateRepairPacket,
  type RepairPacket
} from "../../contracts/v2/agent-protocol/index.js";
import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireCompactId,
  requireFalse,
  requireIsoTimestamp,
  requireObj,
  requireStr,
  requireStringArray,
  unique
} from "../../contracts/v2/common.js";
import { loadLatestTrustedGateBinding } from "../agent-gate/gate-store.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileAtomic
} from "../run-records/json-files.js";
import { compareCreatedAtAndId } from "../run-records/record-order.js";
import {
  assertPhysicalPathContained,
  isWithinRoot,
  resolveContainedRecordPath
} from "../run-records/record-paths.js";
import { buildRepairPacket } from "./repair-packet-builder.js";

export type StoreRepairPacketOk = {
  status: "ok";
  packet: RepairPacket;
  resultPath: string;
  metaPath: string;
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  openObligationIds: string[];
  reused?: boolean;
  proofEvidence: false;
  proofTruth: false;
};

export type StoreRepairPacketFailed = {
  status: "failed";
  reason: string;
  message: string;
  proofEvidence: false;
};

export type StoreRepairPacketResult = StoreRepairPacketOk | StoreRepairPacketFailed;

const REPAIR_META_KEYS = new Set([
  "repairPacketId",
  "gateId",
  "resultPath",
  "runId",
  "gateCheckpointId",
  "openObligationIds",
  "missingEvidenceIds",
  "failedEvidenceIds",
  "createdAt",
  "proofEvidence",
  "proofTruth"
]);

export type RepairRecordMeta = {
  repairPacketId: string;
  gateId?: string;
  resultPath: string;
  runId: string;
  gateCheckpointId: string;
  openObligationIds: string[];
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  createdAt: string;
  proofEvidence: false;
  proofTruth: false;
};

export function validateRepairRecordMeta(data: unknown): RepairRecordMeta {
  rejectRawAndSecretCarriers(data, "RepairRecordMeta");
  const obj = requireObj(data, "RepairRecordMeta");
  rejectUnknown(obj, REPAIR_META_KEYS, "RepairRecordMeta");
  return {
    repairPacketId: requireCompactId(obj.repairPacketId, "RepairRecordMeta.repairPacketId"),
    ...(obj.gateId === undefined
      ? {}
      : { gateId: requireCompactId(obj.gateId, "RepairRecordMeta.gateId") }),
    resultPath: requireStr(obj.resultPath, "RepairRecordMeta.resultPath"),
    runId: requireCompactId(obj.runId, "RepairRecordMeta.runId"),
    gateCheckpointId: requireCompactId(
      obj.gateCheckpointId,
      "RepairRecordMeta.gateCheckpointId"
    ),
    openObligationIds: unique(
      requireStringArray(obj.openObligationIds, "RepairRecordMeta.openObligationIds"),
      "RepairRecordMeta.openObligationIds"
    ),
    missingEvidenceIds: unique(
      requireStringArray(obj.missingEvidenceIds, "RepairRecordMeta.missingEvidenceIds"),
      "RepairRecordMeta.missingEvidenceIds"
    ),
    failedEvidenceIds: unique(
      requireStringArray(obj.failedEvidenceIds, "RepairRecordMeta.failedEvidenceIds"),
      "RepairRecordMeta.failedEvidenceIds"
    ),
    createdAt: requireIsoTimestamp(obj.createdAt, "RepairRecordMeta.createdAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "RepairRecordMeta.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "RepairRecordMeta.proofTruth")
  };
}

export async function readStoredRepairPacket(
  runRoot: string,
  repairPacketId: string
): Promise<RepairPacket> {
  const path = resolveContainedRecordPath(runRoot, "repair", `${repairPacketId}.json`);
  const read = await readContainedValidatedJsonFile(runRoot, path, validateRepairPacket);
  if (read.status !== "ok") throw new Error(`repair packet ${read.status}`);
  return read.value;
}

export type LoadedRepairRecord = {
  packet: RepairPacket;
  meta: RepairRecordMeta;
  resultPath: string;
  metaPath: string;
};

export type LoadStoredRepairRecordResult =
  | { status: "ok"; record: LoadedRepairRecord }
  | {
      status: "failed";
      reason:
        | "repair_packet_missing"
        | "repair_packet_invalid"
        | "repair_meta_missing"
        | "repair_meta_invalid"
        | "repair_record_mismatch";
      message: string;
    };

export type LoadStoredRepairRecordsResult =
  | { status: "ok"; records: LoadedRepairRecord[] }
  | { status: "failed"; reason: string; message: string };

export async function loadStoredRepairRecord(
  runRoot: string,
  repairPacketId: string,
  options: { maximumBytes?: number } = {}
): Promise<LoadStoredRepairRecordResult> {
  const resultPath = resolveContainedRecordPath(runRoot, "repair", `${repairPacketId}.json`);
  const metaPath = resolveContainedRecordPath(
    runRoot,
    "repair",
    `${repairPacketId}.meta.json`
  );
  const packetRead = await readContainedValidatedJsonFile(runRoot, resultPath, validateRepairPacket, options);
  const metaRead = await readContainedValidatedJsonFile(runRoot, metaPath, validateRepairRecordMeta, options);
  if (packetRead.status !== "ok") {
    return {
      status: "failed",
      reason: packetRead.status === "missing" ? "repair_packet_missing" : "repair_packet_invalid",
      message: `repair packet is ${packetRead.status}: ${repairPacketId}`
    };
  }
  if (metaRead.status !== "ok") {
    return {
      status: "failed",
      reason: metaRead.status === "missing" ? "repair_meta_missing" : "repair_meta_invalid",
      message: `repair meta is ${metaRead.status}: ${repairPacketId}`
    };
  }
  const packet = packetRead.value;
  const meta = metaRead.value;
  if (
    packet.repairPacketId !== repairPacketId ||
    meta.repairPacketId !== repairPacketId ||
    packet.runId !== meta.runId ||
    packet.targetCheckpointId !== meta.gateCheckpointId ||
    meta.resultPath !== join("repair", `${repairPacketId}.json`).replaceAll("\\", "/")
  ) {
    return {
      status: "failed",
      reason: "repair_record_mismatch",
      message: `repair packet and meta are inconsistent: ${repairPacketId}`
    };
  }
  return { status: "ok", record: { packet, meta, resultPath, metaPath } };
}

export async function listStoredRepairPacketIds(runRoot: string): Promise<string[]> {
  const dir = join(resolve(runRoot), "repair");
  try {
    await assertPhysicalPathContained(runRoot, dir);
    const entries = await readdir(dir);
    return entries
      .filter((name) => name.endsWith(".json") && !name.endsWith(".meta.json"))
      .map((name) => name.replace(/\.json$/, ""))
      .sort();
  } catch {
    return [];
  }
}

export async function loadStoredRepairRecords(
  runRoot: string,
  expectedRunId: string,
  options: { maximumBytes?: number } = {}
): Promise<LoadStoredRepairRecordsResult> {
  const dir = resolveContainedRecordPath(runRoot, "repair");
  let entries;
  try {
    await assertPhysicalPathContained(runRoot, dir);
    entries = await readdir(dir, { withFileTypes: true });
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
      reason: "repair_record_invalid",
      message: "repair directory is invalid or unreadable"
    };
  }
  const repairIds = new Set<string>();
  for (const entry of entries) {
    if (!entry.isFile()) {
      return {
        status: "failed",
        reason: "repair_record_invalid",
        message: "repair directory has an invalid layout"
      };
    }
    if (entry.name.endsWith(".meta.json")) {
      repairIds.add(entry.name.slice(0, -".meta.json".length));
    } else if (entry.name.endsWith(".json")) {
      repairIds.add(entry.name.slice(0, -".json".length));
    } else {
      return {
        status: "failed",
        reason: "repair_record_invalid",
        message: "repair directory has an invalid layout"
      };
    }
  }
  const records: LoadedRepairRecord[] = [];
  for (const repairPacketId of [...repairIds].sort()) {
    const loaded = await loadStoredRepairRecord(runRoot, repairPacketId, options);
    if (loaded.status !== "ok") return loaded;
    if (loaded.record.packet.runId !== expectedRunId || loaded.record.meta.runId !== expectedRunId) {
      return {
        status: "failed",
        reason: "repair_run_mismatch",
        message: `repair record belongs to another run: ${repairPacketId}`
      };
    }
    records.push(loaded.record);
  }
  records.sort((a, b) =>
    compareCreatedAtAndId(
      { createdAt: a.meta.createdAt, id: a.meta.repairPacketId },
      { createdAt: b.meta.createdAt, id: b.meta.repairPacketId }
    )
  );
  return { status: "ok", records };
}

/**
 * Load the latest trusted Gate, build a repair_packet when repair_required, and store it.
 * Reuses the checkpoint validated by the Gate binding.
 * Process record only — no agent injection or automatic repair execution.
 */
export async function buildAndStoreRepairFromLatestGate(input: {
  runId: string;
  runRoot: string;
  workspaceRoot: string;
  expectedGateId?: string;
}): Promise<StoreRepairPacketResult> {
  try {
    requireCompactId(input.runId, "runId");
  } catch (error) {
    return {
      status: "failed",
      reason: "invalid_run_id",
      message: error instanceof Error ? error.message : String(error),
      proofEvidence: false
    };
  }
  const workspaceRoot = resolve(input.workspaceRoot);
  const runRoot = resolve(input.runRoot);
  if (!isWithinRoot(workspaceRoot, runRoot)) {
    return {
      status: "failed",
      reason: "run_root_outside_workspace",
      message: "runRoot is outside workspaceRoot",
      proofEvidence: false
    };
  }
  try {
    await assertPhysicalPathContained(workspaceRoot, runRoot);
  } catch {
    return {
      status: "failed",
      reason: "run_root_outside_workspace",
      message: "runRoot is outside the physical workspace root",
      proofEvidence: false
    };
  }

  const loadedGate = await loadLatestTrustedGateBinding({ runRoot, runId: input.runId });
  if (loadedGate.status === "missing") {
    return {
      status: "failed",
      reason: "gate_missing",
      message: "no stored gate_result is available for repair",
      proofEvidence: false
    };
  }
  if (loadedGate.status === "failed") {
    return {
      status: "failed",
      reason:
        loadedGate.reason === "gate_checkpoint_missing"
          ? loadedGate.message.includes("invalid")
            ? "checkpoint_invalid"
            : "checkpoint_missing"
          : loadedGate.reason,
      message: loadedGate.message,
      proofEvidence: false
    };
  }
  const gateRecord = loadedGate.record;

  if (
    input.expectedGateId !== undefined
    && gateRecord.meta.gateId !== input.expectedGateId
  ) {
    return {
      status: "failed",
      reason: "gate_identity_mismatch",
      message: "latest trusted Gate does not match the expected Gate",
      proofEvidence: false
    };
  }

  if (gateRecord.packet.runId !== input.runId) {
    return {
      status: "failed",
      reason: "gate_run_mismatch",
      message: "latest stored gate_result belongs to a different run",
      proofEvidence: false
    };
  }

  if (gateRecord.packet.status !== "repair_required") {
    return {
      status: "failed",
      reason: "gate_not_repair_required",
      message: `latest gate status is ${gateRecord.packet.status}; repair is not needed`,
      proofEvidence: false
    };
  }

  if (gateRecord.openObligationIds.includes("workspace_revision_stale")) {
    return {
      status: "failed",
      reason: "checkpoint_refresh_required",
      message:
        "workspace changed after the target checkpoint; create a new checkpoint, rerun required verification, and run the gate again",
      proofEvidence: false
    };
  }

  if (input.expectedGateId !== undefined) {
    const stored = await loadStoredRepairRecords(runRoot, input.runId);
    if (stored.status !== "ok") {
      return { ...stored, proofEvidence: false };
    }
    const exact = stored.records.filter((record) => record.meta.gateId === input.expectedGateId);
    if (exact.length > 1) {
      return {
        status: "failed",
        reason: "repair_record_invalid",
        message: "multiple repair packets bind to the expected Gate",
        proofEvidence: false
      };
    }
    if (exact.length === 1) {
      const record = exact[0]!;
      return {
        status: "ok",
        packet: record.packet,
        resultPath: record.resultPath,
        metaPath: record.metaPath,
        missingEvidenceIds: record.meta.missingEvidenceIds,
        failedEvidenceIds: record.meta.failedEvidenceIds,
        openObligationIds: record.meta.openObligationIds,
        reused: true,
        proofEvidence: false,
        proofTruth: false
      };
    }
  }

  const targetCheckpointId = gateRecord.packet.checkpointId;
  const targetWorkspaceRevision = loadedGate.checkpoint.workspaceRevision;

  const built = buildRepairPacket({
    runId: input.runId,
    gate: gateRecord.packet,
    targetCheckpointId,
    targetWorkspaceRevision,
    missingEvidenceIds: gateRecord.missingEvidenceIds,
    failedEvidenceIds: gateRecord.failedEvidenceIds,
    openObligationIds: gateRecord.openObligationIds,
    repairPacketId: `repair_${targetCheckpointId}_${Date.now().toString(36)}_${randomBytes(4).toString("hex")}`
  });

  if (built.status !== "ok") {
    return {
      status: "failed",
      reason: built.reason,
      message: built.message,
      proofEvidence: false
    };
  }

  const relativePath = join("repair", `${built.packet.repairPacketId}.json`).replaceAll("\\", "/");
  const resultPath = resolveContainedRecordPath(runRoot, relativePath);
  const metaRelativePath = join("repair", `${built.packet.repairPacketId}.meta.json`).replaceAll(
    "\\",
    "/"
  );
  const metaPath = resolveContainedRecordPath(runRoot, metaRelativePath);
  try {
    await assertPhysicalPathContained(runRoot, resultPath);
    await assertPhysicalPathContained(runRoot, metaPath);
  } catch {
    return {
      status: "failed",
      reason: "path_escape",
      message: "repair packet path is not physically contained by runRoot",
      proofEvidence: false
    };
  }

  const packetJson = JSON.stringify(built.packet);
  if (
    packetJson.includes("diff --git") ||
    packetJson.includes("@@ ") ||
    /"stdout"|"stderr"/.test(packetJson)
  ) {
    return {
      status: "failed",
      reason: "raw_body_embedded",
      message: "repair packet must not embed raw stdout, stderr, or diff bodies",
      proofEvidence: false
    };
  }

  const createdAt = new Date().toISOString();
  const meta = validateRepairRecordMeta({
    repairPacketId: built.packet.repairPacketId,
    gateId: gateRecord.meta.gateId,
    resultPath: relativePath,
    runId: input.runId,
    gateCheckpointId: targetCheckpointId,
    openObligationIds: built.openObligationIds,
    missingEvidenceIds: built.missingEvidenceIds,
    failedEvidenceIds: built.failedEvidenceIds,
    createdAt,
    proofEvidence: false,
    proofTruth: false
  });
  const metaJson = JSON.stringify(meta);
  if (
    metaJson.includes("diff --git") ||
    metaJson.includes("@@ ") ||
    /"stdout"|"stderr"/.test(metaJson)
  ) {
    return {
      status: "failed",
      reason: "raw_body_embedded",
      message: "repair meta must not embed raw stdout, stderr, or diff bodies",
      proofEvidence: false
    };
  }

  try {
    await writeContainedJsonFileAtomic(runRoot, resultPath, built.packet);
    await writeContainedJsonFileAtomic(runRoot, metaPath, meta);
  } catch (error) {
    return {
      status: "failed",
      reason: "repair_write_failed",
      message: error instanceof Error ? error.message : String(error),
      proofEvidence: false
    };
  }

  return {
    status: "ok",
    packet: built.packet,
    resultPath,
    metaPath,
    missingEvidenceIds: built.missingEvidenceIds,
    failedEvidenceIds: built.failedEvidenceIds,
    openObligationIds: built.openObligationIds,
    ...(input.expectedGateId === undefined ? {} : { reused: false }),
    proofEvidence: false,
    proofTruth: false
  };
}
