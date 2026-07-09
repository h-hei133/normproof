import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireCompactId,
  requireEnum,
  requireHash,
  requireInt,
  requireIsoTimestamp,
  requireObj,
  requireStr,
  requireStringArray,
  requireTrue,
  requireWorkspaceRevision,
  unique
} from "../common.js";
import {
  CHANGED_FILE_SUMMARY_KEYS,
  CHECKPOINT_CONTRACT_NAME,
  CHECKPOINT_CONTRACT_VERSION,
  CHECKPOINT_KEYS,
  CHECKPOINT_KINDS,
  ROOT_PARENT_MARKER,
  STALE_POLICY_KEYS
} from "./constants.js";
import type {
  ChangedFileSummary,
  CheckpointRecord,
  CheckpointStalePolicy
} from "./types.js";

function requireContract(value: unknown, label: string): typeof CHECKPOINT_CONTRACT_NAME {
  if (value !== CHECKPOINT_CONTRACT_NAME) {
    throw new Error(`${label} must be ${CHECKPOINT_CONTRACT_NAME}`);
  }
  return CHECKPOINT_CONTRACT_NAME;
}

function requireVersion(value: unknown, label: string): typeof CHECKPOINT_CONTRACT_VERSION {
  if (value !== CHECKPOINT_CONTRACT_VERSION) {
    throw new Error(`${label} must be ${CHECKPOINT_CONTRACT_VERSION}`);
  }
  return CHECKPOINT_CONTRACT_VERSION;
}

function requireParentCheckpointId(value: unknown, label: string): string {
  const id = requireStr(value, label);
  if (id === ROOT_PARENT_MARKER) {
    return ROOT_PARENT_MARKER;
  }
  if (!/^[a-z][a-z0-9_-]*$/.test(id)) {
    throw new Error(`${label} must be "${ROOT_PARENT_MARKER}" or a compact identifier`);
  }
  return id;
}

function requireChangedFileSummary(value: unknown, label: string): ChangedFileSummary {
  const obj = requireObj(value, label);
  rejectUnknown(obj, CHANGED_FILE_SUMMARY_KEYS, label);
  const changedCount = requireInt(obj.changedCount, `${label}.changedCount`);
  if (changedCount < 0) {
    throw new Error(`${label}.changedCount must be >= 0`);
  }
  const pathIds = unique(requireStringArray(obj.pathIds, `${label}.pathIds`), `${label}.pathIds`);
  if (pathIds.length !== changedCount) {
    throw new Error(`${label}.pathIds length must match changedCount`);
  }
  return { changedCount, pathIds };
}

function requireStalePolicy(value: unknown, label: string): CheckpointStalePolicy {
  const obj = requireObj(value, label);
  rejectUnknown(obj, STALE_POLICY_KEYS, label);
  return {
    bindCheckpointId: requireTrue(obj.bindCheckpointId, `${label}.bindCheckpointId`),
    bindWorkspaceRevision: requireTrue(obj.bindWorkspaceRevision, `${label}.bindWorkspaceRevision`)
  };
}

export function validateCheckpointRecord(data: unknown): CheckpointRecord {
  rejectRawAndSecretCarriers(data, "CheckpointRecord");
  const obj = requireObj(data, "CheckpointRecord");
  rejectUnknown(obj, CHECKPOINT_KEYS, "CheckpointRecord");
  return {
    contract: requireContract(obj.contract, "CheckpointRecord.contract"),
    version: requireVersion(obj.version, "CheckpointRecord.version"),
    runId: requireCompactId(obj.runId, "CheckpointRecord.runId"),
    checkpointId: requireCompactId(obj.checkpointId, "CheckpointRecord.checkpointId"),
    parentCheckpointId: requireParentCheckpointId(obj.parentCheckpointId, "CheckpointRecord.parentCheckpointId"),
    kind: requireEnum(obj.kind, CHECKPOINT_KINDS, "CheckpointRecord.kind"),
    workspaceRevision: requireWorkspaceRevision(obj.workspaceRevision, "CheckpointRecord.workspaceRevision"),
    taskManifestHash: requireHash(obj.taskManifestHash, "CheckpointRecord.taskManifestHash"),
    createdAt: requireIsoTimestamp(obj.createdAt, "CheckpointRecord.createdAt"),
    changedFileSummary: requireChangedFileSummary(obj.changedFileSummary, "CheckpointRecord.changedFileSummary"),
    evidencePointerIds: unique(
      requireStringArray(obj.evidencePointerIds, "CheckpointRecord.evidencePointerIds"),
      "CheckpointRecord.evidencePointerIds"
    ),
    stalePolicy: requireStalePolicy(obj.stalePolicy, "CheckpointRecord.stalePolicy")
  };
}
