import { randomBytes } from "node:crypto";
import { readdir } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import {
  validateGateResult,
  type GateResult,
  type GateStatus
} from "../../contracts/v2/agent-protocol/index.js";
import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireCompactId,
  requireEnum,
  requireFalse,
  requireIsoTimestamp,
  requireObj,
  requireStr,
  requireStringArray,
  unique
} from "../../contracts/v2/common.js";
import type { CheckpointRecord } from "../../contracts/v2/checkpoint/index.js";
import { loadCheckpointRecord } from "../checkpoint/checkpoint-store.js";
import {
  captureWorkspaceRevision,
  revisionsEqual
} from "../checkpoint/workspace-revision.js";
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
import {
  loadStoredVerificationResults,
  type StoredVerificationRecord
} from "../verification/verification-store.js";
import { compareVerificationRecordOrder } from "../verification/verification-meta.js";
import {
  buildGateResult,
  type BuiltGateResult
} from "./gate-result-builder.js";

const GATE_META_KEYS = new Set([
  "gateId",
  "resultPath",
  "status",
  "missingEvidenceIds",
  "failedEvidenceIds",
  "openObligationIds",
  "selectedVerificationRecordIds",
  "createdAt",
  "proofEvidence",
  "proofTruth"
]);
const GATE_STATUSES = ["continue_allowed", "repair_required", "blocked", "failed"] as const;

export type GateRecordMeta = {
  gateId: string;
  resultPath: string;
  status: GateStatus;
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  openObligationIds: string[];
  selectedVerificationRecordIds: string[];
  createdAt: string;
  proofEvidence: false;
  proofTruth: false;
};

export function validateGateRecordMeta(data: unknown): GateRecordMeta {
  rejectRawAndSecretCarriers(data, "GateRecordMeta");
  const obj = requireObj(data, "GateRecordMeta");
  rejectUnknown(obj, GATE_META_KEYS, "GateRecordMeta");
  return {
    gateId: requireCompactId(obj.gateId, "GateRecordMeta.gateId"),
    resultPath: requireStr(obj.resultPath, "GateRecordMeta.resultPath"),
    status: requireEnum(obj.status, GATE_STATUSES, "GateRecordMeta.status"),
    missingEvidenceIds: unique(
      requireStringArray(obj.missingEvidenceIds, "GateRecordMeta.missingEvidenceIds"),
      "GateRecordMeta.missingEvidenceIds"
    ),
    failedEvidenceIds: unique(
      requireStringArray(obj.failedEvidenceIds, "GateRecordMeta.failedEvidenceIds"),
      "GateRecordMeta.failedEvidenceIds"
    ),
    openObligationIds: unique(
      requireStringArray(obj.openObligationIds, "GateRecordMeta.openObligationIds"),
      "GateRecordMeta.openObligationIds"
    ),
    selectedVerificationRecordIds: unique(
      requireStringArray(
        obj.selectedVerificationRecordIds,
        "GateRecordMeta.selectedVerificationRecordIds"
      ),
      "GateRecordMeta.selectedVerificationRecordIds"
    ),
    createdAt: requireIsoTimestamp(obj.createdAt, "GateRecordMeta.createdAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "GateRecordMeta.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "GateRecordMeta.proofTruth")
  };
}

export type StoreGateResultInput = {
  runId: string;
  checkpointId: string;
  requiredEvidenceIds: string[];
  runRoot: string;
  workspaceRoot: string;
  gateId?: string;
  createdAt?: string;
};

export type StoreGateResultResult =
  | {
      status: "ok";
      built: BuiltGateResult;
      resultPath: string;
      metaPath: string;
      proofEvidence: false;
      proofTruth: false;
    }
  | { status: "failed"; reason: string; message: string; proofEvidence: false };

function nextGateId(checkpointId: string): string {
  return `gate_${checkpointId}_${Date.now().toString(36)}_${randomBytes(4).toString("hex")}`;
}

function addWorkspaceStaleObligation(built: BuiltGateResult): BuiltGateResult {
  const openObligationIds = [...built.openObligationIds, "workspace_revision_stale"];
  return {
    ...built,
    packet: validateGateResult({
      ...built.packet,
      status: "repair_required",
      openObligationIds
    }),
    status: "repair_required",
    openObligationIds
  };
}

export async function buildAndStoreGateResult(
  input: StoreGateResultInput
): Promise<StoreGateResultResult> {
  for (const [value, label, reason] of [
    [input.runId, "runId", "invalid_run_id"],
    [input.checkpointId, "checkpointId", "invalid_checkpoint_id"],
    [input.gateId, "gateId", "invalid_gate_id"]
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
    const requiredEvidenceIds = unique(
      requireStringArray(input.requiredEvidenceIds, "requiredEvidenceIds"),
      "requiredEvidenceIds"
    );
    for (const id of requiredEvidenceIds) requireCompactId(id, "requiredEvidenceIds[]");
  } catch (error) {
    return {
      status: "failed",
      reason: "invalid_required_evidence_ids",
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

  const checkpoint = await loadCheckpointRecord(runRoot, input.checkpointId, input.runId);
  if (checkpoint.status !== "ok") {
    return {
      status: "failed",
      reason: checkpoint.reason,
      message: checkpoint.message,
      proofEvidence: false
    };
  }
  const loaded = await loadStoredVerificationResults(runRoot, input.runId);
  if (loaded.status !== "ok") {
    return {
      status: "failed",
      reason: loaded.reason,
      message: loaded.message,
      proofEvidence: false
    };
  }

  const selectedByCommand = new Map<string, StoredVerificationRecord>();
  for (const record of loaded.records) {
    if (record.packet.checkpointId !== input.checkpointId) continue;
    const current = selectedByCommand.get(record.packet.commandId);
    if (!current || compareVerificationRecordOrder(current.meta, record.meta) < 0) {
      selectedByCommand.set(record.packet.commandId, record);
    }
  }

  const selected = [...selectedByCommand.values()];
  const usableSelected = selected.filter(
    (record) =>
      revisionsEqual(record.meta.checkpointWorkspaceRevision, checkpoint.record.workspaceRevision) &&
      !record.meta.stale &&
      revisionsEqual(
        record.meta.checkpointWorkspaceRevision,
        record.meta.postExecutionWorkspaceRevision
      )
  );
  const ignoredPathPrefixes = [relative(workspaceRoot, runRoot).replaceAll("\\", "/")];
  const currentRevision = await captureWorkspaceRevision(workspaceRoot, { ignoredPathPrefixes });
  if (currentRevision.status !== "ok") {
    return {
      status: "failed",
      reason: "workspace_revision_capture_failed",
      message: currentRevision.message,
      proofEvidence: false
    };
  }
  const workspaceStale = !revisionsEqual(
    currentRevision.revision,
    checkpoint.record.workspaceRevision
  );
  const baseBuilt = buildGateResult({
    runId: input.runId,
    checkpointId: input.checkpointId,
    requiredEvidenceIds: input.requiredEvidenceIds,
    verificationResults: usableSelected.map((record) => record.packet)
  });
  const built = workspaceStale ? addWorkspaceStaleObligation(baseBuilt) : baseBuilt;
  const gateId = input.gateId ?? nextGateId(input.checkpointId);
  const relativeResultPath = join("gate", `${gateId}.json`).replaceAll("\\", "/");
  let resultPath: string;
  let metaPath: string;
  try {
    resultPath = resolveContainedRecordPath(runRoot, relativeResultPath);
    metaPath = resolveContainedRecordPath(runRoot, "gate", `${gateId}.meta.json`);
    await assertPhysicalPathContained(runRoot, resultPath);
    await assertPhysicalPathContained(runRoot, metaPath);
  } catch {
    return {
      status: "failed",
      reason: "path_escape",
      message: "gate record path escapes runRoot",
      proofEvidence: false
    };
  }
  let meta: GateRecordMeta;
  try {
    meta = validateGateRecordMeta({
      gateId,
      resultPath: relativeResultPath,
      status: built.status,
      missingEvidenceIds: built.missingEvidenceIds,
      failedEvidenceIds: built.failedEvidenceIds,
      openObligationIds: built.openObligationIds,
      selectedVerificationRecordIds: selected.map((record) => record.meta.recordId),
      createdAt: input.createdAt ?? new Date().toISOString(),
      proofEvidence: false,
      proofTruth: false
    });
  } catch (error) {
    return {
      status: "failed",
      reason: "gate_meta_invalid",
      message: error instanceof Error ? error.message : String(error),
      proofEvidence: false
    };
  }

  try {
    await writeContainedJsonFileAtomic(runRoot, resultPath, built.packet);
    await writeContainedJsonFileAtomic(runRoot, metaPath, meta);
  } catch (error) {
    return {
      status: "failed",
      reason: "gate_write_failed",
      message: error instanceof Error ? error.message : String(error),
      proofEvidence: false
    };
  }
  return {
    status: "ok",
    built,
    resultPath,
    metaPath,
    proofEvidence: false,
    proofTruth: false
  };
}

export type LoadedGateRecord = {
  packet: GateResult;
  meta: GateRecordMeta;
  resultPath: string;
  metaPath: string;
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  openObligationIds: string[];
  proofEvidence: false;
};

export type LoadLatestGateRecordResult =
  | { status: "ok"; record: LoadedGateRecord }
  | { status: "missing"; reason: "gate_missing" }
  | {
      status: "failed";
      reason:
        | "gate_packet_missing"
        | "gate_packet_invalid"
        | "gate_meta_missing"
        | "gate_meta_invalid"
        | "gate_record_mismatch";
      message: string;
    };

function sameArray(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export async function loadStoredGateRecord(
  runRootInput: string,
  gateId: string
): Promise<LoadLatestGateRecordResult> {
  const runRoot = resolve(runRootInput);
  let id: string;
  try {
    id = requireCompactId(gateId, "gateId");
  } catch {
    return {
      status: "failed",
      reason: "gate_record_mismatch",
      message: "gate id is invalid"
    };
  }
  const resultPath = resolveContainedRecordPath(runRoot, "gate", `${id}.json`);
  const metaPath = resolveContainedRecordPath(runRoot, "gate", `${id}.meta.json`);
  const packetRead = await readContainedValidatedJsonFile(runRoot, resultPath, validateGateResult);
  const metaRead = await readContainedValidatedJsonFile(runRoot, metaPath, validateGateRecordMeta);
  if (packetRead.status === "missing") {
    return { status: "failed", reason: "gate_packet_missing", message: `gate packet is missing: ${id}` };
  }
  if (packetRead.status === "invalid") {
    return { status: "failed", reason: "gate_packet_invalid", message: `gate packet is invalid: ${id}` };
  }
  if (metaRead.status === "missing") {
    return { status: "failed", reason: "gate_meta_missing", message: `gate meta is missing: ${id}` };
  }
  if (metaRead.status === "invalid") {
    return { status: "failed", reason: "gate_meta_invalid", message: `gate meta is invalid: ${id}` };
  }
  const packet = packetRead.value;
  const meta = metaRead.value;
  if (
    meta.gateId !== id ||
    meta.resultPath !== join("gate", `${id}.json`).replaceAll("\\", "/") ||
    meta.status !== packet.status ||
    !sameArray(meta.openObligationIds, packet.openObligationIds) ||
    !sameArray([...meta.missingEvidenceIds, ...meta.failedEvidenceIds], packet.missingEvidenceIds)
  ) {
    return {
      status: "failed",
      reason: "gate_record_mismatch",
      message: `gate packet and meta are inconsistent: ${id}`
    };
  }
  return {
    status: "ok",
    record: {
      packet,
      meta,
      resultPath,
      metaPath,
      missingEvidenceIds: meta.missingEvidenceIds,
      failedEvidenceIds: meta.failedEvidenceIds,
      openObligationIds: meta.openObligationIds,
      proofEvidence: false
    }
  };
}

export type TrustedGateBinding =
  | {
      status: "ok";
      record: LoadedGateRecord;
      checkpoint: CheckpointRecord;
    }
  | { status: "failed"; reason: string; message: string };

/**
 * Shared trusted Gate validation for restoration, repair-result binding,
 * reconciliation, and durable projection. Does not invent a new Gate store.
 */
export async function validateTrustedGateBinding(input: {
  runRoot: string;
  runId: string;
  gateId: string;
  /** When set, Gate checkpoint must equal this id. */
  expectedCheckpointId?: string;
}): Promise<TrustedGateBinding> {
  const loaded = await loadStoredGateRecord(input.runRoot, input.gateId);
  if (loaded.status !== "ok") {
    return {
      status: "failed",
      reason: loaded.status === "missing" ? "gate_missing" : loaded.reason,
      message: loaded.status === "missing" ? "Gate is missing" : loaded.message
    };
  }
  const { record } = loaded;
  if (record.meta.proofEvidence !== false || record.meta.proofTruth !== false) {
    return {
      status: "failed",
      reason: "gate_proof_flag_invalid",
      message: "Gate proof flags must remain false"
    };
  }
  if (record.packet.runId !== input.runId) {
    return {
      status: "failed",
      reason: "gate_run_mismatch",
      message: "Gate belongs to another run"
    };
  }
  if (record.meta.status !== record.packet.status) {
    return {
      status: "failed",
      reason: "gate_record_mismatch",
      message: "Gate packet and metadata status fields disagree"
    };
  }
  if (
    input.expectedCheckpointId !== undefined &&
    record.packet.checkpointId !== input.expectedCheckpointId
  ) {
    return {
      status: "failed",
      reason: "gate_checkpoint_mismatch",
      message: "Gate checkpoint does not match the expected checkpoint"
    };
  }
  const checkpoint = await loadCheckpointRecord(
    input.runRoot,
    record.packet.checkpointId,
    input.runId
  );
  if (checkpoint.status !== "ok") {
    return {
      status: "failed",
      reason: "gate_checkpoint_missing",
      message: checkpoint.message
    };
  }
  const verification = await loadStoredVerificationResults(input.runRoot, input.runId, {
    pointerValidation: "metadata"
  });
  if (verification.status !== "ok") {
    return {
      status: "failed",
      reason: "gate_verification_unreadable",
      message: verification.message
    };
  }
  for (const recordId of record.meta.selectedVerificationRecordIds) {
    const found = verification.records.find((r) => r.meta.recordId === recordId);
    if (!found) {
      return {
        status: "failed",
        reason: "gate_verification_mismatch",
        message: "Gate references a missing verification record"
      };
    }
    if (found.meta.runId !== input.runId) {
      return {
        status: "failed",
        reason: "gate_verification_mismatch",
        message: "Gate verification record belongs to another run"
      };
    }
    if (found.meta.checkpointId !== record.packet.checkpointId) {
      return {
        status: "failed",
        reason: "gate_verification_mismatch",
        message: "Gate verification record is not bound to the Gate checkpoint"
      };
    }
    if (
      !revisionsEqual(
        found.meta.checkpointWorkspaceRevision,
        checkpoint.record.workspaceRevision
      )
    ) {
      return {
        status: "failed",
        reason: "gate_workspace_mismatch",
        message: "Gate verification workspace binding is inconsistent with the checkpoint"
      };
    }
    if (
      found.meta.stale ||
      !revisionsEqual(
        found.meta.postExecutionWorkspaceRevision,
        checkpoint.record.workspaceRevision
      )
    ) {
      return {
        status: "failed",
        reason: "gate_workspace_mismatch",
        message: "Gate verification does not remain current for the checkpoint workspace"
      };
    }
  }
  return { status: "ok", record, checkpoint: checkpoint.record };
}

/**
 * Select the latest Gate only after applying the same trusted binding used by
 * repair, reconciliation, restoration, and durable projection.
 */
export async function loadLatestTrustedGateBinding(input: {
  runRoot: string;
  runId: string;
}): Promise<
  | { status: "ok"; record: LoadedGateRecord; checkpoint: CheckpointRecord }
  | { status: "missing"; reason: "gate_missing" }
  | { status: "failed"; reason: string; message: string }
> {
  const latest = await loadLatestGateRecord(input.runRoot);
  if (latest.status !== "ok") return latest;
  return validateTrustedGateBinding({
    runRoot: input.runRoot,
    runId: input.runId,
    gateId: latest.record.meta.gateId
  });
}

export async function loadLatestGateRecord(
  runRootInput: string
): Promise<LoadLatestGateRecordResult> {
  const runRoot = resolve(runRootInput);
  const gateDir = resolveContainedRecordPath(runRoot, "gate");
  let entries;
  try {
    await assertPhysicalPathContained(runRoot, gateDir);
    entries = await readdir(gateDir, { withFileTypes: true });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: unknown }).code === "ENOENT"
    ) {
      return { status: "missing", reason: "gate_missing" };
    }
    return { status: "failed", reason: "gate_meta_invalid", message: "gate directory is unreadable" };
  }

  const gateIds = new Set<string>();
  for (const entry of entries) {
    if (!entry.isFile()) {
      return { status: "failed", reason: "gate_meta_invalid", message: "gate directory has an invalid layout" };
    }
    const name = entry.name;
    if (name.endsWith(".meta.json")) gateIds.add(name.slice(0, -".meta.json".length));
    else if (name.endsWith(".json")) gateIds.add(name.slice(0, -".json".length));
    else {
      return { status: "failed", reason: "gate_meta_invalid", message: "gate directory has an invalid layout" };
    }
  }
  if (gateIds.size === 0) return { status: "missing", reason: "gate_missing" };

  const candidates: LoadedGateRecord[] = [];
  for (const gateId of [...gateIds].sort()) {
    const resultPath = resolveContainedRecordPath(runRoot, "gate", `${gateId}.json`);
    const metaPath = resolveContainedRecordPath(runRoot, "gate", `${gateId}.meta.json`);
    const packetRead = await readContainedValidatedJsonFile(runRoot, resultPath, validateGateResult);
    const metaRead = await readContainedValidatedJsonFile(runRoot, metaPath, validateGateRecordMeta);
    if (packetRead.status === "missing") {
      return {
        status: "failed",
        reason: "gate_packet_missing",
        message: `gate packet is missing: ${gateId}`
      };
    }
    if (packetRead.status === "invalid") {
      return {
        status: "failed",
        reason: "gate_packet_invalid",
        message: `gate packet is invalid: ${gateId}`
      };
    }
    if (metaRead.status === "missing") {
      return {
        status: "failed",
        reason: "gate_meta_missing",
        message: `gate meta is missing: ${gateId}`
      };
    }
    if (metaRead.status === "invalid") {
      return {
        status: "failed",
        reason: "gate_meta_invalid",
        message: `gate meta is invalid: ${gateId}`
      };
    }
    const packet = packetRead.value;
    const meta = metaRead.value;
    if (
      meta.gateId !== gateId ||
      meta.resultPath !== join("gate", `${gateId}.json`).replaceAll("\\", "/") ||
      meta.status !== packet.status ||
      !sameArray(meta.openObligationIds, packet.openObligationIds) ||
      !sameArray(
        [...meta.missingEvidenceIds, ...meta.failedEvidenceIds],
        packet.missingEvidenceIds
      )
    ) {
      return {
        status: "failed",
        reason: "gate_record_mismatch",
        message: `gate packet and meta are inconsistent: ${gateId}`
      };
    }
    candidates.push({
      packet,
      meta,
      resultPath,
      metaPath,
      missingEvidenceIds: meta.missingEvidenceIds,
      failedEvidenceIds: meta.failedEvidenceIds,
      openObligationIds: meta.openObligationIds,
      proofEvidence: false
    });
  }
  candidates.sort((a, b) =>
    compareCreatedAtAndId(
      { createdAt: a.meta.createdAt, id: a.meta.gateId },
      { createdAt: b.meta.createdAt, id: b.meta.gateId }
    )
  );
  return { status: "ok", record: candidates[candidates.length - 1]! };
}
