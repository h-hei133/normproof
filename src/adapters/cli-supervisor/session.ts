import type {
  RepairControlCounters,
  RepairControlPolicy,
  RepairControlReadinessSummary,
  RepairControlStateKind,
  RepairControlStopReason
} from "../../runtime/repair-control/index.js";
import type { ActiveRunBinding } from "./session-lifecycle/active-run-binding/index.js";
import { emptyHandoffStatusProjection, type HandoffStatusProjection } from "./operator-handoff/status.js";

export type SessionStatus =
  | "created"
  | "attached"
  | "exiting"
  | "exited"
  | "failed";

export type SessionCheckpointRef = {
  id: string;
  createdAt: string;
  /** Stored on disk under the run layout; still not proof truth. */
  stored: boolean;
  recordPath?: string;
};

export type SupervisorSession = {
  sessionId: string;
  runId: string;
  agentCommand: string[];
  status: SessionStatus;
  checkpointCount: number;
  lastCheckpoint: SessionCheckpointRef | null;
  lastControlMessage: string | null;
  lastError: string | null;
  agentExitCode: number | null;
  agentExitSignal: NodeJS.Signals | null;
  childExitKind:
    | "normal"
    | "signal"
    | "forced"
    | "termination_unconfirmed"
    | "operation_settlement_unconfirmed"
    | null;
  proofArtifactsWritten: false;
  /** In-memory projection from anchored proof publication inspection — not proof truth. */
  publicationState: "none" | "valid" | "recovery_required" | "invalid";
  publicationCandidateIdentity: string | null;
  publicationInputIdentity: string | null;
  publicationCommitRecordIdentity: string | null;
  publicationVerdictStatus: string | null;
  publicationRecoveryRequired: boolean;
  publicationReason: string | null;
  workspaceRoot: string | null;
  runRoot: string | null;
  readonly activeRunBinding: ActiveRunBinding | null;
  readonly profileResourceRoot: string | null;
  /** Latest verification command id (not a record id). */
  lastVerificationCommandId: string | null;
  /** Latest verification record id from the verification store. */
  lastVerificationRecordId: string | null;
  /**
   * Compatibility alias: means lastVerificationCommandId only.
   * Never reinterpreted as a record id.
   */
  lastVerificationId: string | null;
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
  durableStateRestored: boolean;
  verificationAliases: Array<{ alias: number; commandId: string }>;
  ownershipCleanupStatus: "not_applicable" | "released" | "missing" | "retained" | "failed";
  ownershipCleanupError: string | null;
  /**
   * In-memory live child-input quarantine after write_outcome_unknown.
   * Not durable proof state; not restored into a newly attached child.
   */
  childInputQuarantined: boolean;
  /**
   * Durable store projection validity. Distinct from child-input quarantine.
   * When false, further run-mutating controls are blocked until controlled exit.
   */
  durableStateValid: boolean;
  durableStateInvalidReason: string | null;
  mutationsBlocked: boolean;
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
  supervisorAdmissionPresent: boolean;
  supervisorAdmissionAttemptId: string | null;
  supervisorAdmissionEligibility: "eligible" | "ineligible" | null;
  supervisorAdmissionDecision: "admitted" | "partial" | "rejected" | "ineligible" | null;
  supervisorAdmissionAdmittedCount: number;
  supervisorAdmissionRejectedCount: number;
  supervisorAdmissionAuditStatus: "passed" | "failed" | null;
  operatorHandoffStatus?: HandoffStatusProjection;
};

export type SessionProcessProjection = Pick<
  SupervisorSession,
  | "checkpointCount"
  | "lastCheckpoint"
  | "lastVerificationCommandId"
  | "lastVerificationRecordId"
  | "lastVerificationId"
  | "lastGateStatus"
  | "lastGateId"
  | "lastRepairPacketId"
  | "lastDeliveryId"
  | "lastDeliveryPacketType"
  | "lastDeliveryStatus"
  | "proofArtifactsWritten"
  | "durableStateRestored"
> & {
  lastRepairResultRecordId?: string | null;
  currentCompletionClaimRecordId?: string | null;
  currentCompletionClaimId?: string | null;
  currentCompletionClaimCommittedSequence?: number | null;
  currentCompletionClaimGateId?: string | null;
  currentCompletionClaimCheckpointId?: string | null;
  currentFinalObservationId?: string | null;
  currentFinalVerificationEligibility?: "eligible" | "ineligible" | null;
  currentFinalObservationCheckpointId?: string | null;
  currentFinalObservationGateId?: string | null;
  currentFinalObservationGateStatus?: string | null;
  lastReconciliationResultRecordId?: string | null;
  lastReconciliationStatus?: string | null;
  lastReconciliationCheckpointId?: string | null;
  lastReconciliationGateStatus?: string | null;
  lastReconciliationAttemptStatus?: string | null;
  lastReconciliationAttemptReason?: string | null;
  lastReconciliationAttemptId?: string | null;
  currentRepairRoundId?: string | null;
  repairRoundAwaitingReconciliation?: boolean;
  repairRoundStoppedBeforeReconciliation?: boolean;
  repairControlLoopId?: string | null;
  repairControlCommittedSequence?: number | null;
  repairControlActiveRoundNumber?: number | null;
  repairControlStateKind?: RepairControlStateKind | null;
  repairControlStopReason?: RepairControlStopReason | null;
  repairControlCounters?: RepairControlCounters | null;
  repairControlPolicy?: RepairControlPolicy | null;
  repairControlReadiness?: RepairControlReadinessSummary | null;
  repairControlAdmissionState?: "absent";
  repairControlRestorationStatus?: "absent" | "restored";
  supervisorAdmissionPresent?: boolean;
  supervisorAdmissionAttemptId?: string | null;
  supervisorAdmissionEligibility?: "eligible" | "ineligible" | null;
  supervisorAdmissionDecision?: "admitted" | "partial" | "rejected" | "ineligible" | null;
  supervisorAdmissionAdmittedCount?: number;
  supervisorAdmissionRejectedCount?: number;
    supervisorAdmissionAuditStatus?: "passed" | "failed" | null;
  operatorHandoffStatus?: HandoffStatusProjection;
};

export type CreateSessionInput = {
  sessionId?: string;
  runId?: string;
  agentCommand: string[];
  workspaceRoot?: string;
  runRoot?: string;
  activeRunBinding?: ActiveRunBinding;
  profileResourceRoot?: string;
  processProjection?: SessionProcessProjection;
  verificationAliases?: Array<{ alias: number; commandId: string }>;
};

function compactId(prefix: string): string {
  const stamp = Date.now().toString(36);
  return `${prefix}_${stamp}`;
}

export function createSession(input: CreateSessionInput): SupervisorSession {
  if (!Array.isArray(input.agentCommand) || input.agentCommand.length === 0) {
    throw new Error("agentCommand must be a non-empty string array");
  }
  const projection = input.processProjection;
  return {
    sessionId: input.sessionId ?? compactId("session"),
    runId: input.runId ?? compactId("run"),
    agentCommand: [...input.agentCommand],
    status: "created",
    checkpointCount: projection?.checkpointCount ?? 0,
    lastCheckpoint: projection?.lastCheckpoint ?? null,
    lastControlMessage: null,
    lastError: null,
    agentExitCode: null,
    agentExitSignal: null,
    childExitKind: null,
    proofArtifactsWritten: projection?.proofArtifactsWritten ?? false,
    workspaceRoot: input.workspaceRoot ?? null,
    runRoot: input.runRoot ?? null,
    activeRunBinding: input.activeRunBinding ?? null,
    profileResourceRoot: input.profileResourceRoot ?? null,
    lastVerificationCommandId:
      projection?.lastVerificationCommandId ??
      projection?.lastVerificationId ??
      null,
    lastVerificationRecordId: projection?.lastVerificationRecordId ?? null,
    // Compatibility: lastVerificationId is always the command id.
    lastVerificationId:
      projection?.lastVerificationCommandId ??
      projection?.lastVerificationId ??
      null,
    lastGateStatus: projection?.lastGateStatus ?? null,
    lastGateId: projection?.lastGateId ?? null,
    lastRepairPacketId: projection?.lastRepairPacketId ?? null,
    lastRepairResultRecordId: projection?.lastRepairResultRecordId ?? null,
    currentCompletionClaimRecordId: projection?.currentCompletionClaimRecordId ?? null,
    currentCompletionClaimId: projection?.currentCompletionClaimId ?? null,
    currentCompletionClaimCommittedSequence:
      projection?.currentCompletionClaimCommittedSequence ?? null,
    currentCompletionClaimGateId: projection?.currentCompletionClaimGateId ?? null,
    currentCompletionClaimCheckpointId: projection?.currentCompletionClaimCheckpointId ?? null,
    currentFinalObservationId: projection?.currentFinalObservationId ?? null,
    currentFinalVerificationEligibility: projection?.currentFinalVerificationEligibility ?? null,
    currentFinalObservationCheckpointId: projection?.currentFinalObservationCheckpointId ?? null,
    currentFinalObservationGateId: projection?.currentFinalObservationGateId ?? null,
    currentFinalObservationGateStatus: projection?.currentFinalObservationGateStatus ?? null,
    lastReconciliationResultRecordId: projection?.lastReconciliationResultRecordId ?? null,
    lastReconciliationStatus: projection?.lastReconciliationStatus ?? null,
    lastReconciliationCheckpointId: projection?.lastReconciliationCheckpointId ?? null,
    lastReconciliationGateStatus: projection?.lastReconciliationGateStatus ?? null,
    lastReconciliationAttemptStatus: projection?.lastReconciliationAttemptStatus ?? null,
    lastReconciliationAttemptReason: projection?.lastReconciliationAttemptReason ?? null,
    lastReconciliationAttemptId: projection?.lastReconciliationAttemptId ?? null,
    currentRepairRoundId: projection?.currentRepairRoundId ?? null,
    repairRoundAwaitingReconciliation: projection?.repairRoundAwaitingReconciliation ?? false,
    repairRoundStoppedBeforeReconciliation:
      projection?.repairRoundStoppedBeforeReconciliation ?? false,
    lastDeliveryId: projection?.lastDeliveryId ?? null,
    lastDeliveryPacketType: projection?.lastDeliveryPacketType ?? null,
    lastDeliveryStatus: projection?.lastDeliveryStatus ?? null,
    durableStateRestored: projection?.durableStateRestored ?? false,
    verificationAliases: (input.verificationAliases ?? []).map((entry) => ({ ...entry })),
    ownershipCleanupStatus: "not_applicable",
    ownershipCleanupError: null,
    childInputQuarantined: false,
    durableStateValid: true,
    durableStateInvalidReason: null,
    mutationsBlocked: false,
    repairControlLoopId: projection?.repairControlLoopId ?? null,
    repairControlCommittedSequence: projection?.repairControlCommittedSequence ?? null,
    repairControlActiveRoundNumber: projection?.repairControlActiveRoundNumber ?? null,
    repairControlStateKind: projection?.repairControlStateKind ?? null,
    repairControlStopReason: projection?.repairControlStopReason ?? null,
    repairControlCounters: projection?.repairControlCounters ?? null,
    repairControlPolicy: projection?.repairControlPolicy ?? null,
    repairControlReadiness: projection?.repairControlReadiness ?? null,
    repairControlAdmissionState: projection?.repairControlAdmissionState ?? "absent",
    repairControlRestorationStatus: projection?.repairControlRestorationStatus ?? "absent",
    supervisorAdmissionPresent: projection?.supervisorAdmissionPresent ?? false,
    supervisorAdmissionAttemptId: projection?.supervisorAdmissionAttemptId ?? null,
    supervisorAdmissionEligibility: projection?.supervisorAdmissionEligibility ?? null,
    supervisorAdmissionDecision: projection?.supervisorAdmissionDecision ?? null,
    supervisorAdmissionAdmittedCount: projection?.supervisorAdmissionAdmittedCount ?? 0,
    supervisorAdmissionRejectedCount: projection?.supervisorAdmissionRejectedCount ?? 0,
    supervisorAdmissionAuditStatus: projection?.supervisorAdmissionAuditStatus ?? null,
    operatorHandoffStatus: projection?.operatorHandoffStatus ?? emptyHandoffStatusProjection(),
    publicationState: "none",
    publicationCandidateIdentity: null,
    publicationInputIdentity: null,
    publicationCommitRecordIdentity: null,
    publicationVerdictStatus: null,
    publicationRecoveryRequired: false,
    publicationReason: null
  };
}

/**
 * Mark durable projection invalid without erasing the last successfully applied
 * durable fields. Blocks further run mutations; status/exit remain available.
 */
export function markDurableStateInvalid(
  session: SupervisorSession,
  reason: string
): SupervisorSession {
  return {
    ...session,
    durableStateValid: false,
    durableStateInvalidReason: reason,
    mutationsBlocked: true,
    proofArtifactsWritten: false,
    lastControlMessage: `durable state invalid: ${reason}`
  };
}

/**
 * Keep only approved live safety fields from an operation when its durable
 * records cannot be validated. Durable process fields remain from the last
 * validated session and must never be copied from the local operation state.
 */
export function preserveLiveSafetyState(
  validated: SupervisorSession,
  local: SupervisorSession
): SupervisorSession {
  return {
    ...validated,
    status: local.status,
    lastError: local.lastError,
    agentExitCode: local.agentExitCode,
    agentExitSignal: local.agentExitSignal,
    childExitKind: local.childExitKind,
    ownershipCleanupStatus: local.ownershipCleanupStatus,
    ownershipCleanupError: local.ownershipCleanupError,
    childInputQuarantined: local.childInputQuarantined
  };
}

export function clearDurableStateInvalid(session: SupervisorSession): SupervisorSession {
  return {
    ...session,
    durableStateValid: true,
    durableStateInvalidReason: null,
    mutationsBlocked: false
  };
}

export function markAttached(session: SupervisorSession): SupervisorSession {
  return {
    ...session,
    status: "attached",
    lastError: null
  };
}

export function markLaunchFailed(session: SupervisorSession, error: string): SupervisorSession {
  return {
    ...session,
    status: "failed",
    lastError: error
  };
}

export function markAgentExited(
  session: SupervisorSession,
  input: {
    exitCode: number | null;
    signal: NodeJS.Signals | null;
    kind: "normal" | "signal" | "forced";
  }
): SupervisorSession {
  return {
    ...session,
    status: "exited",
    agentExitCode: input.exitCode,
    agentExitSignal: input.signal,
    childExitKind: input.kind
  };
}

export function markChildFailed(
  session: SupervisorSession,
  input: {
    error: string;
    exitCode: number | null;
    signal: NodeJS.Signals | null;
    settlementKind: "normal" | "signal" | "forced";
  }
): SupervisorSession {
  return {
    ...session,
    status: "failed",
    lastError: input.error,
    agentExitCode: input.exitCode,
    agentExitSignal: input.signal,
    childExitKind: input.settlementKind
  };
}

export function markTerminationUnconfirmed(
  session: SupervisorSession,
  error: string
): SupervisorSession {
  return {
    ...session,
    status: "failed",
    lastError: error,
    childExitKind: "termination_unconfirmed"
  };
}

export function markOperationSettlementUnconfirmed(
  session: SupervisorSession
): SupervisorSession {
  return {
    ...session,
    status: "failed",
    lastError: "operation_settlement_unconfirmed",
    childExitKind: "operation_settlement_unconfirmed"
  };
}

export function recordOwnershipCleanup(
  session: SupervisorSession,
  status: "released" | "missing"
): SupervisorSession {
  return {
    ...session,
    ownershipCleanupStatus: status,
    ownershipCleanupError: null
  };
}

export function markOwnershipRetained(session: SupervisorSession): SupervisorSession {
  return {
    ...session,
    ownershipCleanupStatus: "retained",
    ownershipCleanupError: null
  };
}

export function markOwnershipCleanupFailed(
  session: SupervisorSession,
  error: string
): SupervisorSession {
  return {
    ...session,
    status: "failed",
    lastError: session.lastError === null ? error : `${error}; child=${session.lastError}`,
    ownershipCleanupStatus: "failed",
    ownershipCleanupError: error
  };
}

export function markExiting(session: SupervisorSession): SupervisorSession {
  return {
    ...session,
    status: "exiting"
  };
}

export function recordControlMessage(session: SupervisorSession, message: string): SupervisorSession {
  return {
    ...session,
    lastControlMessage: message
  };
}

export function quarantineChildInput(session: SupervisorSession): SupervisorSession {
  return {
    ...session,
    childInputQuarantined: true
  };
}

export function recordDeliveryResult(
  session: SupervisorSession,
  input: {
    deliveryId: string;
    packetType: "task" | "repair";
    deliveryStatus: "sent" | "failed" | "unknown";
  }
): SupervisorSession {
  const next: SupervisorSession = {
    ...session,
    lastDeliveryId: input.deliveryId,
    lastDeliveryPacketType: input.packetType,
    lastDeliveryStatus: input.deliveryStatus
  };
  // Unknown write immediately quarantines the current attached child input only.
  return input.deliveryStatus === "unknown" ? quarantineChildInput(next) : next;
}

/**
 * Shared live/restored semantics for abnormal-round status.
 * awaiting: latest accepted result has no canonical reconciliation for that identity.
 * stopped: no unreconnciled latest result, and at least one early attempt exists
 * (so a reconcile request stopped before canonical observation).
 * When the latest result is canonically reconciled, both flags are false even if
 * later attempts exist for other request ids.
 */
export function projectRepairRoundAbnormalStatus(input: {
  hasLatestRepairResult: boolean;
  hasCanonicalForLatestResult: boolean;
  hasAnyAttempt: boolean;
}): {
  repairRoundAwaitingReconciliation: boolean;
  repairRoundStoppedBeforeReconciliation: boolean;
} {
  const awaiting =
    input.hasLatestRepairResult && !input.hasCanonicalForLatestResult;
  const stopped =
    !awaiting && !input.hasCanonicalForLatestResult && input.hasAnyAttempt;
  return {
    repairRoundAwaitingReconciliation: awaiting,
    repairRoundStoppedBeforeReconciliation: stopped
  };
}

function sessionAbnormalRoundFlags(session: SupervisorSession, hasAnyAttempt: boolean) {
  const hasLatestRepairResult = session.lastRepairResultRecordId !== null;
  const hasCanonicalForLatestResult =
    session.lastRepairResultRecordId !== null &&
    session.lastReconciliationResultRecordId !== null &&
    session.lastRepairResultRecordId === session.lastReconciliationResultRecordId;
  return projectRepairRoundAbnormalStatus({
    hasLatestRepairResult,
    hasCanonicalForLatestResult,
    hasAnyAttempt
  });
}

export function recordRepairIntake(
  session: SupervisorSession,
  resultRecordId: string,
  options?: { repairRoundId?: string | null }
): SupervisorSession {
  const next: SupervisorSession = {
    ...session,
    lastRepairResultRecordId: resultRecordId,
    currentRepairRoundId:
      options?.repairRoundId !== undefined && options.repairRoundId !== null
        ? options.repairRoundId
        : session.currentRepairRoundId
  };
  // Preserve attempt history presence for flag projection (attempts remain on disk;
  // live session only tracks the latest attempt id when one was recorded this session).
  const hasAnyAttempt = next.lastReconciliationAttemptId !== null;
  return {
    ...next,
    ...sessionAbnormalRoundFlags(next, hasAnyAttempt)
  };
}

export function recordRepairReconciliation(
  session: SupervisorSession,
  input: {
    resultRecordId: string;
    status: string;
    checkpointId: string | null;
    gateStatus: string | null;
    /** Verification record id from the store (not a command id). */
    verificationRecordId?: string | null;
    /** Verification command id from the store. */
    verificationCommandId?: string | null;
    lastCheckpoint?: SessionCheckpointRef | null;
    checkpointCount?: number;
    lastGateStatus?: string | null;
    lastGateId?: string | null;
    repairRoundId?: string | null;
  }
): SupervisorSession {
  const nextCheckpoint =
    input.lastCheckpoint !== undefined ? input.lastCheckpoint : session.lastCheckpoint;
  const nextCount =
    input.checkpointCount !== undefined
      ? input.checkpointCount
      : input.checkpointId !== null &&
          session.lastCheckpoint?.id !== input.checkpointId
        ? session.checkpointCount + 1
        : session.checkpointCount;
  const nextCommandId =
    input.verificationCommandId !== undefined
      ? input.verificationCommandId
      : session.lastVerificationCommandId;
  const nextRecordId =
    input.verificationRecordId !== undefined
      ? input.verificationRecordId
      : session.lastVerificationRecordId;
  const next: SupervisorSession = {
    ...session,
    lastRepairResultRecordId: input.resultRecordId,
    lastReconciliationResultRecordId: input.resultRecordId,
    lastReconciliationStatus: input.status,
    lastReconciliationCheckpointId: input.checkpointId,
    lastReconciliationGateStatus: input.gateStatus,
    lastCheckpoint: nextCheckpoint,
    checkpointCount: nextCount,
    lastVerificationCommandId: nextCommandId,
    lastVerificationRecordId: nextRecordId,
    lastVerificationId: nextCommandId,
    lastGateStatus:
      input.lastGateStatus !== undefined
        ? input.lastGateStatus
        : input.gateStatus !== null
          ? input.gateStatus
          : session.lastGateStatus,
    lastGateId:
      input.lastGateId !== undefined ? input.lastGateId : session.lastGateId,
    currentRepairRoundId:
      input.repairRoundId !== undefined ? input.repairRoundId : session.currentRepairRoundId
  };
  const hasAnyAttempt = next.lastReconciliationAttemptId !== null;
  return {
    ...next,
    ...sessionAbnormalRoundFlags(next, hasAnyAttempt)
  };
}

/** Merge a durable projection into the live session after storage. */
export function applyDurableProcessProjection(
  session: SupervisorSession,
  projection: SessionProcessProjection
): SupervisorSession {
  return {
    ...session,
    checkpointCount: projection.checkpointCount,
    lastCheckpoint: projection.lastCheckpoint,
    lastVerificationCommandId:
      projection.lastVerificationCommandId ?? projection.lastVerificationId ?? null,
    lastVerificationRecordId: projection.lastVerificationRecordId ?? null,
    lastVerificationId:
      projection.lastVerificationCommandId ?? projection.lastVerificationId ?? null,
    lastGateStatus: projection.lastGateStatus,
    lastGateId: projection.lastGateId ?? null,
    lastRepairPacketId: projection.lastRepairPacketId,
    lastRepairResultRecordId: projection.lastRepairResultRecordId ?? null,
    currentCompletionClaimRecordId: projection.currentCompletionClaimRecordId ?? null,
    currentCompletionClaimId: projection.currentCompletionClaimId ?? null,
    currentCompletionClaimCommittedSequence:
      projection.currentCompletionClaimCommittedSequence ?? null,
    currentCompletionClaimGateId: projection.currentCompletionClaimGateId ?? null,
    currentCompletionClaimCheckpointId: projection.currentCompletionClaimCheckpointId ?? null,
    currentFinalObservationId: projection.currentFinalObservationId ?? null,
    currentFinalVerificationEligibility: projection.currentFinalVerificationEligibility ?? null,
    currentFinalObservationCheckpointId: projection.currentFinalObservationCheckpointId ?? null,
    currentFinalObservationGateId: projection.currentFinalObservationGateId ?? null,
    currentFinalObservationGateStatus: projection.currentFinalObservationGateStatus ?? null,
    lastReconciliationResultRecordId: projection.lastReconciliationResultRecordId ?? null,
    lastReconciliationStatus: projection.lastReconciliationStatus ?? null,
    lastReconciliationCheckpointId: projection.lastReconciliationCheckpointId ?? null,
    lastReconciliationGateStatus: projection.lastReconciliationGateStatus ?? null,
    lastReconciliationAttemptStatus: projection.lastReconciliationAttemptStatus ?? null,
    lastReconciliationAttemptReason: projection.lastReconciliationAttemptReason ?? null,
    lastReconciliationAttemptId: projection.lastReconciliationAttemptId ?? null,
    currentRepairRoundId: projection.currentRepairRoundId ?? null,
    repairRoundAwaitingReconciliation: projection.repairRoundAwaitingReconciliation ?? false,
    repairRoundStoppedBeforeReconciliation:
      projection.repairRoundStoppedBeforeReconciliation ?? false,
    lastDeliveryId: projection.lastDeliveryId,
    lastDeliveryPacketType: projection.lastDeliveryPacketType,
    lastDeliveryStatus: projection.lastDeliveryStatus,
    repairControlLoopId: projection.repairControlLoopId ?? null,
    repairControlCommittedSequence: projection.repairControlCommittedSequence ?? null,
    repairControlActiveRoundNumber: projection.repairControlActiveRoundNumber ?? null,
    repairControlStateKind: projection.repairControlStateKind ?? null,
    repairControlStopReason: projection.repairControlStopReason ?? null,
    repairControlCounters: projection.repairControlCounters ?? null,
    repairControlPolicy: projection.repairControlPolicy ?? null,
    repairControlReadiness: projection.repairControlReadiness ?? null,
    repairControlAdmissionState: projection.repairControlAdmissionState ?? "absent",
    repairControlRestorationStatus: projection.repairControlRestorationStatus ?? "absent",
    supervisorAdmissionPresent: projection.supervisorAdmissionPresent ?? false,
    supervisorAdmissionAttemptId: projection.supervisorAdmissionAttemptId ?? null,
    supervisorAdmissionEligibility: projection.supervisorAdmissionEligibility ?? null,
    supervisorAdmissionDecision: projection.supervisorAdmissionDecision ?? null,
    supervisorAdmissionAdmittedCount: projection.supervisorAdmissionAdmittedCount ?? 0,
    supervisorAdmissionRejectedCount: projection.supervisorAdmissionRejectedCount ?? 0,
    supervisorAdmissionAuditStatus: projection.supervisorAdmissionAuditStatus ?? null,
    proofArtifactsWritten: false,
    // Preserve live publication projection; only inspectProofPublication updates it.
    publicationState: session.publicationState,
    publicationCandidateIdentity: session.publicationCandidateIdentity,
    publicationInputIdentity: session.publicationInputIdentity,
    publicationCommitRecordIdentity: session.publicationCommitRecordIdentity,
    publicationVerdictStatus: session.publicationVerdictStatus,
    publicationRecoveryRequired: session.publicationRecoveryRequired,
    publicationReason: session.publicationReason,
    durableStateRestored: projection.durableStateRestored
  };
}

/**
 * Record an early reconcile attempt. Never marks a result reconciled and never
 * overwrites canonical reconciliation identity fields.
 */
export function recordReconciliationAttempt(
  session: SupervisorSession,
  input: {
    attemptId: string;
    status: string;
    reason: string;
    requestedResultRecordId: string;
    repairRoundId?: string | null;
  }
): SupervisorSession {
  const next: SupervisorSession = {
    ...session,
    lastReconciliationAttemptId: input.attemptId,
    lastReconciliationAttemptStatus: input.status,
    lastReconciliationAttemptReason: input.reason,
    currentRepairRoundId:
      input.repairRoundId !== undefined && input.repairRoundId !== null
        ? input.repairRoundId
        : session.currentRepairRoundId
  };
  // Attempt recorded: hasAnyAttempt is true; do not set lastReconciliationResultRecordId.
  return {
    ...next,
    ...sessionAbnormalRoundFlags(next, true)
  };
}

export function recordStoredCheckpoint(
  session: SupervisorSession,
  input: {
    record: { checkpointId: string; createdAt: string };
    recordPath: string;
  }
): SupervisorSession {
  const nextCount =
    session.lastCheckpoint?.id === input.record.checkpointId
      ? session.checkpointCount
      : session.checkpointCount + 1;
  return {
    ...session,
    checkpointCount: nextCount,
    lastCheckpoint: {
      id: input.record.checkpointId,
      createdAt: input.record.createdAt,
      stored: true,
      // Canonical relative path under the run root (not absolute machine paths).
      recordPath: `checkpoints/${input.record.checkpointId}.json`
    },
    lastControlMessage: `checkpoint ${input.record.checkpointId} stored`
  };
}

export function recordVerification(
  session: SupervisorSession,
  input: {
    capture: {
      packet: { commandId: string };
      meta: { recordId: string; commandId: string };
    };
    checkpoint: {
      record: { checkpointId: string; createdAt: string };
      recordPath: string;
    };
  }
): SupervisorSession {
  const commandId = input.capture.meta.commandId;
  const recordId = input.capture.meta.recordId;
  const withVerification: SupervisorSession = {
    ...session,
    lastVerificationCommandId: commandId,
    lastVerificationRecordId: recordId,
    lastVerificationId: commandId,
    lastControlMessage: `verification ${commandId} stored`
  };
  return recordStoredCheckpoint(withVerification, input.checkpoint);
}

export function recordGateResult(
  session: SupervisorSession,
  result: { built: { status: string }; resultPath?: string; meta?: { gateId: string } }
): SupervisorSession {
  let gateId = result.meta?.gateId ?? session.lastGateId;
  if (result.resultPath !== undefined) {
    const base = result.resultPath.split(/[\\/]/).pop() ?? "";
    if (base.endsWith(".json")) {
      gateId = base.slice(0, -".json".length);
    }
  }
  return {
    ...session,
    lastGateStatus: result.built.status,
    lastGateId: gateId,
    lastControlMessage: `gate status ${result.built.status}`
  };
}

export function recordRepairResult(
  session: SupervisorSession,
  result: { packet: { repairPacketId: string } }
): SupervisorSession {
  return {
    ...session,
    lastRepairPacketId: result.packet.repairPacketId,
    lastControlMessage: `repair packet ${result.packet.repairPacketId} stored`
  };
}

export function applyPublicationProjection(
  session: SupervisorSession,
  projection: {
    publicationState: SupervisorSession["publicationState"];
    publicationCandidateIdentity: string | null;
    publicationInputIdentity: string | null;
    publicationCommitRecordIdentity: string | null;
    publicationVerdictStatus: string | null;
    publicationRecoveryRequired: boolean;
    publicationReason: string | null;
    proofArtifactsWritten?: boolean;
    mutationsBlocked?: boolean;
  }
): SupervisorSession {
  return {
    ...session,
    publicationState: projection.publicationState,
    publicationCandidateIdentity: projection.publicationCandidateIdentity,
    publicationInputIdentity: projection.publicationInputIdentity,
    publicationCommitRecordIdentity: projection.publicationCommitRecordIdentity,
    publicationVerdictStatus: projection.publicationVerdictStatus,
    publicationRecoveryRequired: projection.publicationRecoveryRequired,
    publicationReason: projection.publicationReason,
    proofArtifactsWritten: false,
    mutationsBlocked: projection.mutationsBlocked ?? session.mutationsBlocked
  };
}
