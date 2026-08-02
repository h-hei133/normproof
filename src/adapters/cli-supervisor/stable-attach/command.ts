import { stat } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";
import type { ControlInputClass } from "../input-classifier.js";
import { parseSupervisorOperation } from "../command/command-model.js";

export const DEFAULT_ATTACH_MANIFEST = ".normproof/task.json";

export type StableManifestSelection =
  | { kind: "explicit"; path: string }
  | { kind: "default" };

export type StableCommand =
  | { kind: "help"; scope: "root" | "attach" | "control" }
  | { kind: "version" }
  | {
      kind: "control";
      json: boolean;
      manifest: StableManifestSelection;
      supervisorCommand: string[];
    }
  | {
      kind: "attach";
      json: boolean;
      terminal: boolean;
      manifest: StableManifestSelection;
      childCommand: string[];
    };

export type StableInvocationErrorCode = "invalid_invocation" | "manifest_missing";

export class StableInvocationError extends Error {
  readonly code: StableInvocationErrorCode;

  constructor(code: StableInvocationErrorCode, message: string) {
    super(message);
    this.name = "StableInvocationError";
    this.code = code;
  }
}

function invalid(message: string): never {
  throw new StableInvocationError("invalid_invocation", message);
}

function validateControlCommand(supervisorCommand: readonly string[]): void {
  const command = supervisorCommand[0];
  if (command === undefined || command.length === 0) {
    invalid("control requires a non-empty Supervisor command after --");
  }
  const control: ControlInputClass = {
    kind: "control",
    command,
    args: supervisorCommand.slice(1),
    raw: supervisorCommand.join(" ")
  };
  if (parseSupervisorOperation(control).status === "rejected") {
    invalid("control command is not a supported Supervisor operation");
  }
}

export function parseStableCommand(argv: readonly string[]): StableCommand {
  if (argv.length === 1 && argv[0] === "--help") {
    return { kind: "help", scope: "root" };
  }
  if (argv.length === 1 && argv[0] === "--version") {
    return { kind: "version" };
  }
  if (argv.length === 2 && argv[0] === "attach" && argv[1] === "--help") {
    return { kind: "help", scope: "attach" };
  }
  if (argv.length === 2 && argv[0] === "control" && argv[1] === "--help") {
    return { kind: "help", scope: "control" };
  }
  if (argv[0] === "control") {
    const controlArgs = argv.slice(1);
    const separator = controlArgs.indexOf("--");
    if (separator < 0) return invalid("control requires -- before the Supervisor command");
    const supervisorCommand = controlArgs.slice(separator + 1);
    validateControlCommand(supervisorCommand);

    const options = controlArgs.slice(0, separator);
    let json = false;
    let manifestPath: string | null = null;
    for (let index = 0; index < options.length; index += 1) {
      const option = options[index];
      if (option === "--json") {
        if (json) return invalid("--json may be specified only once");
        json = true;
        continue;
      }
      if (option === "--manifest") {
        if (manifestPath !== null) return invalid("--manifest may be specified only once");
        const value = options[index + 1];
        if (value === undefined || value.length === 0 || value.startsWith("--")) {
          return invalid("--manifest requires one path value");
        }
        manifestPath = value;
        index += 1;
        continue;
      }
      return invalid(`unknown option or unexpected argument: ${option}`);
    }

    return {
      kind: "control",
      json,
      manifest: manifestPath === null
        ? { kind: "default" }
        : { kind: "explicit", path: manifestPath },
      supervisorCommand
    };
  }
  if (argv[0] !== "attach") {
    return invalid("expected --help, --version, attach, or control");
  }

  const attachArgs = argv.slice(1);
  const separator = attachArgs.indexOf("--");
  if (separator < 0) return invalid("attach requires -- before the child command");
  const childCommand = attachArgs.slice(separator + 1);
  if (childCommand.length === 0 || childCommand[0]?.length === 0) {
    return invalid("attach requires a non-empty child command after --");
  }

  const options = attachArgs.slice(0, separator);
  let json = false;
  let terminal = false;
  let manifestPath: string | null = null;
  for (let index = 0; index < options.length; index += 1) {
    const option = options[index];
    if (option === "--json") {
      if (json) return invalid("--json may be specified only once");
      json = true;
      continue;
    }
    if (option === "--terminal") {
      if (terminal) return invalid("--terminal may be specified only once");
      terminal = true;
      continue;
    }
    if (option === "--manifest") {
      if (manifestPath !== null) return invalid("--manifest may be specified only once");
      const value = options[index + 1];
      if (value === undefined || value.length === 0 || value.startsWith("--")) {
        return invalid("--manifest requires one path value");
      }
      manifestPath = value;
      index += 1;
      continue;
    }
    return invalid(`unknown option or unexpected argument: ${option}`);
  }

  if (terminal && json) return invalid("--terminal and --json cannot be used together");

  return {
    kind: "attach",
    json,
    terminal,
    manifest: manifestPath === null
      ? { kind: "default" }
      : { kind: "explicit", path: manifestPath },
    childCommand
  };
}

export type ManifestExists = (path: string) => Promise<boolean>;

async function ordinaryFileExists(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}

export async function resolveStableAttachManifest(
  selection: StableManifestSelection,
  cwd: string,
  exists: ManifestExists = ordinaryFileExists
): Promise<string> {
  const path = selection.kind === "default"
    ? resolve(cwd, DEFAULT_ATTACH_MANIFEST)
    : isAbsolute(selection.path)
      ? resolve(selection.path)
      : resolve(cwd, selection.path);
  if (!await exists(path)) {
    const requested = selection.kind === "default" ? DEFAULT_ATTACH_MANIFEST : selection.path;
    throw new StableInvocationError("manifest_missing", `manifest file does not exist: ${requested}`);
  }
  return path;
}
