import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface, type Interface } from "node:readline";
import type { Readable, Writable } from "node:stream";
import type { PathPolicy } from "../../runtime/checkpoint/index.js";
import type { DeliveryOwnershipState } from "../../runtime/agent-delivery/index.js";
import { handleControlCommand } from "./command-handler.js";
import {
  executeControlAction,
  type VerificationConfig
} from "./control-actions.js";
import { classifyInputLine } from "./input-classifier.js";
import {
  createShutdownController,
  installShutdownSignalHandlers
} from "./session-lifecycle/shutdown.js";
import { isProcessDefinitelyAbsent } from "./session-lifecycle/lease.js";
import { buildVerificationAliases } from "./verification-control/aliases.js";
import {
  createSession,
  markAgentExited,
  markAttached,
  markChildFailed,
  markLaunchFailed,
  markTerminationUnconfirmed,
  type SessionProcessProjection,
  type SupervisorSession
} from "./session.js";

export type SupervisorIo = {
  input: Readable;
  output: Writable;
  errorOutput?: Writable;
};

export type SpawnAgentFn = (
  command: string,
  args: string[],
  options: { stdio: ["pipe", "pipe", "pipe"]; cwd?: string }
) => ChildProcessWithoutNullStreams;

export type { VerificationConfig } from "./control-actions.js";

export type AttachSupervisorOptions = {
  agentCommand: string[];
  io: SupervisorIo;
  sessionId?: string;
  runId?: string;
  spawnAgent?: SpawnAgentFn;
  /** Workspace used for git revision and observation capture. */
  workspaceRoot?: string;
  /** Optional explicit run root; defaults to workspaceRoot/.normproof/runs/<runId>. */
  runRoot?: string;
  taskManifestHash?: string;
  pathPolicy?: PathPolicy;
  /** When set, enables /np verify and /np gate. */
  verification?: VerificationConfig;
  processProjection?: SessionProcessProjection;
  deliveryOwnership?: DeliveryOwnershipState;
};

export type AttachedSupervisor = {
  childProcessId?: number;
  getSession: () => SupervisorSession;
  wait: () => Promise<SupervisorSession>;
  writeUserLine: (line: string) => Promise<void>;
  dispose: () => void;
};

function writeLine(stream: Writable, text: string): void {
  const payload = text.endsWith("\n") ? text : `${text}\n`;
  stream.write(payload);
}

function defaultSpawn(
  command: string,
  args: string[],
  options: { stdio: ["pipe", "pipe", "pipe"]; cwd?: string }
): ChildProcessWithoutNullStreams {
  return spawn(command, args, {
    stdio: options.stdio,
    env: process.env,
    ...(options.cwd !== undefined ? { cwd: options.cwd } : {})
  }) as ChildProcessWithoutNullStreams;
}

/**
 * Attach a terminal agent process under a minimal NormProof supervisor shell.
 * This shell classifies input, intercepts `/np` control commands, and passes
 * agent output through. Checkpoint/verification/gate storage writes process
 * records only and does not write proof artifacts or send packets automatically.
 */
export function attachSupervisor(options: AttachSupervisorOptions): AttachedSupervisor {
  if (!Array.isArray(options.agentCommand) || options.agentCommand.length === 0) {
    throw new Error("agentCommand must be a non-empty string array");
  }

  const verificationAliases = buildVerificationAliases(options.verification?.allowlist);
  let session = createSession({
    sessionId: options.sessionId,
    runId: options.runId,
    agentCommand: options.agentCommand,
    workspaceRoot: options.workspaceRoot,
    runRoot: options.runRoot,
    processProjection: options.processProjection,
    verificationAliases
  });

  const spawnAgent = options.spawnAgent ?? defaultSpawn;
  const [command, ...args] = options.agentCommand;
  const errorOutput = options.io.errorOutput ?? options.io.output;
  const taskManifestHash = options.taskManifestHash;

  let child: ChildProcessWithoutNullStreams | null = null;
  let inputClosed = false;
  let settled = false;
  let disposed = false;
  let chain: Promise<void> = Promise.resolve();
  let rl: Interface | null = null;
  const childSettlement = new AbortController();

  let resolveWait!: (session: SupervisorSession) => void;
  const waitPromise = new Promise<SupervisorSession>((resolve) => {
    resolveWait = resolve;
  });

  const settle = (next: SupervisorSession): void => {
    if (settled) return;
    settled = true;
    session = next;
    resolveWait(session);
  };

  try {
    child = spawnAgent(command, args, {
      stdio: ["pipe", "pipe", "pipe"],
      ...(options.workspaceRoot !== undefined ? { cwd: options.workspaceRoot } : {})
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    session = markLaunchFailed(session, message);
    writeLine(errorOutput, `normproof supervisor launch failed: ${message}`);
    settle(session);
    return {
      childProcessId: undefined,
      getSession: () => session,
      wait: async () => session,
      writeUserLine: async () => undefined,
      dispose: () => undefined
    };
  }

  session = markAttached(session);
  const childProcessId = Number.isInteger(child.pid) && (child.pid ?? 0) > 0
    ? child.pid
    : undefined;

  let removeSignalHandlers = (): void => undefined;
  const shutdown = createShutdownController({
    closeInput: () => {
      childSettlement.abort();
      try {
        child?.stdin.end();
      } catch {
        // already closed
      }
    },
    sendSignal: (signal) => {
      try {
        return child?.kill(signal) ?? false;
      } catch {
        return false;
      }
    },
    isChildDefinitelyAbsent: () =>
      childProcessId !== undefined && isProcessDefinitelyAbsent(childProcessId),
    onOutcome: (outcome) => {
      inputClosed = true;
      removeSignalHandlers();
      if (outcome.kind === "failed") {
        session = markChildFailed(session, {
          error: outcome.error,
          exitCode: outcome.exitCode,
          signal: outcome.signal,
          settlementKind: outcome.settlementKind
        });
      } else if (outcome.kind === "termination_unconfirmed") {
        session = markTerminationUnconfirmed(session, outcome.error);
      } else if (session.status !== "failed") {
        session = markAgentExited(session, {
          exitCode: outcome.exitCode,
          signal: outcome.signal,
          kind: outcome.kind
        });
      }
      settle(session);
      rl?.close();
    }
  });
  removeSignalHandlers = installShutdownSignalHandlers((signal) => {
    inputClosed = true;
    void shutdown.request(signal);
    rl?.close();
  });

  child.stdout.on("data", (chunk: Buffer | string) => {
    options.io.output.write(chunk);
  });
  child.stderr.on("data", (chunk: Buffer | string) => {
    errorOutput.write(chunk);
  });

  child.on("error", (error) => {
    childSettlement.abort();
    writeLine(errorOutput, `normproof supervisor agent error: ${error.message}`);
    if (childProcessId === undefined) {
      inputClosed = true;
      removeSignalHandlers();
      session = markLaunchFailed(session, error.message);
      settle(session);
      rl?.close();
    } else {
      shutdown.notifyChildFailure(error.message);
      inputClosed = true;
      void shutdown.request("dispose");
      rl?.close();
    }
  });

  child.on("close", (code, signal) => {
    childSettlement.abort();
    shutdown.notifyChildExit(code, signal);
  });

  const processUserLine = async (line: string): Promise<void> => {
    if (inputClosed || settled) return;

    const classified = classifyInputLine(line);
    if (classified.kind === "control") {
      const actionResults = await executeControlAction(session, classified, {
        workspaceRoot: options.workspaceRoot,
        runRoot: options.runRoot,
        taskManifestHash,
        pathPolicy: options.pathPolicy,
        verification: options.verification,
        verificationAliases,
        deliveryOwnership: options.deliveryOwnership ?? null,
        childStdin: child?.stdin ?? null,
        childSettlementSignal: childSettlement.signal,
        childInputAvailable: Boolean(
          child &&
          !inputClosed &&
          !settled &&
          !child.killed &&
          !child.stdin.destroyed &&
          !child.stdin.writableEnded
        )
      });
      const result = handleControlCommand(session, classified, actionResults);
      session = result.session;
      for (const message of result.messages) {
        writeLine(options.io.output, message);
      }
      if (result.shouldStopInput) {
        inputClosed = true;
        void shutdown.request("exit");
        rl?.close();
      }
      return;
    }

    if (!child || child.killed || child.stdin.destroyed) {
      return;
    }
    const text = classified.text.endsWith("\n") ? classified.text : `${classified.text}\n`;
    child.stdin.write(text);
  };

  const enqueueLine = (line: string): Promise<void> => {
    const task = chain.then(() => processUserLine(line));
    chain = task.catch(() => undefined);
    return task;
  };

  rl = createInterface({
    input: options.io.input,
    crlfDelay: Infinity
  });

  rl.on("line", (line) => {
    void enqueueLine(`${line}\n`);
  });

  rl.on("close", () => {
    if (settled) return;
    inputClosed = true;
    void shutdown.request("input_close");
  });

  return {
    childProcessId,
    getSession: () => session,
    wait: async () => waitPromise,
    writeUserLine: async (line: string) => {
      await enqueueLine(line.endsWith("\n") ? line : `${line}\n`);
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      inputClosed = true;
      shutdown.dispose();
      rl?.close();
    }
  };
}
