import type { ChildProcessWithoutNullStreams } from "node:child_process";
import type { Readable, Writable } from "node:stream";
import { isProcessDefinitelyAbsent } from "../lease.js";

export const PIPE_AGENT_SESSION_TRANSPORT = Object.freeze({
  kind: "pipe" as const,
  inputOwnership: "supervisor_line_input" as const,
  capabilities: Object.freeze({
    lineInput: true as const,
    explicitPacketDelivery: true as const,
    signalRequests: true as const,
    stdout: true as const,
    stderr: true as const
  })
});

export type PipeAgentSession = {
  transport: typeof PIPE_AGENT_SESSION_TRANSPORT;
  childProcessId: number | undefined;
  input: Writable;
  output: Readable;
  errorOutput: Readable;
  writeInput: (text: string) => void;
  closeInput: () => void;
  sendSignal: (signal: "SIGTERM" | "SIGKILL") => boolean;
  inputAvailable: () => boolean;
  processDefinitelyAbsent: () => boolean;
  onExit: (
    listener: (code: number | null, signal: NodeJS.Signals | null) => void
  ) => () => void;
  onFailure: (listener: (error: Error) => void) => () => void;
};

export function createPipeAgentSession(
  child: ChildProcessWithoutNullStreams
): PipeAgentSession {
  const childProcessId = Number.isInteger(child.pid) && (child.pid ?? 0) > 0
    ? child.pid
    : undefined;
  return {
    transport: PIPE_AGENT_SESSION_TRANSPORT,
    childProcessId,
    input: child.stdin,
    output: child.stdout,
    errorOutput: child.stderr,
    writeInput: (text) => {
      child.stdin.write(text);
    },
    closeInput: () => {
      try {
        child.stdin.end();
      } catch {
        // already closed
      }
    },
    sendSignal: (signal) => {
      try {
        return child.kill(signal);
      } catch {
        return false;
      }
    },
    inputAvailable: () =>
      !child.killed
      && !child.stdin.destroyed
      && !child.stdin.writableEnded,
    processDefinitelyAbsent: () =>
      childProcessId === undefined || isProcessDefinitelyAbsent(childProcessId),
    onExit: (listener) => {
      child.on("close", listener);
      return () => child.off("close", listener);
    },
    onFailure: (listener) => {
      child.on("error", listener);
      return () => child.off("error", listener);
    }
  };
}
