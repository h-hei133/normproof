import type { ControlInputClass } from "./input-classifier.js";
import {
  markExiting,
  recordControlMessage,
  recordPlaceholderCheckpoint,
  type SupervisorSession
} from "./session.js";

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
    `proofArtifactsWritten=${session.proofArtifactsWritten}`,
    "note=session state and placeholder checkpoints are not proof truth"
  ].join("\n");
}

/**
 * Handle a classified `/np` control command.
 * Unknown commands return a controlled error and are not forwarded to the agent.
 */
export function handleControlCommand(
  session: SupervisorSession,
  control: ControlInputClass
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
    const next = recordPlaceholderCheckpoint(session);
    const message = [
      "normproof checkpoint placeholder",
      `id=${next.lastCheckpoint?.id ?? ""}`,
      "placeholderOnly=true",
      "note=no workspace observation, verification, gate, or proof artifact write"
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
  // Keep SUPPORTED_COMMANDS referenced so future expansion stays explicit.
  void SUPPORTED_COMMANDS;
  return {
    session: recordControlMessage(session, message),
    messages: [message],
    forwardToAgent: false,
    shouldStopInput: false
  };
}
