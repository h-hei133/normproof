import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireBoolean,
  requireCompactId,
  requireEnum,
  requireFalse,
  requireHash,
  requireIsoTimestamp,
  requireObj,
  requireStringArray,
  requireWorkspaceRevision,
  type WorkspaceRevision
} from "../../contracts/v2/common.js";
import { resolveContainedRecordPath } from "../run-records/record-paths.js";
import {
  validateRepairDispatchBinding,
  type RepairDispatchBinding
} from "./dispatch.js";

export const RECONCILIATION_STATUSES = [
  "accepted_for_next_decision",
  "needs_repair",
  "blocked",
  "failed"
] as const;

export type RepairReconciliationStatus = (typeof RECONCILIATION_STATUSES)[number];

const RECONCILIATION_KEYS = new Set([
  "reconciliationId",
  "resultRecordId",
  "sourceDispatch",
  "sourceDeliveryId",
  "repairPacketId",
  "targetCheckpointId",
  "postRepairCheckpointId",
  "targetWorkspaceRevision",
  "postRepairWorkspaceRevision",
  "workspaceChanged",
  "claimedInstructionKinds",
  "verificationRecordIds",
  "verificationPlanHash",
  "selectedCommandIds",
  "unmappedRequirementIds",
  "resultingGateId",
  "resultingGateStatus",
  "repairRoundId",
  "status",
  "failureStage",
  "failureReason",
  "affectedCommandId",
  "uncertaintyState",
  "createdAt",
  "proofEvidence",
  "proofTruth",
  "finalizationAllowed"
]);

export type RepairReconciliationRecord = {
  reconciliationId: string;
  resultRecordId: string;
  sourceDispatch: RepairDispatchBinding;
  sourceDeliveryId: string | null;
  repairPacketId: string;
  targetCheckpointId: string;
  /** Null when reconciliation failed or blocked before checkpoint creation. */
  postRepairCheckpointId: string | null;
  targetWorkspaceRevision: WorkspaceRevision;
  postRepairWorkspaceRevision: WorkspaceRevision | null;
  workspaceChanged: boolean;
  claimedInstructionKinds: string[];
  verificationRecordIds: string[];
  verificationPlanHash: string;
  selectedCommandIds: string[];
  unmappedRequirementIds: string[];
  /** Null when no gate was created. */
  resultingGateId: string | null;
  resultingGateStatus: string | null;
  /**
   * Internal deterministic repair-round identity. Absent only on pre-field
   * records; loaders derive from validated bindings when missing.
   */
  repairRoundId: string | null;
  status: RepairReconciliationStatus;
  failureStage: string | null;
  failureReason: string | null;
  affectedCommandId: string | null;
  uncertaintyState: string | null;
  createdAt: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

function requireNullableCompactId(value: unknown, label: string): string | null {
  if (value === null) return null;
  return requireCompactId(value, label);
}

function requireNullableWorkspaceRevision(value: unknown, label: string): WorkspaceRevision | null {
  if (value === null) return null;
  return requireWorkspaceRevision(value, label);
}

function requireNullableStr(value: unknown, label: string): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${label} must be a non-empty string or null`);
  }
  return value;
}

export function validateRepairReconciliationRecord(data: unknown): RepairReconciliationRecord {
  rejectRawAndSecretCarriers(data, "RepairReconciliationRecord");
  const obj = requireObj(data, "RepairReconciliationRecord");
  rejectUnknown(obj, RECONCILIATION_KEYS, "RepairReconciliationRecord");
  const sourceDeliveryId = obj.sourceDeliveryId === null
    ? null
    : requireCompactId(obj.sourceDeliveryId, "RepairReconciliationRecord.sourceDeliveryId");
  const sourceDispatch = obj.sourceDispatch === undefined
    ? sourceDeliveryId === null
      ? (() => { throw new Error("legacy reconciliation requires sourceDeliveryId"); })()
      : { kind: "supervisor_delivery" as const, deliveryId: sourceDeliveryId }
    : validateRepairDispatchBinding(obj.sourceDispatch);
  if (
    (sourceDispatch.kind === "supervisor_delivery" && sourceDispatch.deliveryId !== sourceDeliveryId)
    || (sourceDispatch.kind === "operator_handoff" && sourceDeliveryId !== null)
  ) {
    throw new Error("RepairReconciliationRecord dispatch and delivery identities conflict");
  }
  return {
    reconciliationId: requireCompactId(obj.reconciliationId, "RepairReconciliationRecord.reconciliationId"),
    resultRecordId: requireCompactId(obj.resultRecordId, "RepairReconciliationRecord.resultRecordId"),
    sourceDispatch,
    sourceDeliveryId,
    repairPacketId: requireCompactId(obj.repairPacketId, "RepairReconciliationRecord.repairPacketId"),
    targetCheckpointId: requireCompactId(
      obj.targetCheckpointId,
      "RepairReconciliationRecord.targetCheckpointId"
    ),
    postRepairCheckpointId: requireNullableCompactId(
      obj.postRepairCheckpointId,
      "RepairReconciliationRecord.postRepairCheckpointId"
    ),
    targetWorkspaceRevision: requireWorkspaceRevision(
      obj.targetWorkspaceRevision,
      "RepairReconciliationRecord.targetWorkspaceRevision"
    ),
    postRepairWorkspaceRevision: requireNullableWorkspaceRevision(
      obj.postRepairWorkspaceRevision,
      "RepairReconciliationRecord.postRepairWorkspaceRevision"
    ),
    workspaceChanged: requireBoolean(obj.workspaceChanged, "RepairReconciliationRecord.workspaceChanged"),
    claimedInstructionKinds: requireStringArray(
      obj.claimedInstructionKinds,
      "RepairReconciliationRecord.claimedInstructionKinds"
    ),
    verificationRecordIds: requireStringArray(
      obj.verificationRecordIds,
      "RepairReconciliationRecord.verificationRecordIds"
    ),
    verificationPlanHash: requireHash(
      obj.verificationPlanHash,
      "RepairReconciliationRecord.verificationPlanHash"
    ),
    selectedCommandIds: requireStringArray(
      obj.selectedCommandIds,
      "RepairReconciliationRecord.selectedCommandIds"
    ),
    unmappedRequirementIds: requireStringArray(
      obj.unmappedRequirementIds,
      "RepairReconciliationRecord.unmappedRequirementIds"
    ),
    resultingGateId: requireNullableCompactId(
      obj.resultingGateId,
      "RepairReconciliationRecord.resultingGateId"
    ),
    resultingGateStatus: requireNullableStr(
      obj.resultingGateStatus,
      "RepairReconciliationRecord.resultingGateStatus"
    ),
    repairRoundId:
      obj.repairRoundId === undefined
        ? null
        : requireNullableCompactId(obj.repairRoundId, "RepairReconciliationRecord.repairRoundId"),
    status: requireEnum(obj.status, RECONCILIATION_STATUSES, "RepairReconciliationRecord.status"),
    failureStage: requireNullableStr(obj.failureStage, "RepairReconciliationRecord.failureStage"),
    failureReason: requireNullableStr(obj.failureReason, "RepairReconciliationRecord.failureReason"),
    affectedCommandId: requireNullableStr(
      obj.affectedCommandId,
      "RepairReconciliationRecord.affectedCommandId"
    ),
    uncertaintyState: requireNullableStr(
      obj.uncertaintyState,
      "RepairReconciliationRecord.uncertaintyState"
    ),
    createdAt: requireIsoTimestamp(obj.createdAt, "RepairReconciliationRecord.createdAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "RepairReconciliationRecord.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "RepairReconciliationRecord.proofTruth"),
    finalizationAllowed: requireFalse(
      obj.finalizationAllowed,
      "RepairReconciliationRecord.finalizationAllowed"
    )
  };
}

export function reconciliationRecordPath(runRoot: string, resultRecordId: string): string {
  return resolveContainedRecordPath(runRoot, "reconciliation", `${resultRecordId}.json`);
}
