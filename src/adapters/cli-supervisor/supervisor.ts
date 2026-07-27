import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { createInterface, type Interface } from "node:readline";
import type { Readable, Writable } from "node:stream";
import type { PathPolicy } from "../../runtime/checkpoint/index.js";
import type { DeliveryOwnershipState } from "../../runtime/agent-delivery/index.js";
import type { RepairControlPolicy } from "../../runtime/repair-control/index.js";
import type { RunNormContext } from "../../runtime/run-norm-context/index.js";
import type { ActiveRunBinding } from "./session-lifecycle/active-run-binding/index.js";
import { handleControlCommand, handleControlRejection } from "./command-handler.js";
import {
  executeControlAction,
  type ControlActionResult,
  type VerificationConfig
} from "./control-actions.js";
import { classifyInputLine } from "./input-classifier.js";
import { operationClass, parseSupervisorOperation } from "./command/command-model.js";
import {
  createShutdownController,
  installShutdownSignalHandlers
} from "./session-lifecycle/shutdown.js";
import { isProcessDefinitelyAbsent } from "./session-lifecycle/lease.js";
import {
  confirmChildBoundOwnership,
  confirmSessionOwnership
} from "./session-lifecycle/live-ownership.js";
import {
  DEFAULT_CONTROL_OPERATION_SETTLEMENT_MS,
  validateControlOperationSettlementMs
} from "./session-lifecycle/operation-settlement.js";
import { buildVerificationAliases } from "./verification-control/aliases.js";
import { renderControlError, renderDurableMutationsBlocked } from "./control-output.js";
import {
  createSession,
  markAgentExited,
  markAttached,
  markChildFailed,
  markOperationSettlementUnconfirmed,
  markLaunchFailed,
  markTerminationUnconfirmed,
  recordControlMessage,
  type SessionProcessProjection,
  type SupervisorSession
} from "./session.js";

export type SupervisorIo = {
  input: Readable;
  output: Writable;
  errorOutput?: Writable;
  /** Stable-command seam: child stdout defaults to output for internal compatibility. */
  childOutput?: Writable;
  /** Stable-command seam: child stderr defaults to errorOutput for internal compatibility. */
  childErrorOutput?: Writable;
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
  taskManifest?: import("../../manifest/task-manifest.js").TaskManifest;
  runNormContext?: Readonly<RunNormContext>;
  activeRunBinding?: ActiveRunBinding;
  profileResourceRoot?: string;
  manifestPath?: string;
  pathPolicy?: PathPolicy;
  /** When set, enables /np verify and /np gate. */
  verification?: VerificationConfig;
  processProjection?: SessionProcessProjection;
  deliveryOwnership?: DeliveryOwnershipState;
  repairControlPolicy?: Readonly<RepairControlPolicy>;
  /** Internal lifecycle bound for one serialized run-mutating control operation. */
  controlOperationSettlementMs?: number;
  /** Internal only: bounded child write deadline (tests / lifecycle settlement). */
  writeDeadlineMs?: number;
  /**
   * Test-only: allow run mutations without a durable lease handle.
   * Must remain unset on the production attach path.
   */
  allowMissingOwnershipForTests?: boolean;
  /** When true, do not spawn a child (proof-published or publication recovery). */
  suppressChildSpawn?: boolean;
  publicationTerminal?: "valid" | "recovery_required";
  /** Stable-command observation seam; never receives raw session or authority objects. */
  onCommandResult?: (result: ControlActionResult) => void;
  /** Stable-command observation seam for the process signal that initiated shutdown. */
  onShutdownSignal?: (signal: "SIGINT" | "SIGTERM" | "SIGHUP") => void;
  /** Internal lifecycle seam: the stable command owns signals across lease acquisition and release. */
  installProcessSignalHandlers?: boolean;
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

function forwardChildOutput(source: Readable, destination: Writable): () => void {
  let waitingForDrain = false;
  const onDrain = (): void => {
    waitingForDrain = false;
    if (!source.destroyed) source.resume();
  };
  const onData = (chunk: Buffer | string): void => {
    if (destination.write(chunk) || waitingForDrain) return;
    waitingForDrain = true;
    source.pause();
    destination.once("drain", onDrain);
  };
  source.on("data", onData);
  return () => {
    source.off("data", onData);
    if (waitingForDrain) destination.off("drain", onDrain);
  };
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
    activeRunBinding: options.activeRunBinding,
    profileResourceRoot: options.profileResourceRoot,
    processProjection: options.processProjection,
    verificationAliases
  });
  if (options.publicationTerminal === "valid") {
    session = {
      ...session,
      publicationState: "valid",
      publicationRecoveryRequired: false,
      mutationsBlocked: true,
      publicationReason: null
    };
  } else if (options.publicationTerminal === "recovery_required" || options.suppressChildSpawn) {
    session = {
      ...session,
      publicationState: "recovery_required",
      publicationRecoveryRequired: true,
      mutationsBlocked: true,
      publicationReason: session.publicationReason ?? "publication_recovery_required"
    };
  }

  const spawnAgent = options.spawnAgent ?? defaultSpawn;
  const [command, ...args] = options.agentCommand;
  const errorOutput = options.io.errorOutput ?? options.io.output;
  const taskManifestHash = options.taskManifestHash;
  const taskManifest = options.taskManifest;
  const runNormContext = options.runNormContext;
  const profileResourceRoot = options.profileResourceRoot;

  let child: ChildProcessWithoutNullStreams | null = null;
  let inputClosed = false;
  let settled = false;
  let disposed = false;
  let childInputFailed = false;
  let chain: Promise<void> = Promise.resolve();
  let activeControlOperation: Promise<void> | null = null;
  let rl: Interface | null = null;
  const childSettlement = new AbortController();
  let publicationSettlementExpected = false;
  let controlOperationSettlementMs = DEFAULT_CONTROL_OPERATION_SETTLEMENT_MS;

  const removeStdinLifecycleObserver = (): void => {
    if (child?.stdin) {
      child?.stdin.off("error", onChildStdinError);
    }
  };
  const onChildStdinError = (error: Error): void => {
    // Lifecycle observer: swallow late errors so EventEmitter never throws unhandled.
    // Settled delivery outcomes remain immutable; no resend and no automatic shutdown.
    if (childInputFailed) return;
    childInputFailed = true;
    void error;
    writeLine(
      errorOutput,
      "normproof child input error: stream_error; child input unavailable; not proof truth"
    );
  };

  const settleActiveControlOperation = async (): Promise<boolean> => {
    const operation = activeControlOperation;
    if (operation === null) return true;
    let timer: NodeJS.Timeout | null = null;
    const timedOut = new Promise<false>((resolve) => {
      timer = setTimeout(() => resolve(false), controlOperationSettlementMs);
    });
    const settled = await Promise.race([operation.then(() => true as const), timedOut]);
    if (timer !== null) clearTimeout(timer);
    return settled;
  };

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
    controlOperationSettlementMs = validateControlOperationSettlementMs(
      options.controlOperationSettlementMs
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    session = markLaunchFailed(session, message);
    writeLine(errorOutput, `normproof supervisor configuration failed: ${message}`);
    settle(session);
    return {
      childProcessId: undefined,
      getSession: () => session,
      wait: async () => session,
      writeUserLine: async () => undefined,
      dispose: () => undefined
    };
  }

  if (options.suppressChildSpawn) {
    child = null;
    session = markAttached(session);
    writeLine(options.io.output, "normproof supervisor control-only (no child spawn)");
  } else try {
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

  if (!options.suppressChildSpawn) session = markAttached(session);
  const childProcessId = child !== null && Number.isInteger(child.pid) && (child.pid ?? 0) > 0
    ? (child.pid as number)
    : undefined;

  // Lifecycle-long stdin error observer (removed only after final settlement cleanup).
  child?.stdin.on("error", onChildStdinError);

  let removeSignalHandlers = (): void => undefined;
  let removeChildOutputForwarders = (): void => undefined;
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
      childProcessId === undefined
      || isProcessDefinitelyAbsent(childProcessId),
    settleControlOperation: settleActiveControlOperation,
    onOutcome: (outcome) => {
      inputClosed = true;
      removeSignalHandlers();
      removeChildOutputForwarders();
      removeStdinLifecycleObserver();
      if (outcome.kind === "failed") {
        session = markChildFailed(session, {
          error: outcome.error,
          exitCode: outcome.exitCode,
          signal: outcome.signal,
          settlementKind: outcome.settlementKind
        });
      } else if (outcome.kind === "termination_unconfirmed") {
        session = markTerminationUnconfirmed(session, outcome.error);
      } else if (outcome.kind === "operation_settlement_unconfirmed") {
        session = markOperationSettlementUnconfirmed(session);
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
  if (options.installProcessSignalHandlers !== false) {
    removeSignalHandlers = installShutdownSignalHandlers((signal) => {
      inputClosed = true;
      options.onShutdownSignal?.(signal);
      void shutdown.request(signal);
      rl?.close();
    });
  }

  if (child !== null) {
    const removeStdoutForwarder = forwardChildOutput(
      child.stdout,
      options.io.childOutput ?? options.io.output
    );
    const removeStderrForwarder = forwardChildOutput(
      child.stderr,
      options.io.childErrorOutput ?? errorOutput
    );
    removeChildOutputForwarders = () => {
      removeStdoutForwarder();
      removeStderrForwarder();
    };
  }

  child?.on("error", (error) => {
    childSettlement.abort();
    writeLine(errorOutput, `normproof supervisor agent error: ${error.message}`);
    if (childProcessId === undefined) {
      inputClosed = true;
      removeSignalHandlers();
      removeStdinLifecycleObserver();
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

  child?.on("close", (code, signal) => {
    childSettlement.abort();
    // When publication settlement is expected, do not close the control input
    // interface or end the attached session — only notify the shutdown controller
    // (which ignores session settle while publication ownership is set).
    if (!publicationSettlementExpected) {
      inputClosed = true;
    }
    shutdown.notifyChildExit(code, signal);
  });

  const processUserLine = async (line: string): Promise<void> => {
    if (inputClosed || settled) return;

    const classified = classifyInputLine(line);
    if (classified.kind !== "control" && session.mutationsBlocked) {
      const message = renderDurableMutationsBlocked(session);
      session = recordControlMessage(session, message);
      writeLine(options.io.output, message);
      return;
    }
    if (classified.kind === "control") {
      const parsed = parseSupervisorOperation(classified);
      if (parsed.status === "rejected") {
        const result = handleControlRejection(session, parsed);
        session = result.session;
        for (const message of result.messages) writeLine(options.io.output, message);
        return;
      }
      const access = operationClass(parsed.operation);
      const isStatus = access === "read_only";
      const isExit = access === "session_exit";
      const isRecoverPublication = parsed.operation.kind === "recover_publication";
      if (session.publicationState === "valid" && !isStatus && !isExit && !isRecoverPublication) {
        const message = "error: run is proof-published; only /np status, /np recover publication, and /np exit remain; not proof mutation authority";
        session = recordControlMessage(session, message);
        writeLine(options.io.output, message);
        return;
      }
      if (session.publicationRecoveryRequired && !isStatus && !isExit && !isRecoverPublication) {
        const message = "error: publication recovery required; only /np status, /np recover publication, and /np exit remain; not proof truth";
        session = recordControlMessage(session, message);
        writeLine(options.io.output, message);
        return;
      }
      if (session.mutationsBlocked && !isStatus && !isExit && !isRecoverPublication) {
        const message = renderDurableMutationsBlocked(session);
        session = recordControlMessage(session, message);
        writeLine(options.io.output, message);
        return;
      }
      if (session.childInputQuarantined && !isStatus && !isExit) {
        // Quarantine: reject without run mutation or child write.
        const message = renderControlError("child_input_quarantined");
        session = recordControlMessage(session, message);
        writeLine(options.io.output, message);
        return;
      }
      const mutatesRun = access === "run_mutating";
      const operationGate: { resolve: (() => void) | null } = { resolve: null };
      if (mutatesRun) {
        activeControlOperation = new Promise<void>((resolve) => {
          operationGate.resolve = resolve;
        });
      }
      try {
        if (mutatesRun) {
          // Operation-specific ownership at the production command gate:
          // - recover publication: always session ownership (control-only)
          // - publish with live child: child-bound before settlement
          // - publish with confirmed absence / no child: session ownership
          // - ordinary mutations: child-bound
          const childId = options.deliveryOwnership?.childProcessId;
          const childLive = childId !== undefined && !isProcessDefinitelyAbsent(childId);
          const useSessionOwnership =
            parsed.operation.kind === "recover_publication"
            || (parsed.operation.kind === "publish" && !childLive);
          const ownership = useSessionOwnership
            ? await confirmSessionOwnership({
                runRoot: session.runRoot ?? options.runRoot ?? null,
                ownership: options.deliveryOwnership,
                allowMissingOwnershipForTests: options.allowMissingOwnershipForTests
              })
            : await confirmChildBoundOwnership({
                runRoot: session.runRoot ?? options.runRoot ?? null,
                ownership: options.deliveryOwnership,
                allowMissingOwnershipForTests: options.allowMissingOwnershipForTests
              });
          if (ownership.status === "failed") {
            const message = [
              "normproof control failed",
              `reason=${ownership.failure.reason}`,
              `message=${ownership.failure.message}`,
              "note=ownership failure occurs before process-record mutation; not proof truth"
            ].join("\n");
            session = recordControlMessage(session, message);
            writeLine(options.io.output, message);
            return;
          }
        }
        const actionResult = await executeControlAction(session, parsed.operation, {
          workspaceRoot: options.workspaceRoot,
          runRoot: options.runRoot,
          taskManifestHash,
          taskManifest,
          manifestPath: options.manifestPath,
          runNormContext,
          profileResourceRoot,
          pathPolicy: options.pathPolicy,
          verification: options.verification,
          verificationAliases,
          repairControlPolicy: options.repairControlPolicy,
          deliveryOwnership: options.deliveryOwnership ?? null,
          childStdin: child?.stdin ?? null,
          childSettlementSignal: childSettlement.signal,
          childInputAvailable: Boolean(
            child &&
            !inputClosed &&
            !settled &&
            !childInputFailed &&
            !session.childInputQuarantined &&
            child !== null && !child.killed &&
            !child.stdin.destroyed &&
            !child.stdin.writableEnded
          ),
          writeDeadlineMs: options.writeDeadlineMs,
          directChildSettlement: {
            closeInput: () => {
              childSettlement.abort();
              try { child?.stdin.end(); } catch { /* closed */ }
            },
            sendSignal: (signal) => {
              try { return child?.kill(signal) ?? false; } catch { return false; }
            },
            // Do not await settleActiveControlOperation here: the current
            // publish/recover control owns activeControlOperation and would
            // self-deadlock until the control settlement timeout. processUserLine
            // is strictly chained, so no prior run-mutating control is concurrent.
            settleControlOperation: async () => true,
            attachExitObserver: (notify) => {
              if (child === null) return () => undefined;
              publicationSettlementExpected = true;
              shutdown.setPublicationSettlementExpected(true);
              const onClose = (code: number | null, signal: NodeJS.Signals | null) => {
                notify(code, signal);
              };
              child.on("close", onClose);
              return () => {
                child?.off("close", onClose);
                publicationSettlementExpected = false;
                shutdown.setPublicationSettlementExpected(false);
              };
            }
          }
        });
        const result = await handleControlCommand(session, actionResult);
        session = result.session;
        for (const message of result.messages) {
          writeLine(options.io.output, message);
        }
        options.onCommandResult?.(actionResult);
        if (result.shouldStopInput) {
          inputClosed = true;
          void shutdown.request("exit");
          rl?.close();
        }
      } finally {
        operationGate.resolve?.();
        if (mutatesRun) activeControlOperation = null;
      }
      return;
    }

    if (session.childInputQuarantined || childInputFailed) {
      if (session.childInputQuarantined) {
        const message = renderControlError("child_input_quarantined");
        session = recordControlMessage(session, message);
        writeLine(options.io.output, message);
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
