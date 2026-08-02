import { constants } from "node:os";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import type { Readable, Writable } from "node:stream";
import {
  startInternalAttach,
  type StartInternalAttachResult
} from "../internal-attach/session-start.js";
import type { AttachSupervisorOptions } from "../supervisor.js";
import { runLocalControlClient } from "../local-control/client.js";
import type { LocalControlResponse } from "../local-control/protocol.js";
import {
  parseStableCommand,
  resolveStableAttachManifest,
  StableInvocationError,
  type ManifestExists
} from "./command.js";
import { createStableEventWriter, type StableEventWriter } from "./output.js";
import type { SupervisorSession } from "../session.js";
import { installShutdownSignalHandlers } from "../session-lifecycle/shutdown.js";
import {
  inspectOuterTerminal,
  TerminalPreflightError
} from "../session-lifecycle/agent-session/outer-terminal.js";
import { inspectLinuxProcessVisibility, type ProcessVisibilityInspection } from "../session-lifecycle/lease.js";
import { preflightInternalTaskInput } from "../internal-attach/task-input.js";

export const ATTACH_EXIT_STATUS = Object.freeze({
  clean: 0,
  invalidInvocation: 64,
  preflightRejected: 65,
  supervisorFailure: 70
});

export const ROOT_HELP = [
  "NormProof command",
  "usage:",
  "  np --help",
  "  np --version",
  "  np control --help",
  "  np control --manifest path -- /np status",
  "  np control -- /np status",
  "  np attach --help",
  "  np attach --terminal --manifest path -- child-command child-arguments",
  "  np attach --manifest path -- child-command child-arguments",
  "  np attach -- child-command child-arguments"
].join("\n");

export const ATTACH_HELP = [
  "Attach a child process to the NormProof Supervisor.",
  "usage:",
  "  np attach [--json] --manifest path -- child-command child-arguments",
  "  np attach [--json] -- child-command child-arguments",
  "  np attach --terminal --manifest path -- child-command child-arguments",
  "The convenience form requires exactly .normproof/task.json under the invocation directory.",
  "Arguments after the first -- are passed to the child exactly.",
  "Terminal attachment is supported on Linux x64 and arm64 and cannot be combined with --json.",
  "In terminal mode, stdin, stdout, and stderr must be TTY devices.",
  "In terminal mode, all terminal input belongs to the child; slash commands are not intercepted."
].join("\n");

export const CONTROL_HELP = [
  "Send one Supervisor command to an active local session.",
  "usage:",
  "  np control [--json] --manifest path -- /np status",
  "  np control [--json] -- /np status",
  "The command is discovered through the exact manifest-derived run root.",
  "Control is owner-local, Linux-only, and does not use Agent terminal input."
].join("\n");

type StableIo = {
  input: Readable;
  stdout: Writable;
  stderr: Writable;
};

type StartAttach = (input: Parameters<typeof startInternalAttach>[0]) => Promise<StartInternalAttachResult>;
type RunControl = (input: {
  manifestPath: string;
  supervisorCommand: string[];
}) => Promise<LocalControlResponse>;

function writeLine(output: Writable, text: string): void {
  output.write(text.endsWith("\n") ? text : `${text}\n`);
}

async function packageVersion(): Promise<string> {
  const text = await readFile(new URL("../../../../package.json", import.meta.url), "utf8");
  const metadata = JSON.parse(text) as { version?: unknown };
  if (typeof metadata.version !== "string" || metadata.version.length === 0) {
    throw new Error("package metadata version is unavailable");
  }
  return metadata.version;
}

function requestedJson(argv: readonly string[]): boolean {
  if (argv[0] !== "attach") return false;
  const separator = argv.indexOf("--");
  return argv.slice(1, separator < 0 ? undefined : separator).includes("--json");
}

function requestedControlJson(argv: readonly string[]): boolean {
  if (argv[0] !== "control") return false;
  const separator = argv.indexOf("--");
  return argv.slice(1, separator < 0 ? undefined : separator).includes("--json");
}

function controlResponse(
  status: LocalControlResponse["status"],
  message: string
): LocalControlResponse {
  return {
    schema: "normproof.local-control.response",
    status,
    mutation: "not_started",
    operation: null,
    message
  };
}

function controlExitStatus(status: LocalControlResponse["status"]): number {
  if (status === "completed") return ATTACH_EXIT_STATUS.clean;
  if (status === "request_invalid") return ATTACH_EXIT_STATUS.invalidInvocation;
  if (status === "endpoint_unavailable" || status === "endpoint_stale") {
    return ATTACH_EXIT_STATUS.preflightRejected;
  }
  return ATTACH_EXIT_STATUS.supervisorFailure;
}

function emitControlResponse(input: {
  response: LocalControlResponse;
  json: boolean;
  io: StableIo;
}): number {
  if (input.json) {
    writeLine(input.io.stdout, JSON.stringify(input.response));
  } else if (input.response.status === "completed") {
    writeLine(input.io.stdout, input.response.message);
  } else {
    writeLine(input.io.stderr, `normproof control failed [${input.response.status}]: ${input.response.message}`);
  }
  return controlExitStatus(input.response.status);
}

function signalExitStatus(signal: NodeJS.Signals): number {
  return 128 + (constants.signals[signal] ?? 0);
}

function failedSessionCode(session: SupervisorSession): string {
  if (session.childExitKind === "termination_unconfirmed") return "termination_unconfirmed";
  if (session.childExitKind === "operation_settlement_unconfirmed") {
    return "operation_settlement_unconfirmed";
  }
  if (session.ownershipCleanupStatus === "failed") return "ownership_cleanup_failed";
  if (session.childExitKind !== null) return "child_process_failed";
  return "supervisor_startup_failed";
}

function sessionExit(session: SupervisorSession): {
  exitStatus: number;
  owner: "child" | "supervisor";
  code: string;
} {
  if (session.ownershipCleanupStatus === "failed") {
    return {
      exitStatus: ATTACH_EXIT_STATUS.supervisorFailure,
      owner: "supervisor",
      code: "ownership_cleanup_failed"
    };
  }
  if (session.status === "failed") {
    return {
      exitStatus: ATTACH_EXIT_STATUS.supervisorFailure,
      owner: "supervisor",
      code: failedSessionCode(session)
    };
  }
  if (session.agentExitSignal !== null) {
    return {
      exitStatus: signalExitStatus(session.agentExitSignal),
      owner: "child",
      code: "child_signal_propagated"
    };
  }
  if (session.status === "exited") {
    if (session.agentExitCode !== null) {
      return {
        exitStatus: session.agentExitCode,
        owner: "child",
        code: "child_exit_propagated"
      };
    }
    return { exitStatus: ATTACH_EXIT_STATUS.clean, owner: "supervisor", code: "controlled_clean" };
  }
  return {
    exitStatus: ATTACH_EXIT_STATUS.supervisorFailure,
    owner: "supervisor",
    code: failedSessionCode(session)
  };
}

function requestedSignalExit(signal: "SIGINT" | "SIGTERM" | "SIGHUP"): {
  exitStatus: number;
  owner: "supervisor";
  code: "signal_termination";
} {
  return {
    exitStatus: signalExitStatus(signal),
    owner: "supervisor",
    code: "signal_termination"
  };
}

function emitFailure(input: {
  writer: StableEventWriter | null;
  io: StableIo;
  reason: string;
  message: string;
  exitStatus: number;
}): number {
  if (input.writer !== null) {
    input.writer.emit({
      event: "attach_error",
      reason: input.reason,
      data: {
        exitStatus: input.exitStatus,
        owner: "supervisor",
        message: input.message
      }
    });
  } else {
    writeLine(input.io.stderr, `normproof attach failed [${input.reason}]: ${input.message}`);
  }
  return input.exitStatus;
}

export async function runStableCommand(input: {
  argv: string[];
  cwd: string;
  io: StableIo;
  manifestExists?: ManifestExists;
  startAttach?: StartAttach;
  runControl?: RunControl;
  installSignalHandlers?: typeof installShutdownSignalHandlers;
  inspectProcessVisibility?: () => ProcessVisibilityInspection;
}): Promise<number> {
  let started: StartInternalAttachResult | null = null;
  let writerFailure: Error | null = null;
  let writer: StableEventWriter | null = null;
  if (requestedJson(input.argv)) {
    try {
      writer = createStableEventWriter(input.io.stdout, (error) => {
        writerFailure ??= error;
        if (started?.status === "ok") started.attached.dispose();
      });
    } catch (error) {
      writeLine(input.io.stderr, `normproof attach failed [json_writer_unavailable]: ${String(error)}`);
      return ATTACH_EXIT_STATUS.supervisorFailure;
    }
  }

  let command: ReturnType<typeof parseStableCommand>;
  try {
    command = parseStableCommand(input.argv);
  } catch (error) {
    const reason = error instanceof StableInvocationError ? error.code : "invalid_invocation";
    const message = error instanceof Error ? error.message : String(error);
    const exitStatus = input.argv[0] === "control"
      ? emitControlResponse({
          response: controlResponse("request_invalid", message),
          json: requestedControlJson(input.argv),
          io: input.io
        })
      : emitFailure({
          writer,
          io: input.io,
          reason,
          message,
          exitStatus: ATTACH_EXIT_STATUS.invalidInvocation
        });
    await writer?.flush();
    writer?.dispose();
    return writerFailure === null ? exitStatus : ATTACH_EXIT_STATUS.supervisorFailure;
  }

  if (command.kind === "help") {
    writeLine(
      input.io.stdout,
      command.scope === "root" ? ROOT_HELP : command.scope === "attach" ? ATTACH_HELP : CONTROL_HELP
    );
    return ATTACH_EXIT_STATUS.clean;
  }

  if (command.kind === "control") {
    let manifestPath: string;
    try {
      manifestPath = await resolveStableAttachManifest(command.manifest, input.cwd, input.manifestExists);
    } catch (error) {
      return emitControlResponse({
        response: controlResponse(
          "endpoint_unavailable",
          error instanceof Error ? error.message : String(error)
        ),
        json: command.json,
        io: input.io
      });
    }
    let response: LocalControlResponse;
    try {
      response = await (input.runControl ?? (async ({ manifestPath: selectedManifestPath, supervisorCommand }) => {
        const preflight = await preflightInternalTaskInput(selectedManifestPath);
        if (preflight.status !== "ok") {
          return controlResponse("endpoint_unavailable", preflight.message);
        }
        return runLocalControlClient({
          runRoot: preflight.value.runRoot,
          runId: preflight.value.runId,
          supervisorCommand
        });
      }))({ manifestPath, supervisorCommand: command.supervisorCommand });
    } catch (error) {
      response = controlResponse(
        "execution_failed",
        error instanceof Error ? error.message : String(error)
      );
    }
    return emitControlResponse({ response, json: command.json, io: input.io });
  }
  if (command.kind === "version") {
    try {
      writeLine(input.io.stdout, await packageVersion());
      return ATTACH_EXIT_STATUS.clean;
    } catch (error) {
      return emitFailure({
        writer: null,
        io: input.io,
        reason: "package_metadata_invalid",
        message: error instanceof Error ? error.message : String(error),
        exitStatus: ATTACH_EXIT_STATUS.supervisorFailure
      });
    }
  }

  if (command.terminal) {
    try {
      inspectOuterTerminal(
        input.io.input,
        input.io.stdout,
        input.io.stderr,
        input.inspectProcessVisibility ?? inspectLinuxProcessVisibility
      );
    } catch (error) {
      const reason = error instanceof TerminalPreflightError
        ? error.code
        : "terminal_preflight_failed";
      return emitFailure({
        writer: null,
        io: input.io,
        reason,
        message: error instanceof Error ? error.message : String(error),
        exitStatus: ATTACH_EXIT_STATUS.preflightRejected
      });
    }
  }

  let shutdownSignal: "SIGINT" | "SIGTERM" | "SIGHUP" | null = null;
  const startupAbort = new AbortController();
  const removeSignalHandlers = (input.installSignalHandlers ?? installShutdownSignalHandlers)((signal) => {
    if (shutdownSignal !== null) return;
    shutdownSignal = signal;
    startupAbort.abort();
    if (started?.status === "ok") started.attached.dispose();
  });
  const finishBeforeAttachment = async (failure: {
    reason: string;
    message: string;
    exitStatus: number;
  }): Promise<number> => {
    const exitStatus = emitFailure({ writer, io: input.io, ...failure });
    await writer?.flush();
    writer?.dispose();
    removeSignalHandlers();
    return writerFailure === null ? exitStatus : ATTACH_EXIT_STATUS.supervisorFailure;
  };
  const finishStartupSignal = async (): Promise<number> => {
    const signal = shutdownSignal;
    if (signal === null) throw new Error("startup signal is unavailable");
    const exit = requestedSignalExit(signal);
    return finishBeforeAttachment({
      reason: exit.code,
      message: `attach interrupted by ${signal}`,
      exitStatus: exit.exitStatus
    });
  };

  if (shutdownSignal !== null) return finishStartupSignal();

  let manifestPath: string;
  try {
    manifestPath = await resolveStableAttachManifest(command.manifest, input.cwd, input.manifestExists);
  } catch (error) {
    if (shutdownSignal !== null) return finishStartupSignal();
    const reason = error instanceof StableInvocationError ? error.code : "manifest_missing";
    return finishBeforeAttachment({
      reason,
      message: error instanceof Error ? error.message : String(error),
      exitStatus: ATTACH_EXIT_STATUS.preflightRejected
    });
  }
  if (shutdownSignal !== null) return finishStartupSignal();

  writer?.emit({
    event: "attach_started",
    data: { manifestPath, childArgumentCount: command.childCommand.length }
  });
  const supervisorIo: AttachSupervisorOptions["io"] = writer === null
    ? {
        input: input.io.input,
        output: input.io.stderr,
        errorOutput: input.io.stderr,
        childOutput: input.io.stdout,
        childErrorOutput: input.io.stderr
      }
    : {
        input: input.io.input,
        output: writer.stream("supervisor_output"),
        errorOutput: writer.stream("supervisor_output"),
        childOutput: writer.stream("child_stdout"),
        childErrorOutput: writer.stream("child_stderr")
      };

  try {
    started = await (input.startAttach ?? startInternalAttach)({
      manifestPath,
      agentCommand: command.childCommand,
      terminal: command.terminal,
      io: supervisorIo,
      ...(writer === null ? {} : { onCommandResult: writer.commandResult }),
      installProcessSignalHandlers: false,
      abortSignal: startupAbort.signal
    });
  } catch (error) {
    if (shutdownSignal !== null) {
      return finishStartupSignal();
    }
    return finishBeforeAttachment({
      reason: "supervisor_start_failed",
      message: error instanceof Error ? error.message : String(error),
      exitStatus: ATTACH_EXIT_STATUS.supervisorFailure
    });
  }
  if (writerFailure !== null && started.status === "ok") started.attached.dispose();
  if (shutdownSignal !== null && started.status === "ok") started.attached.dispose();
  if (started.status !== "ok") {
    if (started.ownershipCleanupFailed === true) {
      return finishBeforeAttachment({
        reason: started.reason,
        message: started.message,
        exitStatus: ATTACH_EXIT_STATUS.supervisorFailure
      });
    }
    if (shutdownSignal !== null) {
      return finishStartupSignal();
    }
    return finishBeforeAttachment({
      reason: started.reason,
      message: started.message,
      exitStatus: started.owner === "input_rejection"
        ? ATTACH_EXIT_STATUS.preflightRejected
        : ATTACH_EXIT_STATUS.supervisorFailure
    });
  }

  try {
    const session = await started.attached.wait();
    await writer?.finishStreams();
    if (writerFailure !== null) return ATTACH_EXIT_STATUS.supervisorFailure;
    const settledExit = sessionExit(session);
    const exit = session.ownershipCleanupStatus === "failed" || shutdownSignal === null
      ? settledExit
      : requestedSignalExit(shutdownSignal);
    if (session.agentExitCode !== null || session.agentExitSignal !== null) {
      writer?.emit({
        event: "child_exit",
        ...(session.agentExitSignal === null ? { code: String(session.agentExitCode) } : { reason: session.agentExitSignal }),
        data: {
          exitCode: session.agentExitCode,
          signal: session.agentExitSignal,
          exitKind: session.childExitKind
        }
      });
    }
    writer?.emit({
      event: "attach_exit",
      code: exit.code,
      data: { exitStatus: exit.exitStatus, owner: exit.owner }
    });
    if (writer === null && exit.owner === "supervisor" && exit.exitStatus !== 0) {
      writeLine(input.io.stderr, `normproof attach failed [${exit.code}]`);
    }
    await writer?.flush();
    return writerFailure === null ? exit.exitStatus : ATTACH_EXIT_STATUS.supervisorFailure;
  } catch (error) {
    const exitStatus = emitFailure({
      writer,
      io: input.io,
      reason: "supervisor_runtime_failed",
      message: error instanceof Error ? error.message : String(error),
      exitStatus: ATTACH_EXIT_STATUS.supervisorFailure
    });
    await writer?.flush();
    return writerFailure === null ? exitStatus : ATTACH_EXIT_STATUS.supervisorFailure;
  } finally {
    started.attached.dispose();
    removeSignalHandlers();
    writer?.dispose();
  }
}

async function main(): Promise<void> {
  process.exitCode = await runStableCommand({
    argv: process.argv.slice(2),
    cwd: process.cwd(),
    io: { input: process.stdin, stdout: process.stdout, stderr: process.stderr }
  });
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main();
}
