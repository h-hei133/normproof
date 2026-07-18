import type { WorkspaceRevision } from "../../contracts/v2/common.js";
import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireBoolean,
  requireCompactId,
  requireFalse,
  requireHash,
  requireInt,
  requireIsoTimestamp,
  requireObj,
  requireStr,
  requireWorkspaceRevision
} from "../../contracts/v2/common.js";
import { revisionsEqual } from "../checkpoint/workspace-revision.js";
import { compareCreatedAtAndId } from "../run-records/record-order.js";

const META_KEYS = new Set([
  "recordId",
  "createdAt",
  "runId",
  "checkpointId",
  "commandId",
  "checkpointWorkspaceRevision",
  "postExecutionWorkspaceRevision",
  "stale",
  "resultPath",
  "stdoutPointer",
  "stderrPointer",
  "commandPointer",
  "exitCodePointer",
  "exitCode",
  "durationMs",
  "stdoutHash",
  "stderrHash",
  "commandHash",
  "exitCodeHash",
  "stdoutByteLimit",
  "stderrByteLimit",
  "stdoutByteSize",
  "stderrByteSize",
  "commandByteSize",
  "exitCodeByteSize",
  "stdoutTruncated",
  "stderrTruncated",
  "peakStdoutRetainedBytes",
  "peakStderrRetainedBytes",
  "proofEvidence",
  "proofTruth"
]);

export type VerificationRecordMeta = {
  recordId: string;
  createdAt: string;
  runId: string;
  checkpointId: string;
  commandId: string;
  checkpointWorkspaceRevision: WorkspaceRevision;
  postExecutionWorkspaceRevision: WorkspaceRevision;
  stale: boolean;
  resultPath: string;
  stdoutPointer: string;
  stderrPointer: string;
  commandPointer?: string;
  exitCodePointer?: string;
  exitCode?: number;
  durationMs?: number;
  stdoutHash?: string;
  stderrHash?: string;
  commandHash?: string;
  exitCodeHash?: string;
  stdoutByteLimit?: number;
  stderrByteLimit?: number;
  stdoutByteSize?: number;
  stderrByteSize?: number;
  commandByteSize?: number;
  exitCodeByteSize?: number;
  stdoutTruncated?: boolean;
  stderrTruncated?: boolean;
  peakStdoutRetainedBytes?: number;
  peakStderrRetainedBytes?: number;
  proofEvidence: false;
  proofTruth: false;
};

function optionalInt(value: unknown, label: string): number | undefined {
  return value === undefined ? undefined : requireInt(value, label);
}

function optionalBoolean(value: unknown, label: string): boolean | undefined {
  return value === undefined ? undefined : requireBoolean(value, label);
}

function optionalHash(value: unknown, label: string): string | undefined {
  return value === undefined ? undefined : requireHash(value, label);
}

function optionalStr(value: unknown, label: string): string | undefined {
  return value === undefined ? undefined : requireStr(value, label);
}

export function validateVerificationRecordMeta(data: unknown): VerificationRecordMeta {
  rejectRawAndSecretCarriers(data, "VerificationRecordMeta");
  const obj = requireObj(data, "VerificationRecordMeta");
  rejectUnknown(obj, META_KEYS, "VerificationRecordMeta");
  const checkpointWorkspaceRevision = requireWorkspaceRevision(
    obj.checkpointWorkspaceRevision,
    "VerificationRecordMeta.checkpointWorkspaceRevision"
  );
  const postExecutionWorkspaceRevision = requireWorkspaceRevision(
    obj.postExecutionWorkspaceRevision,
    "VerificationRecordMeta.postExecutionWorkspaceRevision"
  );
  const stale = requireBoolean(obj.stale, "VerificationRecordMeta.stale");
  if (stale === revisionsEqual(checkpointWorkspaceRevision, postExecutionWorkspaceRevision)) {
    throw new Error("VerificationRecordMeta.stale must match workspace revision equality");
  }
  const commandPointer = optionalStr(obj.commandPointer, "VerificationRecordMeta.commandPointer");
  const exitCodePointer = optionalStr(obj.exitCodePointer, "VerificationRecordMeta.exitCodePointer");
  const commandHash = optionalHash(obj.commandHash, "VerificationRecordMeta.commandHash");
  const exitCodeHash = optionalHash(obj.exitCodeHash, "VerificationRecordMeta.exitCodeHash");
  const commandByteSize = optionalInt(
    obj.commandByteSize,
    "VerificationRecordMeta.commandByteSize"
  );
  const exitCodeByteSize = optionalInt(
    obj.exitCodeByteSize,
    "VerificationRecordMeta.exitCodeByteSize"
  );
  const proofLeafValues = [
    commandPointer,
    exitCodePointer,
    commandHash,
    exitCodeHash,
    commandByteSize,
    exitCodeByteSize
  ];
  if (proofLeafValues.some((value) => value !== undefined)
      && proofLeafValues.some((value) => value === undefined)) {
    throw new Error("VerificationRecordMeta proof leaf metadata must be complete");
  }
  return {
    recordId: requireCompactId(obj.recordId, "VerificationRecordMeta.recordId"),
    createdAt: requireIsoTimestamp(obj.createdAt, "VerificationRecordMeta.createdAt"),
    runId: requireCompactId(obj.runId, "VerificationRecordMeta.runId"),
    checkpointId: requireCompactId(obj.checkpointId, "VerificationRecordMeta.checkpointId"),
    commandId: requireCompactId(obj.commandId, "VerificationRecordMeta.commandId"),
    checkpointWorkspaceRevision,
    postExecutionWorkspaceRevision,
    stale,
    resultPath: requireStr(obj.resultPath, "VerificationRecordMeta.resultPath"),
    stdoutPointer: requireStr(obj.stdoutPointer, "VerificationRecordMeta.stdoutPointer"),
    stderrPointer: requireStr(obj.stderrPointer, "VerificationRecordMeta.stderrPointer"),
    ...(commandPointer !== undefined ? { commandPointer } : {}),
    ...(exitCodePointer !== undefined ? { exitCodePointer } : {}),
    exitCode: optionalInt(obj.exitCode, "VerificationRecordMeta.exitCode"),
    durationMs: optionalInt(obj.durationMs, "VerificationRecordMeta.durationMs"),
    stdoutHash: optionalHash(obj.stdoutHash, "VerificationRecordMeta.stdoutHash"),
    stderrHash: optionalHash(obj.stderrHash, "VerificationRecordMeta.stderrHash"),
    ...(commandHash !== undefined ? { commandHash } : {}),
    ...(exitCodeHash !== undefined ? { exitCodeHash } : {}),
    stdoutByteLimit: optionalInt(
      obj.stdoutByteLimit,
      "VerificationRecordMeta.stdoutByteLimit"
    ),
    stderrByteLimit: optionalInt(
      obj.stderrByteLimit,
      "VerificationRecordMeta.stderrByteLimit"
    ),
    stdoutByteSize: optionalInt(obj.stdoutByteSize, "VerificationRecordMeta.stdoutByteSize"),
    stderrByteSize: optionalInt(obj.stderrByteSize, "VerificationRecordMeta.stderrByteSize"),
    ...(commandByteSize !== undefined ? { commandByteSize } : {}),
    ...(exitCodeByteSize !== undefined ? { exitCodeByteSize } : {}),
    stdoutTruncated: optionalBoolean(
      obj.stdoutTruncated,
      "VerificationRecordMeta.stdoutTruncated"
    ),
    stderrTruncated: optionalBoolean(
      obj.stderrTruncated,
      "VerificationRecordMeta.stderrTruncated"
    ),
    peakStdoutRetainedBytes: optionalInt(
      obj.peakStdoutRetainedBytes,
      "VerificationRecordMeta.peakStdoutRetainedBytes"
    ),
    peakStderrRetainedBytes: optionalInt(
      obj.peakStderrRetainedBytes,
      "VerificationRecordMeta.peakStderrRetainedBytes"
    ),
    proofEvidence: requireFalse(obj.proofEvidence, "VerificationRecordMeta.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "VerificationRecordMeta.proofTruth")
  };
}

export function compareVerificationRecordOrder(
  a: VerificationRecordMeta,
  b: VerificationRecordMeta
): number {
  return compareCreatedAtAndId(
    { createdAt: a.createdAt, id: a.recordId },
    { createdAt: b.createdAt, id: b.recordId }
  );
}
