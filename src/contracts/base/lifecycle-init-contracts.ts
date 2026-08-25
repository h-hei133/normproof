import type { ContractTaskManifest as TaskManifest, TaskMode } from "./contract-dto.js";
import {
  requireString,
  requireBoolean,
  isStringArray
} from "../../utils/schema-validation.js";

export type InitInput = {
  taskId: string;
  workspace: string;
  normProfile?: string;
  goal: string;
  allowsMutation: boolean;
  mode?: TaskMode;
  enforcementMode?: string;
  includePatterns?: string[];
  excludePatterns?: string[];
  verificationCommands?: string[][];
};

export type InitOutput = {
  manifest: TaskManifest;
};

export function validateInitInput(data: unknown): InitInput {
  if (typeof data !== "object" || data === null) {
    throw new Error("InitInput must be an object");
  }
  const obj = data as Record<string, unknown>;
  return {
    taskId: requireString(obj.taskId, "taskId"),
    workspace: requireString(obj.workspace, "workspace"),
    goal: requireString(obj.goal, "goal"),
    allowsMutation: requireBoolean(obj.allowsMutation, "allowsMutation"),
    normProfile: typeof obj.normProfile === "string" && obj.normProfile.length > 0
      ? obj.normProfile
      : undefined,
    mode: typeof obj.mode === "string" ? (obj.mode as TaskMode) : undefined,
    enforcementMode: typeof obj.enforcementMode === "string" ? obj.enforcementMode : undefined,
    verificationCommands: Array.isArray(obj.verificationCommands) &&
      obj.verificationCommands.every((cmd) => Array.isArray(cmd) && isStringArray(cmd))
      ? (obj.verificationCommands as string[][])
      : undefined,
    includePatterns: Array.isArray(obj.includePatterns) && isStringArray(obj.includePatterns)
      ? obj.includePatterns
      : undefined,
    excludePatterns: Array.isArray(obj.excludePatterns) && isStringArray(obj.excludePatterns)
      ? obj.excludePatterns
      : undefined
  };
}

export function validateInitOutput(data: unknown): InitOutput {
  if (typeof data !== "object" || data === null) {
    throw new Error("InitOutput must be an object");
  }
  const obj = data as Record<string, unknown>;
  if (typeof obj.manifest !== "object" || obj.manifest === null) {
    throw new Error("InitOutput must contain a manifest object");
  }
  return {
    manifest: obj.manifest as TaskManifest
  };
}
