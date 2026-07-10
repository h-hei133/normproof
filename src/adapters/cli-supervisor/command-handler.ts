import type { StoreGateResultResult } from "../../runtime/agent-gate/index.js";
import type { StoreRepairPacketResult } from "../../runtime/agent-repair/index.js";
import type { CreateStoredCheckpointResult } from "../../runtime/checkpoint/index.js";
import type { RunVerificationResult } from "../../runtime/verification/index.js";
import {
  renderCheckpointResult,
  renderControlError,
  renderExit,
  renderGateResult,
  renderRepairResult,
  renderStatus,
  renderUnknownCommand,
  renderVerificationResult
} from "./control-output.js";
import type { ControlInputClass } from "./input-classifier.js";
import {
  markExiting,
  recordControlMessage,
  recordGateResult,
  recordRepairResult,
  recordStoredCheckpoint,
  recordVerification,
  type SupervisorSession
} from "./session.js";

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

export function handleControlCommand(
  session: SupervisorSession,
  control: ControlInputClass,
  options: ControlCommandOptions = {}
): ControlCommandResult {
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

  if (control.command === "/np" && control.args[0] === "exit") {
    return response(markExiting(session), renderExit(), true);
  }

  return response(session, renderUnknownCommand(commandLine));
}
