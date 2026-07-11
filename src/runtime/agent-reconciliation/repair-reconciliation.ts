import { basename } from "node:path";
import { loadBoundDeliveryRecords } from "../agent-delivery/delivery-store.js";
import { buildAndStoreGateResult, loadLatestGateRecord } from "../agent-gate/gate-store.js";
import { loadStoredRepairRecord } from "../agent-repair/repair-store.js";
import { createStoredCheckpoint } from "../checkpoint/checkpoint-store.js";
import type { PathPolicy } from "../checkpoint/workspace-observation.js";
import { revisionsEqual } from "../checkpoint/workspace-revision.js";
import { writeContainedJsonFileExclusive } from "../run-records/json-files.js";
import { runAndStoreVerification, type VerificationAllowlist } from "../verification/index.js";
import { loadStoredRepairResultRecord, type LoadedRepairResultRecord } from "./repair-result-store.js";
import {
  loadBoundReconciliationForResult,
  loadBoundReconciliationRecords,
  type BoundReconciliationRecord
} from "./reconciliation-binding.js";
import {
  reconciliationRecordPath,
  validateRepairReconciliationRecord,
  type RepairReconciliationRecord,
  type RepairReconciliationStatus
} from "./reconciliation-record.js";
import { buildRepairVerificationPlan } from "./verification-plan.js";

export type { RepairReconciliationRecord, RepairReconciliationStatus } from "./reconciliation-record.js";
export { validateRepairReconciliationRecord } from "./reconciliation-record.js";
export {
  bindReconciliationRecord,
  loadBoundReconciliationForResult,
  loadBoundReconciliationRecords
} from "./reconciliation-binding.js";

export type ReconcileRepairResult =
  | {
      status: "ok";
      record: RepairReconciliationRecord;
      path: string;
      reused: boolean;
      proofEvidence: false;
      proofTruth: false;
      finalizationAllowed: false;
    }
  | { status: "blocked" | "failed"; reason: string; message: string; proofEvidence: false };

/** @deprecated Prefer loadBoundReconciliationForResult — schema-only load is not sufficient for reuse. */
export async function loadRepairReconciliation(input: {
  runRoot: string;
  resultRecordId: string;
  runId?: string;
}): Promise<
  | { status: "ok"; record: RepairReconciliationRecord; path: string }
  | { status: "missing" }
  | { status: "failed"; reason: string; message: string }
> {
  if (input.runId === undefined) {
    // Without runId, only schema load for migration callers; prefer bound loader.
    const path = reconciliationRecordPath(input.runRoot, input.resultRecordId);
    const { readContainedValidatedJsonFile } = await import("../run-records/json-files.js");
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
    return { status: "ok", record: read.value, path };
  }
  const bound = await loadBoundReconciliationForResult({
    runRoot: input.runRoot,
    runId: input.runId,
    resultRecordId: input.resultRecordId
  });
  if (bound.status === "ok") return { status: "ok", record: bound.bound.record, path: bound.bound.path };
  return bound;
}

async function persistReconciliation(
  runRoot: string,
  record: RepairReconciliationRecord
): Promise<ReconcileRepairResult> {
  let path: string;
  try {
    path = reconciliationRecordPath(runRoot, record.resultRecordId);
    await writeContainedJsonFileExclusive(runRoot, path, record);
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
}

function baseRecord(input: {
  resultRecord: LoadedRepairResultRecord;
  targetWorkspaceRevision: RepairReconciliationRecord["targetWorkspaceRevision"];
  claimedInstructionKinds: string[];
  planHash: string;
  selectedCommandIds: string[];
  unmappedRequirementIds: string[];
}): Omit<
  RepairReconciliationRecord,
  | "postRepairCheckpointId"
  | "postRepairWorkspaceRevision"
  | "workspaceChanged"
  | "verificationRecordIds"
  | "resultingGateId"
  | "resultingGateStatus"
  | "status"
  | "failureStage"
  | "failureReason"
  | "affectedCommandId"
  | "uncertaintyState"
  | "createdAt"
> {
  return {
    reconciliationId: `reconciliation_${input.resultRecord.meta.resultRecordId}`,
    resultRecordId: input.resultRecord.meta.resultRecordId,
    sourceDeliveryId: input.resultRecord.meta.sourceDeliveryId,
    repairPacketId: input.resultRecord.meta.repairPacketId,
    targetCheckpointId: input.resultRecord.meta.targetCheckpointId,
    targetWorkspaceRevision: input.targetWorkspaceRevision,
    claimedInstructionKinds: input.claimedInstructionKinds,
    verificationPlanHash: input.planHash,
    selectedCommandIds: input.selectedCommandIds,
    unmappedRequirementIds: input.unmappedRequirementIds,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}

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
  // Idempotent reuse only after full canonical binding validation.
  const existing = await loadBoundReconciliationForResult({
    runRoot: input.runRoot,
    runId: input.runId,
    resultRecordId: input.resultRecordId
  });
  if (existing.status === "ok") {
    return {
      status: "ok",
      record: existing.bound.record,
      path: existing.bound.path,
      reused: true,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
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

  const intake = await loadStoredRepairResultRecord({
    runRoot: input.runRoot,
    resultRecordId: input.resultRecordId
  });
  if (intake.status !== "ok") {
    return {
      status: "blocked",
      reason: "repair_result_missing",
      message: "accepted repair result is missing or invalid",
      proofEvidence: false
    };
  }
  const resultRecord = intake.record;
  if (resultRecord.meta.runId !== input.runId) {
    return {
      status: "blocked",
      reason: "repair_result_run_mismatch",
      message: "repair result belongs to another run",
      proofEvidence: false
    };
  }

  const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.runId);
  if (deliveries.status !== "ok") {
    return {
      status: "blocked",
      reason: deliveries.reason,
      message: deliveries.message,
      proofEvidence: false
    };
  }
  const delivery = deliveries.records.find(
    (record) => record.attempt.deliveryId === resultRecord.meta.sourceDeliveryId
  );
  if (
    !delivery ||
    delivery.outcome !== "sent" ||
    delivery.attempt.packetType !== "repair" ||
    delivery.attempt.packetId !== resultRecord.meta.repairPacketId ||
    delivery.attempt.packetHash !== resultRecord.meta.repairPacketHash
  ) {
    const blocked = validateRepairReconciliationRecord({
      ...baseRecord({
        resultRecord,
        targetWorkspaceRevision: {
          headSha: "0".repeat(7),
          dirtyDiffHash: "0".repeat(64)
        },
        claimedInstructionKinds: resultRecord.result.completedInstructionKinds,
        planHash: "0".repeat(64),
        selectedCommandIds: [],
        unmappedRequirementIds: []
      }),
      // Use zeros only when we cannot load the packet; prefer real target revision when possible.
      postRepairCheckpointId: null,
      postRepairWorkspaceRevision: null,
      workspaceChanged: false,
      verificationRecordIds: [],
      resultingGateId: null,
      resultingGateStatus: null,
      status: "blocked",
      failureStage: "source_validation",
      failureReason: "repair_source_stale",
      affectedCommandId: null,
      uncertaintyState: "source_binding_unconfirmed",
      createdAt: new Date().toISOString()
    });
    // Prefer real target revision from repair packet if loadable.
    const repairAttempt = await loadStoredRepairRecord(input.runRoot, resultRecord.meta.repairPacketId);
    const durable =
      repairAttempt.status === "ok"
        ? validateRepairReconciliationRecord({
            ...blocked,
            targetWorkspaceRevision: repairAttempt.record.packet.targetWorkspaceRevision
          })
        : blocked;
    return persistReconciliation(input.runRoot, durable);
  }

  const repair = await loadStoredRepairRecord(input.runRoot, resultRecord.meta.repairPacketId);
  if (
    repair.status !== "ok" ||
    repair.record.packet.targetCheckpointId !== resultRecord.meta.targetCheckpointId
  ) {
    const durable = validateRepairReconciliationRecord({
      ...baseRecord({
        resultRecord,
        targetWorkspaceRevision:
          repair.status === "ok"
            ? repair.record.packet.targetWorkspaceRevision
            : { headSha: "0".repeat(7), dirtyDiffHash: "0".repeat(64) },
        claimedInstructionKinds: resultRecord.result.completedInstructionKinds,
        planHash: "0".repeat(64),
        selectedCommandIds: [],
        unmappedRequirementIds: []
      }),
      postRepairCheckpointId: null,
      postRepairWorkspaceRevision: null,
      workspaceChanged: false,
      verificationRecordIds: [],
      resultingGateId: null,
      resultingGateStatus: null,
      status: "blocked",
      failureStage: "source_validation",
      failureReason: "repair_source_stale",
      affectedCommandId: null,
      uncertaintyState: "source_packet_unconfirmed",
      createdAt: new Date().toISOString()
    });
    return persistReconciliation(input.runRoot, durable);
  }

  const sourceGate = await loadLatestGateRecord(input.runRoot);
  const sourceGateCheckpointId =
    sourceGate.status === "ok" ? sourceGate.record.packet.checkpointId : null;
  const requirementIds = [
    ...new Set([
      ...input.requiredEvidenceIds,
      ...repair.record.packet.requiredEvidenceIds,
      ...(sourceGate.status === "ok" ? sourceGate.record.packet.missingEvidenceIds : [])
    ])
  ];
  const instructionTargets = repair.record.packet.instructions
    .map((instruction) => instruction.target)
    .filter((target): target is string => typeof target === "string" && target.length > 0);

  const plan = buildRepairVerificationPlan({
    requirementIds,
    allowlist: input.allowlist,
    repairPacketId: repair.record.packet.repairPacketId,
    sourceDeliveryId: resultRecord.meta.sourceDeliveryId,
    targetCheckpointId: resultRecord.meta.targetCheckpointId,
    sourceGateCheckpointId,
    instructionTargets
  });

  const sharedBase = baseRecord({
    resultRecord,
    targetWorkspaceRevision: repair.record.packet.targetWorkspaceRevision,
    claimedInstructionKinds: resultRecord.result.completedInstructionKinds,
    planHash: plan.planHash,
    selectedCommandIds: plan.selectedCommandIds,
    unmappedRequirementIds: plan.unmappedRequirementIds
  });

  if (plan.unmappedRequirementIds.length > 0 || plan.selectedCommandIds.length === 0) {
    const durable = validateRepairReconciliationRecord({
      ...sharedBase,
      postRepairCheckpointId: null,
      postRepairWorkspaceRevision: null,
      workspaceChanged: false,
      verificationRecordIds: [],
      resultingGateId: null,
      resultingGateStatus: null,
      status: "blocked",
      failureStage: "verification_plan",
      failureReason: "verification_mapping_missing",
      affectedCommandId: plan.unmappedRequirementIds[0] ?? null,
      uncertaintyState: "verification_commands_unmapped",
      createdAt: new Date().toISOString()
    });
    return persistReconciliation(input.runRoot, durable);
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
    const durable = validateRepairReconciliationRecord({
      ...sharedBase,
      postRepairCheckpointId: null,
      postRepairWorkspaceRevision: null,
      workspaceChanged: false,
      verificationRecordIds: [],
      resultingGateId: null,
      resultingGateStatus: null,
      status: "failed",
      failureStage: "checkpoint",
      failureReason: checkpoint.reason,
      affectedCommandId: null,
      uncertaintyState: "checkpoint_not_created",
      createdAt: new Date().toISOString()
    });
    return persistReconciliation(input.runRoot, durable);
  }

  const workspaceChanged = !revisionsEqual(
    repair.record.packet.targetWorkspaceRevision,
    checkpoint.record.workspaceRevision
  );
  const verificationRecordIds: string[] = [];
  for (const commandId of plan.selectedCommandIds) {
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
      const durable = validateRepairReconciliationRecord({
        ...sharedBase,
        postRepairCheckpointId: checkpoint.record.checkpointId,
        postRepairWorkspaceRevision: checkpoint.record.workspaceRevision,
        workspaceChanged,
        verificationRecordIds,
        resultingGateId: null,
        resultingGateStatus: null,
        status: "failed",
        failureStage: "verification",
        failureReason: verification.reason,
        affectedCommandId: commandId,
        uncertaintyState: "verification_execution_failed",
        createdAt: new Date().toISOString()
      });
      return persistReconciliation(input.runRoot, durable);
    }
    verificationRecordIds.push(verification.capture.meta.recordId);
  }

  const gate = await buildAndStoreGateResult({
    runId: input.runId,
    checkpointId: checkpoint.record.checkpointId,
    requiredEvidenceIds: plan.selectedCommandIds,
    runRoot: input.runRoot,
    workspaceRoot: input.workspaceRoot
  });
  if (gate.status !== "ok") {
    const durable = validateRepairReconciliationRecord({
      ...sharedBase,
      postRepairCheckpointId: checkpoint.record.checkpointId,
      postRepairWorkspaceRevision: checkpoint.record.workspaceRevision,
      workspaceChanged,
      verificationRecordIds,
      resultingGateId: null,
      resultingGateStatus: null,
      status: "failed",
      failureStage: "gate",
      failureReason: gate.reason,
      affectedCommandId: null,
      uncertaintyState: "gate_not_created",
      createdAt: new Date().toISOString()
    });
    return persistReconciliation(input.runRoot, durable);
  }

  const status: RepairReconciliationStatus =
    gate.built.status === "continue_allowed"
      ? "accepted_for_next_decision"
      : gate.built.status === "repair_required"
        ? "needs_repair"
        : gate.built.status === "blocked"
          ? "blocked"
          : "failed";
  const resultingGateId = basename(gate.resultPath, ".json");
  const durable = validateRepairReconciliationRecord({
    ...sharedBase,
    postRepairCheckpointId: checkpoint.record.checkpointId,
    postRepairWorkspaceRevision: checkpoint.record.workspaceRevision,
    workspaceChanged,
    verificationRecordIds,
    resultingGateId,
    resultingGateStatus: gate.built.status,
    status,
    failureStage: null,
    failureReason: null,
    affectedCommandId: null,
    uncertaintyState: null,
    createdAt: new Date().toISOString()
  });
  return persistReconciliation(input.runRoot, durable);
}

export type { BoundReconciliationRecord };
