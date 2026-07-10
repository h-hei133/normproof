import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";
import type { PathPolicy } from "../../runtime/checkpoint/index.js";
import { handleControlCommand } from "./command-handler.js";
import {
  executeControlAction,
  type VerificationConfig
} from "./control-actions.js";
import { classifyInputLine } from "./input-classifier.js";
import {
  createSession,
  markAgentExited,
  markAttached,
  markLaunchFailed,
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
  options: { stdio: ["pipe", "pipe", "pipe"] }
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
};

export type AttachedSupervisor = {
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
  options: { stdio: ["pipe", "pipe", "pipe"] }
): ChildProcessWithoutNullStreams {
  return spawn(command, args, {
    stdio: options.stdio,
    env: process.env
  }) as ChildProcessWithoutNullStreams;
}

/**
 * Attach a terminal agent process under a minimal NormProof supervisor shell.
 * This shell classifies input, intercepts `/np` control commands, and passes
 * agent output through. Checkpoint/verification/gate storage writes process
 * records only and does not write proof artifacts or send repair packets.
 */
export function attachSupervisor(options: AttachSupervisorOptions): AttachedSupervisor {
  if (!Array.isArray(options.agentCommand) || options.agentCommand.length === 0) {
    throw new Error("agentCommand must be a non-empty string array");
  }

  let session = createSession({
    sessionId: options.sessionId,
    runId: options.runId,
    agentCommand: options.agentCommand,
    workspaceRoot: options.workspaceRoot,
    runRoot: options.runRoot
  });

  const spawnAgent = options.spawnAgent ?? defaultSpawn;
  const [command, ...args] = options.agentCommand;
  const errorOutput = options.io.errorOutput ?? options.io.output;
  const taskManifestHash = options.taskManifestHash;

  let child: ChildProcessWithoutNullStreams | null = null;
  let inputClosed = false;
  let settled = false;
  let chain: Promise<void> = Promise.resolve();

  let resolveWait!: (session: SupervisorSession) => void;
  const waitPromise = new Promise<SupervisorSession>((resolve) => {
    resolveWait = resolve;
  });

  const settle = (next: SupervisorSession): void => {
    if (settled) {
      if (session.status === "failed") {
        return;
      }
      session = next;
      return;
    }
    settled = true;
    session = next;
    resolveWait(session);
  };

  try {
    child = spawnAgent(command, args, { stdio: ["pipe", "pipe", "pipe"] });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    session = markLaunchFailed(session, message);
    writeLine(errorOutput, `normproof supervisor launch failed: ${message}`);
    settle(session);
    return {
      getSession: () => session,
      wait: async () => session,
      writeUserLine: async () => undefined,
      dispose: () => undefined
    };
  }

  session = markAttached(session);

  child.stdout.on("data", (chunk: Buffer | string) => {
    options.io.output.write(chunk);
  });
  child.stderr.on("data", (chunk: Buffer | string) => {
    errorOutput.write(chunk);
  });

  child.on("error", (error) => {
    session = markLaunchFailed(session, error.message);
    writeLine(errorOutput, `normproof supervisor agent error: ${error.message}`);
    settle(session);
  });

  child.on("close", (code) => {
    if (session.status === "failed") {
      settle(session);
      return;
    }
    session = markAgentExited(session, code);
    settle(session);
  });

  const processUserLine = async (line: string): Promise<void> => {
    if (inputClosed || (settled && session.status !== "attached" && session.status !== "exiting")) {
      if (session.status === "failed" || session.status === "exited") {
        return;
      }
    }

    const classified = classifyInputLine(line);
    if (classified.kind === "control") {
      const actionResults = await executeControlAction(session, classified, {
        workspaceRoot: options.workspaceRoot,
        runRoot: options.runRoot,
        taskManifestHash,
        pathPolicy: options.pathPolicy,
        verification: options.verification
      });
      const result = handleControlCommand(session, classified, actionResults);
      session = result.session;
      for (const message of result.messages) {
        writeLine(options.io.output, message);
      }
      if (result.shouldStopInput) {
        inputClosed = true;
        try {
          child?.stdin.end();
        } catch {
          // ignore double-close
        }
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

  const rl = createInterface({
    input: options.io.input,
    crlfDelay: Infinity
  });

  rl.on("line", (line) => {
    void enqueueLine(`${line}\n`);
  });

  rl.on("close", () => {
    inputClosed = true;
    try {
      child?.stdin.end();
    } catch {
      // ignore
    }
  });

  return {
    getSession: () => session,
    wait: async () => waitPromise,
    writeUserLine: async (line: string) => {
      await enqueueLine(line.endsWith("\n") ? line : `${line}\n`);
    },
    dispose: () => {
      rl.close();
      if (child && !child.killed) {
        child.kill("SIGTERM");
      }
    }
  };
}
