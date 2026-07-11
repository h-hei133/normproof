import { readdir } from "node:fs/promises";
import { basename, join } from "node:path";
import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireBoolean,
  requireCompactId,
  requireEnum,
  requireFalse,
  requireIsoTimestamp,
  requireObj,
  requireStringArray,
  requireWorkspaceRevision,
  type WorkspaceRevision
} from "../../contracts/v2/common.js";
import { loadBoundDeliveryRecords } from "../agent-delivery/delivery-store.js";
import { buildAndStoreGateResult } from "../agent-gate/gate-store.js";
import { loadStoredRepairRecord } from "../agent-repair/repair-store.js";
import { createStoredCheckpoint } from "../checkpoint/checkpoint-store.js";
import type { PathPolicy } from "../checkpoint/workspace-observation.js";
import { revisionsEqual } from "../checkpoint/workspace-revision.js";
import { readContainedValidatedJsonFile, writeContainedJsonFileExclusive } from "../run-records/json-files.js";
import { compareCreatedAtAndId } from "../run-records/record-order.js";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";
import { runAndStoreVerification, type VerificationAllowlist } from "../verification/index.js";
import { loadStoredRepairResultRecord, type LoadedRepairResultRecord } from "./repair-result-store.js";

const RECONCILIATION_STATUSES = ["accepted_for_next_decision", "needs_repair", "blocked", "failed"] as const;
const RECONCILIATION_KEYS = new Set([
  "reconciliationId", "resultRecordId", "sourceDeliveryId", "repairPacketId", "targetCheckpointId", "postRepairCheckpointId", "targetWorkspaceRevision", "postRepairWorkspaceRevision", "workspaceChanged", "claimedInstructionKinds", "verificationRecordIds", "resultingGateId", "resultingGateStatus", "status", "createdAt", "proofEvidence", "proofTruth", "finalizationAllowed"
]);

export type RepairReconciliationRecord = {
  reconciliationId: string;
  resultRecordId: string;
  sourceDeliveryId: string;
  repairPacketId: string;
  targetCheckpointId: string;
  postRepairCheckpointId: string;
  targetWorkspaceRevision: WorkspaceRevision;
  postRepairWorkspaceRevision: WorkspaceRevision;
  workspaceChanged: boolean;
  claimedInstructionKinds: string[];
  verificationRecordIds: string[];
  resultingGateId: string;
  resultingGateStatus: string;
  status: (typeof RECONCILIATION_STATUSES)[number];
  createdAt: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export function validateRepairReconciliationRecord(data: unknown): RepairReconciliationRecord {
  rejectRawAndSecretCarriers(data, "RepairReconciliationRecord");
  const obj = requireObj(data, "RepairReconciliationRecord");
  rejectUnknown(obj, RECONCILIATION_KEYS, "RepairReconciliationRecord");
  return {
    reconciliationId: requireCompactId(obj.reconciliationId, "RepairReconciliationRecord.reconciliationId"),
    resultRecordId: requireCompactId(obj.resultRecordId, "RepairReconciliationRecord.resultRecordId"),
    sourceDeliveryId: requireCompactId(obj.sourceDeliveryId, "RepairReconciliationRecord.sourceDeliveryId"),
    repairPacketId: requireCompactId(obj.repairPacketId, "RepairReconciliationRecord.repairPacketId"),
    targetCheckpointId: requireCompactId(obj.targetCheckpointId, "RepairReconciliationRecord.targetCheckpointId"),
    postRepairCheckpointId: requireCompactId(obj.postRepairCheckpointId, "RepairReconciliationRecord.postRepairCheckpointId"),
    targetWorkspaceRevision: requireWorkspaceRevision(obj.targetWorkspaceRevision, "RepairReconciliationRecord.targetWorkspaceRevision"),
    postRepairWorkspaceRevision: requireWorkspaceRevision(obj.postRepairWorkspaceRevision, "RepairReconciliationRecord.postRepairWorkspaceRevision"),
    workspaceChanged: requireBoolean(obj.workspaceChanged, "RepairReconciliationRecord.workspaceChanged"),
    claimedInstructionKinds: requireStringArray(obj.claimedInstructionKinds, "RepairReconciliationRecord.claimedInstructionKinds"),
    verificationRecordIds: requireStringArray(obj.verificationRecordIds, "RepairReconciliationRecord.verificationRecordIds"),
    resultingGateId: requireCompactId(obj.resultingGateId, "RepairReconciliationRecord.resultingGateId"),
    resultingGateStatus: requireEnum(obj.resultingGateStatus, ["continue_allowed", "repair_required", "blocked", "failed"] as const, "RepairReconciliationRecord.resultingGateStatus"),
    status: requireEnum(obj.status, RECONCILIATION_STATUSES, "RepairReconciliationRecord.status"),
    createdAt: requireIsoTimestamp(obj.createdAt, "RepairReconciliationRecord.createdAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "RepairReconciliationRecord.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "RepairReconciliationRecord.proofTruth"),
    finalizationAllowed: requireFalse(obj.finalizationAllowed, "RepairReconciliationRecord.finalizationAllowed")
  };
}

function reconciliationPath(runRoot: string, resultRecordId: string): string {
  return resolveContainedRecordPath(runRoot, "reconciliation", `${resultRecordId}.json`);
}

export async function loadRepairReconciliation(input: { runRoot: string; resultRecordId: string }): Promise<{ status: "ok"; record: RepairReconciliationRecord; path: string } | { status: "missing" } | { status: "failed"; reason: string; message: string }> {
  let path: string;
  try { path = reconciliationPath(input.runRoot, input.resultRecordId); } catch { return { status: "failed", reason: "reconciliation_id_invalid", message: "repair result record id is invalid" }; }
  const read = await readContainedValidatedJsonFile(input.runRoot, path, validateRepairReconciliationRecord);
  if (read.status === "missing") return { status: "missing" };
  if (read.status !== "ok" || read.value.resultRecordId !== input.resultRecordId) return { status: "failed", reason: "reconciliation_record_invalid", message: "reconciliation record is invalid" };
  return { status: "ok", record: read.value, path };
}

export type ReconcileRepairResult =
  | { status: "ok"; record: RepairReconciliationRecord; path: string; reused: boolean; proofEvidence: false; proofTruth: false; finalizationAllowed: false }
  | { status: "blocked" | "failed"; reason: string; message: string; proofEvidence: false };

export async function reconcileRepairResult(input: {
  runRoot: string;
  workspaceRoot: string;
  runId: string;
  resultRecordId: string;
  taskManifestHash: string;
  pathPolicy?: PathPolicy;
  allowlist: VerificationAllowlist;
  requiredEvidenceIds: string[];
}): Promise<ReconcileRepairResult> {
  const existing = await loadRepairReconciliation({ runRoot: input.runRoot, resultRecordId: input.resultRecordId });
  if (existing.status === "ok") return { status: "ok", record: existing.record, path: existing.path, reused: true, proofEvidence: false, proofTruth: false, finalizationAllowed: false };
  if (existing.status === "failed") return { status: "failed", reason: existing.reason, message: existing.message, proofEvidence: false };
  const intake = await loadStoredRepairResultRecord({ runRoot: input.runRoot, resultRecordId: input.resultRecordId });
  if (intake.status !== "ok") return { status: "blocked", reason: "repair_result_missing", message: "accepted repair result is missing or invalid", proofEvidence: false };
  const resultRecord: LoadedRepairResultRecord = intake.record;
  if (resultRecord.meta.runId !== input.runId) return { status: "blocked", reason: "repair_result_run_mismatch", message: "repair result belongs to another run", proofEvidence: false };
  const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.runId);
  if (deliveries.status !== "ok") return { status: "blocked", reason: deliveries.reason, message: deliveries.message, proofEvidence: false };
  const delivery = deliveries.records.find((record) => record.attempt.deliveryId === resultRecord.meta.sourceDeliveryId);
  if (!delivery || delivery.outcome !== "sent" || delivery.attempt.packetType !== "repair" || delivery.attempt.packetId !== resultRecord.meta.repairPacketId || delivery.attempt.packetHash !== resultRecord.meta.repairPacketHash) {
    return { status: "blocked", reason: "repair_source_stale", message: "repair result source delivery is no longer a canonical sent repair", proofEvidence: false };
  }
  const repair = await loadStoredRepairRecord(input.runRoot, resultRecord.meta.repairPacketId);
  if (repair.status !== "ok" || repair.record.packet.targetCheckpointId !== resultRecord.meta.targetCheckpointId) return { status: "blocked", reason: "repair_source_stale", message: "repair source packet is missing or inconsistent", proofEvidence: false };
  const requiredIds = [...new Set([...input.requiredEvidenceIds, ...repair.record.packet.requiredEvidenceIds])].sort();
  if (requiredIds.some((id) => !input.allowlist.commands.some((command) => command.commandId === id))) {
    return {
      status: "blocked",
      reason: "verification_mapping_missing",
      message: "required repair verification is not allowlisted",
      proofEvidence: false
    };
  }
  const checkpoint = await createStoredCheckpoint({
    runId: input.runId,
    workspaceRoot: input.workspaceRoot,
    runRoot: input.runRoot,
    taskManifestHash: input.taskManifestHash,
    pathPolicy: input.pathPolicy,
    kind: "repair"
  });
  if (checkpoint.status !== "ok") {
    return { status: "failed", reason: checkpoint.reason, message: checkpoint.message, proofEvidence: false };
  }

  const writeTerminalRecord = async (inputRecord: {
    status: RepairReconciliationRecord["status"];
    verificationRecordIds: string[];
    resultingGateId: string;
    resultingGateStatus: RepairReconciliationRecord["resultingGateStatus"];
  }): Promise<ReconcileRepairResult> => {
    const record = validateRepairReconciliationRecord({
      reconciliationId: `reconciliation_${input.resultRecordId}`,
      resultRecordId: input.resultRecordId,
      sourceDeliveryId: resultRecord.meta.sourceDeliveryId,
      repairPacketId: resultRecord.meta.repairPacketId,
      targetCheckpointId: resultRecord.meta.targetCheckpointId,
      postRepairCheckpointId: checkpoint.record.checkpointId,
      targetWorkspaceRevision: repair.record.packet.targetWorkspaceRevision,
      postRepairWorkspaceRevision: checkpoint.record.workspaceRevision,
      workspaceChanged: !revisionsEqual(
        repair.record.packet.targetWorkspaceRevision,
        checkpoint.record.workspaceRevision
      ),
      claimedInstructionKinds: resultRecord.result.completedInstructionKinds,
      verificationRecordIds: inputRecord.verificationRecordIds,
      resultingGateId: inputRecord.resultingGateId,
      resultingGateStatus: inputRecord.resultingGateStatus,
      status: inputRecord.status,
      createdAt: new Date().toISOString(),
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    });
    let path: string;
    try {
      path = reconciliationPath(input.runRoot, input.resultRecordId);
      await writeContainedJsonFileExclusive(input.runRoot, path, record);
    } catch (error) {
      return {
        status: "failed",
        reason: "reconciliation_write_failed",
        message: String(error),
        proofEvidence: false
      };
    }
    return {
      status: "ok",
      record,
      path,
      reused: false,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    };
  };

  const verificationRecordIds: string[] = [];
  for (const commandId of requiredIds) {
    const verification = await runAndStoreVerification({
      runId: input.runId,
      workspaceRoot: input.workspaceRoot,
      runRoot: input.runRoot,
      commandId,
      allowlist: input.allowlist,
      taskManifestHash: input.taskManifestHash,
      pathPolicy: input.pathPolicy,
      checkpointId: checkpoint.record.checkpointId
    });
    if (verification.status !== "ok") {
      // Persist a terminal failed reconciliation so retry is idempotent and partial state is closed.
      return writeTerminalRecord({
        status: "failed",
        verificationRecordIds,
        resultingGateId: "gate_reconciliation_failed",
        resultingGateStatus: "failed"
      });
    }
    verificationRecordIds.push(verification.capture.meta.recordId);
  }
  const gate = await buildAndStoreGateResult({
    runId: input.runId,
    checkpointId: checkpoint.record.checkpointId,
    requiredEvidenceIds: requiredIds,
    runRoot: input.runRoot,
    workspaceRoot: input.workspaceRoot
  });
  if (gate.status !== "ok") {
    return writeTerminalRecord({
      status: "failed",
      verificationRecordIds,
      resultingGateId: "gate_reconciliation_failed",
      resultingGateStatus: "failed"
    });
  }
  const status =
    gate.built.status === "continue_allowed"
      ? "accepted_for_next_decision"
      : gate.built.status === "repair_required"
        ? "needs_repair"
        : gate.built.status === "blocked"
          ? "blocked"
          : "failed";
  const resultingGateId = basename(gate.resultPath, ".json");
  return writeTerminalRecord({
    status,
    verificationRecordIds,
    resultingGateId,
    resultingGateStatus: gate.built.status
  });
}
