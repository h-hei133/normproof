import { randomBytes } from "node:crypto";
import { unlink } from "node:fs/promises";
import { hostname } from "node:os";
import { readdirSync, readFileSync } from "node:fs";
import {
  rejectUnknown,
  requireCompactId,
  requireFalse,
  requireHash,
  requireInt,
  requireIsoTimestamp,
  requireObj,
  requireStr,
  requireTrue
} from "../../../contracts/v2/common.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileAtomic,
  writeContainedJsonFileExclusive
} from "../../../runtime/run-records/json-files.js";
import { resolveContainedRecordPath } from "../../../runtime/run-records/record-paths.js";

const LEASE_KEYS = new Set([
  "runId",
  "sessionId",
  "processId",
  "childProcessId",
  "controlledProcessGroupId",
  "controlledSessionId",
  "childProcessMayExist",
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
  childProcessId?: number;
  controlledProcessGroupId?: number;
  controlledSessionId?: number;
  childProcessMayExist?: true;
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

export type BindSessionLeaseChildProcessResult =
  | { status: "updated"; record: SessionLeaseRecord }
  | { status: "missing" }
  | { status: "not_owner" }
  | { status: "failed"; message: string };

function parseSessionLease(value: unknown): SessionLeaseRecord {
  const record = requireObj(value, "session lease");
  rejectUnknown(record, LEASE_KEYS, "session lease");
  const processId = requireInt(record.processId, "session lease.processId");
  if (processId <= 0) throw new Error("session lease.processId must be positive");
  const childProcessId = record.childProcessId === undefined
    ? undefined
    : requireInt(record.childProcessId, "session lease.childProcessId");
  if (childProcessId !== undefined && childProcessId <= 0) {
    throw new Error("session lease.childProcessId must be positive");
  }
  const controlledProcessGroupId = record.controlledProcessGroupId === undefined
    ? undefined
    : requireInt(record.controlledProcessGroupId, "session lease.controlledProcessGroupId");
  if (controlledProcessGroupId !== undefined && controlledProcessGroupId <= 0) {
    throw new Error("session lease.controlledProcessGroupId must be positive");
  }
  const controlledSessionId = record.controlledSessionId === undefined
    ? undefined
    : requireInt(record.controlledSessionId, "session lease.controlledSessionId");
  if (controlledSessionId !== undefined && controlledSessionId <= 0) {
    throw new Error("session lease.controlledSessionId must be positive");
  }
  const childProcessMayExist = record.childProcessMayExist === undefined
    ? undefined
    : requireTrue(record.childProcessMayExist, "session lease.childProcessMayExist");
  const hostName = requireStr(record.hostName, "session lease.hostName");
  if (hostName.length > 255) throw new Error("session lease.hostName is too long");
  return {
    runId: requireCompactId(record.runId, "session lease.runId"),
    sessionId: requireCompactId(record.sessionId, "session lease.sessionId"),
    processId,
    ...(childProcessId !== undefined ? { childProcessId } : {}),
    ...(controlledProcessGroupId !== undefined ? { controlledProcessGroupId } : {}),
    ...(controlledSessionId !== undefined ? { controlledSessionId } : {}),
    ...(childProcessMayExist !== undefined ? { childProcessMayExist } : {}),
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

export type ProcessPresenceInspection =
  | { status: "present" }
  | { status: "absent" }
  | { status: "inspection_failed" };

export function inspectProcessPresence(processId: number): ProcessPresenceInspection {
  try {
    process.kill(processId, 0);
    return { status: "present" };
  } catch (error) {
    const absent = (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "ESRCH"
    );
    return absent ? { status: "absent" } : { status: "inspection_failed" };
  }
}

export function isProcessDefinitelyAbsent(processId: number): boolean {
  return inspectProcessPresence(processId).status === "absent";
}

export type ProcessSessionInspection =
  | {
      status: "present";
      processGroupIds: number[];
      foregroundProcessGroupId: number | null;
    }
  | { status: "absent" }
  | { status: "inspection_failed" };

export type LinuxProcessIdentity = Readonly<{
  processId: number;
  processGroupId: number;
  sessionId: number;
  foregroundProcessGroupId: number;
  processStartIdentity: number;
}>;

export type ProcessIdentityInspection =
  | { status: "present"; identity: LinuxProcessIdentity }
  | { status: "absent" }
  | { status: "inspection_failed" };

function parseLinuxProcessStat(value: string): {
  processGroupId: number;
  sessionId: number;
  foregroundProcessGroupId: number;
  processStartIdentity: number;
} | null {
  const commandEnd = value.lastIndexOf(")");
  if (commandEnd < 0) return null;
  const suffix = value.slice(commandEnd + 1);
  if (!/^\s/.test(suffix)) return null;
  const fields = suffix.trim().split(/\s+/);
  if (fields.length < 20 || fields[0].length !== 1) return null;
  const processGroupId = Number(fields[2]);
  const sessionId = Number(fields[3]);
  const foregroundProcessGroupId = Number(fields[5]);
  const processStartIdentity = Number(fields[19]);
  if (
    !Number.isSafeInteger(processGroupId)
    || !Number.isSafeInteger(sessionId)
    || !Number.isSafeInteger(foregroundProcessGroupId)
    || !Number.isSafeInteger(processStartIdentity)
    || processGroupId < 0
    || sessionId < 0
    || foregroundProcessGroupId < -1
    || processStartIdentity < 0
  ) return null;
  return { processGroupId, sessionId, foregroundProcessGroupId, processStartIdentity };
}

type LinuxProcessMetadata = {
  processId: number;
  processGroupId: number;
  sessionId: number;
  foregroundProcessGroupId: number;
  processStartIdentity: number;
};

type LinuxProcessMetadataScan =
  | { status: "available"; entries: LinuxProcessMetadata[] }
  | { status: "inspection_failed" };

function scanLinuxProcessMetadata(): LinuxProcessMetadataScan {
  if (process.platform !== "linux") return { status: "inspection_failed" };
  let entries: string[];
  try {
    entries = readdirSync("/proc");
  } catch {
    return { status: "inspection_failed" };
  }
  const metadata: LinuxProcessMetadata[] = [];
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue;
    const processId = Number(entry);
    if (!Number.isSafeInteger(processId) || processId < 1) {
      return { status: "inspection_failed" };
    }
    let value: string;
    try {
      value = readFileSync(`/proc/${entry}/stat`, "utf8");
    } catch (error) {
      // A process directory may disappear while the supported inspection runs.
      // Every other read failure leaves session membership unclassifiable.
      if (isMissingFileError(error)) continue;
      return { status: "inspection_failed" };
    }
    const stat = parseLinuxProcessStat(value);
    if (stat === null) return { status: "inspection_failed" };
    metadata.push({ processId, ...stat });
  }
  return { status: "available", entries: metadata };
}

type LinuxProcessMetadataRead =
  | { status: "present"; metadata: LinuxProcessMetadata }
  | { status: "absent" }
  | { status: "inspection_failed" };

/**
 * Reads one process's metadata directly, rather than locating it in a scan of every process.
 *
 * A question about one process must not become unanswerable because an unrelated process is unreadable.
 * The whole-table scan fails closed when any entry is inaccessible or malformed, which is correct for
 * session membership — a session is a property of the table — and wrong for identity, where it let a
 * stranger's transient state deny an answer about oneself. Under a loaded test suite that is what happened:
 * a worker exited while its `stat` was being read, and the Supervisor could not establish its own identity.
 *
 * Fail-closed is preserved where it belongs. An unreadable or malformed entry *for the requested process*
 * is still `inspection_failed`; only a vanished one is `absent`.
 */
function readLinuxProcessMetadata(processId: number): LinuxProcessMetadataRead {
  let value: string;
  try {
    value = readFileSync(`/proc/${processId}/stat`, "utf8");
  } catch (error) {
    return isMissingFileError(error) ? { status: "absent" } : { status: "inspection_failed" };
  }
  const stat = parseLinuxProcessStat(value);
  return stat === null
    ? { status: "inspection_failed" }
    : { status: "present", metadata: { processId, ...stat } };
}

export type ProcessVisibilityInspection =
  | { status: "available" }
  | { status: "inspection_failed" };

export function inspectLinuxProcessVisibility(): ProcessVisibilityInspection {
  const scan = scanLinuxProcessMetadata();
  return scan.status === "available"
    ? { status: "available" }
    : { status: "inspection_failed" };
}

export type ProcessStartIdentityInspection =
  | { status: "present"; processStartIdentity: number }
  | { status: "absent" }
  | { status: "inspection_failed" };

export function inspectLinuxProcessStartIdentity(
  processId: number
): ProcessStartIdentityInspection {
  if (process.platform !== "linux" || !Number.isSafeInteger(processId) || processId < 1) {
    return { status: "inspection_failed" };
  }
  const read = readLinuxProcessMetadata(processId);
  return read.status === "present"
    ? { status: "present", processStartIdentity: read.metadata.processStartIdentity }
    : read;
}

export function inspectLinuxProcessIdentity(processId: number): ProcessIdentityInspection {
  if (process.platform !== "linux" || !Number.isSafeInteger(processId) || processId < 1) {
    return { status: "inspection_failed" };
  }
  const read = readLinuxProcessMetadata(processId);
  return read.status === "present"
    ? {
        status: "present",
        identity: {
          processId: read.metadata.processId,
          processGroupId: read.metadata.processGroupId,
          sessionId: read.metadata.sessionId,
          foregroundProcessGroupId: read.metadata.foregroundProcessGroupId,
          processStartIdentity: read.metadata.processStartIdentity
        }
      }
    : read;
}

export function inspectLinuxProcessSession(sessionId: number): ProcessSessionInspection {
  if (process.platform !== "linux" || !Number.isSafeInteger(sessionId) || sessionId < 1) {
    return { status: "inspection_failed" };
  }
  const scan = scanLinuxProcessMetadata();
  if (scan.status === "inspection_failed") return scan;
  const processGroupIds = new Set<number>();
  const foregroundProcessGroupIds = new Set<number>();
  for (const entry of scan.entries) {
    if (entry.sessionId !== sessionId) continue;
    if (entry.processGroupId < 1) return { status: "inspection_failed" };
    processGroupIds.add(entry.processGroupId);
    if (entry.foregroundProcessGroupId > 0) {
      foregroundProcessGroupIds.add(entry.foregroundProcessGroupId);
    }
  }
  if (processGroupIds.size === 0) return { status: "absent" };
  if (foregroundProcessGroupIds.size > 1) return { status: "inspection_failed" };
  return {
    status: "present",
    processGroupIds: [...processGroupIds].sort((left, right) => left - right),
    foregroundProcessGroupId: foregroundProcessGroupIds.values().next().value ?? null
  };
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

export async function bindSessionLeaseChildProcess(
  input: { runRoot: string; leaseToken: string },
  childProcessId: number,
  controlledProcessGroupId?: number,
  controlledSessionId?: number
): Promise<BindSessionLeaseChildProcessResult> {
  if (!Number.isInteger(childProcessId) || childProcessId <= 0) {
    return { status: "failed", message: "child process id must be a positive integer" };
  }
  if (
    controlledProcessGroupId !== undefined
    && (!Number.isInteger(controlledProcessGroupId) || controlledProcessGroupId <= 0)
  ) {
    return { status: "failed", message: "controlled process group id must be a positive integer" };
  }
  if (
    controlledSessionId !== undefined
    && (!Number.isInteger(controlledSessionId) || controlledSessionId <= 0)
  ) {
    return { status: "failed", message: "controlled session id must be a positive integer" };
  }
  return updateOwnedSessionLease(
    input,
    (record) => ({
      ...record,
      childProcessMayExist: true,
      childProcessId,
      ...(controlledProcessGroupId === undefined ? {} : { controlledProcessGroupId }),
      ...(controlledSessionId === undefined ? {} : { controlledSessionId })
    }),
    (record) =>
      record.childProcessMayExist === true
      && record.childProcessId === childProcessId
      && record.controlledProcessGroupId === controlledProcessGroupId
      && record.controlledSessionId === controlledSessionId,
    "child process binding could not be confirmed"
  );
}

export async function markSessionLeaseChildProcessPossible(
  input: { runRoot: string; leaseToken: string }
): Promise<BindSessionLeaseChildProcessResult> {
  return updateOwnedSessionLease(
    input,
    (record) => ({ ...record, childProcessMayExist: true }),
    (record) => record.childProcessMayExist === true,
    "child process possibility could not be confirmed"
  );
}

async function updateOwnedSessionLease(
  input: { runRoot: string; leaseToken: string },
  update: (record: SessionLeaseRecord) => SessionLeaseRecord,
  confirm: (record: SessionLeaseRecord) => boolean,
  confirmationFailure: string
): Promise<BindSessionLeaseChildProcessResult> {
  const path = resolveContainedRecordPath(input.runRoot, "session-lease.json");
  const stored = await readContainedValidatedJsonFile(input.runRoot, path, parseSessionLease);
  if (stored.status === "missing") return { status: "missing" };
  if (stored.status === "invalid") return { status: "failed", message: stored.message };
  if (stored.value.leaseToken !== input.leaseToken) return { status: "not_owner" };
  const record = update(stored.value);
  try {
    await writeContainedJsonFileAtomic(input.runRoot, path, record);
  } catch (error) {
    return { status: "failed", message: String(error) };
  }
  const confirmed = await readContainedValidatedJsonFile(input.runRoot, path, parseSessionLease);
  if (
    confirmed.status !== "ok" ||
    confirmed.value.leaseToken !== input.leaseToken ||
    !confirm(confirmed.value)
  ) {
    return { status: "failed", message: confirmationFailure };
  }
  return { status: "updated", record: confirmed.value };
}

export type ConfirmLiveSessionOwnershipResult =
  | { status: "ok"; record: SessionLeaseRecord }
  | {
      status: "failed";
      reason:
        | "lease_missing"
        | "lease_invalid"
        | "lease_token_mismatch"
        | "run_id_mismatch"
        | "session_id_mismatch"
        | "child_process_id_mismatch"
        | "child_unbound"
        | "owner_process_mismatch"
        | "host_mismatch";
      message: string;
    };

/**
 * Session ownership: lease token, run, session, owner process, and host.
 * Does not require a child process identity.
 */
export async function confirmSessionLeaseOwnership(input: {
  runRoot: string;
  expected: {
    leaseToken: string;
    runId: string;
    sessionId: string;
  };
}): Promise<ConfirmLiveSessionOwnershipResult> {
  const path = resolveContainedRecordPath(input.runRoot, "session-lease.json");
  const stored = await readContainedValidatedJsonFile(input.runRoot, path, parseSessionLease);
  if (stored.status === "missing") {
    return { status: "failed", reason: "lease_missing", message: "session lease is missing" };
  }
  if (stored.status === "invalid") {
    return { status: "failed", reason: "lease_invalid", message: stored.message };
  }
  const lease = stored.value;
  if (lease.leaseToken !== input.expected.leaseToken) {
    return {
      status: "failed",
      reason: "lease_token_mismatch",
      message: "session lease token does not match the active handle"
    };
  }
  if (lease.runId !== input.expected.runId) {
    return {
      status: "failed",
      reason: "run_id_mismatch",
      message: "session lease run id does not match the active session"
    };
  }
  if (lease.sessionId !== input.expected.sessionId) {
    return {
      status: "failed",
      reason: "session_id_mismatch",
      message: "session lease session id does not match the active session"
    };
  }
  if (lease.processId !== process.pid) {
    return {
      status: "failed",
      reason: "owner_process_mismatch",
      message: "session lease owner process is not the current supervisor process"
    };
  }
  if (lease.hostName !== hostname()) {
    return {
      status: "failed",
      reason: "host_mismatch",
      message: "session lease host name does not match the current host"
    };
  }
  return { status: "ok", record: lease };
}

/**
 * Child-bound ownership: session ownership plus lease child-possible and matching child id.
 */
export async function confirmChildBoundSessionOwnership(input: {
  runRoot: string;
  expected: {
    leaseToken: string;
    runId: string;
    sessionId: string;
    childProcessId: number;
  };
}): Promise<ConfirmLiveSessionOwnershipResult> {
  const session = await confirmSessionLeaseOwnership({
    runRoot: input.runRoot,
    expected: {
      leaseToken: input.expected.leaseToken,
      runId: input.expected.runId,
      sessionId: input.expected.sessionId
    }
  });
  if (session.status !== "ok") return session;
  const lease = session.record;
  if (lease.childProcessMayExist !== true || lease.childProcessId === undefined) {
    return {
      status: "failed",
      reason: "child_unbound",
      message: "session lease child process identity is not bound"
    };
  }
  if (lease.childProcessId !== input.expected.childProcessId) {
    return {
      status: "failed",
      reason: "child_process_id_mismatch",
      message: "session lease child process id does not match the active child"
    };
  }
  return { status: "ok", record: lease };
}

/**
 * Read-only confirmation that durable session-lease ownership still matches the
 * active handle with a bound child. Performs no lease writes or refreshes.
 * Prefer confirmSessionLeaseOwnership or confirmChildBoundSessionOwnership explicitly.
 */
export async function confirmLiveSessionOwnership(input: {
  runRoot: string;
  expected: {
    leaseToken: string;
    runId: string;
    sessionId: string;
    childProcessId: number;
  };
}): Promise<ConfirmLiveSessionOwnershipResult> {
  return confirmChildBoundSessionOwnership(input);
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
    if (!isProcessDefinitelyAbsent(stored.value.processId)) {
      return {
        status: "failed",
        reason: "run_in_use",
        message: "run is owned by a live local session"
      };
    }
    if (
      stored.value.childProcessId !== undefined &&
      !isProcessDefinitelyAbsent(stored.value.childProcessId)
    ) {
      return {
        status: "failed",
        reason: "run_in_use",
        message: "run is owned by a live or uncertain local child process"
      };
    }
    if (
      stored.value.controlledProcessGroupId !== undefined
      && !isProcessDefinitelyAbsent(-stored.value.controlledProcessGroupId)
    ) {
      return {
        status: "failed",
        reason: "run_in_use",
        message: "run is owned by a live or uncertain local process group"
      };
    }
    if (
      stored.value.controlledSessionId !== undefined
      && inspectLinuxProcessSession(stored.value.controlledSessionId).status !== "absent"
    ) {
      return {
        status: "failed",
        reason: "run_in_use",
        message: "run is owned by a live or uncertain local process session"
      };
    }
    if (stored.value.childProcessMayExist === true && stored.value.childProcessId === undefined) {
      return {
        status: "failed",
        reason: "run_in_use",
        message: "run may be owned by an unidentified local child process"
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
