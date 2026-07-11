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
import { loadCheckpointRecord } from "../../runtime/checkpoint/checkpoint-store.js";
import { loadStoredVerificationResults } from "../../runtime/verification/verification-store.js";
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
    const next =
      result.status === "ok"
        ? recordStoredCheckpoint(session, result)
        : session;
    return response(next, renderCheckpointResult(result));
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
    const next =
      result.status === "ok"
        ? recordVerification(session, result)
        : session;
    return response(next, renderVerificationResult(result));
  }

  if (control.command === "/np" && control.args[0] === "gate") {
    if (!options.verificationConfigured) {
      return response(session, renderControlError("verification_not_configured"));
    }
    const result = options.gateResult;
    if (!result) return response(session, renderControlError("gate_result_missing"));
    const next = result.status === "ok" ? recordGateResult(session, result) : session;
    return response(next, renderGateResult(result));
  }

  if (control.command === "/np" && control.args[0] === "repair") {
    const result = options.repairResult;
    if (!result) return response(session, renderControlError("repair_result_missing"));
    const next =
      result.status === "ok" ? recordRepairResult(session, result) : session;
    return response(next, renderRepairResult(result));
  }

  if (control.command === "/np" && control.args[0] === "intake") {
    if (control.args[1] !== "repair" || control.args.length !== 4) {
      return response(session, renderUnknownCommand(commandLine));
    }
    const result = options.repairIntakeResult;
    if (!result) return response(session, renderControlError("repair_result_missing"));
    const next =
      result.status === "ok"
        ? recordRepairIntake(session, result.record.meta.resultRecordId, {
            repairRoundId: result.record.meta.repairRoundId
          })
        : session;
    return response(next, renderRepairIntakeResult(result));
  }

  if (control.command === "/np" && control.args[0] === "reconcile") {
    if (control.args[1] !== "repair" || control.args.length !== 3) return response(session, renderUnknownCommand(commandLine));
    const result = options.reconciliationResult;
    if (!result) return response(session, renderControlError("repair_result_missing"));
    if (result.status === "ok" || result.status === "attempt_recorded") {
      // Prefer shared durable projection from stored canonical records after mutation.
      if (session.runRoot !== null) {
        const durable = await buildDurableProcessProjection({
          runRoot: session.runRoot,
          runId: session.runId,
          durableStateRestored: false
        });
        if (durable.status === "ok") {
          const next = applyDurableProcessProjection(
            session,
            toSessionProcessProjection(durable.projection)
          );
          return response(next, renderRepairReconciliationResult(result));
        }
      }
      // Fallback only when projection rebuild is unavailable: still use actual stored ids.
      if (result.status === "ok") {
        let lastCheckpoint = session.lastCheckpoint;
        let checkpointCount = session.checkpointCount;
        let verificationCommandId: string | null | undefined = undefined;
        let verificationRecordId: string | null | undefined = undefined;
        if (result.record.postRepairCheckpointId !== null && session.runRoot !== null) {
          const ckpt = await loadCheckpointRecord(
            session.runRoot,
            result.record.postRepairCheckpointId,
            session.runId
          );
          if (ckpt.status === "ok") {
            lastCheckpoint = {
              id: ckpt.record.checkpointId,
              createdAt: ckpt.record.createdAt,
              stored: true,
              recordPath: `checkpoints/${ckpt.record.checkpointId}.json`
            };
            if (session.lastCheckpoint?.id !== ckpt.record.checkpointId) {
              checkpointCount = session.checkpointCount + 1;
            }
          }
        }
        const lastVerifyId = result.record.verificationRecordIds.at(-1);
        if (lastVerifyId !== undefined && session.runRoot !== null) {
          const verifications = await loadStoredVerificationResults(
            session.runRoot,
            session.runId,
            { pointerValidation: "metadata" }
          );
          if (verifications.status === "ok") {
            const found = verifications.records.find((r) => r.meta.recordId === lastVerifyId);
            if (found) {
              verificationRecordId = found.meta.recordId;
              verificationCommandId = found.meta.commandId;
            }
          }
        }
        const next = recordRepairReconciliation(session, {
          resultRecordId: result.record.resultRecordId,
          status: result.record.status,
          checkpointId: result.record.postRepairCheckpointId,
          gateStatus: result.record.resultingGateStatus,
          verificationRecordId,
          verificationCommandId,
          lastCheckpoint,
          checkpointCount,
          lastGateStatus:
            result.record.resultingGateStatus === null
              ? undefined
              : result.record.resultingGateStatus,
          lastGateId: result.record.resultingGateId,
          repairRoundId: result.record.repairRoundId
        });
        return response(next, renderRepairReconciliationResult(result));
      }
      const next = recordReconciliationAttempt(session, {
        attemptId: result.attempt.attemptId,
        status: result.attempt.status,
        reason: result.attempt.reason,
        requestedResultRecordId: result.attempt.requestedResultRecordId,
        repairRoundId: result.attempt.repairRoundId
      });
      return response(next, renderRepairReconciliationResult(result));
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
    const next = result.delivery === undefined
      ? session
      : recordDeliveryResult(session, result.delivery);
    return response(next, renderPacketSendResult(result));
  }

  if (control.command === "/np" && control.args[0] === "exit") {
    return response(markExiting(session), renderExit(), true);
  }

  return response(session, renderUnknownCommand(commandLine));
}
