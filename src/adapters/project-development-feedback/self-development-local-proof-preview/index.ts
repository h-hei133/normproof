import { readFile, realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";

import type { EvidenceContentReader, EvidenceContentResult, EvidencePointer } from "../../../contracts/base/types.js";
import { buildProofLedger } from "../../../core/proof-ledger.js";
import type { CompiledObligationDocument } from "../../../engine/proof/compiled-obligations.js";
import { evaluateCompiledRun } from "../../../engine/proof/norm-engine.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import { parseTaskManifest } from "../../../manifest/task-manifest.js";
import type { SelfDevelopmentWorkflowCommandProofRuntime } from "../self-development-workflow-command/index.js";

export type SelfDevelopmentLocalProofPreviewReaderPolicy = {
  allowFileRead: boolean;
  maxFileBytes: number;
  allowedRelativePaths: string[];
};

export type SelfDevelopmentLocalProofPreviewInput = {
  evidenceBaseDir: string;
  compiledObligations: CompiledObligationDocument;
  task: TaskManifest;
  readerPolicy: SelfDevelopmentLocalProofPreviewReaderPolicy;
};

const INPUT_KEYS = new Set(["evidenceBaseDir", "compiledObligations", "task", "readerPolicy"]);
const READER_POLICY_KEYS = new Set(["allowFileRead", "maxFileBytes", "allowedRelativePaths"]);
const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "finalAnswer", "evidenceContent"]);

function requireObj(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${label} must be an object`);
  return value as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, allowed: Set<string>, label: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${label}.${key} is not allowed`);
  }
}

function rawContentCarrierIds(value: unknown, path = "$"): string[] {
  if (typeof value !== "object" || value === null) return [];
  if (Array.isArray(value)) return value.flatMap((item, index) => rawContentCarrierIds(item, `${path}[${index}]`));
  return Object.entries(value as Record<string, unknown>).flatMap(([key, nested]) => {
    const nextPath = `${path}.${key}`;
    return RAW_CONTENT_CARRIER_KEYS.has(key)
      ? [nextPath, ...rawContentCarrierIds(nested, nextPath)]
      : rawContentCarrierIds(nested, nextPath);
  });
}

function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be a boolean`);
  return value;
}

function requireNonNegativeInteger(value: unknown, label: string): number {
  if (!Number.isInteger(value) || (value as number) < 0) throw new Error(`${label} must be a non-negative integer`);
  return value as number;
}

function normalizeSafeRelativePath(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) throw new Error(`${label} must be a non-empty string`);
  if (value !== value.trim()) throw new Error(`${label} must not include surrounding whitespace`);
  if (isAbsolute(value) || /^[A-Za-z]:[\\/]/.test(value) || value.startsWith("\\")) throw new Error(`${label} must be a relative path`);
  if (value.includes("\\")) throw new Error(`${label} must use forward slashes`);
  const parts = value.split("/");
  if (parts.some((part) => part.length === 0 || part === ".")) throw new Error(`${label} must be normalized`);
  if (parts.some((part) => part === "..")) throw new Error(`${label} must not include parent traversal`);
  return parts.join("/");
}

function validateCompiledObligationDocument(value: unknown, label: string): CompiledObligationDocument {
  const obj = requireObj(value, label);
  requireObj(obj.profile, `${label}.profile`);
  if (!Array.isArray(obj.obligations)) throw new Error(`${label}.obligations must be an array`);
  requireObj(obj.sourceSummary, `${label}.sourceSummary`);
  return obj as unknown as CompiledObligationDocument;
}

function validateReaderPolicy(value: unknown): SelfDevelopmentLocalProofPreviewReaderPolicy {
  const obj = requireObj(value, "SelfDevelopmentLocalProofPreviewInput.readerPolicy");
  rejectUnknown(obj, READER_POLICY_KEYS, "SelfDevelopmentLocalProofPreviewInput.readerPolicy");
  if (!Array.isArray(obj.allowedRelativePaths)) throw new Error("SelfDevelopmentLocalProofPreviewInput.readerPolicy.allowedRelativePaths must be an array");
  const allowedRelativePaths = obj.allowedRelativePaths.map((entry, index) =>
    normalizeSafeRelativePath(entry, `SelfDevelopmentLocalProofPreviewInput.readerPolicy.allowedRelativePaths[${index}]`)
  );
  if (allowedRelativePaths.length === 0) throw new Error("SelfDevelopmentLocalProofPreviewInput.readerPolicy.allowedRelativePaths must be explicit");
  if (new Set(allowedRelativePaths).size !== allowedRelativePaths.length) throw new Error("SelfDevelopmentLocalProofPreviewInput.readerPolicy.allowedRelativePaths must be unique");
  return {
    allowFileRead: requireBoolean(obj.allowFileRead, "SelfDevelopmentLocalProofPreviewInput.readerPolicy.allowFileRead"),
    maxFileBytes: requireNonNegativeInteger(obj.maxFileBytes, "SelfDevelopmentLocalProofPreviewInput.readerPolicy.maxFileBytes"),
    allowedRelativePaths
  };
}

export function validateSelfDevelopmentLocalProofPreviewInput(value: unknown): SelfDevelopmentLocalProofPreviewInput {
  const obj = requireObj(value, "SelfDevelopmentLocalProofPreviewInput");
  rejectUnknown(obj, INPUT_KEYS, "SelfDevelopmentLocalProofPreviewInput");
  if (rawContentCarrierIds(obj).length > 0) throw new Error("SelfDevelopmentLocalProofPreviewInput must not carry raw content");
  return {
    evidenceBaseDir: normalizeSafeRelativePath(obj.evidenceBaseDir, "SelfDevelopmentLocalProofPreviewInput.evidenceBaseDir"),
    compiledObligations: validateCompiledObligationDocument(obj.compiledObligations, "SelfDevelopmentLocalProofPreviewInput.compiledObligations"),
    task: parseTaskManifest(JSON.stringify(obj.task), "SelfDevelopmentLocalProofPreviewInput.task"),
    readerPolicy: validateReaderPolicy(obj.readerPolicy)
  };
}

function denied(error: string): EvidenceContentResult {
  return { content: null, error };
}

function pathWithin(basePath: string, targetPath: string): boolean {
  const relativePath = relative(basePath, targetPath);
  return relativePath.length === 0 || (!relativePath.startsWith("..") && !isAbsolute(relativePath));
}

async function resolveInsideBase(baseDir: string, relativePath: string): Promise<string | null> {
  const baseAbsolute = resolve(process.cwd(), baseDir);
  const targetAbsolute = resolve(baseAbsolute, relativePath);
  if (!pathWithin(baseAbsolute, targetAbsolute)) return null;

  const [baseRealPath, targetRealPath] = await Promise.all([
    realpath(baseAbsolute),
    realpath(targetAbsolute)
  ]);
  return pathWithin(baseRealPath, targetRealPath) ? targetRealPath : null;
}

export function createSelfDevelopmentLocalProofPreviewReader(
  input: SelfDevelopmentLocalProofPreviewInput
): EvidenceContentReader {
  const allowedRelativePaths = new Set(input.readerPolicy.allowedRelativePaths);
  return async (pointer: EvidencePointer): Promise<EvidenceContentResult> => {
    if (!input.readerPolicy.allowFileRead) return denied("file_read_not_allowed");
    if (!pointer.present) return denied("missing");
    if (pointer.byteSize > input.readerPolicy.maxFileBytes) return denied("file_too_large");

    let normalizedPath: string;
    try {
      normalizedPath = normalizeSafeRelativePath(pointer.path, "EvidencePointer.path");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("parent traversal")) return denied("parent_traversal_rejected");
      if (message.includes("relative path")) return denied("absolute_path_rejected");
      return denied("unsafe_path_rejected");
    }

    if (!allowedRelativePaths.has(normalizedPath)) return denied("path_not_allowed");

    try {
      const resolvedPath = await resolveInsideBase(input.evidenceBaseDir, normalizedPath);
      if (!resolvedPath) return denied("path_outside_base");
      const stats = await stat(resolvedPath);
      if (!stats.isFile()) return denied("not_a_file");
      if (stats.size > input.readerPolicy.maxFileBytes) return denied("file_too_large");
      return { content: await readFile(resolvedPath, "utf8") };
    } catch {
      return denied("file_unreadable");
    }
  };
}

export function buildSelfDevelopmentLocalProofPreviewRuntime(
  input: SelfDevelopmentLocalProofPreviewInput
): SelfDevelopmentWorkflowCommandProofRuntime {
  return {
    reader: createSelfDevelopmentLocalProofPreviewReader(input),
    evaluateProof: evaluateCompiledRun,
    buildLedger: buildProofLedger
  };
}
