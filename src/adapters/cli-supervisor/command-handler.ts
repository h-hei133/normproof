import type { StoreGateResultResult } from "../../runtime/agent-gate/index.js";
import type { StoreRepairPacketResult } from "../../runtime/agent-repair/index.js";
import type { CreateStoredCheckpointResult } from "../../runtime/checkpoint/index.js";
import type { RunVerificationResult } from "../../runtime/verification/index.js";
import type { StoreRepairResultResult } from "../../runtime/agent-reconciliation/index.js";
import type { ReconcileRepairResult } from "../../runtime/agent-reconciliation/index.js";
import type { CompletionClaimIntakeResult } from "../../runtime/agent-completion/index.js";
import {
  renderCheckpointResult,
  renderControlError,
  renderExit,
  renderGateResult,
  renderPacketSendResult,
  renderRepairResult,
  renderRepairIntakeResult,
  renderCompletionClaimIntakeResult,
  renderRepairReconciliationResult,
  renderStatus,
  renderUnknownCommand,
  renderVerificationResult
} from "./control-output.js";
import type { ControlInputClass } from "./input-classifier.js";
import {
  markExiting,
  applyDurableProcessProjection,
  clearDurableStateInvalid,
  markDurableStateInvalid,
  preserveLiveSafetyState,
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
import {
  buildDurableProcessProjection,
  toSessionProcessProjection
} from "./session-lifecycle/durable-projection.js";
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

export type ControlCommandOptions = {
  checkpointResult?: CreateStoredCheckpointResult;
  verificationResult?: RunVerificationResult;
  gateResult?: StoreGateResultResult;
  repairResult?: StoreRepairPacketResult;
  deliveryResult?: import("./packet-delivery/send.js").PacketSendResult;
  repairIntakeResult?: StoreRepairResultResult;
  completionClaimIntakeResult?: CompletionClaimIntakeResult;
  reconciliationResult?: ReconcileRepairResult;
  repairControlActionResult?: RepairControlActionResult;
  repairControlExecution?: RepairControlIntentExecution;
  repairControlDriver?: RepairControlDriverExecution;
  verificationConfigured?: boolean;
};

type OperationOutcome = "succeeded" | "failed" | "blocked" | "unknown";

function deliveryOutcome(result: NonNullable<ControlCommandOptions["deliveryResult"]>): OperationOutcome {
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

/**
 * Shared post-mutation finalizer for every run-mutating control outcome
 * (success or failure after possible store writes). Rebuilds durable state from
 * canonical stores; fails closed when validation cannot complete.
 */
async function finalizeAfterMutation(
  session: SupervisorSession,
  applyLocal: ((session: SupervisorSession) => SupervisorSession) | null,
  operationMessage: string,
  operationOutcome: OperationOutcome,
  options: {
    clearInvalidOnSuccess?: boolean;
    completionClaimIntake?: boolean;
    durableStateRestored?: boolean;
    projectFailureReadiness?: boolean;
  } = {}
): Promise<ControlCommandResult> {
  const local = applyLocal ? applyLocal(session) : session;
  if (local.runRoot === null) {
    return response(local, operationMessage);
  }
  const durable = await buildDurableProcessProjection({
    runRoot: local.runRoot,
    runId: local.runId,
    durableStateRestored: options.durableStateRestored ?? false
  });
  if (durable.status !== "ok") {
    // Durable fields stay at their last validated values, while approved
    // live safety restrictions from this operation remain in force.
    const preserved = preserveLiveSafetyState(session, local);
    const failedReadiness = durable.repairControlReadiness ?? (
      options.projectFailureReadiness
        ? {
            readinessKind: "failed" as const,
            nextControlKind: "none" as const,
            intentKind: null,
            reason: durable.reason,
            committedSequence:
              preserved.repairControlCommittedSequence
              ?? preserved.repairControlReadiness?.committedSequence
              ?? null
          }
        : null
    );
    const next = markDurableStateInvalid(
      {
        ...preserved,
        repairControlReadiness: failedReadiness
      },
      durable.reason
    );
    const invalidMessage = [
      operationMessage,
      `operationOutcome=${operationOutcome}`,
      "normproof durable state invalid",
      `durableStateInvalidReason=${durable.reason}`,
      `durableStateInvalidMessage=${
        options.completionClaimIntake
          ? "completion claim intake durable projection failed"
          : durable.message
      }`,
      "mutationsBlocked=true",
      "durableStateValid=false",
      "proofArtifactsWritten=false",
      "note=durable record validation failed; the current child is restricted to status and exit; no control or ordinary input is forwarded; not child-input quarantine; not proof truth"
    ].join("\n");
    return response(next, invalidMessage);
  }
  let next = applyDurableProcessProjection(
    // Keep live-only state (for example child-input quarantine) from the
    // operation while canonical durable fields come only from the projector.
    local,
    toSessionProcessProjection(durable.projection)
  );
  if (options.clearInvalidOnSuccess !== false) next = clearDurableStateInvalid(next);
  return response(next, operationMessage);
}

export async function handleControlCommand(
  session: SupervisorSession,
  control: ControlInputClass,
  options: ControlCommandOptions = {}
): Promise<ControlCommandResult> {
  const commandLine = [control.command, ...control.args].join(" ").trim();

  if (control.command === "/np" && control.args.length === 0) {
    return response(session, renderControlError("unknown_empty"));
  }

  if (control.command === "/np" && control.args[0] === "status") {
    const refreshed = await finalizeAfterMutation(session, null, "", "succeeded", {
      clearInvalidOnSuccess: false,
      durableStateRestored: session.durableStateRestored,
      projectFailureReadiness: true
    });
    return response(refreshed.session, renderStatus(refreshed.session));
  }

  if (control.command === "/np" && control.args[0] === "checkpoint") {
    const result = options.checkpointResult;
    if (!result) return response(session, renderControlError("checkpoint_not_configured"));
    if (result.status === "ok") {
      return finalizeAfterMutation(
        session,
        (s) => recordStoredCheckpoint(s, result),
        renderCheckpointResult(result),
        "succeeded"
      );
    }
    // Failed outcome may still have partial related state; rebuild when possible.
    return finalizeAfterMutation(session, null, renderCheckpointResult(result), "failed");
  }

  if (control.command === "/np" && control.args[0] === "verify") {
    if (!options.verificationConfigured) {
      return response(session, renderControlError("verification_not_configured"));
    }
    if (!control.args[1]) {
      return response(session, renderControlError("verification_id_missing"));
    }
    const result = options.verificationResult;
    if (!result) return response(session, renderControlError("verification_result_missing"));
    if (result.status === "ok") {
      return finalizeAfterMutation(
        session,
        (s) => recordVerification(s, result),
        renderVerificationResult(result),
        "succeeded"
      );
    }
    return finalizeAfterMutation(session, null, renderVerificationResult(result), "failed");
  }

  if (control.command === "/np" && control.args[0] === "gate") {
    if (!options.verificationConfigured) {
      return response(session, renderControlError("verification_not_configured"));
    }
    const result = options.gateResult;
    if (!result) return response(session, renderControlError("gate_result_missing"));
    if (result.status === "ok") {
      return finalizeAfterMutation(
        session,
        (s) => recordGateResult(s, result),
        renderGateResult(result),
        "succeeded"
      );
    }
    return finalizeAfterMutation(session, null, renderGateResult(result), "failed");
  }

  if (control.command === "/np" && control.args[0] === "repair") {
    const result = options.repairResult;
    if (!result) return response(session, renderControlError("repair_result_missing"));
    if (result.status === "ok") {
      return finalizeAfterMutation(
        session,
        (s) => recordRepairResult(s, result),
        renderRepairResult(result),
        "succeeded"
      );
    }
    return finalizeAfterMutation(session, null, renderRepairResult(result), "failed");
  }

  if (control.command === "/np" && control.args[0] === "intake") {
    if (control.args[1] === "completion" && control.args.length === 3) {
      const result = options.completionClaimIntakeResult;
      if (!result) return response(session, renderControlError("completion_claim_result_missing"));
      return finalizeAfterMutation(
        session,
        null,
        renderCompletionClaimIntakeResult(result),
        result.status === "stored" || result.status === "reused"
          ? "succeeded"
          : result.status === "blocked"
            ? "blocked"
            : "failed",
        { completionClaimIntake: true }
      );
    }
    if (control.args[1] !== "repair" || control.args.length !== 4) {
      return response(session, renderUnknownCommand(commandLine));
    }
    const result = options.repairIntakeResult;
    if (!result) return response(session, renderControlError("repair_result_missing"));
    if (result.status === "ok") {
      return finalizeAfterMutation(
        session,
        (s) =>
          recordRepairIntake(s, result.record.meta.resultRecordId, {
            repairRoundId: result.record.meta.repairRoundId
          }),
        renderRepairIntakeResult(result),
        "succeeded"
      );
    }
    return finalizeAfterMutation(session, null, renderRepairIntakeResult(result), "failed");
  }

  if (control.command === "/np" && control.args[0] === "reconcile") {
    if (control.args[1] !== "repair" || control.args.length !== 3) {
      return response(session, renderUnknownCommand(commandLine));
    }
    const result = options.reconciliationResult;
    if (!result) return response(session, renderControlError("repair_reconciliation_result_missing"));
    if (result.status === "ok") {
      return finalizeAfterMutation(
        session,
        (s) =>
          recordRepairReconciliation(s, {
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
        renderRepairReconciliationResult(result),
        "succeeded"
      );
    }
    if (result.status === "attempt_recorded") {
      return finalizeAfterMutation(
        session,
        (s) =>
          recordReconciliationAttempt(s, {
            attemptId: result.attempt.attemptId,
            status: result.attempt.status,
            reason: result.attempt.reason,
            requestedResultRecordId: result.attempt.requestedResultRecordId,
            repairRoundId: result.attempt.repairRoundId
          }),
        renderRepairReconciliationResult(result),
        "succeeded"
      );
    }
    // Failed reconcil may still have written checkpoint/verification/partial records.
    return finalizeAfterMutation(
      session,
      null,
      renderRepairReconciliationResult(result),
      result.status === "blocked" ? "blocked" : "failed"
    );
  }

  if (control.command === "/np" && control.args[0] === "send") {
    if (
      control.args.length !== 2 ||
      (control.args[1] !== "task" && control.args[1] !== "repair")
    ) {
      return response(session, renderControlError("delivery_target_invalid"));
    }
    const result = options.deliveryResult;
    if (!result) return response(session, renderControlError("delivery_result_missing"));
    if (result.delivery !== undefined) {
      return finalizeAfterMutation(
        session,
        (s) => recordDeliveryResult(s, result.delivery!),
        renderPacketSendResult(result),
        deliveryOutcome(result)
      );
    }
    return finalizeAfterMutation(session, null, renderPacketSendResult(result), deliveryOutcome(result));
  }

  if (control.command === "/np" && control.args[0] === "execute") {
    const execution = options.repairControlExecution;
    if (!execution) return response(session, renderControlError("controlled_execution_result_missing"));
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
          reconciliation.gateStatus === null
            ? undefined
            : reconciliation.gateStatus,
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
    return finalizeAfterMutation(
      session,
      applyLocal,
      renderRepairControlExecutionResult(execution.result),
      repairControlExecutionOutcome(execution),
      { projectFailureReadiness: true }
    );
  }

  if (control.command === "/np" && control.args[0] === "run") {
    const driver = options.repairControlDriver;
    if (!driver) return response(session, renderControlError("bounded_advancement_result_missing"));
    const message = renderRepairControlDriverResult(driver.result);
    if (driver.result.stopReason === "command_invalid") return response(session, message);
    const applyLocal = driver.sessionUpdate === undefined
      ? null
      : (current: SupervisorSession) => recordDeliveryResult(current, driver.sessionUpdate!.delivery);
    return finalizeAfterMutation(
      session,
      applyLocal,
      message,
      repairControlDriverOutcome(driver),
      { projectFailureReadiness: true }
    );
  }

  if (options.repairControlActionResult) {
    const result = options.repairControlActionResult;
    return finalizeAfterMutation(
      session,
      null,
      renderRepairControlActionResult(result),
      repairControlOutcome(result)
    );
  }

  if (control.command === "/np" && control.args[0] === "exit") {
    return response(markExiting(session), renderExit(), true);
  }

  return response(session, renderUnknownCommand(commandLine));
}
