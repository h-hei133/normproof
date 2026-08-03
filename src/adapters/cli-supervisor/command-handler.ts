import {
  renderCheckpointResult,
  renderControlError,
  renderExit,
  renderGateResult,
  renderHandoffResult,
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
import type {
  SupervisorOperationKind,
  SupervisorOperationRejection
} from "./command/command-model.js";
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
  type DurableMutationOutcome,
  type MutationFinalization,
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
import type { HandoffActionResult } from "./operator-handoff/execution.js";

export type ControlCommandResult = {
  session: SupervisorSession;
  messages: string[];
  forwardToAgent: false;
  shouldStopInput: boolean;
  operation: SupervisorOperationKind | null;
  executionBegan: boolean;
  operationOutcome: OperationOutcome;
  durableMutationOutcome: DurableMutationOutcome;
  sessionProjectionChanged: boolean;
};

type CommandResultOptions = {
  operation?: SupervisorOperationKind | null;
  executionBegan?: boolean;
  operationOutcome?: OperationOutcome;
  durableMutationOutcome?: DurableMutationOutcome;
  sessionProjectionChanged?: boolean;
  shouldStopInput?: boolean;
  recordControlMessage?: boolean;
};

function deliveryOutcome(
  result: Extract<ControlActionResult, { operation: "send"; output: "completed" }>["result"]
): OperationOutcome {
  if (result.status === "ok") return "succeeded";
  if (result.delivery?.deliveryStatus === "unknown") return "unknown";
  return "failed";
}

function handoffOutcome(result: HandoffActionResult): OperationOutcome {
  if (result.durableMutationOutcome === "may_have_occurred" || result.durableMutationOutcome === "uncertain") {
    return "unknown";
  }
  if (result.status === "prepared" || result.status === "confirmed" || result.status === "reused") return "succeeded";
  if (result.status === "blocked" || result.status === "stale") return "blocked";
  return "failed";
}

function handoffMutation(result: HandoffActionResult): DurableMutationOutcome {
  return result.durableMutationOutcome;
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
  if (
    driver.result.status === "paused"
    || driver.result.status === "terminal"
    || driver.result.status === "limit_reached"
  ) return "blocked";
  return driver.result.mutationPerformed ? "succeeded" : "blocked";
}

function proofPreviewOutcome(
  result: Extract<ControlActionResult, { operation: "preview" }>['result']
): OperationOutcome {
  if (result.status === "evaluated") return "succeeded";
  if (result.status === "failed") return "failed";
  return "blocked";
}

function mutationFromExplicitResult(input: {
  status: string;
  operationOutcome: OperationOutcome;
  reused?: boolean;
  mutationPerformed?: boolean;
}): DurableMutationOutcome {
  if (input.reused === true) return "not_started";
  if (input.operationOutcome === "unknown") {
    return input.mutationPerformed === true ? "may_have_occurred" : "uncertain";
  }
  if (input.mutationPerformed === true) return "completed";
  if (input.mutationPerformed === false) {
    return "not_started";
  }
  return input.status === "ok" || input.status === "stored" || input.status === "committed"
    ? "completed"
    : "not_started";
}

function publicationOutcome(
  result: Extract<ControlActionResult, { operation: "publish" | "recover_publication" }>['result']
): OperationOutcome {
  if (result.operationOutcome === "succeeded") return "succeeded";
  if (result.operationOutcome === "blocked") return "blocked";
  if (result.operationOutcome === "failed") return "failed";
  return "unknown";
}

function publicationMutation(
  result: Extract<ControlActionResult, { operation: "publish" | "recover_publication" }>['result']
): DurableMutationOutcome {
  if (!result.durableMutationPerformed) return "not_started";
  return result.operationOutcome === "restricted" ? "may_have_occurred" : "completed";
}

function deliveryMutation(
  result: Extract<ControlActionResult, { operation: "send"; output: "completed" }>['result'],
  operationOutcome: OperationOutcome
): DurableMutationOutcome {
  if (result.delivery?.deliveryStatus === "sent") return "completed";
  if (result.delivery?.deliveryStatus === "unknown" || operationOutcome === "unknown") {
    return "may_have_occurred";
  }
  return "not_started";
}

function repairControlMutation(result: RepairControlActionResult): DurableMutationOutcome {
  if (result.result.durableMutation === "committed") return "completed";
  if (result.result.durableMutation === "unknown") return "uncertain";
  return "not_started";
}

function repairControlExecutionMutation(execution: RepairControlIntentExecution): DurableMutationOutcome {
  const canonical = execution.result.canonicalMutation;
  if (
    canonical === "repair_reused"
    || canonical === "repair_delivery_reused_sent"
    || canonical === "reconciliation_reused"
    || canonical === "reconciliation_attempt_reused"
  ) return "not_started";
  if (canonical !== null && canonical !== "repair_delivery_reused_unknown") return "completed";
  if (canonical === "repair_delivery_reused_unknown") return "may_have_occurred";
  return execution.result.status === "unknown" ? "uncertain" : "not_started";
}

function repairControlDriverMutation(driver: RepairControlDriverExecution): DurableMutationOutcome {
  if (driver.result.status === "unknown") {
    return driver.result.mutationPerformed ? "may_have_occurred" : "uncertain";
  }
  if (
    driver.result.stopReason === "unknown_delivery"
    || driver.result.stopReason === "settlement_uncertain"
  ) return "uncertain";
  if (driver.result.mutationPerformed) return "completed";
  return "not_started";
}

function response(
  session: SupervisorSession,
  message: string,
  options: CommandResultOptions = {}
): ControlCommandResult {
  const nextSession = options.recordControlMessage === false
    ? session
    : recordControlMessage(session, message);
  return {
    session: nextSession,
    messages: [message],
    forwardToAgent: false,
    shouldStopInput: options.shouldStopInput ?? false,
    operation: options.operation ?? null,
    executionBegan: options.executionBegan ?? false,
    operationOutcome: options.operationOutcome ?? "blocked",
    durableMutationOutcome: options.durableMutationOutcome ?? "not_started",
    sessionProjectionChanged: options.sessionProjectionChanged ?? false
  };
}

function finalized(
  operation: SupervisorOperationKind,
  value: MutationFinalization
): ControlCommandResult {
  return {
    ...value,
    operation,
    executionBegan: true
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
  if (rejection.kind === "handoff_kind_invalid") {
    return response(session, renderControlError("handoff_kind_invalid"));
  }
  if (rejection.kind === "handoff_id_missing") {
    return response(session, renderControlError("handoff_id_missing"));
  }
  if (rejection.kind === "handoff_id_invalid") {
    return response(session, renderControlError("handoff_id_invalid"));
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
      }),
      { operation: rejection.operation }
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
      }),
      { operation: rejection.operation }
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
      }),
      { operation: rejection.operation }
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
      return response(next, renderStatus(next), {
        operation: "status",
        executionBegan: true,
        operationOutcome: "succeeded"
      });
    }
    case "preview":
      return response(
        action.result.quarantineRequired
          ? markDurableStateInvalid(
              session,
              action.result.canonicalDurableFailureReason
                ?? action.result.reason
                ?? "durable_state_invalid"
            )
          : session,
        renderSupervisorProofPreviewResult(action.result),
        {
          operation: "preview",
          executionBegan: true,
          operationOutcome: proofPreviewOutcome(action.result),
          recordControlMessage: false,
          sessionProjectionChanged: action.result.quarantineRequired
        }
      );
    case "publish":
    case "recover_publication":
      return {
        session: action.result.session,
        messages: [renderSupervisorPublicationResult(action.result)],
        forwardToAgent: false,
        shouldStopInput: false,
        operation: action.operation,
        executionBegan: true,
        operationOutcome: publicationOutcome(action.result),
        durableMutationOutcome: publicationMutation(action.result),
        sessionProjectionChanged: true
      };
    case "checkpoint": {
      if (action.output === "missing") {
        return response(session, renderControlError("checkpoint_not_configured"), {
          operation: "checkpoint",
          executionBegan: true
        });
      }
      const result = action.result;
      if (result.status === "ok") {
        return finalized("checkpoint", await finalizeRunMutation({
          session,
          applyLocal: (current) => recordStoredCheckpoint(current, result),
          operationMessage: renderCheckpointResult(result),
          operationOutcome: "succeeded",
          durableMutationOutcome: "completed"
        }));
      }
      return finalized("checkpoint", await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderCheckpointResult(result),
        operationOutcome: "failed",
        durableMutationOutcome: "not_started"
      }));
    }
    case "verify": {
      if (!action.verificationConfigured) {
        return response(session, renderControlError("verification_not_configured"), {
          operation: "verify",
          executionBegan: true
        });
      }
      if (action.output === "missing") {
        return response(session, renderControlError("verification_result_missing"), {
          operation: "verify",
          executionBegan: true,
          operationOutcome: "failed"
        });
      }
      const result = action.result;
      if (result.status === "ok") {
        return finalized("verify", await finalizeRunMutation({
          session,
          applyLocal: (current) => recordVerification(current, result),
          operationMessage: renderVerificationResult(result),
          operationOutcome: "succeeded",
          durableMutationOutcome: "completed"
        }));
      }
      return finalized("verify", await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderVerificationResult(result),
        operationOutcome: "failed",
        durableMutationOutcome: "not_started"
      }));
    }
    case "gate": {
      if (!action.verificationConfigured) {
        return response(session, renderControlError("verification_not_configured"), {
          operation: "gate",
          executionBegan: true
        });
      }
      if (action.output === "missing") {
        return response(session, renderControlError("gate_result_missing"), {
          operation: "gate",
          executionBegan: true,
          operationOutcome: "failed"
        });
      }
      const result = action.result;
      if (result.status === "ok") {
        return finalized("gate", await finalizeRunMutation({
          session,
          applyLocal: (current) => recordGateResult(current, result),
          operationMessage: renderGateResult(result),
          operationOutcome: "succeeded",
          durableMutationOutcome: "completed"
        }));
      }
      return finalized("gate", await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderGateResult(result),
        operationOutcome: "failed",
        durableMutationOutcome: "not_started"
      }));
    }
    case "observe_final": {
      if (action.output === "missing") {
        return response(session, renderControlError("final_observation_result_missing"), {
          operation: "observe_final",
          executionBegan: true,
          operationOutcome: "failed"
        });
      }
      const result = action.result;
      const operationOutcome = result.status === "stored" || result.status === "reused"
        ? "succeeded"
        : "failed" as const;
      return finalized("observe_final", await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderFinalCandidateObservation(result),
        operationOutcome,
        durableMutationOutcome: mutationFromExplicitResult({
          status: result.status,
          operationOutcome,
          mutationPerformed: result.mutationPerformed,
          reused: result.status === "reused"
        }),
        durableFailureMessage: "final candidate observation durable projection failed"
      }));
    }
    case "admit": {
      const result = action.result;
      const operationOutcome = result.status === "stored" || result.status === "reused"
        ? "succeeded"
        : result.status === "blocked"
          ? "blocked"
          : result.reason === "supervisor_admission_write_unknown" ? "unknown" : "failed";
      return finalized("admit", await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderSupervisorAdmission(result),
        operationOutcome,
        durableMutationOutcome: mutationFromExplicitResult({
          status: result.status,
          operationOutcome,
          mutationPerformed: result.mutationPerformed,
          reused: result.status === "reused"
        }),
        unknownOutcomeInvalidatesDurableState: result.reason === "supervisor_admission_write_unknown",
        durableFailureMessage: "Supervisor admission durable projection failed"
      }));
    }
    case "repair": {
      if (action.output === "missing") {
        return response(session, renderControlError("repair_result_missing"), {
          operation: "repair",
          executionBegan: true,
          operationOutcome: "failed"
        });
      }
      const result = action.result;
      if (result.status === "ok") {
        const operationOutcome = "succeeded" as const;
        return finalized("repair", await finalizeRunMutation({
          session,
          applyLocal: (current) => recordRepairResult(current, result),
          operationMessage: renderRepairResult(result),
          operationOutcome,
          durableMutationOutcome: mutationFromExplicitResult({
            status: result.status,
            operationOutcome,
            reused: result.reused
          })
        }));
      }
      return finalized("repair", await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderRepairResult(result),
        operationOutcome: "failed",
        durableMutationOutcome: "not_started"
      }));
    }
    case "intake_completion": {
      if (action.output === "missing") {
        return response(session, renderControlError("completion_claim_result_missing"), {
          operation: "intake_completion",
          executionBegan: true,
          operationOutcome: "failed"
        });
      }
      const result = action.result;
      const operationOutcome = result.status === "stored" || result.status === "reused"
        ? "succeeded"
        : result.status === "blocked" ? "blocked" : "failed";
      return finalized("intake_completion", await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderCompletionClaimIntakeResult(result),
        operationOutcome,
        durableMutationOutcome: mutationFromExplicitResult({
          status: result.status,
          operationOutcome,
          mutationPerformed: result.mutationPerformed,
          reused: result.status === "reused"
        }),
        durableFailureMessage: "completion claim intake durable projection failed"
      }));
    }
    case "intake_repair": {
      if (action.output === "missing") {
        return response(session, renderControlError("repair_intake_result_missing"), {
          operation: "intake_repair",
          executionBegan: true,
          operationOutcome: "failed"
        });
      }
      const result = action.result;
      if (result.status === "ok") {
        const operationOutcome = "succeeded" as const;
        return finalized("intake_repair", await finalizeRunMutation({
          session,
          applyLocal: (current) =>
            recordRepairIntake(current, result.record.meta.resultRecordId, {
              repairRoundId: result.record.meta.repairRoundId
            }),
          operationMessage: renderRepairIntakeResult(result),
          operationOutcome,
          durableMutationOutcome: mutationFromExplicitResult({
            status: result.status,
            operationOutcome,
            reused: result.reused
          })
        }));
      }
      return finalized("intake_repair", await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderRepairIntakeResult(result),
        operationOutcome: "failed",
        durableMutationOutcome: "not_started"
      }));
    }
    case "reconcile_repair": {
      if (action.output === "missing") {
        return response(session, renderControlError("repair_reconciliation_result_missing"), {
          operation: "reconcile_repair",
          executionBegan: true,
          operationOutcome: "failed"
        });
      }
      const result = action.result;
      if (result.status === "ok") {
        const operationOutcome = "succeeded" as const;
        return finalized("reconcile_repair", await finalizeRunMutation({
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
          operationOutcome,
          durableMutationOutcome: mutationFromExplicitResult({
            status: result.status,
            operationOutcome,
            reused: result.reused
          })
        }));
      }
      if (result.status === "attempt_recorded") {
        const operationOutcome = "succeeded" as const;
        return finalized("reconcile_repair", await finalizeRunMutation({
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
          operationOutcome,
          durableMutationOutcome: mutationFromExplicitResult({
            status: result.status,
            operationOutcome,
            reused: result.reused
          })
        }));
      }
      const operationOutcome = result.status === "blocked" ? "blocked" : "failed";
      return finalized("reconcile_repair", await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderRepairReconciliationResult(result),
        operationOutcome,
        durableMutationOutcome: "not_started"
      }));
    }
    case "send": {
      if (action.output === "missing") {
        return response(session, renderControlError("delivery_result_missing"), {
          operation: "send",
          executionBegan: true,
          operationOutcome: "failed"
        });
      }
      const result = action.result;
      if (result.delivery !== undefined) {
        const operationOutcome = deliveryOutcome(result);
        return finalized("send", await finalizeRunMutation({
          session,
          applyLocal: (current) => recordDeliveryResult(current, result.delivery!),
          operationMessage: renderPacketSendResult(result),
          operationOutcome,
          durableMutationOutcome: deliveryMutation(result, operationOutcome)
        }));
      }
      const operationOutcome = deliveryOutcome(result);
      return finalized("send", await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderPacketSendResult(result),
        operationOutcome,
        durableMutationOutcome: deliveryMutation(result, operationOutcome)
      }));
    }
    case "prepare_handoff":
    case "confirm_handoff": {
      if (action.output === "missing") {
        return response(session, renderControlError("handoff_result_missing"), {
          operation: action.operation,
          executionBegan: true,
          operationOutcome: "failed"
        });
      }
      const result = action.result;
      const operationOutcome = handoffOutcome(result);
      return finalized(action.operation, await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderHandoffResult(result),
        operationOutcome,
        durableMutationOutcome: handoffMutation(result),
        durableFailureMessage: "operator handoff durable projection failed"
      }));
    }
    case "execute": {
      if (action.output === "missing") {
        return response(session, renderControlError("controlled_execution_result_missing"), {
          operation: "execute",
          executionBegan: true,
          operationOutcome: "failed"
        });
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
      const operationOutcome = repairControlExecutionOutcome(execution);
      return finalized("execute", await finalizeRunMutation({
        session,
        applyLocal,
        operationMessage: renderRepairControlExecutionResult(execution.result),
        operationOutcome,
        durableMutationOutcome: repairControlExecutionMutation(execution),
        projectFailureReadiness: true
      }));
    }
    case "run": {
      if (action.output === "missing") {
        return response(session, renderControlError("bounded_advancement_result_missing"), {
          operation: "run",
          executionBegan: true,
          operationOutcome: "failed"
        });
      }
      const driver = action.result;
      const message = renderRepairControlDriverResult(driver.result);
      if (driver.result.stopReason === "command_invalid") return response(session, message);
      const applyLocal = driver.sessionUpdate === undefined
        ? null
        : (current: SupervisorSession) =>
            recordDeliveryResult(current, driver.sessionUpdate!.delivery);
      const operationOutcome = repairControlDriverOutcome(driver);
      return finalized("run", await finalizeRunMutation({
        session,
        applyLocal,
        operationMessage: message,
        operationOutcome,
        durableMutationOutcome: repairControlDriverMutation(driver),
        projectFailureReadiness: true
      }));
    }
    case "start":
    case "next":
    case "approve":
    case "stop": {
      if (action.output === "missing") {
        return response(session, renderControlError("repair_control_result_missing"), {
          operation: action.operation,
          executionBegan: true,
          operationOutcome: "failed"
        });
      }
      const result = action.result;
      const operationOutcome = repairControlOutcome(result);
      return finalized(action.operation, await finalizeRunMutation({
        session,
        applyLocal: null,
        operationMessage: renderRepairControlActionResult(result),
        operationOutcome,
        durableMutationOutcome: repairControlMutation(result)
      }));
    }
    case "exit":
      return response(markExiting(session), renderExit(), {
        operation: "exit",
        executionBegan: true,
        operationOutcome: "succeeded",
        durableMutationOutcome: "not_started",
        shouldStopInput: true
      });
  }
}
