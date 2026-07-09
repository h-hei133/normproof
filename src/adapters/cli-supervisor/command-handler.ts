import type { ControlInputClass } from "./input-classifier.js";
import {
  markExiting,
  recordControlMessage,
  recordStoredCheckpoint,
  type SupervisorSession
} from "./session.js";
import type { CreateStoredCheckpointResult } from "../../runtime/checkpoint/index.js";

export type ControlCommandResult = {
  session: SupervisorSession;
  messages: string[];
  /** Control commands are never forwarded to the agent. */
  forwardToAgent: false;
  shouldStopInput: boolean;
};

const SUPPORTED_COMMANDS = new Set(["/np", "/np status", "/np checkpoint", "/np exit"]);

function statusMessage(session: SupervisorSession): string {
  return [
    "normproof supervisor status",
    `sessionId=${session.sessionId}`,
    `runId=${session.runId}`,
    `status=${session.status}`,
    `checkpointCount=${session.checkpointCount}`,
    `lastCheckpoint=${session.lastCheckpoint?.id ?? "none"}`,
    `lastCheckpointStored=${session.lastCheckpoint?.stored ?? false}`,
    `proofArtifactsWritten=${session.proofArtifactsWritten}`,
    "note=session state and checkpoints are process records, not proof truth"
  ].join("\n");
}

/**
 * Handle a classified `/np` control command.
 * Unknown commands return a controlled error and are not forwarded to the agent.
 * Checkpoint storage is performed by the caller and passed in for message shaping.
 */
export function handleControlCommand(
  session: SupervisorSession,
  control: ControlInputClass,
  options?: {
    checkpointResult?: CreateStoredCheckpointResult;
  }
): ControlCommandResult {
  const commandLine = [control.command, ...control.args].join(" ").trim();

  if (control.command === "/np" && control.args.length === 0) {
    const message = "error: unknown /np command; supported: /np status, /np checkpoint, /np exit";
    return {
      session: recordControlMessage(session, message),
      messages: [message],
      forwardToAgent: false,
      shouldStopInput: false
    };
  }

  if (control.command === "/np" && control.args[0] === "status") {
    const message = statusMessage(session);
    return {
      session: recordControlMessage(session, message),
      messages: [message],
      forwardToAgent: false,
      shouldStopInput: false
    };
  }

  if (control.command === "/np" && control.args[0] === "checkpoint") {
    const result = options?.checkpointResult;
    if (!result) {
      const message = "error: checkpoint storage is not configured for this session";
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }
    if (result.status !== "ok") {
      const message = [
        "normproof checkpoint failed",
        `reason=${result.reason}`,
        `message=${result.message}`,
        "note=process metadata only; not proof truth"
      ].join("\n");
      return {
        session: recordControlMessage(session, message),
        messages: [message],
        forwardToAgent: false,
        shouldStopInput: false
      };
    }

    const next = recordStoredCheckpoint(session, {
      id: result.record.checkpointId,
      createdAt: result.record.createdAt,
      recordPath: result.recordPath
    });
    const message = [
      "normproof checkpoint stored",
      `id=${result.record.checkpointId}`,
      `kind=${result.record.kind}`,
      `parent=${result.record.parentCheckpointId}`,
      `changedFiles=${result.record.changedFileSummary.changedCount}`,
      `diffPointer=${result.observation.diffPointer.path}`,
      `diffBytes=${result.observation.diffPointer.byteSize}`,
      `proofEvidence=false`,
      "note=checkpoint and observation are process records, not proof truth"
    ].join("\n");
    return {
      session: recordControlMessage(next, message),
      messages: [message],
      forwardToAgent: false,
      shouldStopInput: false
    };
  }

  if (control.command === "/np" && control.args[0] === "exit") {
    const next = markExiting(session);
    const message = "normproof supervisor exiting";
    return {
      session: recordControlMessage(next, message),
      messages: [message],
      forwardToAgent: false,
      shouldStopInput: true
    };
  }

  const message = `error: unknown /np command: ${commandLine}; supported: /np status, /np checkpoint, /np exit`;
  void SUPPORTED_COMMANDS;
  return {
    session: recordControlMessage(session, message),
    messages: [message],
    forwardToAgent: false,
    shouldStopInput: false
  };
}
