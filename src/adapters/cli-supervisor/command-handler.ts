import {
  renderCheckpointResult,
  renderControlError,
  renderExit,
  renderGateResult,
  renderFinalCandidateObservation,
  renderPacketSendResult,
  renderRepairResult,
  renderRepairIntakeResult,
  renderCompletionClaimIntakeResult,
  renderRepairReconciliationResult,
  renderStatus,
  renderSupervisorAdmission,
  renderUnknownCommand,
  renderVerificationResult
} from "./control-output.js";
import type { ControlActionResult } from "./control-actions.js";
import { renderSupervisorProofPreviewResult } from "./proof-preview/output.js";
import { renderSupervisorPublicationResult } from "./proof-publication/output.js";
import type { SupervisorOperationRejection } from "./command/command-model.js";
import {
  markExiting,
  markDurableStateInvalid,
  recordControlMessage,
  recordDeliveryResult,
  recordGateResult,
  recordRepairResult,
  recordRepairIntake,
  recordRepairReconciliation,
  recordReconciliationAttempt,
  recordStoredCheckpoint,
  recordVerification,
  type SupervisorSession
} from "./session.js";
import { refreshDurableProjection } from "./session-lifecycle/durable-refresh.js";
import {
  finalizeRunMutation,
  type OperationOutcome
} from "./session-lifecycle/mutation-finalizer.js";
import type { RepairControlActionResult } from "./repair-control/action.js";
import {
  renderRepairControlActionResult,
  renderRepairControlDriverResult,
  renderRepairControlExecutionResult
} from "./repair-control/output.js";
import type { RepairControlIntentExecution } from "./repair-control/execution.js";
import type { RepairControlDriverExecution } from "./repair-control/driver.js";

export type ControlCommandResult = {
  session: SupervisorSession;
  messages: string[];
  forwardToAgent: false;
  shouldStopInput: boolean;
};

function deliveryOutcome(
  result: Extract<ControlActionResult, { operation: "send"; output: "completed" }>["result"]
): OperationOutcome {
  if (result.status === "ok") return "succeeded";
  if (result.delivery?.deliveryStatus === "unknown") return "unknown";
  return "failed";
}

function repairControlOutcome(result: RepairControlActionResult): OperationOutcome {
  if (result.result.status === "committed") return "succeeded";
  if (
    result.result.status === "not_ready" ||
    result.result.status === "approval_required" ||
    result.result.status === "terminal"
  ) return "blocked";
  if (result.result.durableMutation === "unknown" || result.result.recoveryRequired) return "unknown";
  return "failed";
}

function repairControlExecutionOutcome(
  execution: RepairControlIntentExecution
): OperationOutcome {
  if (execution.result.status === "executed" || execution.result.status === "already_satisfied") {
    return "succeeded";
  }
  if (execution.result.status === "blocked") return "blocked";
  if (execution.result.status === "unknown") return "unknown";
  return "failed";
}

function repairControlDriverOutcome(driver: RepairControlDriverExecution): OperationOutcome {
  if (driver.result.status === "unknown") return "unknown";
  if (driver.result.status === "failed") return "failed";
  if (driver.result.status === "paused" || driver.result.status === "terminal") return "blocked";
  return driver.result.mutationPerformed ? "succeeded" : "blocked";
}

function response(
  session: SupervisorSession,
  message: string,
  shouldStopInput = false
): ControlCommandResult {
  return {
    session: recordControlMessage(session, message),
    messages: [message],
    forwardToAgent: false,
    shouldStopInput
  };
}

export function handleControlRejection(
  session: SupervisorSession,
  rejection: SupervisorOperationRejection
): ControlCommandResult {
  if (rejection.kind === "empty") {
    return response(session, renderControlError("unknown_empty"));
  }
  if (rejection.kind === "verification_id_missing") {
    return response(session, renderControlError("verification_id_missing"));
  }
  if (rejection.kind === "delivery_target_invalid") {
    return response(session, renderControlError("delivery_target_invalid"));
  }
  if (
    rejection.kind === "repair_control_invalid"
    && rejection.operation !== undefined
    && rejection.operation !== "execute"
    && rejection.operation !== "run"
  ) {
    return response(
      session,
      renderRepairControlActionResult({
        operation: rejection.operation,
        executionPerformed: false,
        result: {
          status: "failed",
          reason: "repair_control_command_invalid",
          message: "repair control commands accept no additional arguments",
          durableMutation: "not_committed",
          releaseSettlement: "not_acquired",
          recoveryRequired: false,
          proofEvidence: false,
          proofTruth: false,
          finalizationAllowed: false
        }
      })
    );
  }
  if (rejection.kind === "repair_control_invalid" && rejection.operation === "execute") {
    return response(
      session,
      renderRepairControlExecutionResult({
        operation: "execute",
        status: "failed",
        reason: "repair_control_command_invalid",
        message: "repair control execute accepts no additional arguments",
        readinessKind: null,
        actionKind: null,
        requiredCanonicalIdentity: null,
        executionPerformed: false,
        generationCommitted: false,
        canonicalMutation: null,
        quarantineRequired: false,
        recoveryRequired: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      })
    );
  }
  if (rejection.kind === "bounded_advancement_invalid") {
    return response(
      session,
      renderRepairControlDriverResult({
        operation: "run",
        status: "failed",
        stopReason: "command_invalid",
        message: "repair control run accepts no additional arguments",
        stepsPerformed: 0,
        generationsCommitted: 0,
        actionsExecuted: 0,
        actionsReused: 0,
        finalReadinessKind: null,
        finalStateKind: null,
        finalCommittedSequence: null,
        nextOperatorControl: null,
        quarantineRequired: false,
        recoveryRequired: false,
        mutationPerformed: false,
        executionPerformed: false,
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      })
    );
  }
  return response(session, renderUnknownCommand(rejection.commandLine));
}

export async function handleControlCommand(
  session: SupervisorSession,
  action: ControlActionResult
): Promise<ControlCommandResult> {
  switch (action.operation) {
    case "status": {
      const refreshed = await refreshDurableProjection(session, {
        durableStateRestored: session.durableStateRestored,
        projectFailureReadiness: true
      });
      const next = refreshed.status === "ok"
        ? refreshed.session
        : markDurableStateInvalid(
            { ...session, repairControlReadiness: refreshed.repairControlReadiness },
            refreshed.reason
          );
      return response(next, renderStatus(next));
    }
    case "preview":
      return {
        session: action.result.quarantineRequired
          ? markDurableStateInvalid(
              session,
              action.result.canonicalDurableFailureReason
                ?? action.result.reason
                ?? "durable_state_invalid"
            )
          : session,
        messages: [renderSupervisorProofPreviewResult(action.result)],
        forwardToAgent: false,
        shouldStopInput: false
      };
    case "publish":
    case "recover_publication":
      return {
        session: action.result.session,
        messages: [renderSupervisorPublicationResult(action.result)],
        forwardToAgent: false,
        shouldStopInput: false
      };
    case "checkpoint": {
      if (action.output === "missing") return response(session, renderControlError("checkpoint_not_configured"));
      const result = action.result;
      if (result.status === "ok") {
        return finalizeRunMutation({
          session,
          applyLocal: (current) => recordStoredCheckpoint(current, result),
          operationMessage: renderCheckpointResult(result),
          operationOutcome: "succeeded"
        });
      }
      return finalizeRunMutation({ session, applyLocal: null, operationMessage: renderCheckpointResult(result), operationOutcome: "failed" });
    }
    case "verify": {
      if (!action.verificationConfigured) {
        return response(session, renderControlError("verification_not_configured"));
      }
      if (action.output === "missing") return response(session, renderControlError("verification_result_missing"));
      const result = action.result;
      if (result.status === "ok") {
        return finalizeRunMutation({
          session,
          applyLocal: (current) => recordVerification(current, result),
          operationMessage: renderVerificationResult(result),
          operationOutcome: "succeeded"
        });
      }
      return finalizeRunMutation({ session, applyLocal: null, operationMessage: renderVerificationResult(result), operationOutcome: "failed" });
    }
    case "gate": {
      if (!action.verificationConfigured) {
        return response(session, renderControlError("verification_not_configured"));
      }
      if (action.output === "missing") return response(session, renderControlError("gate_result_missing"));
      const result = action.result;
      if (result.status === "ok") {
        return finalizeRunMutation({
          session,
          applyLocal: (current) => recordGateResult(current, result),
          operationMessage: renderGateResult(result),
          operationOutcome: "succeeded"
        });
      }
      return finalizeRunMutation({ session, applyLocal: null, operationMessage: renderGateResult(result), operationOutcome: "failed" });
    }
    case "observe_final": {
      if (action.output === "missing") {
        return response(session, renderControlError("final_observation_result_missing"));
      }
      const result = action.result;
      return finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderFinalCandidateObservation(result),
        operationOutcome: result.status === "stored" || result.status === "reused"
          ? "succeeded"
          : "failed",
        durableFailureMessage: "final candidate observation durable projection failed"
      });
    }
    case "admit": {
      const result = action.result;
      return finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderSupervisorAdmission(result),
        operationOutcome: result.status === "stored" || result.status === "reused"
          ? "succeeded"
          : result.status === "blocked"
            ? "blocked"
            : result.reason === "supervisor_admission_write_unknown" ? "unknown" : "failed",
        unknownOutcomeInvalidatesDurableState: result.reason === "supervisor_admission_write_unknown",
        durableFailureMessage: "Supervisor admission durable projection failed"
      });
    }
    case "repair": {
      if (action.output === "missing") return response(session, renderControlError("repair_result_missing"));
      const result = action.result;
      if (result.status === "ok") {
        return finalizeRunMutation({
          session,
          applyLocal: (current) => recordRepairResult(current, result),
          operationMessage: renderRepairResult(result),
          operationOutcome: "succeeded"
        });
      }
      return finalizeRunMutation({ session, applyLocal: null, operationMessage: renderRepairResult(result), operationOutcome: "failed" });
    }
    case "intake_completion": {
      if (action.output === "missing") return response(session, renderControlError("completion_claim_result_missing"));
      const result = action.result;
      return finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderCompletionClaimIntakeResult(result),
        operationOutcome: result.status === "stored" || result.status === "reused"
          ? "succeeded"
          : result.status === "blocked"
            ? "blocked"
            : "failed",
        durableFailureMessage: "completion claim intake durable projection failed"
      });
    }
    case "intake_repair": {
      if (action.output === "missing") return response(session, renderControlError("repair_intake_result_missing"));
      const result = action.result;
      if (result.status === "ok") {
        return finalizeRunMutation({
          session,
          applyLocal: (current) =>
            recordRepairIntake(current, result.record.meta.resultRecordId, {
              repairRoundId: result.record.meta.repairRoundId
            }),
          operationMessage: renderRepairIntakeResult(result),
          operationOutcome: "succeeded"
        });
      }
      return finalizeRunMutation({ session, applyLocal: null, operationMessage: renderRepairIntakeResult(result), operationOutcome: "failed" });
    }
    case "reconcile_repair": {
      if (action.output === "missing") {
        return response(session, renderControlError("repair_reconciliation_result_missing"));
      }
      const result = action.result;
      if (result.status === "ok") {
        return finalizeRunMutation({
          session,
          applyLocal: (current) =>
            recordRepairReconciliation(current, {
              resultRecordId: result.record.resultRecordId,
              status: result.record.status,
              checkpointId: result.record.postRepairCheckpointId,
              gateStatus: result.record.resultingGateStatus,
              verificationRecordId: result.record.verificationRecordIds.at(-1) ?? null,
              lastGateStatus:
                result.record.resultingGateStatus === null
                  ? undefined
                  : result.record.resultingGateStatus,
              lastGateId: result.record.resultingGateId,
              repairRoundId: result.record.repairRoundId
            }),
          operationMessage: renderRepairReconciliationResult(result),
          operationOutcome: "succeeded"
        });
      }
      if (result.status === "attempt_recorded") {
        return finalizeRunMutation({
          session,
          applyLocal: (current) =>
            recordReconciliationAttempt(current, {
              attemptId: result.attempt.attemptId,
              status: result.attempt.status,
              reason: result.attempt.reason,
              requestedResultRecordId: result.attempt.requestedResultRecordId,
              repairRoundId: result.attempt.repairRoundId
            }),
          operationMessage: renderRepairReconciliationResult(result),
          operationOutcome: "succeeded"
        });
      }
      return finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderRepairReconciliationResult(result),
        operationOutcome: result.status === "blocked" ? "blocked" : "failed"
      });
    }
    case "send": {
      if (action.output === "missing") return response(session, renderControlError("delivery_result_missing"));
      const result = action.result;
      if (result.delivery !== undefined) {
        return finalizeRunMutation({
          session,
          applyLocal: (current) => recordDeliveryResult(current, result.delivery!),
          operationMessage: renderPacketSendResult(result),
          operationOutcome: deliveryOutcome(result)
        });
      }
      return finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderPacketSendResult(result),
        operationOutcome: deliveryOutcome(result)
      });
    }
    case "execute": {
      if (action.output === "missing") {
        return response(session, renderControlError("controlled_execution_result_missing"));
      }
      const execution = action.result;
      let applyLocal: ((current: SupervisorSession) => SupervisorSession) | null = null;
      if (execution.sessionUpdate?.kind === "repair") {
        const repairPacketId = execution.sessionUpdate.repairPacketId;
        applyLocal = (current) => recordRepairResult(current, { packet: { repairPacketId } });
      } else if (execution.sessionUpdate?.kind === "delivery") {
        const delivery = execution.sessionUpdate.delivery;
        applyLocal = (current) => recordDeliveryResult(current, delivery);
      } else if (execution.sessionUpdate?.kind === "reconciliation") {
        const reconciliation = execution.sessionUpdate;
        applyLocal = (current) => recordRepairReconciliation(current, {
          resultRecordId: reconciliation.resultRecordId,
          status: reconciliation.status,
          checkpointId: reconciliation.checkpointId,
          gateStatus: reconciliation.gateStatus,
          verificationRecordId: reconciliation.verificationRecordId,
          lastGateStatus:
            reconciliation.gateStatus === null ? undefined : reconciliation.gateStatus,
          lastGateId: reconciliation.lastGateId,
          repairRoundId: reconciliation.repairRoundId
        });
      } else if (execution.sessionUpdate?.kind === "reconciliation_attempt") {
        const attempt = execution.sessionUpdate;
        applyLocal = (current) => recordReconciliationAttempt(current, {
          attemptId: attempt.attemptId,
          status: attempt.status,
          reason: attempt.reason,
          requestedResultRecordId: attempt.requestedResultRecordId,
          repairRoundId: attempt.repairRoundId
        });
      }
      return finalizeRunMutation({
        session,
        applyLocal,
        operationMessage: renderRepairControlExecutionResult(execution.result),
        operationOutcome: repairControlExecutionOutcome(execution),
        projectFailureReadiness: true
      });
    }
    case "run": {
      if (action.output === "missing") return response(session, renderControlError("bounded_advancement_result_missing"));
      const driver = action.result;
      const message = renderRepairControlDriverResult(driver.result);
      if (driver.result.stopReason === "command_invalid") return response(session, message);
      const applyLocal = driver.sessionUpdate === undefined
        ? null
        : (current: SupervisorSession) =>
            recordDeliveryResult(current, driver.sessionUpdate!.delivery);
      return finalizeRunMutation({
        session,
        applyLocal,
        operationMessage: message,
        operationOutcome: repairControlDriverOutcome(driver),
        projectFailureReadiness: true
      });
    }
    case "start":
    case "next":
    case "approve":
    case "stop": {
      if (action.output === "missing") return response(session, renderControlError("repair_control_result_missing"));
      const result = action.result;
      return finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderRepairControlActionResult(result),
        operationOutcome: repairControlOutcome(result)
      });
    }
    case "exit":
      return response(markExiting(session), renderExit(), true);
  }
}
