import type { Readable, Writable } from "node:stream";
import type { ProcessPresenceInspection } from "../lease.js";

export type AgentSessionTransport = {
  kind: "pipe" | "terminal";
  inputOwnership: "supervisor_line_input" | "terminal_bytes";
  capabilities: {
    lineInput: boolean;
    explicitPacketDelivery: boolean;
    signalRequests: true;
    stdout: true;
    stderr: boolean;
    resize: boolean;
  };
};

export type AgentSessionCleanup =
  | { status: "confirmed" }
  | { status: "failed"; error: string };

export type AgentSession = {
  transport: AgentSessionTransport;
  childProcessId: number | undefined;
  controlledProcessGroupId: number | undefined;
  controlledSessionId: number | undefined;
  input: Writable | null;
  output: Readable | null;
  errorOutput: Readable | null;
  writeInput: (data: string | Buffer) => void;
  closeInput: () => void;
  sendSignal: (signal: "SIGTERM" | "SIGKILL") => boolean;
  inputAvailable: () => boolean;
  processDefinitelyAbsent: () => boolean;
  inspectControlledProcesses: () => ProcessPresenceInspection;
  resize: (columns: number, rows: number) => void;
  pauseOutput: () => void;
  resumeOutput: () => void;
  onData: (listener: (data: string | Buffer) => void) => () => void;
  onErrorData: (listener: (data: string | Buffer) => void) => () => void;
  onExit: (
    listener: (code: number | null, signal: NodeJS.Signals | null) => void
  ) => () => void;
  onFailure: (listener: (error: Error) => void) => () => void;
  cleanup: () => AgentSessionCleanup;
};
