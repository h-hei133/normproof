import type { EnforcementMode } from "../policy/enforcement-mode.js";
import type { TaskMode } from "../contracts/base/contract-dto.js";

export type { TaskMode };

export type VerificationCommand = string[];

export type TaskManifest = {
  version: "0.5";
  taskId: string;
  normProfile?: string;
  mode: TaskMode;
  enforcementMode?: EnforcementMode;
  goal: string;
  workspace: string;
  allowsMutation: boolean;
  verification: {
    required: boolean;
    commands: VerificationCommand[];
  };
  constraints?: {
    allowedPaths?: string[];
    forbiddenPaths?: string[];
    includePatterns?: string[];
    excludePatterns?: string[];
  };
  repairControl?: unknown;
};

function fail(path: string, message: string): never {
  throw new Error(`${path}: ${message}`);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseRepairControl(value: unknown, path: string): Record<string, unknown> | undefined {
  if (value === undefined) return undefined;
  if (!isObject(value)) fail(path, "repairControl must be a JSON object");
  return { ...value };
}

function requiredString(value: unknown, name: string, path: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    fail(path, `${name} must be a non-empty string`);
  }

  return value;
}

function requiredBoolean(value: unknown, name: string, path: string): boolean {
  if (typeof value !== "boolean") {
    fail(path, `${name} must be a boolean`);
  }

  return value;
}

function parseMode(value: unknown, path: string): TaskMode {
  if (
    value !== "no-mutation" &&
    value !== "software-dev" &&
    value !== "read_only" &&
    value !== "controlled_mutation"
  ) {
    fail(path, "mode must be no-mutation, software-dev, read_only, or controlled_mutation");
  }

  return value;
}

function parseEnforcementMode(value: unknown, path: string): EnforcementMode | undefined {
  if (value === undefined) return undefined;

  if (value !== "shadow" && value !== "advisory" && value !== "blocking") {
    fail(path, "enforcementMode must be shadow, advisory, or blocking");
  }

  return value;
}

function parseStringArray(value: unknown, name: string, path: string): string[] | undefined {
  if (value === undefined) return undefined;

  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    fail(path, `${name} must be an array of strings`);
  }

  return value;
}

function parseVerification(value: unknown, path: string): TaskManifest["verification"] {
  if (!isObject(value)) {
    fail(path, "verification must be an object");
  }

  const required = requiredBoolean(value.required, "verification.required", path);

  if (!Array.isArray(value.commands)) {
    fail(path, "verification.commands must be an array of command arrays");
  }

  const commands = value.commands.map((command, index) => {
    if (
      !Array.isArray(command) ||
      command.length === 0 ||
      command.some((part) => typeof part !== "string" || part.length === 0)
    ) {
      fail(path, `verification.commands[${index}] must be a non-empty array of strings`);
    }

    return command;
  });

  return {
    required,
    commands
  };
}

function parseConstraints(value: unknown, path: string): TaskManifest["constraints"] {
  if (value === undefined) return undefined;

  if (!isObject(value)) {
    fail(path, "constraints must be an object");
  }

  return {
    allowedPaths: parseStringArray(value.allowedPaths, "constraints.allowedPaths", path),
    forbiddenPaths: parseStringArray(value.forbiddenPaths, "constraints.forbiddenPaths", path),
    includePatterns: parseStringArray(value.includePatterns, "constraints.includePatterns", path),
    excludePatterns: parseStringArray(value.excludePatterns, "constraints.excludePatterns", path)
  };
}

export function parseTaskManifest(text: string, path = "task.json"): TaskManifest {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch (error) {
    fail(path, `invalid JSON: ${(error as Error).message}`);
  }

  if (!isObject(parsed)) {
    fail(path, "manifest must be a JSON object");
  }

  if (parsed.version !== "0.5") {
    fail(path, "version must be 0.5");
  }

  return {
    version: "0.5",
    taskId: requiredString(parsed.taskId, "taskId", path),
    ...(parsed.normProfile !== undefined
      ? { normProfile: requiredString(parsed.normProfile, "normProfile", path) }
      : {}),
    mode: parseMode(parsed.mode, path),
    ...(parsed.enforcementMode !== undefined
      ? { enforcementMode: parseEnforcementMode(parsed.enforcementMode, path) }
      : {}),
    goal: requiredString(parsed.goal, "goal", path),
    workspace: requiredString(parsed.workspace, "workspace", path),
    allowsMutation: requiredBoolean(parsed.allowsMutation, "allowsMutation", path),
    verification: parseVerification(parsed.verification, path),
    constraints: parseConstraints(parsed.constraints, path),
    ...(parsed.repairControl !== undefined
      ? { repairControl: parseRepairControl(parsed.repairControl, path)! }
      : {})
  };
}
