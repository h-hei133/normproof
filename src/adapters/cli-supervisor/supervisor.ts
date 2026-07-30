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
import {
  createPipeAgentSession,
} from "./session-lifecycle/agent-session/pipe.js";
import type {
  AgentSession,
  AgentSessionCleanup
} from "./session-lifecycle/agent-session/session.js";
import { createLinuxTerminalAgentSession } from "./session-lifecycle/agent-session/terminal.js";
import {
  createOuterTerminalLifecycle,
  inspectOuterTerminal,
  TerminalActivationError,
  type TerminalRestoration
} from "./session-lifecycle/agent-session/outer-terminal.js";
import {
  confirmedProcessAbsence,
  recordSettlementCleanup,
  unconfirmedTermination,
  type SessionSettlement
} from "./session-lifecycle/agent-session/settlement.js";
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
  terminal?: boolean;
  io: SupervisorIo;
  sessionId?: string;
  runId?: string;
  spawnAgent?: SpawnAgentFn;
  /** Internal deterministic seam for Linux PTY startup and cleanup failure coverage. */
  terminalSessionFactory?: typeof createLinuxTerminalAgentSession;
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
  controlledProcessGroupId?: number;
  controlledSessionId?: number;
  getSession: () => SupervisorSession;
  /** Internal confirmed lifecycle fact; absent only on legacy test doubles. */
  getSettlement?: () => SessionSettlement | null;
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

  let agentSession: AgentSession | null = null;
  let terminalRestoration: TerminalRestoration | null = null;
  let outerTerminal: ReturnType<typeof createOuterTerminalLifecycle> | null = null;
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
  let finalSettlement: SessionSettlement | null = null;

  const removeStdinLifecycleObserver = (): void => {
    if (agentSession?.input) {
      agentSession.input.off("error", onChildStdinError);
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
      getSettlement: () => confirmedProcessAbsence(),
      wait: async () => session,
      writeUserLine: async () => undefined,
      dispose: () => undefined
    };
  }

  if (options.terminal === true && options.suppressChildSpawn === true) {
    const message = "terminal attachment requires a spawned child";
    session = markLaunchFailed(session, message);
    writeLine(errorOutput, `normproof supervisor configuration failed: ${message}`);
    settle(session);
    return {
      childProcessId: undefined,
      getSession: () => session,
      getSettlement: () => confirmedProcessAbsence(),
      wait: async () => session,
      writeUserLine: async () => undefined,
      dispose: () => undefined
    };
  }

  if (options.suppressChildSpawn) {
    session = markAttached(session);
    writeLine(options.io.output, "normproof supervisor control-only (no child spawn)");
  } else try {
    if (options.terminal === true) {
      const terminalOutput = options.io.childOutput ?? options.io.output;
      const initialDimensions = inspectOuterTerminal(options.io.input, terminalOutput);
      agentSession = (options.terminalSessionFactory ?? createLinuxTerminalAgentSession)({
        command,
        args,
        ...(options.workspaceRoot === undefined ? {} : { cwd: options.workspaceRoot }),
        env: { ...process.env },
        columns: initialDimensions.columns,
        rows: initialDimensions.rows
      });
    } else {
      const child = spawnAgent(command, args, {
        stdio: ["pipe", "pipe", "pipe"],
        ...(options.workspaceRoot !== undefined ? { cwd: options.workspaceRoot } : {})
      });
      agentSession = createPipeAgentSession(child);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    session = markLaunchFailed(session, message);
    writeLine(errorOutput, `normproof supervisor launch failed: ${message}`);
    settle(session);
    const launchSettlement = options.terminal === true
      ? unconfirmedTermination(true)
      : confirmedProcessAbsence();
    return {
      childProcessId: undefined,
      getSession: () => session,
      getSettlement: () => launchSettlement,
      wait: async () => session,
      writeUserLine: async () => undefined,
      dispose: () => undefined
    };
  }

  if (!options.suppressChildSpawn) session = markAttached(session);
  const childProcessId = agentSession?.childProcessId;
  const controlledProcessGroupId = agentSession?.controlledProcessGroupId;
  const controlledSessionId = agentSession?.controlledSessionId;

  // Lifecycle-long stdin error observer (removed only after final settlement cleanup).
  agentSession?.input?.on("error", onChildStdinError);

  let removeSignalHandlers = (): void => undefined;
  let removeChildOutputForwarders = (): void => undefined;
  let removeAgentLifecycleObservers = (): void => undefined;
  let sessionResourceCleanup: AgentSessionCleanup | null = null;
  const cleanupSessionResources = (): AgentSessionCleanup => {
    if (sessionResourceCleanup !== null) return sessionResourceCleanup;
    removeChildOutputForwarders();
    removeStdinLifecycleObserver();
    removeAgentLifecycleObservers();
    terminalRestoration ??= outerTerminal?.dispose() ?? null;
    const sessionCleanup = agentSession?.cleanup() ?? { status: "confirmed" as const };
    sessionResourceCleanup = terminalRestoration?.status === "failed"
      ? { status: "failed", error: `terminal_restoration_failed:${terminalRestoration.error}` }
      : sessionCleanup;
    return sessionResourceCleanup;
  };
  const shutdown = createShutdownController({
    closeInput: () => {
      childSettlement.abort();
      agentSession?.closeInput();
    },
    sendSignal: (signal) => agentSession?.sendSignal(signal) ?? false,
    isChildDefinitelyAbsent: () =>
      agentSession?.processDefinitelyAbsent() ?? true,
    inspectChildPresence: () =>
      agentSession?.inspectControlledProcesses() ?? { status: "absent" },
    exitObservationConfirmsAbsence: agentSession?.transport.kind === "pipe",
    settleControlOperation: settleActiveControlOperation,
    onOutcome: (outcome, settlement) => {
      inputClosed = true;
      removeSignalHandlers();
      const sessionCleanup = cleanupSessionResources();
      const cleanupError = sessionCleanup.status === "failed"
        ? sessionCleanup.error.startsWith("terminal_restoration_failed:")
          ? sessionCleanup.error
          : `session_cleanup_failed:${sessionCleanup.error}`
        : null;
      finalSettlement = cleanupError !== null
        ? recordSettlementCleanup(settlement, "failed")
        : settlement;
      if (cleanupError !== null) {
        const settlementKind = outcome.kind === "failed"
          ? outcome.settlementKind
          : outcome.kind === "signal" || outcome.kind === "forced"
            ? outcome.kind
            : "normal";
        session = markChildFailed(session, {
          error: cleanupError,
          exitCode: "exitCode" in outcome ? outcome.exitCode : null,
          signal: "signal" in outcome ? outcome.signal : null,
          settlementKind
        });
      } else if (finalSettlement.status === "unconfirmed") {
        if (outcome.kind === "operation_settlement_unconfirmed") {
          session = markOperationSettlementUnconfirmed(session);
        } else {
          const error = "error" in outcome ? outcome.error : settlement.kind;
          session = markTerminationUnconfirmed(session, error);
        }
      } else if (outcome.kind === "failed") {
        session = markChildFailed(session, {
          error: outcome.error,
          exitCode: outcome.exitCode,
          signal: outcome.signal,
          settlementKind: outcome.settlementKind
        });
      } else if (
        session.status !== "failed"
        && (outcome.kind === "normal" || outcome.kind === "signal" || outcome.kind === "forced")
      ) {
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

  if (agentSession !== null) {
    if (agentSession.output !== null && agentSession.errorOutput !== null) {
      const removeStdoutForwarder = forwardChildOutput(
        agentSession.output,
        options.io.childOutput ?? options.io.output
      );
      const removeStderrForwarder = forwardChildOutput(
        agentSession.errorOutput,
        options.io.childErrorOutput ?? errorOutput
      );
      removeChildOutputForwarders = () => {
        removeStdoutForwarder();
        removeStderrForwarder();
      };
    } else {
      const destination = options.io.childOutput ?? options.io.output;
      let outputFailed = false;
      let outputPaused = false;
      const onOutputFailure = (error: Error): void => {
        if (outputFailed) return;
        outputFailed = true;
        shutdown.notifyChildFailure(`terminal_output_forwarding_failed:${error.message}`);
        inputClosed = true;
        void shutdown.request("dispose");
      };
      const removeDataForwarder = agentSession.onData((data) => {
        try {
          if (!destination.write(data) && !outputPaused) {
            outputPaused = true;
            agentSession?.pauseOutput();
          }
        } catch (error) {
          onOutputFailure(error instanceof Error ? error : new Error(String(error)));
        }
      });
      const onDrain = (): void => {
        if (!outputPaused) return;
        outputPaused = false;
        try {
          agentSession?.resumeOutput();
        } catch (error) {
          onOutputFailure(error instanceof Error ? error : new Error(String(error)));
        }
      };
      destination.on("error", onOutputFailure);
      destination.on("drain", onDrain);
      removeChildOutputForwarders = () => {
        removeDataForwarder();
        destination.off("error", onOutputFailure);
        destination.off("drain", onDrain);
      };
    }
  }

  const removeFailureObserver = agentSession?.onFailure((error) => {
    childSettlement.abort();
    writeLine(errorOutput, `normproof supervisor agent error: ${error.message}`);
    if (childProcessId === undefined) {
      inputClosed = true;
      removeSignalHandlers();
      removeStdinLifecycleObserver();
      finalSettlement = confirmedProcessAbsence();
      session = markLaunchFailed(session, error.message);
      settle(session);
      rl?.close();
    } else {
      shutdown.notifyChildFailure(error.message);
      inputClosed = true;
      void shutdown.request("dispose");
      rl?.close();
    }
  }) ?? (() => undefined);

  const removeExitObserver = agentSession?.onExit((code, signal) => {
    childSettlement.abort();
    // When publication settlement is expected, do not close the control input
    // interface or end the attached session — only notify the shutdown controller
    // (which ignores session settle while publication ownership is set).
    if (!publicationSettlementExpected) {
      inputClosed = true;
    }
    shutdown.notifyChildExit(code, signal);
  }) ?? (() => undefined);
  removeAgentLifecycleObservers = () => {
    removeFailureObserver();
    removeExitObserver();
  };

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
          childStdin: agentSession?.input ?? null,
          childSettlementSignal: childSettlement.signal,
          childInputAvailable: Boolean(
            agentSession &&
            !inputClosed &&
            !settled &&
            !childInputFailed &&
            !session.childInputQuarantined &&
            agentSession.inputAvailable()
          ),
          writeDeadlineMs: options.writeDeadlineMs,
          directChildSettlement: {
            closeInput: () => {
              childSettlement.abort();
              agentSession?.closeInput();
            },
            sendSignal: (signal) => agentSession?.sendSignal(signal) ?? false,
            inspectPresence: () =>
              agentSession?.inspectControlledProcesses() ?? { status: "absent" },
            exitObservationConfirmsAbsence: agentSession?.transport.kind === "pipe",
            cleanup: cleanupSessionResources,
            // Do not await settleActiveControlOperation here: the current
            // publish/recover control owns activeControlOperation and would
            // self-deadlock until the control settlement timeout. processUserLine
            // is strictly chained, so no prior run-mutating control is concurrent.
            settleControlOperation: async () => true,
            attachExitObserver: (notify) => {
              if (agentSession === null) return () => undefined;
              publicationSettlementExpected = true;
              shutdown.setPublicationSettlementExpected(true);
              const removeExitObserver = agentSession.onExit(notify);
              return () => {
                removeExitObserver();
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
    if (!agentSession?.inputAvailable()) {
      return;
    }
    const text = classified.text.endsWith("\n") ? classified.text : `${classified.text}\n`;
    agentSession.writeInput(text);
  };

  const enqueueLine = (line: string): Promise<void> => {
    const task = chain.then(() => processUserLine(line));
    chain = task.catch(() => undefined);
    return task;
  };

  if (agentSession?.transport.inputOwnership === "terminal_bytes") {
    try {
      outerTerminal = createOuterTerminalLifecycle({
        input: options.io.input,
        output: options.io.childOutput ?? options.io.output,
        writeInput: (data) => agentSession?.writeInput(data),
        resize: (columns, rows) => agentSession?.resize(columns, rows),
        onFailure: (error) => {
          shutdown.notifyChildFailure(`terminal_forwarding_failed:${error.message}`);
          inputClosed = true;
          void shutdown.request("dispose");
        }
      });
    } catch (error) {
      if (error instanceof TerminalActivationError) {
        terminalRestoration = error.restoration;
      }
      shutdown.notifyChildFailure(
        `terminal_activation_failed:${error instanceof Error ? error.message : String(error)}`
      );
      inputClosed = true;
      void shutdown.request("dispose");
    }
  } else {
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
  }

  return {
    childProcessId,
    ...(controlledProcessGroupId === undefined ? {} : { controlledProcessGroupId }),
    ...(controlledSessionId === undefined ? {} : { controlledSessionId }),
    getSession: () => session,
    getSettlement: () => finalSettlement,
    wait: async () => waitPromise,
    writeUserLine: async (line: string) => {
      if (agentSession?.transport.inputOwnership === "terminal_bytes") {
        if (!inputClosed && !settled && agentSession.inputAvailable()) {
          agentSession.writeInput(line);
        }
        return;
      }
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
