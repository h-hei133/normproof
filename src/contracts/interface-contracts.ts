import type { TaskManifest, TaskMode } from "../manifest/task-manifest.js";
import type { RunInputs } from "../legacy/truth-kernel.js";
import type { Verdict } from "./types.js";
import type { ProofObligationLedger } from "../core/proof-ledger.js";
import type { EnforcementResult } from "../policy/enforcement-result.js";
import type { OpenObligationsSummary } from "../core/open-obligations-summary.js";

// Payload types for the 5 lifecycle phases

export type InitInput = {
  taskId: string;
  workspace: string;
  goal: string;
  allowsMutation: boolean;
  mode?: TaskMode;
  enforcementMode?: string;
  verificationCommands?: string[][];
  includePatterns?: string[];
  excludePatterns?: string[];
};

export type InitOutput = {
  manifest: TaskManifest;
};

export type CaptureBeforeInput = {
  workspace: string;
};

export type CaptureBeforeOutput = {
  gitStatusBefore: string;
  gitDiffBefore: string;
};

export type CaptureAfterInput = {
  workspace: string;
};

export type CaptureAfterOutput = {
  gitStatusAfter: string;
  gitDiffAfter: string;
  changedFiles: string[];
};

export type VerifyInput = {
  command: string[];
};

export type VerifyOutput = {
  command: string[];
  exitCode: number;
  output: string;
};

export type CheckInput = {
  inputs: RunInputs;
  taskManifest?: TaskManifest;
  repairPlanText?: string;
  enforcementMode?: string;
};

export type CheckOutput = {
  verdict: Verdict;
  ledger: ProofObligationLedger;
  enforcement: EnforcementResult;
  summary: OpenObligationsSummary;
  report: string;
};

// Simple validators for data schema integrity

function requireString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} must be a non-empty string`);
  }
  return value;
}

function requireStringOrEmpty(value: unknown, name: string): string {
  if (typeof value !== "string") {
    throw new Error(`${name} must be a string`);
  }
  return value;
}

function requireBoolean(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${name} must be a boolean`);
  }
  return value;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(v => typeof v === "string");
}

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
    mode: obj.mode ? (obj.mode as TaskMode) : undefined,
    enforcementMode: obj.enforcementMode ? requireString(obj.enforcementMode, "enforcementMode") : undefined,
    verificationCommands: Array.isArray(obj.verificationCommands)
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
  if (!obj.manifest || typeof obj.manifest !== "object") {
    throw new Error("InitOutput must contain manifest object");
  }
  return {
    manifest: obj.manifest as TaskManifest
  };
}

export function validateCaptureBeforeInput(data: unknown): CaptureBeforeInput {
  if (typeof data !== "object" || data === null) {
    throw new Error("CaptureBeforeInput must be an object");
  }
  const obj = data as Record<string, unknown>;
  return {
    workspace: requireString(obj.workspace, "workspace")
  };
}

export function validateCaptureBeforeOutput(data: unknown): CaptureBeforeOutput {
  if (typeof data !== "object" || data === null) {
    throw new Error("CaptureBeforeOutput must be an object");
  }
  const obj = data as Record<string, unknown>;
  return {
    gitStatusBefore: requireStringOrEmpty(obj.gitStatusBefore, "gitStatusBefore"),
    gitDiffBefore: typeof obj.gitDiffBefore === "string" ? obj.gitDiffBefore : ""
  };
}

export function validateCaptureAfterInput(data: unknown): CaptureAfterInput {
  if (typeof data !== "object" || data === null) {
    throw new Error("CaptureAfterInput must be an object");
  }
  const obj = data as Record<string, unknown>;
  return {
    workspace: requireString(obj.workspace, "workspace")
  };
}

export function validateCaptureAfterOutput(data: unknown): CaptureAfterOutput {
  if (typeof data !== "object" || data === null) {
    throw new Error("CaptureAfterOutput must be an object");
  }
  const obj = data as Record<string, unknown>;
  return {
    gitStatusAfter: requireStringOrEmpty(obj.gitStatusAfter, "gitStatusAfter"),
    gitDiffAfter: typeof obj.gitDiffAfter === "string" ? obj.gitDiffAfter : "",
    changedFiles: Array.isArray(obj.changedFiles) && isStringArray(obj.changedFiles)
      ? obj.changedFiles
      : []
  };
}

export function validateVerifyInput(data: unknown): VerifyInput {
  if (typeof data !== "object" || data === null) {
    throw new Error("VerifyInput must be an object");
  }
  const obj = data as Record<string, unknown>;
  if (!Array.isArray(obj.command) || !isStringArray(obj.command)) {
    throw new Error("VerifyInput must contain command string array");
  }
  if (obj.command.some(c => c.length === 0)) {
    throw new Error("VerifyInput command array must not contain empty strings");
  }
  return {
    command: obj.command
  };
}

export function validateVerifyOutput(data: unknown): VerifyOutput {
  if (typeof data !== "object" || data === null) {
    throw new Error("VerifyOutput must be an object");
  }
  const obj = data as Record<string, unknown>;
  if (!Array.isArray(obj.command) || !isStringArray(obj.command)) {
    throw new Error("VerifyOutput must contain command string array");
  }
  if (typeof obj.exitCode !== "number" || !Number.isInteger(obj.exitCode)) {
    throw new Error("VerifyOutput must contain integer exitCode");
  }
  if (obj.command.some(c => c.length === 0)) {
    throw new Error("VerifyOutput command array must not contain empty strings");
  }
  return {
    command: obj.command,
    exitCode: obj.exitCode,
    output: typeof obj.output === "string" ? obj.output : ""
  };
}

export function validateCheckInput(data: unknown): CheckInput {
  if (typeof data !== "object" || data === null) {
    throw new Error("CheckInput must be an object");
  }
  const obj = data as Record<string, unknown>;
  if (!obj.inputs || typeof obj.inputs !== "object") {
    throw new Error("CheckInput must contain inputs object");
  }
  return {
    inputs: obj.inputs as RunInputs,
    taskManifest: obj.taskManifest ? (obj.taskManifest as TaskManifest) : undefined,
    repairPlanText: typeof obj.repairPlanText === "string" ? obj.repairPlanText : undefined,
    enforcementMode: typeof obj.enforcementMode === "string" ? obj.enforcementMode : undefined
  };
}

export function validateCheckOutput(data: unknown): CheckOutput {
  if (typeof data !== "object" || data === null) {
    throw new Error("CheckOutput must be an object");
  }
  const obj = data as Record<string, unknown>;
  if (!obj.verdict || typeof obj.verdict !== "object") {
    throw new Error("CheckOutput must contain verdict object");
  }
  if (!obj.ledger || typeof obj.ledger !== "object") {
    throw new Error("CheckOutput must contain ledger object");
  }
  if (!obj.enforcement || typeof obj.enforcement !== "object") {
    throw new Error("CheckOutput must contain enforcement object");
  }
  if (!obj.summary || typeof obj.summary !== "object") {
    throw new Error("CheckOutput must contain summary object");
  }
  return {
    verdict: obj.verdict as Verdict,
    ledger: obj.ledger as ProofObligationLedger,
    enforcement: obj.enforcement as EnforcementResult,
    summary: obj.summary as OpenObligationsSummary,
    report: requireString(obj.report, "report")
  };
}
