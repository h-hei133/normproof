import { loadLatestTrustedGateBinding } from "../../../runtime/agent-gate/gate-store.js";
import { loadStoredRepairRecords } from "../../../runtime/agent-repair/repair-store.js";
import { loadBoundDeliveryRecords } from "../../../runtime/agent-delivery/index.js";
import {
  loadBoundReconciliationAttempts,
  loadBoundReconciliationRecords,
  loadBoundRepairResultRecords
} from "../../../runtime/agent-reconciliation/index.js";
import {
  loadCompletionClaimRecords,
  loadCurrentCompletionClaim
} from "../../../runtime/agent-completion/index.js";
import { loadCheckpointRecordsOrdered } from "../../../runtime/checkpoint/checkpoint-store.js";
import { loadStoredVerificationResults } from "../../../runtime/verification/verification-store.js";
import {
  observeRepairControlLoop,
  observeRepairControlReadiness,
  type RepairControlCounters,
  type RepairControlPolicy,
  type RepairControlReadinessSummary,
  type RepairControlStateKind,
  type RepairControlStopReason
} from "../../../runtime/repair-control/index.js";
import {
  projectRepairRoundAbnormalStatus,
  type SessionCheckpointRef,
  type SessionProcessProjection
} from "../session.js";

/**
 * Durable process projection shared by live post-storage mutation and restoration.
 * Live-only fields (session id, child state, quarantine, ownership cleanup) are excluded.
 */
export type DurableProcessProjection = {
  checkpointCount: number;
  lastCheckpoint: SessionCheckpointRef | null;
  lastVerificationCommandId: string | null;
  lastVerificationRecordId: string | null;
  lastGateStatus: string | null;
  lastGateId: string | null;
  lastRepairPacketId: string | null;
  lastRepairResultRecordId: string | null;
  currentCompletionClaimRecordId: string | null;
  currentCompletionClaimId: string | null;
  currentCompletionClaimCommittedSequence: number | null;
  currentCompletionClaimGateId: string | null;
  currentCompletionClaimCheckpointId: string | null;
  lastReconciliationResultRecordId: string | null;
  lastReconciliationStatus: string | null;
  lastReconciliationCheckpointId: string | null;
  lastReconciliationGateStatus: string | null;
  lastReconciliationAttemptStatus: string | null;
  lastReconciliationAttemptReason: string | null;
  lastReconciliationAttemptId: string | null;
  currentRepairRoundId: string | null;
  repairRoundAwaitingReconciliation: boolean;
  repairRoundStoppedBeforeReconciliation: boolean;
  lastDeliveryId: string | null;
  lastDeliveryPacketType: "task" | "repair" | null;
  lastDeliveryStatus: "sent" | "failed" | "unknown" | "partially_persisted" | null;
  repairControlLoopId: string | null;
  repairControlCommittedSequence: number | null;
  repairControlActiveRoundNumber: number | null;
  repairControlStateKind: RepairControlStateKind | null;
  repairControlStopReason: RepairControlStopReason | null;
  repairControlCounters: RepairControlCounters | null;
  repairControlPolicy: RepairControlPolicy | null;
  repairControlReadiness: RepairControlReadinessSummary | null;
  repairControlAdmissionState: "absent";
  repairControlRestorationStatus: "absent" | "restored";
  proofArtifactsWritten: false;
  durableStateRestored: boolean;
};

export const DURABLE_PROJECTION_FIELD_KEYS = [
  "checkpointCount",
  "lastCheckpoint",
  "lastVerificationCommandId",
  "lastVerificationRecordId",
  "lastGateStatus",
  "lastGateId",
  "lastRepairPacketId",
  "lastRepairResultRecordId",
  "currentCompletionClaimRecordId",
  "currentCompletionClaimId",
  "currentCompletionClaimCommittedSequence",
  "currentCompletionClaimGateId",
  "currentCompletionClaimCheckpointId",
  "lastReconciliationResultRecordId",
  "lastReconciliationStatus",
  "lastReconciliationCheckpointId",
  "lastReconciliationGateStatus",
  "lastReconciliationAttemptStatus",
  "lastReconciliationAttemptReason",
  "lastReconciliationAttemptId",
  "currentRepairRoundId",
  "repairRoundAwaitingReconciliation",
  "repairRoundStoppedBeforeReconciliation",
  "lastDeliveryId",
  "lastDeliveryPacketType",
  "lastDeliveryStatus",
  "repairControlLoopId",
  "repairControlCommittedSequence",
  "repairControlActiveRoundNumber",
  "repairControlStateKind",
  "repairControlStopReason",
  "repairControlCounters",
  "repairControlPolicy",
  "repairControlReadiness",
  "repairControlAdmissionState",
  "repairControlRestorationStatus",
  "proofArtifactsWritten"
] as const;

export type DurableProjectionFieldKey = (typeof DURABLE_PROJECTION_FIELD_KEYS)[number];

export function toSessionProcessProjection(
  durable: DurableProcessProjection
): SessionProcessProjection {
  return {
    durableStateRestored: durable.durableStateRestored,
    checkpointCount: durable.checkpointCount,
    lastCheckpoint: durable.lastCheckpoint,
    lastVerificationCommandId: durable.lastVerificationCommandId,
    lastVerificationRecordId: durable.lastVerificationRecordId,
    /**
     * Compatibility: lastVerificationId means command id only.
     * Derived from lastVerificationCommandId — never from a record id.
     */
    lastVerificationId: durable.lastVerificationCommandId,
    lastGateStatus: durable.lastGateStatus,
    lastGateId: durable.lastGateId,
    lastRepairPacketId: durable.lastRepairPacketId,
    lastRepairResultRecordId: durable.lastRepairResultRecordId,
    currentCompletionClaimRecordId: durable.currentCompletionClaimRecordId,
    currentCompletionClaimId: durable.currentCompletionClaimId,
    currentCompletionClaimCommittedSequence: durable.currentCompletionClaimCommittedSequence,
    currentCompletionClaimGateId: durable.currentCompletionClaimGateId,
    currentCompletionClaimCheckpointId: durable.currentCompletionClaimCheckpointId,
    lastReconciliationResultRecordId: durable.lastReconciliationResultRecordId,
    lastReconciliationStatus: durable.lastReconciliationStatus,
    lastReconciliationCheckpointId: durable.lastReconciliationCheckpointId,
    lastReconciliationGateStatus: durable.lastReconciliationGateStatus,
    lastReconciliationAttemptStatus: durable.lastReconciliationAttemptStatus,
    lastReconciliationAttemptReason: durable.lastReconciliationAttemptReason,
    lastReconciliationAttemptId: durable.lastReconciliationAttemptId,
    currentRepairRoundId: durable.currentRepairRoundId,
    repairRoundAwaitingReconciliation: durable.repairRoundAwaitingReconciliation,
    repairRoundStoppedBeforeReconciliation: durable.repairRoundStoppedBeforeReconciliation,
    lastDeliveryId: durable.lastDeliveryId,
    lastDeliveryPacketType: durable.lastDeliveryPacketType,
    lastDeliveryStatus: durable.lastDeliveryStatus,
    repairControlLoopId: durable.repairControlLoopId,
    repairControlCommittedSequence: durable.repairControlCommittedSequence,
    repairControlActiveRoundNumber: durable.repairControlActiveRoundNumber,
    repairControlStateKind: durable.repairControlStateKind,
    repairControlStopReason: durable.repairControlStopReason,
    repairControlCounters: durable.repairControlCounters,
    repairControlPolicy: durable.repairControlPolicy,
    repairControlReadiness: durable.repairControlReadiness,
    repairControlAdmissionState: durable.repairControlAdmissionState,
    repairControlRestorationStatus: durable.repairControlRestorationStatus,
    proofArtifactsWritten: false
  };
}

/**
 * Build durable projection from canonical stores after full binding.
 * Used by restore and by tests comparing live vs restored state.
 */
export async function buildDurableProcessProjection(input: {
  runRoot: string;
  runId: string;
  /** When true, mark durableStateRestored (restore path). Live apply uses false. */
  durableStateRestored: boolean;
}): Promise<
  | { status: "ok"; projection: DurableProcessProjection }
  | {
      status: "failed";
      reason: string;
      message: string;
      repairControlReadiness?: RepairControlReadinessSummary;
    }
> {
  const checkpoints = await loadCheckpointRecordsOrdered(input.runRoot, input.runId);
  if (checkpoints.status !== "ok") return checkpoints;

  const verification = await loadStoredVerificationResults(input.runRoot, input.runId, {
    pointerValidation: "metadata"
  });
  if (verification.status !== "ok") return verification;

  const gate = await loadLatestTrustedGateBinding({
    runRoot: input.runRoot,
    runId: input.runId
  });
  if (gate.status === "failed") return gate;

  const repairs = await loadStoredRepairRecords(input.runRoot, input.runId);
  if (repairs.status !== "ok") return repairs;

  const repairControl = await observeRepairControlLoop({
    runRoot: input.runRoot,
    runId: input.runId
  });
  if (repairControl.status === "failed") return repairControl;

  const completionClaims = await loadCompletionClaimRecords(input.runRoot, input.runId);
  if (completionClaims.status !== "ok") return completionClaims;
  const currentCompletionClaim = repairControl.status === "ok" &&
    repairControl.restored.stateKind === "completion_candidate"
    ? await loadCurrentCompletionClaim({ runRoot: input.runRoot, runId: input.runId })
    : null;
  if (currentCompletionClaim !== null && currentCompletionClaim.status !== "ok") {
    return {
      status: "failed",
      reason: currentCompletionClaim.reason,
      message: currentCompletionClaim.message
    };
  }

  const repairControlReadiness = repairControl.status === "absent"
    ? null
    : await observeRepairControlReadiness({ runRoot: input.runRoot, runId: input.runId });
  if (repairControlReadiness !== null && repairControlReadiness.committedSequence === null) {
    return {
      status: "failed",
      reason: repairControlReadiness.reason,
      message: repairControlReadiness.message
    };
  }
  if (
    repairControl.status === "ok"
    && repairControlReadiness !== null
    && (
      repairControlReadiness.loopId !== repairControl.loopId
      || repairControlReadiness.committedSequence !== repairControl.restored.committedSequence
      || repairControlReadiness.currentStateKind !== repairControl.restored.stateKind
    )
  ) {
    return {
      status: "failed",
      reason: "repair_control_snapshot_changed",
      message: "repair control projection changed while deriving readiness"
    };
  }
  const repairControlReadinessSummary: RepairControlReadinessSummary | null =
    repairControlReadiness === null
      ? null
      : {
          readinessKind: repairControlReadiness.readinessKind,
          nextControlKind: repairControlReadiness.nextControlKind,
          intentKind: repairControlReadiness.intentKind,
          reason: repairControlReadiness.reason,
          committedSequence: repairControlReadiness.committedSequence!
        };
  if (repairControlReadiness?.status === "failed") {
    return {
      status: "failed",
      reason: repairControlReadiness.reason,
      message: repairControlReadiness.message,
      repairControlReadiness: repairControlReadinessSummary!
    };
  }

  const partialDeliveryId =
    repairControlReadiness?.requiredCanonicalIdentity?.kind === "repair_delivery"
      ? repairControlReadiness.requiredCanonicalIdentity.deliveryId
      : undefined;
  const deliveries = await loadBoundDeliveryRecords(
    input.runRoot,
    input.runId,
    partialDeliveryId === undefined ? undefined : { partiallyPersistedDeliveryId: partialDeliveryId }
  );
  if (deliveries.status !== "ok") return deliveries;

  const repairResults = await loadBoundRepairResultRecords(input.runRoot, input.runId);
  if (repairResults.status !== "ok") return repairResults;

  const reconciliations = await loadBoundReconciliationRecords(input.runRoot, input.runId);
  if (reconciliations.status !== "ok") return reconciliations;

  const attempts = await loadBoundReconciliationAttempts(input.runRoot, input.runId);
  if (attempts.status !== "ok") return attempts;

  const repairControlFields = repairControl.status === "absent"
    ? {
        repairControlLoopId: null,
        repairControlCommittedSequence: null,
        repairControlActiveRoundNumber: null,
        repairControlStateKind: null,
        repairControlStopReason: null,
        repairControlCounters: null,
        repairControlPolicy: null,
        repairControlReadiness: null,
        repairControlAdmissionState: "absent" as const,
        repairControlRestorationStatus: "absent" as const
      }
    : {
        repairControlLoopId: repairControl.loopId,
        repairControlCommittedSequence: repairControl.restored.committedSequence,
        repairControlActiveRoundNumber: repairControl.restored.activeRoundNumber,
        repairControlStateKind: repairControl.restored.stateKind,
        repairControlStopReason: repairControl.restored.stopReason,
        repairControlCounters: repairControl.restored.counters,
        repairControlPolicy: repairControl.restored.policy,
        repairControlReadiness: repairControlReadinessSummary,
        repairControlAdmissionState: repairControl.restored.admissionState,
        repairControlRestorationStatus: "restored" as const
      };

  const latestCheckpoint = checkpoints.records.at(-1);
  const latestVerification = verification.records.at(-1);
  const latestRepair = repairs.records.at(-1);
  const latestDelivery = deliveries.records.at(-1);
  const latestRepairResult = repairResults.records.at(-1);
  const latestAttempt = attempts.records.at(-1);
  const currentClaim = currentCompletionClaim?.record ?? null;

  const reconcilForLatestResult =
    latestRepairResult === undefined
      ? null
      : reconciliations.records.find(
          (r) => r.record.resultRecordId === latestRepairResult.record.meta.resultRecordId
        ) ?? null;

  const currentRepairRoundId =
    reconcilForLatestResult?.record.repairRoundId ??
    latestRepairResult?.repairRoundId ??
    (latestAttempt?.record.repairRoundId ?? null);

  const hasCanonicalForLatestResult = reconcilForLatestResult !== null;
  const abnormal = projectRepairRoundAbnormalStatus({
    hasLatestRepairResult: latestRepairResult !== undefined,
    hasCanonicalForLatestResult,
    hasAnyAttempt: latestAttempt !== undefined
  });

  const reconcilGateStatus = reconcilForLatestResult?.record.resultingGateStatus ?? null;
  const reconcilGateId = reconcilForLatestResult?.record.resultingGateId ?? null;

  const projection: DurableProcessProjection = {
    durableStateRestored: input.durableStateRestored,
    checkpointCount: checkpoints.records.length,
    lastCheckpoint: latestCheckpoint
      ? {
          id: latestCheckpoint.checkpointId,
          createdAt: latestCheckpoint.createdAt,
          stored: true,
          // Canonical contained path relative to run root (same live and restored).
          recordPath: `checkpoints/${latestCheckpoint.checkpointId}.json`
        }
      : null,
    lastVerificationCommandId: latestVerification?.meta.commandId ?? null,
    lastVerificationRecordId: latestVerification?.meta.recordId ?? null,
    lastGateStatus:
      reconcilGateStatus ?? (gate.status === "ok" ? gate.record.packet.status : null),
    lastGateId:
      reconcilGateId ?? (gate.status === "ok" ? gate.record.meta.gateId : null),
    lastRepairPacketId: latestRepair?.packet.repairPacketId ?? null,
    lastRepairResultRecordId: latestRepairResult?.record.meta.resultRecordId ?? null,
    currentCompletionClaimRecordId: currentClaim?.meta.recordId ?? null,
    currentCompletionClaimId: currentClaim?.meta.claimId ?? null,
    currentCompletionClaimCommittedSequence: currentClaim?.meta.committedSequence ?? null,
    currentCompletionClaimGateId: currentClaim?.meta.gateId ?? null,
    currentCompletionClaimCheckpointId: currentClaim?.meta.checkpointId ?? null,
    lastReconciliationResultRecordId: reconcilForLatestResult?.record.resultRecordId ?? null,
    lastReconciliationStatus: reconcilForLatestResult?.record.status ?? null,
    lastReconciliationCheckpointId:
      reconcilForLatestResult?.record.postRepairCheckpointId ?? null,
    lastReconciliationGateStatus: reconcilForLatestResult?.record.resultingGateStatus ?? null,
    lastReconciliationAttemptStatus: latestAttempt?.record.status ?? null,
    lastReconciliationAttemptReason: latestAttempt?.record.reason ?? null,
    lastReconciliationAttemptId: latestAttempt?.record.attemptId ?? null,
    currentRepairRoundId,
    repairRoundAwaitingReconciliation: abnormal.repairRoundAwaitingReconciliation,
    repairRoundStoppedBeforeReconciliation: abnormal.repairRoundStoppedBeforeReconciliation,
    lastDeliveryId: latestDelivery?.attempt.deliveryId ?? null,
    lastDeliveryPacketType: latestDelivery?.attempt.packetType ?? null,
    lastDeliveryStatus: latestDelivery?.outcome ?? null,
    ...repairControlFields,
    proofArtifactsWritten: false
  };
  return { status: "ok", projection };
}

/** Compare every durable field; returns mismatched keys. */
export function diffDurableProjections(
  a: DurableProcessProjection,
  b: DurableProcessProjection
): DurableProjectionFieldKey[] {
  const mismatches: DurableProjectionFieldKey[] = [];
  for (const key of DURABLE_PROJECTION_FIELD_KEYS) {
    if (key === "lastCheckpoint") {
      const ca = a.lastCheckpoint;
      const cb = b.lastCheckpoint;
      if (ca === null && cb === null) continue;
      if (
        ca === null ||
        cb === null ||
        ca.id !== cb.id ||
        ca.createdAt !== cb.createdAt ||
        ca.stored !== cb.stored ||
        (ca.recordPath ?? null) !== (cb.recordPath ?? null)
      ) {
        mismatches.push(key);
      }
      continue;
    }
    if (
      key === "repairControlCounters"
      || key === "repairControlPolicy"
      || key === "repairControlReadiness"
    ) {
      if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) mismatches.push(key);
      continue;
    }
    if (a[key] !== b[key]) mismatches.push(key);
  }
  return mismatches;
}

export function durableProjectionFromSession(session: {
  checkpointCount: number;
  lastCheckpoint: SessionCheckpointRef | null;
  lastVerificationCommandId: string | null;
  lastVerificationRecordId: string | null;
  lastGateStatus: string | null;
  lastGateId: string | null;
  lastRepairPacketId: string | null;
  lastRepairResultRecordId: string | null;
  currentCompletionClaimRecordId: string | null;
  currentCompletionClaimId: string | null;
  currentCompletionClaimCommittedSequence: number | null;
  currentCompletionClaimGateId: string | null;
  currentCompletionClaimCheckpointId: string | null;
  lastReconciliationResultRecordId: string | null;
  lastReconciliationStatus: string | null;
  lastReconciliationCheckpointId: string | null;
  lastReconciliationGateStatus: string | null;
  lastReconciliationAttemptStatus: string | null;
  lastReconciliationAttemptReason: string | null;
  lastReconciliationAttemptId: string | null;
  currentRepairRoundId: string | null;
  repairRoundAwaitingReconciliation: boolean;
  repairRoundStoppedBeforeReconciliation: boolean;
  lastDeliveryId: string | null;
  lastDeliveryPacketType: "task" | "repair" | null;
  lastDeliveryStatus: "sent" | "failed" | "unknown" | "partially_persisted" | null;
  repairControlLoopId: string | null;
  repairControlCommittedSequence: number | null;
  repairControlActiveRoundNumber: number | null;
  repairControlStateKind: RepairControlStateKind | null;
  repairControlStopReason: RepairControlStopReason | null;
  repairControlCounters: RepairControlCounters | null;
  repairControlPolicy: RepairControlPolicy | null;
  repairControlReadiness: RepairControlReadinessSummary | null;
  repairControlAdmissionState: "absent";
  repairControlRestorationStatus: "absent" | "restored";
  proofArtifactsWritten: false;
}): DurableProcessProjection {
  return {
    durableStateRestored: false,
    checkpointCount: session.checkpointCount,
    lastCheckpoint: session.lastCheckpoint,
    lastVerificationCommandId: session.lastVerificationCommandId,
    lastVerificationRecordId: session.lastVerificationRecordId,
    lastGateStatus: session.lastGateStatus,
    lastGateId: session.lastGateId,
    lastRepairPacketId: session.lastRepairPacketId,
    lastRepairResultRecordId: session.lastRepairResultRecordId,
    currentCompletionClaimRecordId: session.currentCompletionClaimRecordId,
    currentCompletionClaimId: session.currentCompletionClaimId,
    currentCompletionClaimCommittedSequence: session.currentCompletionClaimCommittedSequence,
    currentCompletionClaimGateId: session.currentCompletionClaimGateId,
    currentCompletionClaimCheckpointId: session.currentCompletionClaimCheckpointId,
    lastReconciliationResultRecordId: session.lastReconciliationResultRecordId,
    lastReconciliationStatus: session.lastReconciliationStatus,
    lastReconciliationCheckpointId: session.lastReconciliationCheckpointId,
    lastReconciliationGateStatus: session.lastReconciliationGateStatus,
    lastReconciliationAttemptStatus: session.lastReconciliationAttemptStatus,
    lastReconciliationAttemptReason: session.lastReconciliationAttemptReason,
    lastReconciliationAttemptId: session.lastReconciliationAttemptId,
    currentRepairRoundId: session.currentRepairRoundId,
    repairRoundAwaitingReconciliation: session.repairRoundAwaitingReconciliation,
    repairRoundStoppedBeforeReconciliation: session.repairRoundStoppedBeforeReconciliation,
    lastDeliveryId: session.lastDeliveryId,
    lastDeliveryPacketType: session.lastDeliveryPacketType,
    lastDeliveryStatus: session.lastDeliveryStatus,
    repairControlLoopId: session.repairControlLoopId,
    repairControlCommittedSequence: session.repairControlCommittedSequence,
    repairControlActiveRoundNumber: session.repairControlActiveRoundNumber,
    repairControlStateKind: session.repairControlStateKind,
    repairControlStopReason: session.repairControlStopReason,
    repairControlCounters: session.repairControlCounters,
    repairControlPolicy: session.repairControlPolicy,
    repairControlReadiness: session.repairControlReadiness,
    repairControlAdmissionState: session.repairControlAdmissionState,
    repairControlRestorationStatus: session.repairControlRestorationStatus,
    proofArtifactsWritten: false
  };
}
