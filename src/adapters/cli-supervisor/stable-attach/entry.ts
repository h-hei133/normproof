import { constants } from "node:os";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import type { Readable, Writable } from "node:stream";
import {
  startInternalAttach,
  type StartInternalAttachResult
} from "../internal-attach/session-start.js";
import type { AttachSupervisorOptions } from "../supervisor.js";
import {
  parseStableCommand,
  resolveStableAttachManifest,
  StableInvocationError,
  type ManifestExists
} from "./command.js";
import { createStableEventWriter, type StableEventWriter } from "./output.js";
import type { SupervisorSession } from "../session.js";
import { installShutdownSignalHandlers } from "../session-lifecycle/shutdown.js";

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
  "  np attach --help",
  "  np attach --manifest path -- child-command child-arguments",
  "  np attach -- child-command child-arguments"
].join("\n");

export const ATTACH_HELP = [
  "Attach a child process to the NormProof Supervisor.",
  "usage:",
  "  np attach [--json] --manifest path -- child-command child-arguments",
  "  np attach [--json] -- child-command child-arguments",
  "The convenience form requires exactly .normproof/task.json under the invocation directory.",
  "Arguments after the first -- are passed to the child exactly."
].join("\n");

type StableIo = {
  input: Readable;
  stdout: Writable;
  stderr: Writable;
};

type StartAttach = (input: Parameters<typeof startInternalAttach>[0]) => Promise<StartInternalAttachResult>;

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

function isPreflightReason(reason: string): boolean {
  return reason.includes("manifest")
    || reason.includes("task")
    || reason.includes("workspace")
    || reason.includes("preflight")
    || reason === "profile_resource_root_invalid"
    || reason === "norm_context_resolution_failed"
    || reason === "unsupported_manifest_feature"
    || reason === "invalid_repair_control_policy"
    || reason === "unsafe_run_root";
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
  installSignalHandlers?: typeof installShutdownSignalHandlers;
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
    const exitStatus = emitFailure({
      writer,
      io: input.io,
      reason,
      message: error instanceof Error ? error.message : String(error),
      exitStatus: ATTACH_EXIT_STATUS.invalidInvocation
    });
    await writer?.flush();
    writer?.dispose();
    return writerFailure === null ? exitStatus : ATTACH_EXIT_STATUS.supervisorFailure;
  }

  if (command.kind === "help") {
    writeLine(input.io.stdout, command.scope === "root" ? ROOT_HELP : ATTACH_HELP);
    return ATTACH_EXIT_STATUS.clean;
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

  let manifestPath: string;
  try {
    manifestPath = await resolveStableAttachManifest(command.manifest, input.cwd, input.manifestExists);
  } catch (error) {
    const reason = error instanceof StableInvocationError ? error.code : "manifest_missing";
    const exitStatus = emitFailure({
      writer,
      io: input.io,
      reason,
      message: error instanceof Error ? error.message : String(error),
      exitStatus: ATTACH_EXIT_STATUS.preflightRejected
    });
    await writer?.flush();
    writer?.dispose();
    return writerFailure === null ? exitStatus : ATTACH_EXIT_STATUS.supervisorFailure;
  }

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

  let shutdownSignal: "SIGINT" | "SIGTERM" | "SIGHUP" | null = null;
  const removeSignalHandlers = (input.installSignalHandlers ?? installShutdownSignalHandlers)((signal) => {
    shutdownSignal ??= signal;
    if (started?.status === "ok") started.attached.dispose();
  });
  try {
    started = await (input.startAttach ?? startInternalAttach)({
      manifestPath,
      agentCommand: command.childCommand,
      io: supervisorIo,
      ...(writer === null ? {} : { onCommandResult: writer.commandResult }),
      installProcessSignalHandlers: false
    });
  } catch (error) {
    if (shutdownSignal !== null) {
      const exit = requestedSignalExit(shutdownSignal);
      const exitStatus = emitFailure({
        writer,
        io: input.io,
        reason: exit.code,
        message: `attach interrupted by ${shutdownSignal}`,
        exitStatus: exit.exitStatus
      });
      await writer?.flush();
      writer?.dispose();
      removeSignalHandlers();
      return writerFailure === null ? exitStatus : ATTACH_EXIT_STATUS.supervisorFailure;
    }
    const exitStatus = emitFailure({
      writer,
      io: input.io,
      reason: "supervisor_start_failed",
      message: error instanceof Error ? error.message : String(error),
      exitStatus: ATTACH_EXIT_STATUS.supervisorFailure
    });
    await writer?.flush();
    writer?.dispose();
    removeSignalHandlers();
    return writerFailure === null ? exitStatus : ATTACH_EXIT_STATUS.supervisorFailure;
  }
  if (writerFailure !== null && started.status === "ok") started.attached.dispose();
  if (shutdownSignal !== null && started.status === "ok") started.attached.dispose();
  if (started.status !== "ok") {
    if (shutdownSignal !== null) {
      const exit = requestedSignalExit(shutdownSignal);
      const exitStatus = emitFailure({
        writer,
        io: input.io,
        reason: exit.code,
        message: `attach interrupted by ${shutdownSignal}`,
        exitStatus: exit.exitStatus
      });
      await writer?.flush();
      writer?.dispose();
      removeSignalHandlers();
      return writerFailure === null ? exitStatus : ATTACH_EXIT_STATUS.supervisorFailure;
    }
    const exitStatus = emitFailure({
      writer,
      io: input.io,
      reason: started.reason,
      message: started.message,
      exitStatus: isPreflightReason(started.reason)
        ? ATTACH_EXIT_STATUS.preflightRejected
        : ATTACH_EXIT_STATUS.supervisorFailure
    });
    await writer?.flush();
    writer?.dispose();
    removeSignalHandlers();
    return writerFailure === null ? exitStatus : ATTACH_EXIT_STATUS.supervisorFailure;
  }

  try {
    const session = await started.attached.wait();
    await writer?.finishStreams();
    if (writerFailure !== null) return ATTACH_EXIT_STATUS.supervisorFailure;
    const exit = shutdownSignal === null ? sessionExit(session) : requestedSignalExit(shutdownSignal);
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
