import { mkdir } from "node:fs/promises";
import type { TaskPacket } from "../../contracts/v2/agent-protocol/index.js";
import { validateTaskPacket } from "../../contracts/v2/agent-protocol/index.js";
import {
  requireCompactId,
  requireHash,
  requireIsoTimestamp
} from "../../contracts/v2/common.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileAtomic
} from "../run-records/json-files.js";
import {
  assertPhysicalPathContained,
  resolveContainedRecordPath
} from "../run-records/record-paths.js";
import {
  buildTaskPacket,
  deriveVerificationCommandMappings,
  hashTaskPacket
} from "./task-packet-builder.js";
import {
  buildTaskMeta,
  validateTaskMeta,
  type TaskRecordMeta
} from "./task-meta.js";

export type TaskRecordPaths = {
  taskDir: string;
  packetPath: string;
  metaPath: string;
};

export type StoredTaskRecord = {
  packet: TaskPacket;
  meta: TaskRecordMeta;
  packetPath: string;
  metaPath: string;
};

export type LoadStoredTaskRecordResult =
  | ({ status: "ok" } & StoredTaskRecord)
  | { status: "missing" }
  | { status: "failed"; reason: string; message: string; proofEvidence: false };

export type InitializeStoredTaskRecordResult =
  | ({ status: "ok"; reused: boolean } & StoredTaskRecord & { proofEvidence: false; proofTruth: false })
  | { status: "failed"; reason: string; message: string; proofEvidence: false };

export function taskRecordPaths(runRoot: string): TaskRecordPaths {
  return {
    taskDir: resolveContainedRecordPath(runRoot, "task"),
    packetPath: resolveContainedRecordPath(runRoot, "task", "task-packet.json"),
    metaPath: resolveContainedRecordPath(runRoot, "task", "meta.json")
  };
}

function taskRecordsMatch(packet: TaskPacket, meta: TaskRecordMeta): boolean {
  const commandIds = meta.commandMappings.map(({ commandId }) => commandId);
  return packet.runId === meta.runId &&
    JSON.stringify(packet.allowedVerificationCommands) === JSON.stringify(commandIds) &&
    hashTaskPacket(packet) === meta.taskPacketHash;
}

export async function loadStoredTaskRecord(
  runRoot: string,
  options: { maximumBytes?: number } = {}
): Promise<LoadStoredTaskRecordResult> {
  const paths = taskRecordPaths(runRoot);
  const [packetRead, metaRead] = await Promise.all([
    readContainedValidatedJsonFile(runRoot, paths.packetPath, validateTaskPacket, options),
    readContainedValidatedJsonFile(runRoot, paths.metaPath, validateTaskMeta, options)
  ]);
  if (packetRead.status === "missing" && metaRead.status === "missing") return { status: "missing" };
  if (packetRead.status === "missing" || metaRead.status === "missing") {
    return {
      status: "failed",
      reason: "task_record_partial",
      message: "task packet and task meta must both be present",
      proofEvidence: false
    };
  }
  if (packetRead.status !== "ok") {
    return {
      status: "failed",
      reason: "task_packet_invalid",
      message: packetRead.message,
      proofEvidence: false
    };
  }
  if (metaRead.status !== "ok") {
    return {
      status: "failed",
      reason: "task_meta_invalid",
      message: metaRead.message,
      proofEvidence: false
    };
  }
  if (!taskRecordsMatch(packetRead.value, metaRead.value)) {
    return {
      status: "failed",
      reason: "task_record_mismatch",
      message: "task packet and task meta do not describe the same command mapping",
      proofEvidence: false
    };
  }
  return {
    status: "ok",
    packet: packetRead.value,
    meta: metaRead.value,
    packetPath: paths.packetPath,
    metaPath: paths.metaPath
  };
}

export async function initializeStoredTaskRecord(input: {
  runRoot: string;
  manifest: TaskManifest;
  manifestHash: string;
  createdAt?: string;
}): Promise<InitializeStoredTaskRecordResult> {
  try {
    requireCompactId(input.manifest.taskId, "runId");
  } catch (error) {
    return { status: "failed", reason: "invalid_run_id", message: String(error), proofEvidence: false };
  }
  try {
    requireHash(input.manifestHash, "manifestHash");
  } catch (error) {
    return { status: "failed", reason: "invalid_manifest_hash", message: String(error), proofEvidence: false };
  }
  const createdAt = input.createdAt ?? new Date().toISOString();
  try {
    requireIsoTimestamp(createdAt, "createdAt");
  } catch (error) {
    return { status: "failed", reason: "invalid_created_at", message: String(error), proofEvidence: false };
  }

  let packet: TaskPacket;
  let meta: TaskRecordMeta;
  try {
    const commandMappings = deriveVerificationCommandMappings(input.manifest.verification.commands);
    packet = buildTaskPacket(input.manifest, commandMappings);
    meta = buildTaskMeta({
      runId: input.manifest.taskId,
      manifestHash: input.manifestHash,
      taskPacketHash: hashTaskPacket(packet),
      commandMappings,
      createdAt
    });
  } catch (error) {
    return { status: "failed", reason: "invalid_task_record", message: String(error), proofEvidence: false };
  }

  const existing = await loadStoredTaskRecord(input.runRoot);
  if (existing.status === "failed") return existing;
  if (existing.status === "ok") {
    if (existing.meta.manifestHash !== input.manifestHash) {
      return {
        status: "failed",
        reason: "task_conflict",
        message: "stored task record has a different manifest hash",
        proofEvidence: false
      };
    }
    if (JSON.stringify(existing.packet) !== JSON.stringify(packet) ||
        JSON.stringify(existing.meta.commandMappings) !== JSON.stringify(meta.commandMappings)) {
      return {
        status: "failed",
        reason: "task_conflict",
        message: "stored task record does not match the current manifest",
        proofEvidence: false
      };
    }
    return { ...existing, status: "ok", reused: true, proofEvidence: false, proofTruth: false };
  }

  const paths = taskRecordPaths(input.runRoot);
  try {
    await assertPhysicalPathContained(input.runRoot, paths.taskDir);
    await mkdir(paths.taskDir, { recursive: true });
    await assertPhysicalPathContained(input.runRoot, paths.taskDir);
    await writeContainedJsonFileAtomic(input.runRoot, paths.packetPath, packet);
    await writeContainedJsonFileAtomic(input.runRoot, paths.metaPath, meta);
  } catch (error) {
    return { status: "failed", reason: "task_write_failed", message: String(error), proofEvidence: false };
  }
  return {
    status: "ok",
    reused: false,
    packet,
    meta,
    packetPath: paths.packetPath,
    metaPath: paths.metaPath,
    proofEvidence: false,
    proofTruth: false
  };
}
