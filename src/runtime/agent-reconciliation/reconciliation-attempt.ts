import { createHash } from "node:crypto";
import { readdir } from "node:fs/promises";
import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireCompactId,
  requireEnum,
  requireFalse,
  requireIsoTimestamp,
  requireObj,
  requireStr
} from "../../contracts/v2/common.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import { compareCreatedAtAndId } from "../run-records/record-order.js";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";

/**
 * Deterministic internal repair-round identity for the current single-repair chain.
 * Derived only from validated canonical identities — never user-supplied.
 */
export function deriveRepairRoundId(input: {
  runId: string;
  sourceGateId: string;
  repairPacketId: string;
}): string {
  const runId = requireCompactId(input.runId, "repairRound.runId");
  const sourceGateId = requireCompactId(input.sourceGateId, "repairRound.sourceGateId");
  const repairPacketId = requireCompactId(input.repairPacketId, "repairRound.repairPacketId");
  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        runId,
        sourceGateId,
        repairPacketId
      })
    )
    .digest("hex")
    .slice(0, 32);
  return `repair_round_${digest}`;
}

function deriveDeliveryBoundRepairRoundId(input: {
  runId: string;
  sourceGateId: string;
  repairPacketId: string;
  sourceDeliveryId: string;
}): string {
  const runId = requireCompactId(input.runId, "repairRound.runId");
  const sourceGateId = requireCompactId(input.sourceGateId, "repairRound.sourceGateId");
  const repairPacketId = requireCompactId(input.repairPacketId, "repairRound.repairPacketId");
  const sourceDeliveryId = requireCompactId(input.sourceDeliveryId, "repairRound.sourceDeliveryId");
  const digest = createHash("sha256")
    .update(JSON.stringify({ runId, sourceGateId, repairPacketId, sourceDeliveryId }))
    .digest("hex")
    .slice(0, 32);
  return `repair_round_${digest}`;
}

export function validateStoredRepairRoundIdentity(input: {
  repairRoundId: string;
  runId: string;
  sourceGateId: string;
  repairPacketId: string;
  sourceDeliveryId?: string;
}): { status: "ok" } | { status: "failed"; reason: string; message: string } {
  const current = deriveRepairRoundId(input);
  if (input.repairRoundId === current) return { status: "ok" };
  if (input.sourceDeliveryId !== undefined && input.repairRoundId === deriveDeliveryBoundRepairRoundId({
    runId: input.runId,
    sourceGateId: input.sourceGateId,
    repairPacketId: input.repairPacketId,
    sourceDeliveryId: input.sourceDeliveryId
  })) {
    return {
      status: "failed",
      reason: "repair_round_delivery_identity_unsupported",
      message: "delivery-bound repair round identity is unsupported; archive or remove the development run before reuse"
    };
  }
  return {
    status: "failed",
    reason: "repair_round_mismatch",
    message: "stored repair round identity does not match canonical preparation bindings"
  };
}

export const RECONCILIATION_ATTEMPT_STATUSES = ["blocked", "failed"] as const;
export type ReconciliationAttemptStatus = (typeof RECONCILIATION_ATTEMPT_STATUSES)[number];

const ATTEMPT_KEYS = new Set([
  "attemptId",
  "runId",
  "requestedResultRecordId",
  "failureStage",
  "status",
  "reason",
  "repairRoundId",
  "createdAt",
  "proofEvidence",
  "proofTruth",
  "finalizationAllowed"
]);

/**
 * Audit process record for an owned reconcile request that could not enter or
 * complete canonical reconciliation. Never carries checkpoint/verification/gate
 * identities and never marks a result reconciled.
 */
export type ReconciliationAttemptRecord = {
  attemptId: string;
  runId: string;
  requestedResultRecordId: string;
  failureStage: string;
  status: ReconciliationAttemptStatus;
  reason: string;
  /** Null when round identity could not be derived from validated sources. */
  repairRoundId: string | null;
  createdAt: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type BoundReconciliationAttempt = {
  record: ReconciliationAttemptRecord;
  path: string;
};

function requireNullableCompactId(value: unknown, label: string): string | null {
  if (value === null) return null;
  return requireCompactId(value, label);
}

export function validateReconciliationAttemptRecord(data: unknown): ReconciliationAttemptRecord {
  rejectRawAndSecretCarriers(data, "ReconciliationAttemptRecord");
  const obj = requireObj(data, "ReconciliationAttemptRecord");
  rejectUnknown(obj, ATTEMPT_KEYS, "ReconciliationAttemptRecord");
  const record: ReconciliationAttemptRecord = {
    attemptId: requireCompactId(obj.attemptId, "ReconciliationAttemptRecord.attemptId"),
    runId: requireCompactId(obj.runId, "ReconciliationAttemptRecord.runId"),
    requestedResultRecordId: requireCompactId(
      obj.requestedResultRecordId,
      "ReconciliationAttemptRecord.requestedResultRecordId"
    ),
    failureStage: requireStr(obj.failureStage, "ReconciliationAttemptRecord.failureStage"),
    status: requireEnum(
      obj.status,
      RECONCILIATION_ATTEMPT_STATUSES,
      "ReconciliationAttemptRecord.status"
    ),
    reason: requireStr(obj.reason, "ReconciliationAttemptRecord.reason"),
    repairRoundId: requireNullableCompactId(
      obj.repairRoundId ?? null,
      "ReconciliationAttemptRecord.repairRoundId"
    ),
    createdAt: requireIsoTimestamp(obj.createdAt, "ReconciliationAttemptRecord.createdAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "ReconciliationAttemptRecord.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "ReconciliationAttemptRecord.proofTruth"),
    finalizationAllowed: requireFalse(
      obj.finalizationAllowed,
      "ReconciliationAttemptRecord.finalizationAllowed"
    )
  };
  // Attempts must never invent controlled-observation identities via unknown keys.
  for (const banned of [
    "postRepairCheckpointId",
    "verificationRecordIds",
    "resultingGateId",
    "resultingGateStatus",
    "checkpointId",
    "gateId"
  ]) {
    if (banned in obj) {
      throw new Error(`ReconciliationAttemptRecord must not carry ${banned}`);
    }
  }
  return record;
}

export function deriveReconciliationAttemptId(input: {
  runId: string;
  requestedResultRecordId: string;
  status: ReconciliationAttemptStatus;
  reason: string;
  failureStage: string;
}): string {
  const runId = requireCompactId(input.runId, "attempt.runId");
  const requestedResultRecordId = requireCompactId(
    input.requestedResultRecordId,
    "attempt.requestedResultRecordId"
  );
  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        runId,
        requestedResultRecordId,
        status: input.status,
        reason: input.reason,
        failureStage: input.failureStage
      })
    )
    .digest("hex")
    .slice(0, 32);
  return `reconcil_attempt_${digest}`;
}

export function reconciliationAttemptPath(runRoot: string, attemptId: string): string {
  return resolveContainedRecordPath(runRoot, "reconciliation", "attempts", `${attemptId}.json`);
}

export function bindReconciliationAttemptRecord(input: {
  runId: string;
  record: ReconciliationAttemptRecord;
  path: string;
}): { status: "ok"; bound: BoundReconciliationAttempt } | { status: "failed"; reason: string; message: string } {
  const { record } = input;
  if (record.runId !== input.runId) {
    return {
      status: "failed",
      reason: "reconciliation_attempt_run_mismatch",
      message: "attempt run id does not match the active run"
    };
  }
  if (
    record.proofEvidence !== false ||
    record.proofTruth !== false ||
    record.finalizationAllowed !== false
  ) {
    return {
      status: "failed",
      reason: "reconciliation_attempt_proof_flag_invalid",
      message: "attempt proof flags must remain false"
    };
  }
  const expectedId = deriveReconciliationAttemptId({
    runId: record.runId,
    requestedResultRecordId: record.requestedResultRecordId,
    status: record.status,
    reason: record.reason,
    failureStage: record.failureStage
  });
  if (record.attemptId !== expectedId) {
    return {
      status: "failed",
      reason: "reconciliation_attempt_id_mismatch",
      message: "attempt id is not the deterministic identity for this request"
    };
  }
  return { status: "ok", bound: { record, path: input.path } };
}

/**
 * Non-null attempt round ids must rederive from a fully bound repair result chain.
 * Missing/incomplete sources force fail-closed when a non-null id was stored.
 */
export async function verifyAttemptRepairRoundId(input: {
  runRoot: string;
  runId: string;
  record: ReconciliationAttemptRecord;
}): Promise<{ status: "ok" } | { status: "failed"; reason: string; message: string }> {
  if (input.record.repairRoundId === null) return { status: "ok" };
  const { loadBoundRepairResultRecord } = await import("./repair-result-store.js");
  const bound = await loadBoundRepairResultRecord({
    runRoot: input.runRoot,
    runId: input.runId,
    resultRecordId: input.record.requestedResultRecordId
  });
  if (bound.status !== "ok") {
    return {
      status: "failed",
      reason: bound.status === "failed" && bound.reason === "repair_round_delivery_identity_unsupported"
        ? bound.reason
        : "repair_round_mismatch",
      message: "attempt repair-round identity cannot be rederived from validated sources"
    };
  }
  return validateStoredRepairRoundIdentity({
    repairRoundId: input.record.repairRoundId,
    runId: input.runId,
    sourceGateId: bound.bound.sourceGateId,
    repairPacketId: bound.record.meta.repairPacketId,
    ...(bound.record.meta.sourceDeliveryId === null
      ? {}
      : { sourceDeliveryId: bound.record.meta.sourceDeliveryId })
  });
}

export async function loadStoredReconciliationAttempt(input: {
  runRoot: string;
  attemptId: string;
  runId: string;
}): Promise<
  | { status: "ok"; bound: BoundReconciliationAttempt }
  | { status: "missing" }
  | { status: "failed"; reason: string; message: string }
> {
  let path: string;
  try {
    path = reconciliationAttemptPath(input.runRoot, input.attemptId);
  } catch {
    return {
      status: "failed",
      reason: "reconciliation_attempt_id_invalid",
      message: "reconciliation attempt id is invalid"
    };
  }
  const read = await readContainedValidatedJsonFile(
    input.runRoot,
    path,
    validateReconciliationAttemptRecord
  );
  if (read.status === "missing") return { status: "missing" };
  if (read.status !== "ok") {
    return {
      status: "failed",
      reason: "reconciliation_attempt_invalid",
      message: "reconciliation attempt record is invalid"
    };
  }
  const bound = bindReconciliationAttemptRecord({
    runId: input.runId,
    record: read.value,
    path
  });
  if (bound.status !== "ok") return bound;
  const round = await verifyAttemptRepairRoundId({
    runRoot: input.runRoot,
    runId: input.runId,
    record: bound.bound.record
  });
  if (round.status !== "ok") return round;
  return bound;
}

export async function loadBoundReconciliationAttempts(
  runRoot: string,
  runId: string
): Promise<
  | { status: "ok"; records: BoundReconciliationAttempt[] }
  | { status: "failed"; reason: string; message: string }
> {
  let directory: string;
  try {
    directory = resolveContainedRecordPath(runRoot, "reconciliation", "attempts");
  } catch {
    return {
      status: "failed",
      reason: "reconciliation_attempt_store_invalid",
      message: "attempt directory path is invalid"
    };
  }
  let entries;
  try {
    await assertPhysicalPathContained(runRoot, directory);
    entries = await readdir(directory, { withFileTypes: true });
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
      reason: "reconciliation_attempt_store_invalid",
      message: "attempt directory is unreadable"
    };
  }
  if (entries.some((entry) => !entry.isFile() || !entry.name.endsWith(".json"))) {
    return {
      status: "failed",
      reason: "reconciliation_attempt_store_invalid",
      message: "attempt directory has an invalid layout"
    };
  }
  const records: BoundReconciliationAttempt[] = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const attemptId = entry.name.replace(/\.json$/, "");
    const loaded = await loadStoredReconciliationAttempt({ runRoot, attemptId, runId });
    if (loaded.status === "missing") {
      return {
        status: "failed",
        reason: "reconciliation_attempt_store_invalid",
        message: "attempt directory has a partial record"
      };
    }
    if (loaded.status !== "ok") return loaded;
    records.push(loaded.bound);
  }
  records.sort((a, b) =>
    compareCreatedAtAndId(
      { createdAt: a.record.createdAt, id: a.record.attemptId },
      { createdAt: b.record.createdAt, id: b.record.attemptId }
    )
  );
  return { status: "ok", records };
}

export type PersistReconciliationAttemptResult =
  | {
      status: "ok";
      attempt: ReconciliationAttemptRecord;
      path: string;
      reused: boolean;
      proofEvidence: false;
    }
  | { status: "failed"; reason: string; message: string; proofEvidence: false };

/**
 * Persist a durable early-reconcile attempt after ownership is confirmed.
 * Idempotent for identical request material; conflicting content fails closed.
 */
export async function persistReconciliationAttempt(input: {
  runRoot: string;
  runId: string;
  requestedResultRecordId: string;
  failureStage: string;
  status: ReconciliationAttemptStatus;
  reason: string;
  repairRoundId?: string | null;
  createdAt?: string;
}): Promise<PersistReconciliationAttemptResult> {
  let runId: string;
  let requestedResultRecordId: string;
  try {
    runId = requireCompactId(input.runId, "runId");
    requestedResultRecordId = requireCompactId(
      input.requestedResultRecordId,
      "requestedResultRecordId"
    );
  } catch {
    return {
      status: "failed",
      reason: "reconciliation_attempt_request_invalid",
      message: "requested result record id is syntactically unsafe",
      proofEvidence: false
    };
  }

  const attemptId = deriveReconciliationAttemptId({
    runId,
    requestedResultRecordId,
    status: input.status,
    reason: input.reason,
    failureStage: input.failureStage
  });
  const record = validateReconciliationAttemptRecord({
    attemptId,
    runId,
    requestedResultRecordId,
    failureStage: input.failureStage,
    status: input.status,
    reason: input.reason,
    repairRoundId: input.repairRoundId ?? null,
    createdAt: input.createdAt ?? new Date().toISOString(),
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  });

  const existing = await loadStoredReconciliationAttempt({
    runRoot: input.runRoot,
    attemptId,
    runId
  });
  if (existing.status === "ok") {
    const prior = existing.bound.record;
    if (
      prior.reason === record.reason &&
      prior.failureStage === record.failureStage &&
      prior.status === record.status &&
      prior.requestedResultRecordId === record.requestedResultRecordId &&
      prior.runId === record.runId &&
      prior.repairRoundId === record.repairRoundId
    ) {
      return {
        status: "ok",
        attempt: prior,
        path: existing.bound.path,
        reused: true,
        proofEvidence: false
      };
    }
    return {
      status: "failed",
      reason: "reconciliation_attempt_conflict",
      message: "stored reconciliation attempt conflicts with the current request",
      proofEvidence: false
    };
  }
  if (existing.status === "failed") {
    return {
      status: "failed",
      reason: existing.reason,
      message: existing.message,
      proofEvidence: false
    };
  }

  let path: string;
  try {
    path = reconciliationAttemptPath(input.runRoot, attemptId);
    await writeContainedJsonFileExclusive(input.runRoot, path, record);
  } catch (error) {
    return {
      status: "failed",
      reason: "reconciliation_attempt_write_failed",
      message: String(error),
      proofEvidence: false
    };
  }
  const verified = await loadStoredReconciliationAttempt({
    runRoot: input.runRoot,
    attemptId,
    runId
  });
  if (verified.status !== "ok") {
    return {
      status: "failed",
      reason: "reconciliation_attempt_write_failed",
      message: "stored attempt could not be revalidated",
      proofEvidence: false
    };
  }
  return {
    status: "ok",
    attempt: verified.bound.record,
    path: verified.bound.path,
    reused: false,
    proofEvidence: false
  };
}
