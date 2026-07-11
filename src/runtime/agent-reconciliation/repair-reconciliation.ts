import { basename } from "node:path";
import { requireCompactId } from "../../contracts/v2/common.js";
import { buildAndStoreGateResult, loadStoredGateRecord } from "../agent-gate/gate-store.js";
import { loadStoredRepairRecord } from "../agent-repair/repair-store.js";
import { createStoredCheckpoint } from "../checkpoint/checkpoint-store.js";
import type { PathPolicy } from "../checkpoint/workspace-observation.js";
import { revisionsEqual } from "../checkpoint/workspace-revision.js";
import { writeContainedJsonFileExclusive } from "../run-records/json-files.js";
import { runAndStoreVerification, type VerificationAllowlist } from "../verification/index.js";
import {
  loadBoundRepairResultRecord,
  loadStoredRepairResultRecord,
  type LoadedRepairResultRecord
} from "./repair-result-store.js";
import {
  loadBoundReconciliationForResult,
  type BoundReconciliationRecord
} from "./reconciliation-binding.js";
import {
  persistReconciliationAttempt,
  type ReconciliationAttemptRecord
} from "./reconciliation-attempt.js";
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
export {
  persistReconciliationAttempt,
  loadBoundReconciliationAttempts,
  validateReconciliationAttemptRecord,
  deriveReconciliationAttemptId,
  deriveRepairRoundId,
  type ReconciliationAttemptRecord,
  type BoundReconciliationAttempt
} from "./reconciliation-attempt.js";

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
  | {
      status: "attempt_recorded";
      attempt: ReconciliationAttemptRecord;
      path: string;
      reused: boolean;
      proofEvidence: false;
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

async function recordEarlyAttempt(input: {
  runRoot: string;
  runId: string;
  requestedResultRecordId: string;
  failureStage: string;
  status: "blocked" | "failed";
  reason: string;
  repairRoundId?: string | null;
}): Promise<ReconcileRepairResult> {
  const persisted = await persistReconciliationAttempt({
    runRoot: input.runRoot,
    runId: input.runId,
    requestedResultRecordId: input.requestedResultRecordId,
    failureStage: input.failureStage,
    status: input.status,
    reason: input.reason,
    repairRoundId: input.repairRoundId ?? null
  });
  if (persisted.status !== "ok") {
    return {
      status: "failed",
      reason: persisted.reason,
      message: persisted.message,
      proofEvidence: false
    };
  }
  return {
    status: "attempt_recorded",
    attempt: persisted.attempt,
    path: persisted.path,
    reused: persisted.reused,
    proofEvidence: false
  };
}

function baseRecord(input: {
  resultRecord: LoadedRepairResultRecord;
  targetWorkspaceRevision: RepairReconciliationRecord["targetWorkspaceRevision"];
  claimedInstructionKinds: string[];
  planHash: string;
  selectedCommandIds: string[];
  unmappedRequirementIds: string[];
  repairRoundId: string | null;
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
    repairRoundId: input.repairRoundId,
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
  // Unsafe request ids never write an attempt or canonical record.
  try {
    requireCompactId(input.resultRecordId, "resultRecordId");
    requireCompactId(input.runId, "runId");
  } catch {
    return {
      status: "failed",
      reason: "reconciliation_request_invalid",
      message: "requested repair result record id is syntactically unsafe",
      proofEvidence: false
    };
  }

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

  // Prefer full bound loading; missing/unbound results become early attempts with null round.
  const boundIntake = await loadBoundRepairResultRecord({
    runRoot: input.runRoot,
    runId: input.runId,
    resultRecordId: input.resultRecordId
  });
  if (boundIntake.status === "missing") {
    return recordEarlyAttempt({
      runRoot: input.runRoot,
      runId: input.runId,
      requestedResultRecordId: input.resultRecordId,
      failureStage: "source_validation",
      status: "blocked",
      reason: "repair_result_missing",
      repairRoundId: null
    });
  }
  if (boundIntake.status !== "ok") {
    // Schema-only presence for run mismatch reporting before bind.
    const raw = await loadStoredRepairResultRecord({
      runRoot: input.runRoot,
      resultRecordId: input.resultRecordId
    });
    const reason =
      raw.status === "ok" && raw.record.meta.runId !== input.runId
        ? "repair_result_run_mismatch"
        : boundIntake.reason === "repair_result_id_invalid"
          ? "repair_result_id_invalid"
          : boundIntake.reason.startsWith("repair_source_gate")
            ? boundIntake.reason
            : boundIntake.reason === "repair_round_mismatch"
              ? "repair_round_mismatch"
              : boundIntake.reason.includes("delivery") ||
                  boundIntake.reason.includes("packet") ||
                  boundIntake.reason.includes("checkpoint")
                ? "repair_source_stale"
                : "repair_result_record_invalid";
    return recordEarlyAttempt({
      runRoot: input.runRoot,
      runId: input.runId,
      requestedResultRecordId: input.resultRecordId,
      failureStage: "source_validation",
      status: "blocked",
      reason,
      repairRoundId: null
    });
  }

  const resultRecord = boundIntake.record;
  const repairRoundId = boundIntake.bound.repairRoundId;
  const sourceGateId = boundIntake.bound.sourceGateId;

  const repair = await loadStoredRepairRecord(input.runRoot, resultRecord.meta.repairPacketId);
  if (repair.status !== "ok") {
    return recordEarlyAttempt({
      runRoot: input.runRoot,
      runId: input.runId,
      requestedResultRecordId: input.resultRecordId,
      failureStage: "source_validation",
      status: "blocked",
      reason: "repair_source_stale",
      repairRoundId: null
    });
  }

  // Exact repair-bound source Gate — never the latest Gate.
  const sourceGate = await loadStoredGateRecord(input.runRoot, sourceGateId);
  if (sourceGate.status !== "ok") {
    return recordEarlyAttempt({
      runRoot: input.runRoot,
      runId: input.runId,
      requestedResultRecordId: input.resultRecordId,
      failureStage: "source_validation",
      status: "blocked",
      reason: "repair_source_gate_missing",
      repairRoundId: null
    });
  }
  if (
    sourceGate.record.packet.runId !== input.runId ||
    sourceGate.record.packet.checkpointId !== repair.record.packet.targetCheckpointId ||
    sourceGate.record.meta.gateId !== repair.record.meta.gateId
  ) {
    return recordEarlyAttempt({
      runRoot: input.runRoot,
      runId: input.runId,
      requestedResultRecordId: input.resultRecordId,
      failureStage: "source_validation",
      status: "blocked",
      reason: "repair_source_gate_mismatch",
      repairRoundId: null
    });
  }

  const sourceGateCheckpointId = sourceGate.record.packet.checkpointId;
  const requirementIds = [
    ...new Set([
      ...input.requiredEvidenceIds,
      ...repair.record.packet.requiredEvidenceIds,
      ...sourceGate.record.packet.missingEvidenceIds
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
    sourceGateId,
    sourceGateCheckpointId,
    instructionTargets
  });

  const sharedBase = baseRecord({
    resultRecord,
    targetWorkspaceRevision: repair.record.packet.targetWorkspaceRevision,
    claimedInstructionKinds: resultRecord.result.completedInstructionKinds,
    planHash: plan.planHash,
    selectedCommandIds: plan.selectedCommandIds,
    unmappedRequirementIds: plan.unmappedRequirementIds,
    repairRoundId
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
