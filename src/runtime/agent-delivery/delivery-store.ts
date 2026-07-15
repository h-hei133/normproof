import { randomBytes } from "node:crypto";
import { mkdir, readdir } from "node:fs/promises";
import { resolve } from "node:path";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import {
  assertPhysicalPathContained,
  resolveContainedRecordPath
} from "../run-records/record-paths.js";
import { compareCreatedAtAndId } from "../run-records/record-order.js";
import {
  validateDeliveryAttempt,
  validateDeliveryResult,
  type DeliveryAttemptRecord,
  type DeliveryResultRecord
} from "./delivery-meta.js";
import { bindLoadedDeliveryRecords } from "./delivery-binding.js";

export type LoadedDeliveryRecord = {
  attempt: DeliveryAttemptRecord;
  result: DeliveryResultRecord | null;
  outcome: "sent" | "failed" | "unknown" | "partially_persisted";
  attemptPath: string;
  resultPath: string;
};

export type DeliveryLoadOptions = {
  partiallyPersistedDeliveryId?: string;
  partiallyPersistedRepairPacketId?: string;
};

export type LoadDeliveryRecordsResult =
  | { status: "ok"; records: LoadedDeliveryRecord[] }
  | { status: "failed"; reason: string; message: string };

function isMissing(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error &&
    (error as { code?: unknown }).code === "ENOENT";
}

function deliveryPaths(runRoot: string, deliveryId: string) {
  return {
    directory: resolveContainedRecordPath(runRoot, "delivery", deliveryId),
    attemptPath: resolveContainedRecordPath(runRoot, "delivery", deliveryId, "attempt.json"),
    resultPath: resolveContainedRecordPath(runRoot, "delivery", deliveryId, "result.json")
  };
}

export async function loadDeliveryRecords(
  runRootInput: string,
  expectedRunId: string,
  options: DeliveryLoadOptions = {}
): Promise<LoadDeliveryRecordsResult> {
  const runRoot = resolve(runRootInput);
  const deliveryRoot = resolveContainedRecordPath(runRoot, "delivery");
  let entries;
  try {
    await assertPhysicalPathContained(runRoot, deliveryRoot);
    entries = await readdir(deliveryRoot, { withFileTypes: true });
  } catch (error) {
    if (isMissing(error)) return { status: "ok", records: [] };
    return { status: "failed", reason: "delivery_store_unreadable", message: "delivery directory is unreadable" };
  }
  if (entries.some((entry) => !entry.isDirectory())) {
    return { status: "failed", reason: "delivery_record_invalid", message: "delivery directory layout is invalid" };
  }
  const records: LoadedDeliveryRecord[] = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    let paths;
    try {
      paths = deliveryPaths(runRoot, entry.name);
    } catch {
      return { status: "failed", reason: "delivery_record_invalid", message: "delivery id is invalid" };
    }
    let childEntries;
    try {
      childEntries = await readdir(paths.directory, { withFileTypes: true });
    } catch {
      return { status: "failed", reason: "delivery_record_invalid", message: "delivery record directory is unreadable" };
    }
    if (childEntries.some((child) => !child.isFile() || !["attempt.json", "result.json"].includes(child.name))) {
      return { status: "failed", reason: "delivery_record_invalid", message: "delivery record layout is invalid" };
    }
    const attemptRead = await readContainedValidatedJsonFile(runRoot, paths.attemptPath, validateDeliveryAttempt);
    const resultRead = await readContainedValidatedJsonFile(runRoot, paths.resultPath, validateDeliveryResult);
    if (attemptRead.status === "missing" && resultRead.status === "ok") {
      return { status: "failed", reason: "delivery_result_without_attempt", message: "delivery result has no attempt" };
    }
    if (attemptRead.status !== "ok") {
      return { status: "failed", reason: "delivery_record_invalid", message: "delivery attempt is missing or invalid" };
    }
    if (attemptRead.value.deliveryId !== entry.name) {
      return { status: "failed", reason: "delivery_record_mismatch", message: "delivery attempt id does not match its path" };
    }
    if (attemptRead.value.runId !== expectedRunId) {
      return { status: "failed", reason: "delivery_run_mismatch", message: "delivery attempt belongs to another run" };
    }
    if (resultRead.status === "invalid") {
      if (
        attemptRead.value.packetType === "repair"
        && (
          options.partiallyPersistedDeliveryId === attemptRead.value.deliveryId
          || options.partiallyPersistedRepairPacketId === attemptRead.value.packetId
        )
      ) {
        records.push({
          attempt: attemptRead.value,
          result: null,
          outcome: "partially_persisted",
          attemptPath: paths.attemptPath,
          resultPath: paths.resultPath
        });
        continue;
      }
      return { status: "failed", reason: "delivery_record_invalid", message: "delivery result is invalid" };
    }
    const result = resultRead.status === "ok" ? resultRead.value : null;
    if (result !== null && result.runId !== expectedRunId) {
      return { status: "failed", reason: "delivery_run_mismatch", message: "delivery result belongs to another run" };
    }
    if (
      result !== null &&
      (result.deliveryId !== attemptRead.value.deliveryId ||
        result.runId !== attemptRead.value.runId ||
        result.sessionId !== attemptRead.value.sessionId)
    ) {
      return { status: "failed", reason: "delivery_record_mismatch", message: "delivery attempt and result are inconsistent" };
    }
    records.push({
      attempt: attemptRead.value,
      result,
      outcome: result?.status ?? "unknown",
      attemptPath: paths.attemptPath,
      resultPath: paths.resultPath
    });
  }
  records.sort((a, b) => compareCreatedAtAndId(
    { createdAt: a.attempt.attemptedAt, id: a.attempt.deliveryId },
    { createdAt: b.attempt.attemptedAt, id: b.attempt.deliveryId }
  ));
  return { status: "ok", records };
}

export async function beginDeliveryAttempt(input: {
  runRoot: string;
  runId: string;
  sessionId: string;
  childProcessId: number;
  packetType: "task" | "repair";
  packetId: string;
  packetHash: string;
  projectionHash: string;
  projectionByteSize: number;
  attemptedAt?: string;
  deliveryId?: string;
}): Promise<
  | { status: "ok"; attempt: DeliveryAttemptRecord; attemptPath: string; resultPath: string }
  | { status: "failed"; reason: string; message: string }
> {
  let attempt: DeliveryAttemptRecord;
  try {
    attempt = validateDeliveryAttempt({
      deliveryId: input.deliveryId ?? `delivery_${Date.now().toString(36)}_${randomBytes(4).toString("hex")}`,
      runId: input.runId,
      sessionId: input.sessionId,
      childProcessId: input.childProcessId,
      packetType: input.packetType,
      packetId: input.packetId,
      packetHash: input.packetHash,
      projectionHash: input.projectionHash,
      projectionByteSize: input.projectionByteSize,
      attemptedAt: input.attemptedAt ?? new Date().toISOString(),
      proofEvidence: false,
      proofTruth: false
    });
  } catch (error) {
    return { status: "failed", reason: "delivery_invalid", message: String(error) };
  }
  // Duplicate prevention uses only canonically bound delivery history.
  const loaded = await loadDeliveryRecords(input.runRoot, input.runId);
  if (loaded.status !== "ok") {
    return {
      status: "failed",
      reason: loaded.reason === "delivery_store_unreadable" ? "delivery_write_failed" : "delivery_record_invalid",
      message: loaded.message
    };
  }
  const bound = await bindLoadedDeliveryRecords({
    runRoot: input.runRoot,
    expectedRunId: input.runId,
    records: loaded.records
  });
  if (bound.status !== "ok") {
    return {
      status: "failed",
      reason: bound.reason,
      message: bound.message
    };
  }
  if (bound.records.some(({ attempt: prior, result }) =>
    prior.sessionId === input.sessionId && prior.packetHash === input.packetHash && result?.status === "sent"
  )) {
    return { status: "failed", reason: "packet_already_sent", message: "packet was already sent in this session" };
  }
  // Unknown attempt-only bound records for the same packet also block a blind resend.
  if (bound.records.some(({ attempt: prior, result }) =>
    prior.sessionId === input.sessionId &&
    prior.packetHash === input.packetHash &&
    result === null
  )) {
    return {
      status: "failed",
      reason: "packet_delivery_unknown",
      message: "packet has an unknown delivery attempt in this session"
    };
  }
  let paths;
  try {
    paths = deliveryPaths(input.runRoot, attempt.deliveryId);
    await mkdir(paths.directory, { recursive: true });
    await writeContainedJsonFileExclusive(input.runRoot, paths.attemptPath, attempt);
  } catch (error) {
    return { status: "failed", reason: "delivery_write_failed", message: String(error) };
  }
  return { status: "ok", attempt, attemptPath: paths.attemptPath, resultPath: paths.resultPath };
}

export async function completeDeliveryAttempt(input: {
  runRoot: string;
  attempt: DeliveryAttemptRecord;
  status: "sent" | "failed";
  errorCode?: string;
  completedAt?: string;
}): Promise<
  | { status: "ok"; result: DeliveryResultRecord; resultPath: string }
  | { status: "failed"; reason: string; message: string }
> {
  let attempt: DeliveryAttemptRecord;
  let result: DeliveryResultRecord;
  try {
    attempt = validateDeliveryAttempt(input.attempt);
    result = validateDeliveryResult({
      deliveryId: attempt.deliveryId,
      runId: attempt.runId,
      sessionId: attempt.sessionId,
      status: input.status,
      completedAt: input.completedAt ?? new Date().toISOString(),
      ...(input.errorCode === undefined ? {} : { errorCode: input.errorCode }),
      proofEvidence: false,
      proofTruth: false
    });
  } catch (error) {
    return { status: "failed", reason: "delivery_invalid", message: String(error) };
  }
  const paths = deliveryPaths(input.runRoot, attempt.deliveryId);
  const storedAttempt = await readContainedValidatedJsonFile(input.runRoot, paths.attemptPath, validateDeliveryAttempt);
  if (storedAttempt.status !== "ok" || JSON.stringify(storedAttempt.value) !== JSON.stringify(attempt)) {
    return { status: "failed", reason: "delivery_record_invalid", message: "stored delivery attempt is missing or mismatched" };
  }
  try {
    await writeContainedJsonFileExclusive(input.runRoot, paths.resultPath, result);
  } catch (error) {
    return { status: "failed", reason: "delivery_write_failed", message: String(error) };
  }
  return { status: "ok", result, resultPath: paths.resultPath };
}

/**
 * Load delivery records and bind them to canonical packets.
 * Fail closed on invalid store layout or mismatched binding.
 */
export async function loadBoundDeliveryRecords(
  runRoot: string,
  expectedRunId: string,
  options: DeliveryLoadOptions = {}
): Promise<
  | { status: "ok"; records: LoadedDeliveryRecord[] }
  | { status: "failed"; reason: string; message: string }
> {
  const loaded = await loadDeliveryRecords(runRoot, expectedRunId, options);
  if (loaded.status !== "ok") {
    return { status: "failed", reason: loaded.reason, message: loaded.message };
  }
  return bindLoadedDeliveryRecords({
    runRoot,
    expectedRunId,
    records: loaded.records
  });
}
