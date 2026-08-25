import type {
  ContractTaskManifest as TaskManifest,
  ContractLedger as ProofObligationLedger,
  ContractEnforcement as EnforcementResult,
  ContractOpenObligations as OpenObligationsSummary
} from "./contract-dto.js";
import type { RunInputs, Verdict, EvidencePointer, EvidenceMap } from "./types.js";
import {
  requireString,
  requireBoolean,
  requireMaybeEmptyString as requireStringOrEmpty,
  isStringArray
} from "../../utils/schema-validation.js";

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
  ledger?: ProofObligationLedger;
  enforcement?: EnforcementResult;
  summary?: OpenObligationsSummary;
  report?: string;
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

export function validateVerifyInput(data: unknown): VerifyInput {
  if (typeof data !== "object" || data === null) {
    throw new Error("VerifyInput must be an object");
  }
  const obj = data as Record<string, unknown>;
  if (!Array.isArray(obj.command) || !isStringArray(obj.command)) {
    throw new Error("VerifyInput must contain command string array");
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
  if (typeof obj.exitCode !== "number") {
    throw new Error("VerifyOutput must contain numeric exitCode");
  }
  return {
    command: obj.command,
    exitCode: obj.exitCode,
    output: requireStringOrEmpty(obj.output, "output")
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

export function validateEvidencePointer(data: unknown): EvidencePointer {
  if (typeof data !== "object" || data === null) {
    throw new Error("EvidencePointer must be an object");
  }
  const obj = data as Record<string, unknown>;
  if (typeof obj.id !== "string" || obj.id.length === 0) {
    throw new Error("EvidencePointer id must be non-empty string");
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
  return {
    id: obj.id,
    path: obj.path,
    present: obj.present,
    byteSize: obj.byteSize,
    contentLoaded: typeof obj.contentLoaded === "boolean" ? obj.contentLoaded : false,
    hash: typeof obj.hash === "string" ? obj.hash : undefined,
    modifiedTime: typeof obj.modifiedTime === "number" ? obj.modifiedTime : undefined,
    error: typeof obj.error === "string" ? obj.error : undefined
  };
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
  if (typeof obj.runId !== "string" || obj.runId.length === 0) {
    throw new Error("RunInputs runId must be a non-empty string");
  }
  if (typeof obj.taskText !== "string" || obj.taskText.length === 0) {
    throw new Error("RunInputs taskText must be a non-empty string");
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
