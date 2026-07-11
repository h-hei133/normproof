import type { StoreGateResultResult } from "../../runtime/agent-gate/index.js";
import type { StoreRepairPacketResult } from "../../runtime/agent-repair/index.js";
import type { CreateStoredCheckpointResult } from "../../runtime/checkpoint/index.js";
import type { RunVerificationResult } from "../../runtime/verification/index.js";
import type { StoreRepairResultResult } from "../../runtime/agent-reconciliation/index.js";
import type { ReconcileRepairResult } from "../../runtime/agent-reconciliation/index.js";
import {
  renderCheckpointResult,
  renderControlError,
  renderExit,
  renderGateResult,
  renderPacketSendResult,
  renderRepairResult,
  renderRepairIntakeResult,
  renderRepairReconciliationResult,
  renderStatus,
  renderUnknownCommand,
  renderVerificationResult
} from "./control-output.js";
import type { ControlInputClass } from "./input-classifier.js";
import {
  markExiting,
  applyDurableProcessProjection,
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
  reconciliationResult?: ReconcileRepairResult;
  verificationConfigured?: boolean;
};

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
 * After a successful run-mutating storage write:
 * 1. apply the local record mutator (always)
 * 2. when runRoot is available, rebuild durable fields from canonical stores
 *    so live state matches the restore projector.
 */
async function afterSuccessfulStorage(
  session: SupervisorSession,
  applyLocal: (session: SupervisorSession) => SupervisorSession,
  message: string,
  shouldStopInput = false
): Promise<ControlCommandResult> {
  let next = applyLocal(session);
  if (next.runRoot !== null) {
    const durable = await buildDurableProcessProjection({
      runRoot: next.runRoot,
      runId: next.runId,
      durableStateRestored: false
    });
    if (durable.status === "ok") {
      next = applyDurableProcessProjection(
        next,
        toSessionProcessProjection(durable.projection)
      );
    }
  }
  return response(next, message, shouldStopInput);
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
    return response(session, renderStatus(session));
  }

  if (control.command === "/np" && control.args[0] === "checkpoint") {
    const result = options.checkpointResult;
    if (!result) return response(session, renderControlError("checkpoint_not_configured"));
    if (result.status === "ok") {
      return afterSuccessfulStorage(
        session,
        (s) => recordStoredCheckpoint(s, result),
        renderCheckpointResult(result)
      );
    }
    return response(session, renderCheckpointResult(result));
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
      return afterSuccessfulStorage(
        session,
        (s) => recordVerification(s, result),
        renderVerificationResult(result)
      );
    }
    return response(session, renderVerificationResult(result));
  }

  if (control.command === "/np" && control.args[0] === "gate") {
    if (!options.verificationConfigured) {
      return response(session, renderControlError("verification_not_configured"));
    }
    const result = options.gateResult;
    if (!result) return response(session, renderControlError("gate_result_missing"));
    if (result.status === "ok") {
      return afterSuccessfulStorage(
        session,
        (s) => recordGateResult(s, result),
        renderGateResult(result)
      );
    }
    return response(session, renderGateResult(result));
  }

  if (control.command === "/np" && control.args[0] === "repair") {
    const result = options.repairResult;
    if (!result) return response(session, renderControlError("repair_result_missing"));
    if (result.status === "ok") {
      return afterSuccessfulStorage(
        session,
        (s) => recordRepairResult(s, result),
        renderRepairResult(result)
      );
    }
    return response(session, renderRepairResult(result));
  }

  if (control.command === "/np" && control.args[0] === "intake") {
    if (control.args[1] !== "repair" || control.args.length !== 4) {
      return response(session, renderUnknownCommand(commandLine));
    }
    const result = options.repairIntakeResult;
    if (!result) return response(session, renderControlError("repair_result_missing"));
    if (result.status === "ok") {
      return afterSuccessfulStorage(
        session,
        (s) =>
          recordRepairIntake(s, result.record.meta.resultRecordId, {
            repairRoundId: result.record.meta.repairRoundId
          }),
        renderRepairIntakeResult(result)
      );
    }
    return response(session, renderRepairIntakeResult(result));
  }

  if (control.command === "/np" && control.args[0] === "reconcile") {
    if (control.args[1] !== "repair" || control.args.length !== 3) {
      return response(session, renderUnknownCommand(commandLine));
    }
    const result = options.reconciliationResult;
    if (!result) return response(session, renderControlError("repair_result_missing"));
    if (result.status === "ok") {
      return afterSuccessfulStorage(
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
        renderRepairReconciliationResult(result)
      );
    }
    if (result.status === "attempt_recorded") {
      return afterSuccessfulStorage(
        session,
        (s) =>
          recordReconciliationAttempt(s, {
            attemptId: result.attempt.attemptId,
            status: result.attempt.status,
            reason: result.attempt.reason,
            requestedResultRecordId: result.attempt.requestedResultRecordId,
            repairRoundId: result.attempt.repairRoundId
          }),
        renderRepairReconciliationResult(result)
      );
    }
    return response(session, renderRepairReconciliationResult(result));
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
      return afterSuccessfulStorage(
        session,
        (s) => recordDeliveryResult(s, result.delivery!),
        renderPacketSendResult(result)
      );
    }
    return response(session, renderPacketSendResult(result));
  }

  if (control.command === "/np" && control.args[0] === "exit") {
    return response(markExiting(session), renderExit(), true);
  }

  return response(session, renderUnknownCommand(commandLine));
}
