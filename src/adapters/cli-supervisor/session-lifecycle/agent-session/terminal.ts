import { constants } from "node:os";
import { createRequire } from "node:module";
import {
  inspectLinuxProcessSession,
  inspectProcessPresence
} from "../lease.js";
import type { IDisposable, IPty, spawn as spawnTerminal } from "@lydell/node-pty";
import type { AgentSession } from "./session.js";

const require = createRequire(import.meta.url);
type SpawnTerminal = typeof spawnTerminal;
type ClosableTerminal = IPty & { destroy?: () => void };

function loadTerminalSpawn(): SpawnTerminal {
  return (require("@lydell/node-pty") as { spawn: SpawnTerminal }).spawn;
}

export const TERMINAL_AGENT_SESSION_TRANSPORT = Object.freeze({
  kind: "terminal" as const,
  inputOwnership: "terminal_bytes" as const,
  capabilities: Object.freeze({
    lineInput: false as const,
    explicitPacketDelivery: false as const,
    signalRequests: true as const,
    stdout: true as const,
    stderr: false as const,
    resize: true as const
  })
});

export type LinuxTerminalAgentSession = AgentSession & {
  transport: typeof TERMINAL_AGENT_SESSION_TRANSPORT;
  childProcessId: number;
  controlledProcessGroupId: number;
  controlledSessionId: number;
  resize: (columns: number, rows: number) => void;
};

function signalName(signalNumber: number | undefined): NodeJS.Signals | null {
  if (signalNumber === undefined || signalNumber === 0) return null;
  for (const [name, number] of Object.entries(constants.signals)) {
    if (number === signalNumber) return name as NodeJS.Signals;
  }
  return null;
}

function validDimension(value: number, name: string): number {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive integer`);
  }
  return value;
}

function inspectControlledProcesses(
  sessionId: number,
  inspectPresence: typeof inspectProcessPresence,
  inspectSession: typeof inspectLinuxProcessSession
): ReturnType<typeof inspectProcessPresence> {
  const leader = inspectPresence(sessionId);
  const controlledSession = inspectSession(sessionId);
  if (leader.status === "inspection_failed" || controlledSession.status === "inspection_failed") {
    return { status: "inspection_failed" };
  }
  if (leader.status === "present" || controlledSession.status === "present") {
    return { status: "present" };
  }
  return { status: "absent" };
}

export function createLinuxTerminalAgentSession(input: {
  command: string;
  args: string[];
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  columns: number;
  rows: number;
  dependencies?: {
    spawn?: SpawnTerminal;
    inspectPresence?: typeof inspectProcessPresence;
    inspectSession?: typeof inspectLinuxProcessSession;
    signalProcessGroup?: (
      processGroupId: number,
      signal: "SIGTERM" | "SIGKILL"
    ) => boolean;
    cleanup?: () => void;
  };
}): LinuxTerminalAgentSession {
  if (process.platform !== "linux") {
    throw new Error("terminal attachment is supported only on Linux");
  }
  if (input.command.length === 0) throw new Error("terminal command must not be empty");
  const columns = validDimension(input.columns, "terminal columns");
  const rows = validDimension(input.rows, "terminal rows");
  const spawnTerminal = input.dependencies?.spawn ?? loadTerminalSpawn();
  const inspectPresence = input.dependencies?.inspectPresence ?? inspectProcessPresence;
  const inspectSession = input.dependencies?.inspectSession ?? inspectLinuxProcessSession;
  const signalProcessGroup = input.dependencies?.signalProcessGroup ?? ((processGroupId, signal) => {
    process.kill(-processGroupId, signal);
    return true;
  });
  const terminal: ClosableTerminal = spawnTerminal(input.command, input.args, {
    ...(input.cwd === undefined ? {} : { cwd: input.cwd }),
    ...(input.env === undefined ? {} : { env: input.env }),
    cols: columns,
    rows,
    encoding: null
  });
  const processGroupId = terminal.pid;
  const sessionId = terminal.pid;
  let observedForegroundProcessGroupId = processGroupId;
  let exited = false;
  let cleanupResult: ReturnType<AgentSession["cleanup"]> | null = null;
  const subscriptions = new Set<IDisposable>();

  const subscribe = <T>(
    event: (listener: (value: T) => unknown) => IDisposable,
    listener: (value: T) => unknown
  ): (() => void) => {
    const disposable = event(listener);
    subscriptions.add(disposable);
    return () => {
      if (!subscriptions.delete(disposable)) return;
      disposable.dispose();
    };
  };

  return {
    transport: TERMINAL_AGENT_SESSION_TRANSPORT,
    childProcessId: terminal.pid,
    controlledProcessGroupId: processGroupId,
    controlledSessionId: sessionId,
    input: null,
    output: null,
    errorOutput: null,
    writeInput: (data) => terminal.write(data),
    closeInput: () => undefined,
    sendSignal: (signal) => {
      try {
        const controlledSession = inspectSession(sessionId);
        if (controlledSession.status !== "present") return false;
        const nextProcessGroupId = controlledSession.foregroundProcessGroupId
          ?? (controlledSession.processGroupIds.includes(observedForegroundProcessGroupId)
            ? observedForegroundProcessGroupId
            : controlledSession.processGroupIds.length === 1
              ? controlledSession.processGroupIds[0]
              : undefined);
        if (nextProcessGroupId === undefined) return false;
        observedForegroundProcessGroupId = nextProcessGroupId;
        return signalProcessGroup(nextProcessGroupId, signal);
      } catch {
        return false;
      }
    },
    inputAvailable: () => !exited,
    processDefinitelyAbsent: () =>
      inspectControlledProcesses(sessionId, inspectPresence, inspectSession).status === "absent",
    inspectControlledProcesses: () => inspectControlledProcesses(
      sessionId,
      inspectPresence,
      inspectSession
    ),
    resize: (nextColumns, nextRows) => {
      terminal.resize(
        validDimension(nextColumns, "terminal columns"),
        validDimension(nextRows, "terminal rows")
      );
    },
    pauseOutput: () => terminal.pause(),
    resumeOutput: () => terminal.resume(),
    onData: (listener) => {
      return subscribe(terminal.onData, listener);
    },
    onErrorData: () => () => undefined,
    onExit: (listener) => {
      return subscribe(terminal.onExit, (event) => {
        exited = true;
        const signal = signalName(event.signal);
        listener(signal === null ? event.exitCode : null, signal);
      });
    },
    onFailure: () => () => undefined,
    cleanup: () => {
      if (cleanupResult !== null) return cleanupResult;
      try {
        for (const disposable of subscriptions) disposable.dispose();
        subscriptions.clear();
        if (terminal.destroy === undefined) {
          throw new Error("terminal descriptor closure is unavailable");
        }
        terminal.destroy();
        input.dependencies?.cleanup?.();
        cleanupResult = { status: "confirmed" };
      } catch (error) {
        cleanupResult = {
          status: "failed",
          error: error instanceof Error ? error.message : String(error)
        };
      }
      return cleanupResult;
    }
  };
}
