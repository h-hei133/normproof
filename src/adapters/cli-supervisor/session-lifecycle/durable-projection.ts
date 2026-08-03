import { loadLatestTrustedGateBinding } from "../../../runtime/agent-gate/gate-store.js";
import {
  deriveCompletionCandidateFromSnapshot,
  loadCompletionClaimRecordFiles,
  selectCurrentCompletionClaim,
  validateCompletionClaimRecords,
  type LoadedCompletionClaimRecord
} from "../../../runtime/agent-completion/index.js";
import { loadCheckpointRecordsOrdered } from "../../../runtime/checkpoint/checkpoint-store.js";
import { captureWorkspaceRevision, revisionsEqual } from "../../../runtime/checkpoint/workspace-revision.js";
import { relative } from "node:path";
import {
  fingerprintRunNormValue,
  type RunNormContext
} from "../../../runtime/run-norm-context/index.js";
import {
  confirmRepairControlDurableSnapshot,
  observeRepairControlDurableSnapshot,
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
import {
  projectFinalObservation
} from "../final-candidate-observation/projection.js";
import { loadCanonicalRunBinding } from "./canonical-durable/context.js";
import type { ActiveRunBinding } from "./active-run-binding/index.js";
import {
  supervisorAdmissionSourceFromInput,
  supervisorAdmissionDurableSourceFingerprint,
  supervisorFinalGateFromCanonical,
  buildSupervisorEvidenceTargetPlan,
  type SupervisorAdmissionSource
} from "../../../runtime/supervisor-evidence-admission/index.js";
import { deriveCompletionCandidateIdentity } from "../../../runtime/agent-completion/candidate.js";
import {
  loadSupervisorAdmissionRecords,
  selectCurrentSupervisorAdmission,
  supervisorAdmissionStatusSummary
} from "../../../runtime/supervisor-evidence-admission/store.js";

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
  currentFinalObservationId: string | null;
  currentFinalVerificationEligibility: "eligible" | "ineligible" | null;
  currentFinalObservationCheckpointId: string | null;
  currentFinalObservationGateId: string | null;
  currentFinalObservationGateStatus: string | null;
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
  supervisorAdmissionPresent?: boolean;
  supervisorAdmissionAttemptId?: string | null;
  supervisorAdmissionEligibility?: "eligible" | "ineligible" | null;
  supervisorAdmissionDecision?: "admitted" | "partial" | "rejected" | "ineligible" | null;
  supervisorAdmissionAdmittedCount?: number;
  supervisorAdmissionRejectedCount?: number;
  supervisorAdmissionAuditStatus?: "passed" | "failed" | null;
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
  "currentFinalObservationId",
  "currentFinalVerificationEligibility",
  "currentFinalObservationCheckpointId",
  "currentFinalObservationGateId",
  "currentFinalObservationGateStatus",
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
  "supervisorAdmissionPresent",
  "supervisorAdmissionAttemptId",
  "supervisorAdmissionEligibility",
  "supervisorAdmissionDecision",
  "supervisorAdmissionAdmittedCount",
  "supervisorAdmissionRejectedCount",
  "supervisorAdmissionAuditStatus",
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
    currentFinalObservationId: durable.currentFinalObservationId,
    currentFinalVerificationEligibility: durable.currentFinalVerificationEligibility,
    currentFinalObservationCheckpointId: durable.currentFinalObservationCheckpointId,
    currentFinalObservationGateId: durable.currentFinalObservationGateId,
    currentFinalObservationGateStatus: durable.currentFinalObservationGateStatus,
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
    supervisorAdmissionPresent: durable.supervisorAdmissionPresent,
    supervisorAdmissionAttemptId: durable.supervisorAdmissionAttemptId,
    supervisorAdmissionEligibility: durable.supervisorAdmissionEligibility,
    supervisorAdmissionDecision: durable.supervisorAdmissionDecision,
    supervisorAdmissionAdmittedCount: durable.supervisorAdmissionAdmittedCount,
    supervisorAdmissionRejectedCount: durable.supervisorAdmissionRejectedCount,
    supervisorAdmissionAuditStatus: durable.supervisorAdmissionAuditStatus,
    proofArtifactsWritten: false
  };
}

/**
 * Build durable projection from canonical stores after full binding.
 * Used by restore and by tests comparing live vs restored state.
 */
export async function buildDurableProcessProjection(input: {
  runRoot: string;
  workspaceRoot?: string;
  confirmedWorkspaceRevision?: import("../../../contracts/v2/common.js").WorkspaceRevision;
  ignoredAdmissionStagingRecordId?: string;
  runId: string;
  sessionId?: string;
  /** When true, mark durableStateRestored (restore path). Live apply uses false. */
  durableStateRestored: boolean;
  expectedNormContext?: Readonly<RunNormContext>;
  expectedManifestHash?: string;
  expectedAllowedCommandIds?: readonly string[];
  activeRunBinding: ActiveRunBinding;
  profileResourceRoot: string;
  onContextBoundary?: () => void | Promise<void>;
  onSnapshotBoundary?: () => void | Promise<void>;
  onStoreLoadBoundary?: (
    boundary: "after_norm_context" | "after_checkpoints" | "after_gate" | "after_repairs" | "after_delivery" | "after_completion" | "after_final_observations"
  ) => void | Promise<void>;
  onCanonicalAdmissionSource?: (source: SupervisorAdmissionSource) => void | Promise<void>;
}): Promise<
  | { status: "ok"; projection: DurableProcessProjection }
  | {
      status: "failed";
      reason: string;
      message: string;
      repairControlReadiness?: RepairControlReadinessSummary;
    }
> {
  if (input.activeRunBinding === undefined) {
    return {
      status: "failed",
      reason: "active_run_binding_missing",
      message: "active run binding is required for durable projection"
    };
  }
  if (input.profileResourceRoot === undefined) {
    return {
      status: "failed",
      reason: "profile_resource_root_missing",
      message: "profile resource root is required for durable projection"
    };
  }
  const initialFingerprint = await observeRepairControlDurableSnapshot({
    runRoot: input.runRoot,
    fingerprintOnly: true
  });
  if (initialFingerprint.status !== "ok") return initialFingerprint;

  const failureAfterFingerprint = async <Failure extends { status: "failed"; reason: string; message: string }>(
    failure: Failure
  ): Promise<Failure | { status: "failed"; reason: "repair_control_snapshot_changed"; message: string }> => {
    const current = await observeRepairControlDurableSnapshot({
      runRoot: input.runRoot,
      fingerprintOnly: true
    });
    if (current.status !== "ok") return current;
    return JSON.stringify(initialFingerprint.fingerprint) === JSON.stringify(current.fingerprint)
      ? failure
      : {
          status: "failed",
          reason: "repair_control_snapshot_changed",
          message: "canonical durable files changed after loading"
        };
  };

  const canonical = await loadCanonicalRunBinding({
    runRoot: input.runRoot,
    runId: input.runId,
    ...(input.expectedNormContext !== undefined
      ? { expectedNormContext: input.expectedNormContext }
      : {}),
    ...(input.expectedManifestHash !== undefined
      ? { expectedManifestHash: input.expectedManifestHash }
      : {}),
    ...(input.expectedAllowedCommandIds !== undefined
      ? { expectedAllowedCommandIds: input.expectedAllowedCommandIds }
      : {}),
    activeRunBinding: input.activeRunBinding,
    profileResourceRoot: input.profileResourceRoot,
    ...(input.onContextBoundary !== undefined
      ? { onContextBoundary: input.onContextBoundary }
      : {}),
    onContextLoaded: async () => input.onStoreLoadBoundary?.("after_norm_context")
  });
  if (canonical.status !== "ok") return failureAfterFingerprint(canonical);
  const { normContext } = canonical;

  const checkpoints = await loadCheckpointRecordsOrdered(input.runRoot, input.runId);
  if (checkpoints.status !== "ok") return failureAfterFingerprint(checkpoints);
  if (normContext !== null && checkpoints.records.some(
    ({ taskManifestHash }) => taskManifestHash !== normContext!.manifestHash
  )) {
    return failureAfterFingerprint({
      status: "failed",
      reason: "checkpoint_manifest_mismatch",
      message: "stored checkpoint does not match the canonical manifest"
    });
  }
  await input.onStoreLoadBoundary?.("after_checkpoints");

  const gate = await loadLatestTrustedGateBinding({
    runRoot: input.runRoot,
    runId: input.runId
  });
  if (gate.status === "failed") return failureAfterFingerprint(gate);
  await input.onStoreLoadBoundary?.("after_gate");

  const durableSnapshot = await observeRepairControlDurableSnapshot({
    runRoot: input.runRoot,
    runId: input.runId,
    sessionId: input.sessionId,
    normContext,
    initialFingerprint: initialFingerprint.fingerprint,
    onStoreLoadBoundary: input.onStoreLoadBoundary
  });
  if (durableSnapshot.status !== "ok") return failureAfterFingerprint(durableSnapshot);
  const {
    repairControl,
    readiness: repairControlReadiness,
    repairs,
    deliveries,
    repairResults,
    reconciliations,
    attempts,
    verification,
    finalObservations,
    trustedGates
  } = durableSnapshot.snapshot;

  const checkpointIds = new Set(checkpoints.records.map(({ checkpointId }) => checkpointId));
  if (verification.records.some(({ meta }) => !checkpointIds.has(meta.checkpointId))) {
    return failureAfterFingerprint({
      status: "failed",
      reason: "verification_checkpoint_mismatch",
      message: "stored verification references an unknown checkpoint"
    });
  }
  if (repairs.records.length > 0 && gate.status === "missing") {
    return failureAfterFingerprint({
      status: "failed",
      reason: "repair_gate_mismatch",
      message: "stored repair has no Gate record"
    });
  }
  if (repairs.records.some(({ packet }) => !checkpointIds.has(packet.targetCheckpointId))) {
    return failureAfterFingerprint({
      status: "failed",
      reason: "repair_checkpoint_mismatch",
      message: "stored repair references an unknown checkpoint"
    });
  }

  const completionRecordFiles = await loadCompletionClaimRecordFiles(input.runRoot, input.runId);
  if (completionRecordFiles.status !== "ok") return failureAfterFingerprint(completionRecordFiles);
  await input.onStoreLoadBoundary?.("after_completion");
  const completionClaims = await validateCompletionClaimRecords({
    runRoot: input.runRoot,
    runId: input.runId,
    records: completionRecordFiles.records,
    repairControl: repairControl.status === "ok" ? repairControl.snapshot : null
  });
  if (completionClaims.status !== "ok") return failureAfterFingerprint(completionClaims);

  let currentClaim: LoadedCompletionClaimRecord | null = null;
  if (repairControl.status === "ok" && repairControl.snapshot.state.kind === "completion_candidate") {
    const candidate = deriveCompletionCandidateFromSnapshot({
      runId: input.runId,
      repairControl: repairControl.snapshot,
      trustedGate: trustedGates.get(repairControl.snapshot.state.gateId) ?? {
        status: "failed",
        reason: "gate_missing",
        message: "trusted Gate decision is missing from the canonical snapshot"
      }
    });
    if (candidate.status !== "ok") {
      return failureAfterFingerprint({
        status: "failed",
        reason: candidate.reason,
        message: candidate.message
      });
    }
    const selected = selectCurrentCompletionClaim({
      records: completionClaims.records,
      candidateIdentity: candidate.candidateIdentity
    });
    if (selected.status !== "ok") return failureAfterFingerprint(selected);
    currentClaim = selected.record;
  }

  const finalObservation = projectFinalObservation({
    runId: input.runId,
    manifestHash: normContext?.manifestHash ?? null,
    normContextIdentity: normContext?.normContextIdentity ?? null,
    requiredFinalCommandIds: normContext?.verificationPlan.requiredFinalCommandIds ?? null,
    records: finalObservations.records,
    currentClaim,
    checkpoints: checkpoints.records,
    verification: verification.records,
    latestGate: gate
  });
  if (finalObservation.status !== "ok") return failureAfterFingerprint(finalObservation);

  const fallbackEvidenceTargetPlan = {
    requiredEvidenceTargets: [],
    obligationRequirements: [],
    requiredFinalCommandIds: [...input.activeRunBinding.requiredFinalCommandIds].sort(),
    commandMappings: []
  };
  const evidenceTargetPlan = normContext === null
    ? {
        ...fallbackEvidenceTargetPlan,
        fingerprint: fingerprintRunNormValue(fallbackEvidenceTargetPlan)
      }
    : buildSupervisorEvidenceTargetPlan(normContext);
  const admissionRecords = await loadSupervisorAdmissionRecords(
    input.runRoot,
    input.runId,
    {
      runId: input.runId,
      manifestHash: normContext?.manifestHash ?? input.activeRunBinding.manifestHash,
      normContextIdentity: normContext?.normContextIdentity ?? input.activeRunBinding.normContextIdentity,
      profileSelector: input.activeRunBinding.profileSelector,
      profileSourceIdentity: input.activeRunBinding.profileSourceIdentity,
      profileSourceFingerprint: input.activeRunBinding.profileSourceFingerprint,
      activeRunBinding: {
        ...input.activeRunBinding,
        allowedCommandIds: [...input.activeRunBinding.allowedCommandIds].sort(),
        requiredFinalCommandIds: [...input.activeRunBinding.requiredFinalCommandIds].sort()
      },
      evidenceTargetPlan
    },
    input.ignoredAdmissionStagingRecordId
  );
  if (admissionRecords.status !== "ok") return failureAfterFingerprint(admissionRecords);

  let admissionSource: SupervisorAdmissionSource | null = null;
  {
    const candidate = repairControl.status === "ok" && repairControl.snapshot.state.kind === "completion_candidate"
      ? deriveCompletionCandidateFromSnapshot({
          runId: input.runId,
          repairControl: repairControl.snapshot,
          trustedGate: trustedGates.get(repairControl.snapshot.state.gateId) ?? {
            status: "failed",
            reason: "gate_missing",
            message: "trusted Gate decision is missing from the canonical snapshot"
          }
        })
      : null;
    const binding = candidate?.status === "ok" ? candidate.binding : null;
    const finalObservationRecord = candidate?.status === "ok"
      ? finalObservations.records.find((record) => record.candidateIdentity === candidate.candidateIdentity) ?? null
      : null;
    const finalCheckpoint = finalObservationRecord === null
      ? null
      : checkpoints.records.find((record) => record.checkpointId === finalObservationRecord.finalCheckpointId) ?? null;
    const selectedFinalVerification = gate.status === "ok"
      ? gate.record.meta.selectedVerificationRecordIds.map((recordId) =>
          verification.records.find((record) => record.meta.recordId === recordId)
        )
      : [];
    const finalGate = finalObservationRecord === null
      || gate.status !== "ok"
      || gate.record.meta.gateId !== finalObservationRecord.finalGateId
      || selectedFinalVerification.some((record) => record === undefined)
      ? null
      : supervisorFinalGateFromCanonical({
          runId: input.runId,
          gateId: gate.record.meta.gateId,
          status: gate.record.packet.status,
          checkpointId: gate.record.packet.checkpointId,
          checkpointWorkspaceRevision: gate.checkpoint.workspaceRevision,
          selectedVerificationRecords: selectedFinalVerification.map((record) => record!),
          missingEvidenceIds: [...gate.record.meta.missingEvidenceIds],
          failedEvidenceIds: [...gate.record.meta.failedEvidenceIds],
          openObligationIds: [...gate.record.meta.openObligationIds]
        });
    let confirmedWorkspaceRevision = input.confirmedWorkspaceRevision;
    if (confirmedWorkspaceRevision === undefined && input.workspaceRoot !== undefined
        && (finalCheckpoint !== null || admissionRecords.records.length > 0 || input.onCanonicalAdmissionSource !== undefined)) {
      const captured = await captureWorkspaceRevision(input.workspaceRoot, {
        ignoredPathPrefixes: [relative(input.workspaceRoot, input.runRoot).replaceAll("\\", "/")]
      });
      if (captured.status !== "ok") {
        return failureAfterFingerprint({
          status: "failed",
          reason: "supervisor_admission_workspace_unavailable",
          message: "current workspace revision could not be confirmed"
        });
      }
      confirmedWorkspaceRevision = captured.revision;
    }
    if (confirmedWorkspaceRevision !== undefined && finalCheckpoint !== null
        && !revisionsEqual(confirmedWorkspaceRevision, finalCheckpoint.workspaceRevision)) {
      return failureAfterFingerprint({
        status: "failed",
        reason: "supervisor_admission_workspace_changed",
        message: "current workspace does not match the final checkpoint"
      });
    }
    if (confirmedWorkspaceRevision !== undefined && finalObservationRecord !== null
        && !revisionsEqual(confirmedWorkspaceRevision, finalObservationRecord.finalWorkspaceRevision)) {
      return failureAfterFingerprint({
        status: "failed",
        reason: "supervisor_admission_workspace_changed",
        message: "current workspace does not match the final candidate observation"
      });
    }
    if (confirmedWorkspaceRevision !== undefined) admissionSource = supervisorAdmissionSourceFromInput({
      runId: input.runId,
      manifestHash: normContext?.manifestHash ?? input.activeRunBinding.manifestHash,
      normContextIdentity: normContext?.normContextIdentity ?? input.activeRunBinding.normContextIdentity,
      profileSelector: input.activeRunBinding.profileSelector,
      profileSourceIdentity: input.activeRunBinding.profileSourceIdentity,
      profileSourceFingerprint: input.activeRunBinding.profileSourceFingerprint,
      profileSourceConfirmed: normContext !== null,
      activeRunBinding: input.activeRunBinding,
      completionClaim: currentClaim,
      completionCandidate: binding,
      finalCheckpoint,
      finalGate,
      finalObservation: finalObservationRecord,
      evidenceTargetPlan,
      finalVerificationRecords: selectedFinalVerification.flatMap((record) => record ? [record] : []),
      confirmedWorkspaceRevision,
      durableSourceFingerprint: supervisorAdmissionDurableSourceFingerprint(initialFingerprint.fingerprint)
    });
    if (admissionSource !== null) await input.onCanonicalAdmissionSource?.(admissionSource);
  }

  if (admissionSource === null
      && (admissionRecords.records.length > 0 || input.onCanonicalAdmissionSource !== undefined)) {
    return failureAfterFingerprint({
      status: "failed",
      reason: "supervisor_admission_workspace_unavailable",
      message: "current admission cannot be selected without a workspace revision"
    });
  }
  const selectedAdmission = admissionSource === null
    ? { status: "ok" as const, record: null, historicalRecordCount: 0 }
    : selectCurrentSupervisorAdmission(admissionRecords.records, admissionSource);
  if (selectedAdmission.status !== "ok") return failureAfterFingerprint(selectedAdmission);
  const admissionSummary = supervisorAdmissionStatusSummary(
    selectedAdmission.record,
    selectedAdmission.historicalRecordCount
  );

  await input.onSnapshotBoundary?.();
  const confirmedRepairControl = await confirmRepairControlDurableSnapshot({
    runRoot: input.runRoot,
    runId: input.runId,
    expected: durableSnapshot.snapshot
  });
  if (confirmedRepairControl.status !== "ok") return confirmedRepairControl;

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
      || repairControlReadiness.committedSequence !== repairControl.snapshot.committedSequence
      || repairControlReadiness.currentStateKind !== repairControl.snapshot.state.kind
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
        repairControlCommittedSequence: repairControl.snapshot.committedSequence,
        repairControlActiveRoundNumber: repairControl.snapshot.state.roundNumber,
        repairControlStateKind: repairControl.snapshot.state.kind,
        repairControlStopReason:
          repairControl.snapshot.state.kind === "stopped"
            ? repairControl.snapshot.state.reason
            : null,
        repairControlCounters: repairControl.snapshot.counters,
        repairControlPolicy: repairControl.snapshot.definition.policy,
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

  const reconcilForLatestResult =
    latestRepairResult === undefined
      ? null
      : reconciliations.records.find(
          (r) => r.record.resultRecordId === latestRepairResult.record.meta.resultRecordId
        ) ?? null;

  const currentRepairRound = repairControl.status === "ok"
    ? repairControl.snapshot.rounds.find(
        (round) => round.roundStorageId === repairControl.snapshot.state.roundStorageId
      )
    : undefined;
  const currentRepairRoundId = currentRepairRound !== undefined
    ? currentRepairRound.repairRoundId
    : reconcilForLatestResult?.record.repairRoundId
      ?? latestRepairResult?.repairRoundId
      ?? latestAttempt?.record.repairRoundId
      ?? null;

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
    ...finalObservation.projection,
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
    supervisorAdmissionPresent: admissionSummary.admissionPresent,
    supervisorAdmissionAttemptId: admissionSummary.attemptId,
    supervisorAdmissionEligibility: admissionSummary.eligibility,
    supervisorAdmissionDecision: admissionSummary.decision,
    supervisorAdmissionAdmittedCount: admissionSummary.admittedCount,
    supervisorAdmissionRejectedCount: admissionSummary.rejectedCount,
    supervisorAdmissionAuditStatus: admissionSummary.auditStatus,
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
  currentFinalObservationId: string | null;
  currentFinalVerificationEligibility: "eligible" | "ineligible" | null;
  currentFinalObservationCheckpointId: string | null;
  currentFinalObservationGateId: string | null;
  currentFinalObservationGateStatus: string | null;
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
  supervisorAdmissionPresent?: boolean;
  supervisorAdmissionAttemptId?: string | null;
  supervisorAdmissionEligibility?: "eligible" | "ineligible" | null;
  supervisorAdmissionDecision?: "admitted" | "partial" | "rejected" | "ineligible" | null;
  supervisorAdmissionAdmittedCount?: number;
  supervisorAdmissionRejectedCount?: number;
  supervisorAdmissionAuditStatus?: "passed" | "failed" | null;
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
    currentFinalObservationId: session.currentFinalObservationId,
    currentFinalVerificationEligibility: session.currentFinalVerificationEligibility,
    currentFinalObservationCheckpointId: session.currentFinalObservationCheckpointId,
    currentFinalObservationGateId: session.currentFinalObservationGateId,
    currentFinalObservationGateStatus: session.currentFinalObservationGateStatus,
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
    supervisorAdmissionPresent: session.supervisorAdmissionPresent,
    supervisorAdmissionAttemptId: session.supervisorAdmissionAttemptId,
    supervisorAdmissionEligibility: session.supervisorAdmissionEligibility,
    supervisorAdmissionDecision: session.supervisorAdmissionDecision,
    supervisorAdmissionAdmittedCount: session.supervisorAdmissionAdmittedCount,
    supervisorAdmissionRejectedCount: session.supervisorAdmissionRejectedCount,
    supervisorAdmissionAuditStatus: session.supervisorAdmissionAuditStatus,
    proofArtifactsWritten: false
  };
}
