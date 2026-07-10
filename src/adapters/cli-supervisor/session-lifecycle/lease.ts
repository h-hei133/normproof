import { randomBytes } from "node:crypto";
import { unlink } from "node:fs/promises";
import { hostname } from "node:os";
import {
  rejectUnknown,
  requireCompactId,
  requireFalse,
  requireHash,
  requireInt,
  requireIsoTimestamp,
  requireObj,
  requireStr
} from "../../../contracts/v2/common.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../../../runtime/run-records/json-files.js";
import { resolveContainedRecordPath } from "../../../runtime/run-records/record-paths.js";

const LEASE_KEYS = new Set([
  "runId",
  "sessionId",
  "processId",
  "hostName",
  "startedAt",
  "leaseToken",
  "proofEvidence",
  "proofTruth"
]);

export type SessionLeaseRecord = {
  runId: string;
  sessionId: string;
  processId: number;
  hostName: string;
  startedAt: string;
  leaseToken: string;
  proofEvidence: false;
  proofTruth: false;
};

export type SessionLeaseHandle = {
  runRoot: string;
  path: string;
  leaseToken: string;
  record: SessionLeaseRecord;
};

export type AcquireSessionLeaseResult =
  | { status: "ok"; lease: SessionLeaseHandle }
  | {
      status: "failed";
      reason: "run_in_use" | "session_lease_invalid" | "session_lease_failed";
      message: string;
    };

export type ReleaseSessionLeaseResult =
  | { status: "released" }
  | { status: "missing" }
  | { status: "not_owner" }
  | { status: "failed"; message: string };

function parseSessionLease(value: unknown): SessionLeaseRecord {
  const record = requireObj(value, "session lease");
  rejectUnknown(record, LEASE_KEYS, "session lease");
  const processId = requireInt(record.processId, "session lease.processId");
  if (processId <= 0) throw new Error("session lease.processId must be positive");
  const hostName = requireStr(record.hostName, "session lease.hostName");
  if (hostName.length > 255) throw new Error("session lease.hostName is too long");
  return {
    runId: requireCompactId(record.runId, "session lease.runId"),
    sessionId: requireCompactId(record.sessionId, "session lease.sessionId"),
    processId,
    hostName,
    startedAt: requireIsoTimestamp(record.startedAt, "session lease.startedAt"),
    leaseToken: requireHash(record.leaseToken, "session lease.leaseToken"),
    proofEvidence: requireFalse(record.proofEvidence, "session lease.proofEvidence"),
    proofTruth: requireFalse(record.proofTruth, "session lease.proofTruth")
  };
}

function isAlreadyExistsError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "EEXIST"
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

function processIsDefinitelyAbsent(processId: number): boolean {
  try {
    process.kill(processId, 0);
    return false;
  } catch (error) {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "ESRCH"
    );
  }
}

function newLeaseRecord(runId: string): SessionLeaseRecord {
  const stamp = Date.now().toString(36);
  return {
    runId,
    sessionId: `session_${stamp}_${randomBytes(4).toString("hex")}`,
    processId: process.pid,
    hostName: hostname(),
    startedAt: new Date().toISOString(),
    leaseToken: randomBytes(32).toString("hex"),
    proofEvidence: false,
    proofTruth: false
  };
}

export async function releaseSessionLease(input: {
  runRoot: string;
  leaseToken: string;
}): Promise<ReleaseSessionLeaseResult> {
  const path = resolveContainedRecordPath(input.runRoot, "session-lease.json");
  const stored = await readContainedValidatedJsonFile(input.runRoot, path, parseSessionLease);
  if (stored.status === "missing") return { status: "missing" };
  if (stored.status === "invalid") return { status: "failed", message: stored.message };
  if (stored.value.leaseToken !== input.leaseToken) return { status: "not_owner" };
  try {
    await unlink(path);
    return { status: "released" };
  } catch (error) {
    if (isMissingFileError(error)) return { status: "missing" };
    return { status: "failed", message: String(error) };
  }
}

export async function acquireSessionLease(input: {
  runRoot: string;
  runId: string;
}): Promise<AcquireSessionLeaseResult> {
  let runId: string;
  let path: string;
  try {
    runId = requireCompactId(input.runId, "session lease.runId");
    path = resolveContainedRecordPath(input.runRoot, "session-lease.json");
  } catch (error) {
    return { status: "failed", reason: "session_lease_invalid", message: String(error) };
  }

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const record = newLeaseRecord(runId);
    try {
      await writeContainedJsonFileExclusive(input.runRoot, path, record);
      return {
        status: "ok",
        lease: { runRoot: input.runRoot, path, leaseToken: record.leaseToken, record }
      };
    } catch (error) {
      if (!isAlreadyExistsError(error)) {
        return { status: "failed", reason: "session_lease_failed", message: String(error) };
      }
    }

    const stored = await readContainedValidatedJsonFile(input.runRoot, path, parseSessionLease);
    if (stored.status === "missing") continue;
    if (stored.status === "invalid") {
      return { status: "failed", reason: "session_lease_invalid", message: stored.message };
    }
    if (stored.value.runId !== runId) {
      return {
        status: "failed",
        reason: "session_lease_invalid",
        message: "session lease belongs to another run"
      };
    }
    if (stored.value.hostName !== hostname()) {
      return {
        status: "failed",
        reason: "run_in_use",
        message: "run is owned by a session on another host"
      };
    }
    if (!processIsDefinitelyAbsent(stored.value.processId)) {
      return {
        status: "failed",
        reason: "run_in_use",
        message: "run is owned by a live local session"
      };
    }

    const released = await releaseSessionLease({
      runRoot: input.runRoot,
      leaseToken: stored.value.leaseToken
    });
    if (released.status === "failed") {
      return { status: "failed", reason: "session_lease_failed", message: released.message };
    }
  }

  return {
    status: "failed",
    reason: "run_in_use",
    message: "run ownership changed during lease acquisition"
  };
}
