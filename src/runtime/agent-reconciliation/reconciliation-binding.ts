import { readdir } from "node:fs/promises";
import { loadCheckpointRecord } from "../checkpoint/checkpoint-store.js";
import { revisionsEqual } from "../checkpoint/workspace-revision.js";
import { validateTrustedGateBinding } from "../agent-gate/gate-store.js";
import { loadStoredVerificationResults } from "../verification/verification-store.js";
import {
  readContainedValidatedJsonFile
} from "../run-records/json-files.js";
import { compareCreatedAtAndId } from "../run-records/record-order.js";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";
import { loadBoundRepairResultRecord } from "./repair-result-store.js";
import { validateStoredRepairRoundIdentity } from "./reconciliation-attempt.js";
import { repairDispatchEqual } from "./dispatch.js";
import {
  reconciliationRecordPath,
  validateRepairReconciliationRecord,
  type RepairReconciliationRecord
} from "./reconciliation-record.js";

export type BoundReconciliationRecord = {
  record: RepairReconciliationRecord;
  path: string;
};

export type LoadBoundReconciliationResult =
  | { status: "ok"; records: BoundReconciliationRecord[] }
  | { status: "failed"; reason: string; message: string };

/**
 * Validate one reconciliation record against canonical process records.
 * Schema-only validity is not sufficient for reuse or restoration.
 */
export async function bindReconciliationRecord(input: {
  runRoot: string;
  runId: string;
  record: RepairReconciliationRecord;
  path: string;
}): Promise<{ status: "ok"; bound: BoundReconciliationRecord } | { status: "failed"; reason: string; message: string }> {
  const { runRoot, runId } = input;
  let record = input.record;
  if (record.proofEvidence !== false || record.proofTruth !== false || record.finalizationAllowed !== false) {
    return { status: "failed", reason: "reconciliation_proof_flag_invalid", message: "reconciliation proof flags must remain false" };
  }

  // Full-bound repair result is required for trusted reconciliation binding/reuse.
  const intake = await loadBoundRepairResultRecord({
    runRoot,
    runId,
    resultRecordId: record.resultRecordId
  });
  if (intake.status === "missing") {
    return {
      status: "failed",
      reason: "reconciliation_result_missing",
      message: "reconciliation is not bound to an accepted repair result"
    };
  }
  if (intake.status !== "ok") {
    return {
      status: "failed",
      reason: intake.reason,
      message: intake.message
    };
  }
  if (
    !repairDispatchEqual(intake.record.meta.sourceDispatch, record.sourceDispatch) ||
    intake.record.meta.sourceDeliveryId !== record.sourceDeliveryId ||
    intake.record.meta.repairPacketId !== record.repairPacketId ||
    intake.record.meta.targetCheckpointId !== record.targetCheckpointId
  ) {
    return {
      status: "failed",
      reason: "reconciliation_result_mismatch",
      message: "reconciliation source identities do not match the accepted repair result"
    };
  }

  // Terminal early-failure records only need full-bound result identity + proof flags.
  if (
    (record.status === "blocked" || record.status === "failed") &&
    record.failureStage === "source_validation"
  ) {
    if (record.resultingGateId !== null || record.postRepairCheckpointId !== null) {
      return {
        status: "failed",
        reason: "reconciliation_record_mismatch",
        message: "source-validation failure must not claim checkpoint or gate identities"
      };
    }
    return { status: "ok", bound: { record, path: input.path } };
  }

  const repair = intake.bound.repair;
  if (
    repair.packet.targetCheckpointId !== record.targetCheckpointId ||
    !revisionsEqual(repair.packet.targetWorkspaceRevision, record.targetWorkspaceRevision)
  ) {
    return {
      status: "failed",
      reason: "reconciliation_repair_mismatch",
      message: "reconciliation target checkpoint or revision does not match the repair packet"
    };
  }

  // Round identity already validated by full-bound repair result.
  const derivedRound = intake.bound.repairRoundId;
  if (record.repairRoundId !== null) {
    const identity = validateStoredRepairRoundIdentity({
      repairRoundId: record.repairRoundId,
      runId,
      sourceGateId: intake.bound.sourceGateId,
      repairPacketId: record.repairPacketId,
      ...(record.sourceDeliveryId === null
        ? {}
        : { sourceDeliveryId: record.sourceDeliveryId })
    });
    if (identity.status !== "ok") return identity;
  }
  if (record.repairRoundId === null) {
    record = { ...record, repairRoundId: derivedRound };
  }

  const targetCheckpoint = await loadCheckpointRecord(runRoot, record.targetCheckpointId, runId);
  if (targetCheckpoint.status !== "ok") {
    return {
      status: "failed",
      reason: "reconciliation_target_checkpoint_missing",
      message: targetCheckpoint.message
    };
  }

  if (record.postRepairCheckpointId !== null) {
    const post = await loadCheckpointRecord(runRoot, record.postRepairCheckpointId, runId);
    if (post.status !== "ok") {
      return {
        status: "failed",
        reason: "reconciliation_post_checkpoint_missing",
        message: post.message
      };
    }
    if (
      record.postRepairWorkspaceRevision === null ||
      !revisionsEqual(post.record.workspaceRevision, record.postRepairWorkspaceRevision)
    ) {
      return {
        status: "failed",
        reason: "reconciliation_revision_mismatch",
        message: "post-repair workspace revision does not match the checkpoint"
      };
    }
  } else if (record.postRepairWorkspaceRevision !== null) {
    return {
      status: "failed",
      reason: "reconciliation_revision_mismatch",
      message: "post-repair revision is set without a post-repair checkpoint"
    };
  }

  if (record.verificationRecordIds.length > 0) {
    if (record.postRepairCheckpointId === null) {
      return {
        status: "failed",
        reason: "reconciliation_verification_mismatch",
        message: "verification records require a post-repair checkpoint"
      };
    }
    const verification = await loadStoredVerificationResults(runRoot, runId, {
      pointerValidation: "metadata"
    });
    if (verification.status !== "ok") {
      return { status: "failed", reason: verification.reason, message: verification.message };
    }
    for (const recordId of record.verificationRecordIds) {
      const found = verification.records.find((r) => r.meta.recordId === recordId);
      if (!found || found.meta.checkpointId !== record.postRepairCheckpointId) {
        return {
          status: "failed",
          reason: "reconciliation_verification_mismatch",
          message: "verification record is missing or not bound to the post-repair checkpoint"
        };
      }
    }
  }

  if (record.resultingGateId !== null) {
    const gate = await validateTrustedGateBinding({
      runRoot,
      runId,
      gateId: record.resultingGateId,
      expectedCheckpointId: record.postRepairCheckpointId ?? undefined
    });
    if (gate.status !== "ok") {
      return {
        status: "failed",
        reason: "reconciliation_gate_missing",
        message: gate.message
      };
    }
    if (gate.record.packet.status !== record.resultingGateStatus) {
      return {
        status: "failed",
        reason: "reconciliation_gate_mismatch",
        message: "resulting gate does not match the reconciliation binding"
      };
    }
  } else if (record.resultingGateStatus !== null) {
    return {
      status: "failed",
      reason: "reconciliation_gate_mismatch",
      message: "gate status is set without a gate identity"
    };
  }

  return { status: "ok", bound: { record, path: input.path } };
}

export async function loadBoundReconciliationRecords(
  runRoot: string,
  runId: string
): Promise<LoadBoundReconciliationResult> {
  const directory = resolveContainedRecordPath(runRoot, "reconciliation");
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
      reason: "reconciliation_store_invalid",
      message: "reconciliation directory is unreadable"
    };
  }
  // Canonical reconciliations are files; attempts live under reconciliation/attempts/.
  const invalidLayout = entries.some(
    (entry) =>
      !(entry.isFile() && entry.name.endsWith(".json")) &&
      !(entry.isDirectory() && entry.name === "attempts")
  );
  if (invalidLayout) {
    return {
      status: "failed",
      reason: "reconciliation_store_invalid",
      message: "reconciliation directory layout is invalid"
    };
  }

  const records: BoundReconciliationRecord[] = [];
  for (const entry of entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .sort((a, b) => a.name.localeCompare(b.name))) {
    const resultRecordId = entry.name.slice(0, -".json".length);
    let path: string;
    try {
      path = reconciliationRecordPath(runRoot, resultRecordId);
    } catch {
      return {
        status: "failed",
        reason: "reconciliation_id_invalid",
        message: "reconciliation path is invalid"
      };
    }
    const read = await readContainedValidatedJsonFile(
      runRoot,
      path,
      validateRepairReconciliationRecord
    );
    if (read.status !== "ok") {
      return {
        status: "failed",
        reason: "reconciliation_record_invalid",
        message: "reconciliation record is missing or invalid"
      };
    }
    if (read.value.resultRecordId !== resultRecordId) {
      return {
        status: "failed",
        reason: "reconciliation_record_mismatch",
        message: "reconciliation path does not match result identity"
      };
    }
    const bound = await bindReconciliationRecord({
      runRoot,
      runId,
      record: read.value,
      path
    });
    if (bound.status !== "ok") {
      return { status: "failed", reason: bound.reason, message: bound.message };
    }
    records.push(bound.bound);
  }

  records.sort((a, b) =>
    compareCreatedAtAndId(
      { createdAt: a.record.createdAt, id: a.record.reconciliationId },
      { createdAt: b.record.createdAt, id: b.record.reconciliationId }
    )
  );
  return { status: "ok", records };
}

export async function loadBoundReconciliationForResult(input: {
  runRoot: string;
  runId: string;
  resultRecordId: string;
}): Promise<
  | { status: "ok"; bound: BoundReconciliationRecord }
  | { status: "missing" }
  | { status: "failed"; reason: string; message: string }
> {
  let path: string;
  try {
    path = reconciliationRecordPath(input.runRoot, input.resultRecordId);
  } catch {
    return { status: "failed", reason: "reconciliation_id_invalid", message: "repair result record id is invalid" };
  }
  const read = await readContainedValidatedJsonFile(
    input.runRoot,
    path,
    validateRepairReconciliationRecord
  );
  if (read.status === "missing") return { status: "missing" };
  if (read.status !== "ok") {
    return {
      status: "failed",
      reason: "reconciliation_record_invalid",
      message: "reconciliation record is invalid"
    };
  }
  return bindReconciliationRecord({
    runRoot: input.runRoot,
    runId: input.runId,
    record: read.value,
    path
  });
}
