import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";
import { handleControlCommand } from "./command-handler.js";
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

export type AttachSupervisorOptions = {
  agentCommand: string[];
  io: SupervisorIo;
  sessionId?: string;
  runId?: string;
  spawnAgent?: SpawnAgentFn;
};

export type AttachedSupervisor = {
  getSession: () => SupervisorSession;
  wait: () => Promise<SupervisorSession>;
  writeUserLine: (line: string) => void;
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
 * agent output through. It does not observe workspaces, run verification,
 * generate gate/repair packets, or write proof artifacts.
 */
export function attachSupervisor(options: AttachSupervisorOptions): AttachedSupervisor {
  if (!Array.isArray(options.agentCommand) || options.agentCommand.length === 0) {
    throw new Error("agentCommand must be a non-empty string array");
  }

  let session = createSession({
    sessionId: options.sessionId,
    runId: options.runId,
    agentCommand: options.agentCommand
  });

  const spawnAgent = options.spawnAgent ?? defaultSpawn;
  const [command, ...args] = options.agentCommand;
  const errorOutput = options.io.errorOutput ?? options.io.output;

  let child: ChildProcessWithoutNullStreams | null = null;
  let inputClosed = false;
  let settled = false;

  let resolveWait!: (session: SupervisorSession) => void;
  const waitPromise = new Promise<SupervisorSession>((resolve) => {
    resolveWait = resolve;
  });

  const settle = (next: SupervisorSession): void => {
    if (settled) {
      // Launch failure is terminal: a later close/exit must not rewrite failed -> exited.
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
      writeUserLine: () => undefined,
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

  const processUserLine = (line: string): void => {
    if (inputClosed || settled && session.status !== "attached" && session.status !== "exiting") {
      if (session.status === "failed" || session.status === "exited") {
        return;
      }
    }

    const classified = classifyInputLine(line);
    if (classified.kind === "control") {
      const result = handleControlCommand(session, classified);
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

  const rl = createInterface({
    input: options.io.input,
    crlfDelay: Infinity
  });

  rl.on("line", (line) => {
    processUserLine(`${line}\n`);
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
    writeUserLine: (line: string) => {
      processUserLine(line.endsWith("\n") ? line : `${line}\n`);
    },
    dispose: () => {
      rl.close();
      if (child && !child.killed) {
        child.kill("SIGTERM");
      }
    }
  };
}
