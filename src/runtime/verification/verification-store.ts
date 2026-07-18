import { randomBytes } from "node:crypto";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import {
  validateVerificationResult,
  type VerificationResult
} from "../../contracts/v2/agent-protocol/index.js";
import type { CheckpointRecord } from "../../contracts/v2/checkpoint/index.js";
import {
  requireCompactId,
  requireHash,
  requireIsoTimestamp
} from "../../contracts/v2/common.js";
import {
  checkpointStorePaths,
  createStoredCheckpoint,
  loadCheckpointRecord
} from "../checkpoint/checkpoint-store.js";
import {
  validatePathPolicy,
  type PathPolicy
} from "../checkpoint/workspace-observation.js";
import {
  resolveAllowedCommand,
  type VerificationAllowlist
} from "./command-allowlist.js";
import {
  captureVerificationCommand,
  DEFAULT_OUTPUT_BYTE_LIMIT,
  type CaptureVerificationResult,
  type CommandRunner
} from "./verification-capture.js";
import {
  compareVerificationRecordOrder,
  validateVerificationRecordMeta,
  type VerificationRecordMeta
} from "./verification-meta.js";
import {
  verifyVerificationPointerMetadata,
  verifyVerificationPointers,
  type VerificationPointerFailureReason
} from "./verification-pointers.js";
import {
  readContainedValidatedJsonFile
} from "../run-records/json-files.js";
import { validateByteLimit } from "../run-records/byte-limits.js";
import {
  assertPhysicalPathContained,
  resolveContainedRecordPath
} from "../run-records/record-paths.js";

export type RunVerificationInput = {
  runId: string;
  workspaceRoot: string;
  runRoot: string;
  commandId: string;
  allowlist: VerificationAllowlist;
  taskManifestHash: string;
  pathPolicy?: PathPolicy;
  /** Bind to this durable checkpoint; create a verification checkpoint when omitted. */
  checkpointId?: string;
  recordId?: string;
  createdAt?: string;
  maxStdoutBytes?: number;
  maxStderrBytes?: number;
  runner?: CommandRunner;
};

export type VerificationCheckpointBinding = {
  record: CheckpointRecord;
  recordPath: string;
};

export type RunVerificationOk = {
  status: "ok";
  capture: Extract<CaptureVerificationResult, { status: "ok" }>;
  checkpoint: VerificationCheckpointBinding;
  proofEvidence: false;
  proofTruth: false;
};

export type RunVerificationFailed = {
  status: "failed";
  reason: string;
  message: string;
  proofEvidence: false;
};

export type RunVerificationResult = RunVerificationOk | RunVerificationFailed;

export type StoredVerificationRecord = {
  packet: VerificationResult;
  meta: VerificationRecordMeta;
  resultPath: string;
  metaPath: string;
};

export async function listStoredVerificationCommandIds(runRoot: string): Promise<string[]> {
  const dir = join(runRoot, "verification");
  try {
    await assertPhysicalPathContained(runRoot, dir);
    const entries = await readdir(dir, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  } catch {
    return [];
  }
}

export async function listStoredVerificationRecordIds(
  runRoot: string,
  commandId: string
): Promise<string[]> {
  const dir = join(runRoot, "verification", commandId);
  try {
    await assertPhysicalPathContained(runRoot, dir);
    const entries = await readdir(dir, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  } catch {
    return [];
  }
}

export async function readStoredVerificationResult(
  runRoot: string,
  commandId: string,
  recordId: string
): Promise<VerificationResult> {
  const path = resolveContainedRecordPath(
    runRoot,
    "verification",
    commandId,
    recordId,
    "result.json"
  );
  const read = await readContainedValidatedJsonFile(runRoot, path, validateVerificationResult);
  if (read.status !== "ok") throw new Error(`verification result ${read.status}`);
  return read.value;
}

export async function readStoredVerificationMeta(
  runRoot: string,
  commandId: string,
  recordId: string
): Promise<VerificationRecordMeta> {
  const path = resolveContainedRecordPath(
    runRoot,
    "verification",
    commandId,
    recordId,
    "meta.json"
  );
  const read = await readContainedValidatedJsonFile(runRoot, path, validateVerificationRecordMeta);
  if (read.status !== "ok") throw new Error(`verification meta ${read.status}`);
  return read.value;
}

export type LoadStoredVerificationResultsResult =
  | { status: "ok"; records: StoredVerificationRecord[] }
  | {
      status: "failed";
      reason:
        | "verification_record_invalid"
        | "verification_record_missing"
        | "verification_meta_missing"
        | "verification_meta_invalid"
        | "verification_run_mismatch"
        | VerificationPointerFailureReason;
      message: string;
      commandId: string;
      recordId?: string;
    };

function recordMismatch(packet: VerificationResult, meta: VerificationRecordMeta): boolean {
  return (
    packet.runId !== meta.runId ||
    packet.checkpointId !== meta.checkpointId ||
    packet.commandId !== meta.commandId ||
    packet.stdoutPointer !== meta.stdoutPointer ||
    packet.stderrPointer !== meta.stderrPointer ||
    (meta.exitCode !== undefined && packet.exitCode !== meta.exitCode) ||
    (meta.durationMs !== undefined && packet.durationMs !== meta.durationMs)
  );
}

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}

export async function loadStoredVerificationResults(
  runRoot: string,
  expectedRunId: string,
  options: { pointerValidation?: "full" | "metadata" } = {}
): Promise<LoadStoredVerificationResultsResult> {
  const verificationDir = resolveContainedRecordPath(runRoot, "verification");
  let commandEntries;
  try {
    await assertPhysicalPathContained(runRoot, verificationDir);
    commandEntries = await readdir(verificationDir, { withFileTypes: true });
  } catch (error) {
    if (isMissingFileError(error)) return { status: "ok", records: [] };
    return {
      status: "failed",
      reason: "verification_record_invalid",
      message: "stored verification directory is invalid or unreadable",
      commandId: "verification"
    };
  }
  if (commandEntries.some((entry) => !entry.isDirectory())) {
    return {
      status: "failed",
      reason: "verification_record_invalid",
      message: "stored verification directory has an invalid layout",
      commandId: "verification"
    };
  }
  const commandIds = commandEntries.map((entry) => entry.name).sort();
  const records: StoredVerificationRecord[] = [];
  for (const commandId of commandIds) {
    const commandDir = join(runRoot, "verification", commandId);
    let recordEntries;
    try {
      await assertPhysicalPathContained(runRoot, commandDir);
      recordEntries = await readdir(commandDir, { withFileTypes: true });
      if (recordEntries.some((entry) => !entry.isDirectory())) {
        return {
          status: "failed",
          reason: "verification_record_invalid",
          message: `stored verification command directory has an invalid layout: ${commandId}`,
          commandId
        };
      }
    } catch {
      return {
        status: "failed",
        reason: "verification_record_invalid",
        message: `stored verification command directory is unreadable: ${commandId}`,
        commandId
      };
    }
    const recordIds = recordEntries.map((entry) => entry.name).sort();
    for (const recordId of recordIds) {
      const recordDir = resolveContainedRecordPath(
        runRoot,
        "verification",
        commandId,
        recordId
      );
      let recordFiles;
      try {
        await assertPhysicalPathContained(runRoot, recordDir);
        recordFiles = await readdir(recordDir, { withFileTypes: true });
      } catch {
        return {
          status: "failed",
          reason: "verification_record_invalid",
          message: `stored verification record directory is unreadable: ${commandId}/${recordId}`,
          commandId,
          recordId
        };
      }
      const expectedFiles = new Set([
        "result.json",
        "meta.json",
        "stdout.txt",
        "stderr.txt",
        "command.txt",
        "exit-code.txt"
      ]);
      if (
        recordFiles.some((entry) => !entry.isFile() || !expectedFiles.has(entry.name))
      ) {
        return {
          status: "failed",
          reason: "verification_record_invalid",
          message: `stored verification record has an invalid layout: ${commandId}/${recordId}`,
          commandId,
          recordId
        };
      }
      const resultPath = resolveContainedRecordPath(
        runRoot,
        "verification",
        commandId,
        recordId,
        "result.json"
      );
      const metaPath = resolveContainedRecordPath(
        runRoot,
        "verification",
        commandId,
        recordId,
        "meta.json"
      );
      const packetRead = await readContainedValidatedJsonFile(
        runRoot,
        resultPath,
        validateVerificationResult
      );
      if (packetRead.status === "missing") {
        return {
          status: "failed",
          reason: "verification_record_missing",
          message: `stored verification result is missing: ${commandId}/${recordId}`,
          commandId,
          recordId
        };
      }
      if (packetRead.status === "invalid") {
        return {
          status: "failed",
          reason: "verification_record_invalid",
          message: `stored verification result is invalid or unreadable: ${commandId}/${recordId}`,
          commandId,
          recordId
        };
      }
      const metaRead = await readContainedValidatedJsonFile(
        runRoot,
        metaPath,
        validateVerificationRecordMeta
      );
      if (metaRead.status === "missing") {
        return {
          status: "failed",
          reason: "verification_meta_missing",
          message: `stored verification meta is missing: ${commandId}/${recordId}`,
          commandId,
          recordId
        };
      }
      if (metaRead.status === "invalid") {
        return {
          status: "failed",
          reason: "verification_meta_invalid",
          message: `stored verification meta is invalid or unreadable: ${commandId}/${recordId}`,
          commandId,
          recordId
        };
      }
      const packet = packetRead.value;
      const meta = metaRead.value;
      if (packet.runId !== expectedRunId || meta.runId !== expectedRunId) {
        return {
          status: "failed",
          reason: "verification_run_mismatch",
          message: `stored verification record belongs to a different run: ${commandId}/${recordId}`,
          commandId,
          recordId
        };
      }
      if (
        meta.recordId !== recordId ||
        meta.commandId !== commandId ||
        recordMismatch(packet, meta)
      ) {
        return {
          status: "failed",
          reason: "verification_meta_invalid",
          message: `stored verification packet and meta are inconsistent: ${commandId}/${recordId}`,
          commandId,
          recordId
        };
      }
      const pointerInput = {
        runRoot,
        commandId,
        recordId,
        packet,
        meta
      };
      const pointers =
        options.pointerValidation === "metadata"
          ? await verifyVerificationPointerMetadata(pointerInput)
          : await verifyVerificationPointers(pointerInput);
      if (pointers.status !== "ok") {
        return {
          status: "failed",
          reason: pointers.reason,
          message: `${pointers.message}: ${commandId}/${recordId}`,
          commandId,
          recordId
        };
      }
      records.push({
        packet,
        meta,
        resultPath: resolveContainedRecordPath(runRoot, meta.resultPath),
        metaPath
      });
    }
  }
  records.sort((a, b) => compareVerificationRecordOrder(a.meta, b.meta));
  return { status: "ok", records };
}

function nextRecordId(commandId: string): string {
  const stamp = Date.now().toString(36);
  const suffix = randomBytes(4).toString("hex");
  return `verification_${commandId}_${stamp}_${suffix}`;
}

async function resolveVerificationCheckpoint(
  input: RunVerificationInput
): Promise<VerificationCheckpointBinding | RunVerificationFailed> {
  if (input.checkpointId) {
    const loaded = await loadCheckpointRecord(input.runRoot, input.checkpointId, input.runId);
    if (loaded.status !== "ok") {
      return {
        status: "failed",
        reason: loaded.reason,
        message: loaded.message,
        proofEvidence: false
      };
    }
    return {
      record: loaded.record,
      recordPath: join(checkpointStorePaths(input.runRoot).checkpointsDir, `${input.checkpointId}.json`)
    };
  }

  const created = await createStoredCheckpoint({
    runId: input.runId,
    workspaceRoot: input.workspaceRoot,
    runRoot: input.runRoot,
    taskManifestHash: input.taskManifestHash,
    pathPolicy: input.pathPolicy,
    kind: "verification"
  });
  if (created.status !== "ok") {
    return {
      status: "failed",
      reason: created.reason,
      message: created.message,
      proofEvidence: false
    };
  }
  return { record: created.record, recordPath: created.recordPath };
}

function isRunVerificationFailed(
  value: VerificationCheckpointBinding | RunVerificationFailed
): value is RunVerificationFailed {
  return "status" in value;
}

/**
 * Capture one allowlisted command and bind it to one durable checkpoint.
 * Repeated commands create distinct process-record directories.
 */
export async function runAndStoreVerification(
  input: RunVerificationInput
): Promise<RunVerificationResult> {
  for (const [value, label, reason] of [
    [input.runId, "runId", "invalid_run_id"],
    [input.checkpointId, "checkpointId", "invalid_checkpoint_id"],
    [input.recordId, "recordId", "invalid_record_id"]
  ] as const) {
    if (value === undefined) continue;
    try {
      requireCompactId(value, label);
    } catch (error) {
      return {
        status: "failed",
        reason,
        message: error instanceof Error ? error.message : String(error),
        proofEvidence: false
      };
    }
  }
  try {
    requireHash(input.taskManifestHash, "taskManifestHash");
  } catch (error) {
    return {
      status: "failed",
      reason: "invalid_task_manifest_hash",
      message: error instanceof Error ? error.message : String(error),
      proofEvidence: false
    };
  }
  if (input.createdAt !== undefined) {
    try {
      requireIsoTimestamp(input.createdAt, "createdAt");
    } catch (error) {
      return {
        status: "failed",
        reason: "invalid_created_at",
        message: error instanceof Error ? error.message : String(error),
        proofEvidence: false
      };
    }
  }
  try {
    validatePathPolicy(input.pathPolicy ?? { allowedPathPatterns: [], forbiddenPathPatterns: [] });
  } catch (error) {
    return {
      status: "failed",
      reason: "invalid_path_policy",
      message: error instanceof Error ? error.message : String(error),
      proofEvidence: false
    };
  }
  const stdoutLimit = validateByteLimit(
    input.maxStdoutBytes,
    DEFAULT_OUTPUT_BYTE_LIMIT,
    "maxStdoutBytes"
  );
  const stderrLimit = validateByteLimit(
    input.maxStderrBytes,
    DEFAULT_OUTPUT_BYTE_LIMIT,
    "maxStderrBytes"
  );
  if (stdoutLimit.status !== "ok" || stderrLimit.status !== "ok") {
    return {
      status: "failed",
      reason: "invalid_limit",
      message:
        stdoutLimit.status !== "ok" ? stdoutLimit.message : stderrLimit.status !== "ok" ? stderrLimit.message : "invalid output limit",
      proofEvidence: false
    };
  }
  const resolved = resolveAllowedCommand(input.allowlist, input.commandId);
  if (resolved.status !== "ok") {
    return {
      status: "failed",
      reason: resolved.reason,
      message: resolved.message,
      proofEvidence: false
    };
  }

  const checkpoint = await resolveVerificationCheckpoint(input);
  if (isRunVerificationFailed(checkpoint)) {
    return checkpoint;
  }

  const capture = await captureVerificationCommand({
    runId: input.runId,
    checkpointId: checkpoint.record.checkpointId,
    commandId: input.commandId,
    recordId: input.recordId ?? nextRecordId(input.commandId),
    createdAt: input.createdAt ?? new Date().toISOString(),
    checkpointWorkspaceRevision: checkpoint.record.workspaceRevision,
    allowlist: input.allowlist,
    runRoot: input.runRoot,
    workspaceRoot: input.workspaceRoot,
    maxStdoutBytes: stdoutLimit.value,
    maxStderrBytes: stderrLimit.value,
    runner: input.runner
  });

  if (capture.status !== "ok") {
    return {
      status: "failed",
      reason: capture.reason,
      message: capture.message,
      proofEvidence: false
    };
  }

  return {
    status: "ok",
    capture,
    checkpoint,
    proofEvidence: false,
    proofTruth: false
  };
}
