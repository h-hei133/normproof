import { mkdir, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  CHECKPOINT_CONTRACT_NAME,
  CHECKPOINT_CONTRACT_VERSION,
  ROOT_PARENT_MARKER,
  validateCheckpointRecord,
  type CheckpointKind,
  type CheckpointRecord
} from "../../contracts/v2/checkpoint/index.js";
import type { WorkspaceRevision } from "../../contracts/v2/common.js";
import { isWithinRoot } from "./path-safety.js";
import {
  readValidatedJsonFile,
  writeJsonFileAtomic
} from "../run-records/json-files.js";
import { compareCreatedAtAndId } from "../run-records/record-order.js";
import { resolveContainedRecordPath } from "../run-records/record-paths.js";
import {
  captureWorkspaceObservation,
  type PathPolicy,
  type WorkspaceObservationMetadata
} from "./workspace-observation.js";

export type CheckpointStorePaths = {
  runRoot: string;
  checkpointsDir: string;
  observationsDir: string;
};

export function resolveRunRoot(options: {
  workspaceRoot: string;
  runId: string;
  normproofDirName?: string;
}): string {
  return join(options.workspaceRoot, options.normproofDirName ?? ".normproof", "runs", options.runId);
}

export function checkpointStorePaths(runRoot: string): CheckpointStorePaths {
  return {
    runRoot,
    checkpointsDir: join(runRoot, "checkpoints"),
    observationsDir: join(runRoot, "observations")
  };
}

export async function ensureRunLayout(runRoot: string): Promise<CheckpointStorePaths> {
  const paths = checkpointStorePaths(runRoot);
  await mkdir(paths.checkpointsDir, { recursive: true });
  await mkdir(paths.observationsDir, { recursive: true });
  return paths;
}

export async function listCheckpointRecordFiles(runRoot: string): Promise<string[]> {
  const { checkpointsDir } = checkpointStorePaths(runRoot);
  try {
    const entries = await readdir(checkpointsDir);
    return entries.filter((name) => name.endsWith(".json"));
  } catch {
    return [];
  }
}

export async function readCheckpointRecord(runRoot: string, checkpointId: string): Promise<CheckpointRecord> {
  const path = resolveContainedRecordPath(runRoot, "checkpoints", `${checkpointId}.json`);
  const read = await readValidatedJsonFile(path, validateCheckpointRecord);
  if (read.status === "ok") return read.value;
  if (read.status === "missing") {
    throw Object.assign(new Error(`checkpoint ${checkpointId} is missing`), { code: "ENOENT" });
  }
  throw new Error(`checkpoint ${checkpointId} is invalid`);
}

export type LoadCheckpointRecordResult =
  | { status: "ok"; record: CheckpointRecord }
  | {
      status: "failed";
      reason: "checkpoint_missing" | "checkpoint_invalid" | "checkpoint_run_mismatch";
      message: string;
    };

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}

export async function loadCheckpointRecord(
  runRoot: string,
  checkpointId: string,
  expectedRunId: string
): Promise<LoadCheckpointRecordResult> {
  try {
    const record = await readCheckpointRecord(runRoot, checkpointId);
    if (record.runId !== expectedRunId) {
      return {
        status: "failed",
        reason: "checkpoint_run_mismatch",
        message: `checkpoint ${checkpointId} belongs to a different run`
      };
    }
    return { status: "ok", record };
  } catch (error) {
    if (isMissingFileError(error)) {
      return {
        status: "failed",
        reason: "checkpoint_missing",
        message: `checkpoint ${checkpointId} is missing`
      };
    }
    return {
      status: "failed",
      reason: "checkpoint_invalid",
      message: `checkpoint ${checkpointId} is invalid or unreadable`
    };
  }
}

/**
 * Load checkpoint records ordered by creation time (then checkpoint id).
 * Do not use filename lexicographic order — multi-kind ids are not monotonic by name.
 */
export async function listCheckpointRecordsOrdered(runRoot: string): Promise<CheckpointRecord[]> {
  const files = await listCheckpointRecordFiles(runRoot);
  const records: CheckpointRecord[] = [];
  for (const file of files) {
    const checkpointId = file.replace(/\.json$/, "");
    records.push(await readCheckpointRecord(runRoot, checkpointId));
  }
  records.sort((a, b) => {
    return compareCreatedAtAndId(
      { createdAt: a.createdAt, id: a.checkpointId },
      { createdAt: b.createdAt, id: b.checkpointId }
    );
  });
  return records;
}

export async function writeCheckpointRecord(
  runRoot: string,
  record: CheckpointRecord
): Promise<{ recordPath: string; record: CheckpointRecord }> {
  const validated = validateCheckpointRecord(record);
  const recordJson = JSON.stringify(validated);
  if (recordJson.includes("diff --git") || recordJson.includes("@@ ")) {
    throw new Error("checkpoint record must not embed full diff text");
  }

  const paths = await ensureRunLayout(runRoot);
  const recordPath = resolveContainedRecordPath(
    paths.checkpointsDir,
    `${validated.checkpointId}.json`
  );
  await writeJsonFileAtomic(recordPath, validated);
  return { recordPath, record: validated };
}

export async function resolveParentCheckpointId(runRoot: string): Promise<string> {
  const ordered = await listCheckpointRecordsOrdered(runRoot);
  if (ordered.length === 0) {
    return ROOT_PARENT_MARKER;
  }
  return ordered[ordered.length - 1]!.checkpointId;
}

export type CreateStoredCheckpointInput = {
  runId: string;
  workspaceRoot: string;
  runRoot?: string;
  kind?: CheckpointKind;
  taskManifestHash: string;
  pathPolicy?: PathPolicy;
  checkpointId?: string;
  createdAt?: string;
  maxDiffBytes?: number;
};

export type CreateStoredCheckpointResult =
  | {
      status: "ok";
      record: CheckpointRecord;
      recordPath: string;
      observation: WorkspaceObservationMetadata;
      observationPath: string;
      /** Process records only. */
      proofEvidence: false;
      proofTruth: false;
    }
  | {
      status: "failed";
      message: string;
      reason: string;
      proofEvidence: false;
    };

function nextCheckpointId(existingCount: number, kind: CheckpointKind): string {
  return `ckpt_${kind}_${existingCount + 1}`.replaceAll("-", "_");
}

/**
 * Create a durable checkpoint record and compact observation metadata under the run layout.
 * Uses the existing v2 checkpoint validator. Does not write proof artifacts.
 */
export async function createStoredCheckpoint(
  input: CreateStoredCheckpointInput
): Promise<CreateStoredCheckpointResult> {
  const workspaceRoot = resolve(input.workspaceRoot);
  const runRoot = resolve(
    input.runRoot ?? resolveRunRoot({ workspaceRoot, runId: input.runId })
  );
  if (!isWithinRoot(workspaceRoot, runRoot)) {
    return {
      status: "failed",
      reason: "run_root_outside_workspace",
      message: "runRoot is outside workspaceRoot",
      proofEvidence: false
    };
  }
  const kind: CheckpointKind = input.kind ?? "turn_end";
  await ensureRunLayout(runRoot);

  let existingOrdered: CheckpointRecord[];
  try {
    existingOrdered = await listCheckpointRecordsOrdered(runRoot);
  } catch {
    return {
      status: "failed",
      reason: "checkpoint_invalid",
      message: "an existing checkpoint record is invalid or unreadable",
      proofEvidence: false
    };
  }
  if (existingOrdered.some((record) => record.runId !== input.runId)) {
    return {
      status: "failed",
      reason: "checkpoint_run_mismatch",
      message: "an existing checkpoint record belongs to a different run",
      proofEvidence: false
    };
  }
  const checkpointId = input.checkpointId ?? nextCheckpointId(existingOrdered.length, kind);
  // checkpoint ids must stay compact identifiers
  if (!/^[a-z][a-z0-9_]*$/.test(checkpointId)) {
    return {
      status: "failed",
      reason: "invalid_checkpoint_id",
      message: `checkpoint id is not a compact identifier: ${checkpointId}`,
      proofEvidence: false
    };
  }

  const observationResult = await captureWorkspaceObservation({
    workspaceRoot,
    runRoot,
    runId: input.runId,
    checkpointId,
    pathPolicy: input.pathPolicy ?? { allowedPathPatterns: [], forbiddenPathPatterns: [] },
    maxDiffBytes: input.maxDiffBytes
  });

  if (observationResult.status === "unsupported") {
    return {
      status: "failed",
      reason: observationResult.reason,
      message: observationResult.message,
      proofEvidence: false
    };
  }
  if (observationResult.status === "denied") {
    return {
      status: "failed",
      reason: observationResult.reason,
      message: observationResult.message,
      proofEvidence: false
    };
  }

  const parentCheckpointId =
    existingOrdered.length === 0
      ? ROOT_PARENT_MARKER
      : existingOrdered[existingOrdered.length - 1]!.checkpointId;
  const createdAt = input.createdAt ?? new Date().toISOString();
  const evidencePointerIds = [
    `diff_${checkpointId}`,
    `observation_${checkpointId}`
  ];

  const record: CheckpointRecord = {
    contract: CHECKPOINT_CONTRACT_NAME,
    version: CHECKPOINT_CONTRACT_VERSION,
    runId: input.runId,
    checkpointId,
    parentCheckpointId,
    kind,
    workspaceRevision: observationResult.observation.workspaceRevision,
    taskManifestHash: input.taskManifestHash,
    createdAt,
    changedFileSummary: observationResult.observation.changedFileSummary,
    evidencePointerIds,
    stalePolicy: {
      bindCheckpointId: true,
      bindWorkspaceRevision: true
    }
  };

  try {
    const written = await writeCheckpointRecord(runRoot, record);
    return {
      status: "ok",
      record: written.record,
      recordPath: written.recordPath,
      observation: observationResult.observation,
      observationPath: observationResult.observationPath,
      proofEvidence: false,
      proofTruth: false
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "failed",
      reason: "checkpoint_write_failed",
      message,
      proofEvidence: false
    };
  }
}

export function workspaceRevisionFingerprint(revision: WorkspaceRevision): string {
  return `${revision.headSha}:${revision.dirtyDiffHash}`;
}
