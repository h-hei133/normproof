import type { TaskMode, ContractTaskManifest, ContractLedger, ContractEnforcement, ContractOpenObligations } from "./contract-dto.js";
import type { RunInputs, EvidenceContentReader, EvidencePointer, EvidenceMap, Verdict, TypedEvidenceReadResult } from "./types.js";
import { lookupEvidencePointer } from "./evidence-helpers.js";

// Type aliases for backward compatibility
export type TaskManifest = ContractTaskManifest;
export type ProofObligationLedger = ContractLedger;
export type EnforcementResult = ContractEnforcement;
export type OpenObligationsSummary = ContractOpenObligations;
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

export type AsyncVerifyInput = {
  taskId: string;
  command: string[];
  runDir: string;
};

export type AsyncVerifyOutput = {
  taskId: string;
  command: string[];
  status: "pending" | "running" | "completed" | "failed";
  exitCode?: number;
  output?: string;
};

export type AsyncCheckInput = {
  inputs: RunInputs;
  taskManifest?: TaskManifest;
  repairPlanText?: string;
  enforcementMode?: string;
};

export type AsyncCheckOutput = {
  runId: string;
  status: "pending" | "running" | "completed" | "failed";
  verdict?: Verdict;
  ledger?: ProofObligationLedger;
  enforcement?: EnforcementResult;
  summary?: OpenObligationsSummary;
  report?: string;
};

export type EventStreamMessage = {
  timestamp: string;
  level: "info" | "warn" | "error";
  source: string;
  message: string;
  metadata?: Record<string, unknown>;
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

function validateEvidencePointer(data: unknown): EvidencePointer {
  if (typeof data !== "object" || data === null) {
    throw new Error("EvidencePointer must be an object");
  }
  const obj = data as Record<string, unknown>;
  const allowedKeys = new Set(["id", "path", "present", "byteSize", "contentLoaded", "hash", "modifiedTime", "error"]);
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      throw new Error(`EvidencePointer contains forbidden field: ${key}`);
    }
  }
  if (typeof obj.id !== "string") {
    throw new Error("EvidencePointer id must be a string");
  }
  if (typeof obj.path !== "string") {
    throw new Error("EvidencePointer path must be a string");
  }
  if (typeof obj.present !== "boolean") {
    throw new Error("EvidencePointer present must be a boolean");
  }
  if (typeof obj.byteSize !== "number") {
    throw new Error("EvidencePointer byteSize must be a number");
  }
  if (typeof obj.contentLoaded !== "boolean") {
    throw new Error("EvidencePointer contentLoaded must be a boolean");
  }
  if (obj.hash !== undefined && typeof obj.hash !== "string") {
    throw new Error("EvidencePointer hash must be a string or undefined");
  }
  if (obj.modifiedTime !== undefined && typeof obj.modifiedTime !== "number") {
    throw new Error("EvidencePointer modifiedTime must be a number or undefined");
  }
  if (obj.error !== undefined && typeof obj.error !== "string") {
    throw new Error("EvidencePointer error must be a string or undefined");
  }
  return {
    id: obj.id,
    path: obj.path,
    present: obj.present,
    byteSize: obj.byteSize,
    contentLoaded: obj.contentLoaded,
    hash: obj.hash,
    modifiedTime: obj.modifiedTime,
    error: obj.error
  } as EvidencePointer;
}

export function validateRunInputs(data: unknown): RunInputs {
  if (typeof data !== "object" || data === null) {
    throw new Error("RunInputs must be an object");
  }
  const obj = data as Record<string, unknown>;
  const allowedKeys = new Set(["runId", "taskText", "taskAllowsMutation", "evidences"]);
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      throw new Error(`RunInputs contains forbidden field: ${key}`);
    }
  }
  if (typeof obj.runId !== "string") {
    throw new Error("RunInputs runId must be a string");
  }
  if (typeof obj.taskText !== "string") {
    throw new Error("RunInputs taskText must be a string");
  }
  if (obj.taskAllowsMutation !== undefined && typeof obj.taskAllowsMutation !== "boolean") {
    throw new Error("RunInputs taskAllowsMutation must be a boolean or undefined");
  }
  let evidences: EvidenceMap | undefined = undefined;
  if (obj.evidences !== undefined) {
    if (typeof obj.evidences !== "object" || obj.evidences === null) {
      throw new Error("RunInputs evidences must be an object");
    }
    const evidencesObj = obj.evidences as Record<string, unknown>;
    evidences = {};
    for (const [key, val] of Object.entries(evidencesObj)) {
      evidences[key] = validateEvidencePointer(val);
    }
  }
  return {
    runId: obj.runId,
    taskText: obj.taskText,
    taskAllowsMutation: obj.taskAllowsMutation as boolean | undefined,
    evidences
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
    inputs: validateRunInputs(obj.inputs),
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

export function validateAsyncVerifyInput(data: unknown): AsyncVerifyInput {
  if (typeof data !== "object" || data === null) {
    throw new Error("AsyncVerifyInput must be an object");
  }
  const obj = data as Record<string, unknown>;
  if (!Array.isArray(obj.command) || !isStringArray(obj.command)) {
    throw new Error("AsyncVerifyInput must contain command string array");
  }
  return {
    taskId: requireString(obj.taskId, "taskId"),
    command: obj.command,
    runDir: requireString(obj.runDir, "runDir")
  };
}

export function validateAsyncVerifyOutput(data: unknown): AsyncVerifyOutput {
  if (typeof data !== "object" || data === null) {
    throw new Error("AsyncVerifyOutput must be an object");
  }
  const obj = data as Record<string, unknown>;
  if (!Array.isArray(obj.command) || !isStringArray(obj.command)) {
    throw new Error("AsyncVerifyOutput must contain command string array");
  }
  const status = requireString(obj.status, "status");
  if (!["pending", "running", "completed", "failed"].includes(status)) {
    throw new Error("AsyncVerifyOutput status must be pending, running, completed, or failed");
  }
  return {
    taskId: requireString(obj.taskId, "taskId"),
    command: obj.command,
    status: status as AsyncVerifyOutput["status"],
    exitCode: typeof obj.exitCode === "number" ? obj.exitCode : undefined,
    output: typeof obj.output === "string" ? obj.output : undefined
  };
}

export function validateAsyncCheckInput(data: unknown): AsyncCheckInput {
  if (typeof data !== "object" || data === null) {
    throw new Error("AsyncCheckInput must be an object");
  }
  const obj = data as Record<string, unknown>;
  if (!obj.inputs || typeof obj.inputs !== "object") {
    throw new Error("AsyncCheckInput must contain inputs object");
  }
  return {
    inputs: validateRunInputs(obj.inputs),
    taskManifest: obj.taskManifest ? (obj.taskManifest as TaskManifest) : undefined,
    repairPlanText: typeof obj.repairPlanText === "string" ? obj.repairPlanText : undefined,
    enforcementMode: typeof obj.enforcementMode === "string" ? obj.enforcementMode : undefined
  };
}

export function validateAsyncCheckOutput(data: unknown): AsyncCheckOutput {
  if (typeof data !== "object" || data === null) {
    throw new Error("AsyncCheckOutput must be an object");
  }
  const obj = data as Record<string, unknown>;
  const status = requireString(obj.status, "status");
  if (!["pending", "running", "completed", "failed"].includes(status)) {
    throw new Error("AsyncCheckOutput status must be pending, running, completed, or failed");
  }
  return {
    runId: requireString(obj.runId, "runId"),
    status: status as AsyncCheckOutput["status"],
    verdict: obj.verdict ? (obj.verdict as Verdict) : undefined,
    ledger: obj.ledger ? (obj.ledger as ProofObligationLedger) : undefined,
    enforcement: obj.enforcement ? (obj.enforcement as EnforcementResult) : undefined,
    summary: obj.summary ? (obj.summary as OpenObligationsSummary) : undefined,
    report: typeof obj.report === "string" ? obj.report : undefined
  };
}

export function validateEventStreamMessage(data: unknown): EventStreamMessage {
  if (typeof data !== "object" || data === null) {
    throw new Error("EventStreamMessage must be an object");
  }
  const obj = data as Record<string, unknown>;
  const level = requireString(obj.level, "level");
  if (!["info", "warn", "error"].includes(level)) {
    throw new Error("EventStreamMessage level must be info, warn, or error");
  }
  return {
    timestamp: requireString(obj.timestamp, "timestamp"),
    level: level as EventStreamMessage["level"],
    source: requireString(obj.source, "source"),
    message: requireString(obj.message, "message"),
    metadata: typeof obj.metadata === "object" && obj.metadata !== null ? (obj.metadata as Record<string, unknown>) : undefined
  };
}


function annotateEvidenceRead(
  pointer: EvidencePointer,
  annotation: { contentLoaded?: true; error?: string }
): void {
  if (Object.isFrozen(pointer)) return;
  if (annotation.contentLoaded === true) pointer.contentLoaded = true;
  if (annotation.error !== undefined) pointer.error = annotation.error;
}

export async function readEvidenceContent(
  inputs: RunInputs,
  evidenceId: string,
  reader: EvidenceContentReader,
  ruleName: string
): Promise<string> {
  if (!inputs.evidences) return "";

  const keyHyphen = evidenceId.replace(/_/g, "-");
  const keyUnderscore = evidenceId.replace(/-/g, "_");

  let meta: EvidencePointer | undefined =
    inputs.evidences[evidenceId] ??
    inputs.evidences[keyHyphen] ??
    inputs.evidences[keyUnderscore];

  if (!meta) {
    for (const ptr of Object.values(inputs.evidences)) {
      const ptrId = ptr.id;
      const ptrUnderscore = ptrId.replace(/-/g, "_");
      if (ptrId === evidenceId || ptrId === keyHyphen || ptrId === keyUnderscore ||
          ptrUnderscore === evidenceId || ptrUnderscore === keyUnderscore) {
        meta = ptr;
        break;
      }
    }
  }

  if (!meta) {
    return "";
  }
  if (!meta.present) {
    annotateEvidenceRead(meta, { error: "missing" });
    return "";
  }

  if (meta.byteSize > 10 * 1024 * 1024) {
    annotateEvidenceRead(meta, { error: "oversized" });
    return "";
  }

  try {
    const result = await reader(meta);
    annotateEvidenceRead(meta, { contentLoaded: true });
    if (result.content === null) {
      annotateEvidenceRead(meta, { error: result.error ?? "read_error" });
      return "";
    }
    return result.content;
  } catch (error) {
    annotateEvidenceRead(meta, { error: (error as Error).message ?? "read_error" });
    return "";
  }
}

export async function readEvidenceContentTyped(
  inputs: RunInputs,
  evidenceId: string,
  reader: EvidenceContentReader,
  _ruleName: string
): Promise<TypedEvidenceReadResult> {
  if (!inputs.evidences) {
    return { status: "missing", error: "RunInputs evidences is not defined." };
  }

  const meta = lookupEvidencePointer(inputs, evidenceId);

  if (!meta) {
    return { status: "missing", error: `Evidence ${evidenceId} not found in evidences map.` };
  }
  if (!meta.present) {
    annotateEvidenceRead(meta, { error: "missing" });
    return { status: "missing", error: "Evidence file is missing." };
  }

  if (meta.byteSize > 10 * 1024 * 1024) {
    annotateEvidenceRead(meta, { error: "oversized" });
    return { status: "oversized", error: "Evidence file is oversized." };
  }

  try {
    const result = await reader(meta);
    annotateEvidenceRead(meta, { contentLoaded: true });
    if (result.content === null) {
      const errStr = result.error ?? "read_error";
      annotateEvidenceRead(meta, { error: errStr });
      return {
        status: "unreadable",
        error: errStr
      };
    }
    return {
      status: "loaded",
      content: result.content
    };
  } catch (err) {
    const errMsg = (err as Error).message ?? "read_error";
    annotateEvidenceRead(meta, { error: errMsg });
    return {
      status: "unreadable",
      error: errMsg
    };
  }
}
