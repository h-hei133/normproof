import type { StoreGateResultResult } from "../../runtime/agent-gate/index.js";
import type { StoreRepairPacketResult } from "../../runtime/agent-repair/index.js";
import type { CreateStoredCheckpointResult } from "../../runtime/checkpoint/index.js";
import type { RunVerificationResult } from "../../runtime/verification/index.js";
import type { PacketSendResult } from "./packet-delivery/send.js";
import type { StoreRepairResultResult } from "../../runtime/agent-reconciliation/index.js";
import type { ReconcileRepairResult } from "../../runtime/agent-reconciliation/index.js";
import type { CompletionClaimIntakeResult } from "../../runtime/agent-completion/index.js";
import type { ObserveFinalCandidateResult } from "../../runtime/final-candidate-observation/index.js";
import type { SupervisorSession } from "./session.js";
import type { SupervisorAdmissionExecutionResult } from "./supervisor-admission/execution.js";
import type { HandoffActionResult } from "./operator-handoff/execution.js";
import { emptyHandoffStatusProjection } from "./operator-handoff/status.js";
import { formatVerificationAliases } from "./verification-control/aliases.js";
import { SUPPORTED_COMMANDS } from "./command/command-model.js";
import { deriveOperatorGuidance } from "./operator-guidance/projection.js";

export { SUPPORTED_COMMANDS } from "./command/command-model.js";

export type ControlOutputError =
  | "unknown_empty"
  | "checkpoint_not_configured"
  | "verification_not_configured"
  | "verification_id_missing"
  | "verification_result_missing"
  | "gate_result_missing"
  | "repair_result_missing"
  | "repair_intake_result_missing"
  | "repair_control_result_missing"
  | "completion_claim_result_missing"
  | "controlled_execution_result_missing"
  | "bounded_advancement_result_missing"
  | "repair_reconciliation_result_missing"
  | "final_observation_result_missing"
  | "delivery_target_invalid"
  | "handoff_kind_invalid"
  | "handoff_id_missing"
  | "handoff_id_invalid"
  | "handoff_result_missing"
  | "delivery_result_missing"
  | "child_input_quarantined";

export function renderControlError(code: ControlOutputError): string {
  switch (code) {
    case "unknown_empty":
      return `error: unknown /np command; supported: ${SUPPORTED_COMMANDS}`;
    case "checkpoint_not_configured":
      return "error: checkpoint storage is not configured for this session";
    case "verification_not_configured":
      return "error: verification configuration is not configured for this session";
    case "verification_id_missing":
      return "error: /np verify requires a command id";
    case "verification_result_missing":
      return "error: verification capture did not return a result";
    case "gate_result_missing":
      return "error: gate builder did not return a result";
    case "repair_result_missing":
      return "error: repair builder did not return a result";
    case "repair_intake_result_missing":
      return "error: repair result intake did not return a result";
    case "repair_control_result_missing":
      return "error: repair control operation did not return a result";
    case "completion_claim_result_missing":
      return "error: completion claim intake did not return a result";
    case "controlled_execution_result_missing":
      return "error: controlled execution did not return a result";
    case "bounded_advancement_result_missing":
      return "error: bounded advancement did not return a result";
    case "repair_reconciliation_result_missing":
      return "error: repair reconciliation did not return a result";
    case "final_observation_result_missing":
      return "error: final candidate observation did not return a result";
    case "delivery_target_invalid":
      return "error: delivery target must be exactly task or repair";
    case "handoff_kind_invalid":
      return "error: handoff kind must be exactly task or repair";
    case "handoff_id_missing":
      return "error: /np confirm handoff requires exactly one handoff id";
    case "handoff_id_invalid":
      return "error: /np confirm handoff requires a valid handoff id";
    case "handoff_result_missing":
      return "error: operator handoff did not return a result";
    case "delivery_result_missing":
      return "error: packet delivery did not return a result";
    case "child_input_quarantined":
      return "error: child input is quarantined after unknown delivery; only /np status and /np exit are available; partial packet input cannot be ruled out; not proof truth";
  }
}

export function renderDurableMutationsBlocked(session: {
  durableStateInvalidReason: string | null;
}): string {
  return [
    "normproof control failed",
    "reason=durable_state_invalid",
    `message=${session.durableStateInvalidReason ?? "durable state cannot be validated"}`,
    "mutationsBlocked=true",
    "durableStateValid=false",
    "proofArtifactsWritten=false",
    "note=durable state validation failure restricts the current child to status and exit; no control or ordinary input is forwarded; not child-input quarantine; not proof truth"
  ].join("\n");
}

export function renderUnknownCommand(commandLine: string): string {
  return `error: unknown /np command: ${commandLine}; supported: ${SUPPORTED_COMMANDS}`;
}

export function renderExit(): string {
  return "normproof supervisor exiting";
}

export function renderStatus(session: SupervisorSession): string {
  const handoff = session.operatorHandoffStatus ?? emptyHandoffStatusProjection();
  const guidance = deriveOperatorGuidance(session);
  const handoffLine = (prefix: string, entry: typeof handoff.task): string[] => [
    `${prefix}State=${entry.state}`,
    `${prefix}HandoffId=${entry.handoffId ?? "none"}`,
    `${prefix}ConfirmationId=${entry.confirmationId ?? "none"}`,
    `${prefix}PacketId=${entry.packetId ?? "none"}`,
    `${prefix}PacketHash=${entry.packetHash ?? "none"}`,
    `${prefix}Reason=${entry.reason ?? "none"}`,
    `${prefix}NextOperatorAction=${entry.nextOperatorAction.replace(/[\r\n]+/gu, " ").slice(0, 512)}`
  ];
  return [
    "normproof supervisor status",
    `guidance.workflowPhase=${guidance.workflowPhase}`,
    `guidance.operatorCondition=${guidance.operatorCondition}`,
    `guidance.actionKind=${guidance.actionKind}`,
    `guidance.reason=${guidance.reason}`,
    `guidance.recommendedCommand=${guidance.recommendedCommand ?? "none"}`,
    `guidance.requiresExternalInput=${guidance.requiresExternalInput}`,
    `guidance.blockingClass=${guidance.blockingClass}`,
    `guidance.sourceOwner=${guidance.sourceOwner}`,
    `guidance.previewAvailable=${guidance.previewAvailable}`,
    `guidance.publicationAvailable=${guidance.publicationAvailable}`,
    `guidance.proofEvidence=${guidance.proofEvidence}`,
    `guidance.proofTruth=${guidance.proofTruth}`,
    `guidance.finalizationAllowed=${guidance.finalizationAllowed}`,
    `sessionId=${session.sessionId}`,
    `runId=${session.runId}`,
    `status=${session.status}`,
    `liveSessionStatus=${session.status}`,
    `durableStateRestored=${session.durableStateRestored}`,
    `repairControlRestorationStatus=${session.repairControlRestorationStatus}`,
    `repairControlAdmissionState=${session.repairControlAdmissionState}`,
    `repairControlLoopId=${session.repairControlLoopId ?? "none"}`,
    `repairControlCommittedSequence=${session.repairControlCommittedSequence ?? "none"}`,
    `repairControlActiveRoundNumber=${session.repairControlActiveRoundNumber ?? "none"}`,
    `repairControlStateKind=${session.repairControlStateKind ?? "none"}`,
    `repairControlStopReason=${session.repairControlStopReason ?? "none"}`,
    `repairControlCounters=${session.repairControlCounters === null ? "none" : JSON.stringify(session.repairControlCounters)}`,
    `repairControlPolicy=${session.repairControlPolicy === null ? "none" : JSON.stringify(session.repairControlPolicy)}`,
    `repairControlReadinessKind=${session.repairControlReadiness?.readinessKind ?? "none"}`,
    `repairControlNextControlKind=${session.repairControlReadiness?.nextControlKind ?? "none"}`,
    `repairControlIntentKind=${session.repairControlReadiness?.intentKind ?? "none"}`,
    `repairControlReadinessReason=${session.repairControlReadiness?.reason ?? "none"}`,
    `repairControlReadinessCommittedSequence=${session.repairControlReadiness?.committedSequence ?? "none"}`,
    `checkpointCount=${session.checkpointCount}`,
    `lastCheckpoint=${session.lastCheckpoint?.id ?? "none"}`,
    `lastCheckpointStored=${session.lastCheckpoint?.stored ?? false}`,
    `lastVerificationCommandId=${session.lastVerificationCommandId ?? "none"}`,
    `lastVerificationRecordId=${session.lastVerificationRecordId ?? "none"}`,
    // Compatibility: lastVerificationId is the command id only.
    `lastVerificationId=${session.lastVerificationCommandId ?? session.lastVerificationId ?? "none"}`,
    `lastGateStatus=${session.lastGateStatus ?? "none"}`,
    `lastGateId=${session.lastGateId ?? "none"}`,
    `lastRepairPacketId=${session.lastRepairPacketId ?? "none"}`,
    `lastRepairResultRecordId=${session.lastRepairResultRecordId ?? "none"}`,
    `currentCompletionClaimRecordId=${session.currentCompletionClaimRecordId ?? "none"}`,
    `currentCompletionClaimId=${session.currentCompletionClaimId ?? "none"}`,
    `currentCompletionClaimCommittedSequence=${session.currentCompletionClaimCommittedSequence ?? "none"}`,
    `currentCompletionClaimGateId=${session.currentCompletionClaimGateId ?? "none"}`,
    `currentCompletionClaimCheckpointId=${session.currentCompletionClaimCheckpointId ?? "none"}`,
    `currentFinalObservationId=${session.currentFinalObservationId ?? "none"}`,
    `currentFinalVerificationEligibility=${session.currentFinalVerificationEligibility ?? "none"}`,
    `currentFinalObservationCheckpointId=${session.currentFinalObservationCheckpointId ?? "none"}`,
    `currentFinalObservationGateId=${session.currentFinalObservationGateId ?? "none"}`,
    `currentFinalObservationGateStatus=${session.currentFinalObservationGateStatus ?? "none"}`,
    `supervisorAdmissionPresent=${session.supervisorAdmissionPresent}`,
    `supervisorAdmissionAttemptId=${session.supervisorAdmissionAttemptId ?? "none"}`,
    `supervisorAdmissionEligibility=${session.supervisorAdmissionEligibility ?? "none"}`,
    `supervisorAdmissionDecision=${session.supervisorAdmissionDecision ?? "none"}`,
    `supervisorAdmissionAdmittedCount=${session.supervisorAdmissionAdmittedCount}`,
    `supervisorAdmissionRejectedCount=${session.supervisorAdmissionRejectedCount}`,
    `supervisorAdmissionAuditStatus=${session.supervisorAdmissionAuditStatus ?? "none"}`,
    `lastReconciliationResultRecordId=${session.lastReconciliationResultRecordId ?? "none"}`,
    `lastRepairResultReconciled=${
      session.lastRepairResultRecordId !== null &&
      session.lastReconciliationResultRecordId !== null &&
      session.lastRepairResultRecordId === session.lastReconciliationResultRecordId
    }`,
    `lastReconciliationStatus=${session.lastReconciliationStatus ?? "none"}`,
    `lastReconciliationCheckpointId=${session.lastReconciliationCheckpointId ?? "none"}`,
    `lastReconciliationGateStatus=${session.lastReconciliationGateStatus ?? "none"}`,
    `lastReconciliationAttemptStatus=${session.lastReconciliationAttemptStatus ?? "none"}`,
    `lastReconciliationAttemptReason=${session.lastReconciliationAttemptReason ?? "none"}`,
    `lastReconciliationAttemptId=${session.lastReconciliationAttemptId ?? "none"}`,
    `currentRepairRoundId=${session.currentRepairRoundId ?? "none"}`,
    `repairRoundAwaitingReconciliation=${session.repairRoundAwaitingReconciliation}`,
    `repairRoundStoppedBeforeReconciliation=${session.repairRoundStoppedBeforeReconciliation}`,
    `lastDeliveryId=${session.lastDeliveryId ?? "none"}`,
    `lastDeliveryPacketType=${session.lastDeliveryPacketType ?? "none"}`,
    `lastDeliveryStatus=${session.lastDeliveryStatus ?? "none"}`,
    ...handoffLine("operatorHandoffTask", handoff.task),
    ...handoffLine("operatorHandoffRepair", handoff.repair),
    `operatorHandoffProofEvidence=${handoff.proofEvidence}`,
    `operatorHandoffProofTruth=${handoff.proofTruth}`,
    `operatorHandoffFinalizationAllowed=${handoff.finalizationAllowed}`,
    `childInputQuarantined=${session.childInputQuarantined}`,
    `childExitKind=${session.childExitKind ?? "none"}`,
    `ownershipCleanupStatus=${session.ownershipCleanupStatus}`,
    `ownershipCleanupError=${session.ownershipCleanupError ?? "none"}`,
    `verificationAliases=${formatVerificationAliases(session.verificationAliases) || "none"}`,
    `proofArtifactsWritten=${session.proofArtifactsWritten}`,
    `publicationState=${session.publicationState}`,
    `publicationRecoveryRequired=${session.publicationRecoveryRequired}`,
    `publicationVerdictStatus=${session.publicationVerdictStatus ?? "none"}`,
    `publicationCandidateIdentity=${session.publicationCandidateIdentity ?? "none"}`,
    `publicationCommitRecordIdentity=${session.publicationCommitRecordIdentity ?? "none"}`,
    `publicationReason=${session.publicationReason ?? "none"}`,
    `durableStateValid=${session.durableStateValid}`,
    `durableStateInvalidReason=${session.durableStateInvalidReason ?? "none"}`,
    `mutationsBlocked=${session.mutationsBlocked}`,
    session.mutationsBlocked
      ? "note=durable state validation failed; the current child is restricted to status and exit; no control or ordinary input is forwarded; not child-input quarantine; not proof truth"
      : session.childInputQuarantined
        ? "note=current child input is uncertain and quarantined; partial packet input cannot be ruled out; only status and exit remain available; not proof truth"
        : "note=session state and delivery records are process records; delivery status is not proof and not agent acknowledgement"
  ].join("\n");
}

export function renderSupervisorAdmission(result: SupervisorAdmissionExecutionResult): string {
  return [
    `supervisorAdmissionStatus=${result.status}`,
    `supervisorAdmissionEligibility=${result.eligibility ?? "none"}`,
    `supervisorAdmissionDecision=${result.decision ?? "none"}`,
    `supervisorAdmissionAttemptId=${result.attemptId ?? "none"}`,
    `supervisorAdmissionAdmittedCount=${result.admittedCount}`,
    `supervisorAdmissionRejectedCount=${result.rejectedCount}`,
    `supervisorAdmissionAuditStatus=${result.auditStatus ?? "none"}`,
    "proofEvidence=false",
    "proofTruth=false",
    "finalizationAllowed=false",
    ...(result.reason === undefined ? [] : [`reason=${result.reason}`]),
    `message=${result.message}`
  ].join("\n");
}

export function renderRepairIntakeResult(result: StoreRepairResultResult): string {
  if (result.status !== "ok") {
    return ["normproof repair result intake failed", `reason=${result.reason}`, `message=${result.message}`, "note=repair result is a process claim, not proof truth"].join("\n");
  }
  const sourceDispatch = result.record.meta.sourceDispatch;
  const source = sourceDispatch === undefined
    ? result.record.meta.sourceDeliveryId === null
      ? []
      : [`deliveryId=${result.record.meta.sourceDeliveryId}`]
    : sourceDispatch.kind === "supervisor_delivery"
      ? [`deliveryId=${sourceDispatch.deliveryId}`]
      : [
          `handoffId=${sourceDispatch.handoffId}`,
          `confirmationId=${sourceDispatch.confirmationId}`
        ];
  return [
    "normproof repair result intake stored",
    `resultRecordId=${result.record.meta.resultRecordId}`,
    ...source,
    `reused=${result.reused}`,
    "proofEvidence=false",
    "note=repair result is an agent claim and process record, not proof truth"
  ].join("\n");
}

export function renderCompletionClaimIntakeResult(result: CompletionClaimIntakeResult): string {
  const message = (
    result.status === "stored"
      ? "canonical completion claim stored"
      : result.status === "reused"
        ? "canonical completion claim already stored"
        : "completion claim intake failed; inspect reason"
  )
    .replace(/[\r\n\u2028\u2029]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 152);
  const fields = [
    `operation=${result.operation}`,
    `status=${result.status}`,
    `reason=${result.reason}`,
    `message=${message}`
  ];
  if (result.status === "stored" || result.status === "reused") {
    fields.push(
      `claimId=${result.claimId}`,
      `committedSequence=${result.committedSequence}`,
      `gateId=${result.gateId}`,
      `checkpointId=${result.checkpointId}`
    );
  }
  fields.push(
    `mutationPerformed=${result.mutationPerformed}`,
    "proofEvidence=false",
    "proofTruth=false",
    "finalizationAllowed=false",
    "note=completion claim is a process record, not proof truth or finalization authority"
  );
  return fields.join("\n");
}

export function renderRepairReconciliationResult(result: ReconcileRepairResult): string {
  if (result.status === "attempt_recorded") {
    return [
      "normproof repair reconciliation attempt stored",
      `attemptId=${result.attempt.attemptId}`,
      `requestedResultRecordId=${result.attempt.requestedResultRecordId}`,
      `status=${result.attempt.status}`,
      `reason=${result.attempt.reason}`,
      `failureStage=${result.attempt.failureStage}`,
      `repairRoundId=${result.attempt.repairRoundId ?? "none"}`,
      `reused=${result.reused}`,
      "proofEvidence=false",
      "note=early reconcile attempt is an audit process record only; result is not reconciled; not proof truth"
    ].join("\n");
  }
  if (result.status !== "ok") {
    return ["normproof repair reconciliation failed", `reason=${result.reason}`, `message=${result.message}`, "note=reconciliation is a process record, not proof truth"].join("\n");
  }
  return [
    "normproof repair reconciliation stored",
    `reconciliationId=${result.record.reconciliationId}`,
    `resultRecordId=${result.record.resultRecordId}`,
    `status=${result.record.status}`,
    `postRepairCheckpointId=${result.record.postRepairCheckpointId ?? "none"}`,
    `resultingGateId=${result.record.resultingGateId ?? "none"}`,
    `resultingGateStatus=${result.record.resultingGateStatus ?? "none"}`,
    `repairRoundId=${result.record.repairRoundId ?? "none"}`,
    `failureStage=${result.record.failureStage ?? "none"}`,
    `failureReason=${result.record.failureReason ?? "none"}`,
    `verificationPlanHash=${result.record.verificationPlanHash}`,
    `reused=${result.reused}`,
    "proofEvidence=false",
    "note=one controlled reconciliation completed; no repair was created or sent automatically; not proof truth"
  ].join("\n");
}

export function renderCheckpointResult(result: CreateStoredCheckpointResult): string {
  if (result.status !== "ok") {
    return [
      "normproof checkpoint failed",
      `reason=${result.reason}`,
      `message=${result.message}`,
      "note=process metadata only; not proof truth"
    ].join("\n");
  }
  return [
    "normproof checkpoint stored",
    `id=${result.record.checkpointId}`,
    `kind=${result.record.kind}`,
    `parent=${result.record.parentCheckpointId}`,
    `changedFiles=${result.record.changedFileSummary.changedCount}`,
    `diffPointer=${result.observation.diffPointer.path}`,
    `diffBytes=${result.observation.diffPointer.byteSize}`,
    "proofEvidence=false",
    "note=checkpoint and observation are process records, not proof truth"
  ].join("\n");
}

export function renderVerificationResult(result: RunVerificationResult): string {
  if (result.status !== "ok") {
    return [
      "normproof verification failed",
      `reason=${result.reason}`,
      `message=${result.message}`,
      "note=process metadata only; not proof truth"
    ].join("\n");
  }
  return [
    "normproof verification stored",
    `commandId=${result.capture.packet.commandId}`,
    `exitCode=${result.capture.packet.exitCode}`,
    `durationMs=${result.capture.packet.durationMs}`,
    `checkpointId=${result.capture.packet.checkpointId}`,
    `stdoutPointer=${result.capture.packet.stdoutPointer}`,
    `stderrPointer=${result.capture.packet.stderrPointer}`,
    `truncated=${result.capture.packet.truncated}`,
    "proofEvidence=false",
    "note=verification records are process records, not proof truth"
  ].join("\n");
}

export function renderGateResult(result: StoreGateResultResult): string {
  if (result.status !== "ok") {
    return [
      "normproof gate failed",
      `reason=${result.reason}`,
      `message=${result.message}`,
      "note=process metadata only; not proof truth"
    ].join("\n");
  }
  return [
    "normproof gate result stored",
    `status=${result.built.status}`,
    `checkpointId=${result.built.packet.checkpointId}`,
    `missingEvidence=${result.built.packet.missingEvidenceIds.join(",") || "none"}`,
    `openObligations=${result.built.packet.openObligationIds.join(",") || "none"}`,
    `resultPath=${result.resultPath}`,
    "proofEvidence=false",
    "note=gate results are process records, not proof truth; repair packets are not sent automatically"
  ].join("\n");
}

export function renderFinalCandidateObservation(result: ObserveFinalCandidateResult): string {
  if (result.status === "failed") {
    return [
      "normproof final candidate observation failed",
      `reason=${result.reason}`,
      "message=final candidate observation failed; inspect reason",
      `mutationPerformed=${result.mutationPerformed}`,
      "proofEvidence=false",
      "proofTruth=false",
      "admissionAllowed=false",
      "proofArtifactsWritten=false"
    ].join("\n");
  }
  return [
    result.status === "stored"
      ? "normproof final candidate observation stored"
      : "normproof final candidate observation reused",
    `observationId=${result.observation.observationId}`,
    `finalVerificationEligibility=${result.observation.eligibility}`,
    `finalCheckpointId=${result.observation.finalCheckpointId}`,
    `finalGateId=${result.observation.finalGateId}`,
    `finalGateStatus=${result.observation.finalGateStatus}`,
    `verificationRecordCount=${result.observation.finalVerificationRecordIds.length}`,
    "proofEvidence=false",
    "proofTruth=false",
    "admissionAllowed=false",
    "proofArtifactsWritten=false"
  ].join("\n");
}

export function renderRepairResult(result: StoreRepairPacketResult): string {
  if (result.status !== "ok") {
    return [
      "normproof repair failed",
      `reason=${result.reason}`,
      `message=${result.message}`,
      "note=process metadata only; not proof truth"
    ].join("\n");
  }
  return [
    "normproof repair packet stored",
    `repairPacketId=${result.packet.repairPacketId}`,
    `targetCheckpointId=${result.packet.targetCheckpointId}`,
    `status=${result.packet.status}`,
    `requiredEvidence=${result.packet.requiredEvidenceIds.join(",") || "none"}`,
    `instructionCount=${result.packet.instructions.length}`,
    `resultPath=${result.resultPath}`,
    "proofEvidence=false",
    "note=repair packets are process records only; not sent automatically; not automatically executed; use /np send repair for explicit delivery"
  ].join("\n");
}

export function renderPacketSendResult(result: PacketSendResult): string {
  if (result.status !== "ok") {
    const unknown =
      result.reason === "write_outcome_unknown" ||
      result.delivery?.deliveryStatus === "unknown";
    return [
      unknown ? "normproof packet delivery unknown" : "normproof packet delivery failed",
      `reason=${result.reason}`,
      `message=${result.message}`,
      ...(result.delivery === undefined
        ? []
        : [
            `deliveryId=${result.delivery.deliveryId}`,
            `packetType=${result.delivery.packetType}`,
            `deliveryStatus=${result.delivery.deliveryStatus}`
          ]),
      "proofEvidence=false",
      unknown
        ? "note=unknown means partial child input cannot be ruled out; not sent, not failed, not acknowledgement, not proof"
        : "note=delivery status is not proof and not agent acknowledgement"
    ].join("\n");
  }
  return [
    "normproof packet delivery stored",
    `deliveryId=${result.delivery.deliveryId}`,
    `packetType=${result.delivery.packetType}`,
    `packetId=${result.packetId}`,
    `packetHash=${result.packetHash}`,
    `projectionHash=${result.projectionHash}`,
    `deliveryStatus=${result.delivery.deliveryStatus}`,
    "proofEvidence=false",
    "note=sent means only that the child input write completed; not proof and not agent acknowledgement"
  ].join("\n");
}

export function renderHandoffResult(result: HandoffActionResult): string {
  const message = result.message.replace(/[\r\n\u2028\u2029]+/gu, " ").replace(/\s+/gu, " ").trim().slice(0, 512);
  if (result.detail === null) {
    return [
      "normproof operator handoff unavailable",
      `operation=${result.operation}`,
      `status=${result.status}`,
      `reason=${result.reason ?? "none"}`,
      `message=${message}`,
      `mutationPerformed=${result.mutationPerformed}`,
      `durableMutationOutcome=${result.durableMutationOutcome}`,
      "proofEvidence=false",
      "proofTruth=false",
      "finalizationAllowed=false",
      "note=operator handoff is process coordination only; not Agent receipt, execution, repair success, or proof truth"
    ].join("\n");
  }
  const detail = result.detail;
  return [
    "normproof operator handoff",
    `operation=${result.operation}`,
    `status=${result.status}`,
    `handoffId=${detail.handoffId}`,
    `confirmationId=${detail.confirmationId ?? "none"}`,
    `kind=${detail.kind}`,
    `packetId=${detail.packetId}`,
    `packetHash=${detail.packetHash}`,
    `packetPath=${detail.packetPath}`,
    `repairBinding=${detail.repairBinding === null ? "none" : JSON.stringify(detail.repairBinding)}`,
    `reused=${detail.reused}`,
    `mutationPerformed=${result.mutationPerformed}`,
    `durableMutationOutcome=${result.durableMutationOutcome}`,
    `nextOperatorAction=${detail.nextOperatorAction}`,
    "proofEvidence=false",
    "proofTruth=false",
    "finalizationAllowed=false",
    `message=${message}`,
    "note=preparation is not delivery; confirmation is an operator claim only; Agent receipt, Agent execution, repair success, and proof completion remain unestablished"
  ].join("\n");
}
