import { createHash } from "node:crypto";
import { lstat, readFile, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import { validateRepairResult, type RepairResult } from "../../../contracts/v2/agent-protocol/index.js";
import { matchesAnyPath, normalizeRelPath } from "../../../runtime/checkpoint/path-safety.js";
import type { PathPolicy } from "../../../runtime/checkpoint/workspace-observation.js";

export const MAX_REPAIR_RESULT_FILE_BYTES = 256 * 1024;

export type ReadRepairResultFileResult =
  | { status: "ok"; result: RepairResult; sourceFileHash: string; sourcePath: string }
  | { status: "failed"; reason: string; message: string };

export async function readRepairResultFile(input: {
  workspaceRoot: string;
  relativePath: string;
  pathPolicy?: PathPolicy;
}): Promise<ReadRepairResultFileResult> {
  if (!input.relativePath || isAbsolute(input.relativePath) || input.relativePath.replaceAll("\\", "/").split("/").includes("..")) {
    return { status: "failed", reason: "repair_result_file_unsafe", message: "repair result file path must be a safe relative path" };
  }
  const workspaceRoot = resolve(input.workspaceRoot);
  const candidate = resolve(workspaceRoot, input.relativePath);
  if (relative(workspaceRoot, candidate).startsWith("..")) {
    return { status: "failed", reason: "repair_result_file_unsafe", message: "repair result file path escapes the workspace" };
  }
  const normalizedPath = normalizeRelPath(relative(workspaceRoot, candidate));
  if (
    input.pathPolicy !== undefined &&
    ((input.pathPolicy.allowedPathPatterns.length > 0 && !matchesAnyPath(normalizedPath, input.pathPolicy.allowedPathPatterns)) ||
      matchesAnyPath(normalizedPath, input.pathPolicy.forbiddenPathPatterns))
  ) {
    return { status: "failed", reason: "repair_result_file_policy_denied", message: "repair result file is outside the workspace path policy" };
  }
  let rootPhysical: string;
  let sourcePhysical: string;
  let stat;
  try {
    rootPhysical = await realpath(workspaceRoot);
    stat = await lstat(candidate);
    if (!stat.isFile() || stat.isSymbolicLink()) {
      return { status: "failed", reason: "repair_result_file_invalid", message: "repair result file must be a regular non-symlink file" };
    }
    if (stat.size > MAX_REPAIR_RESULT_FILE_BYTES) {
      return { status: "failed", reason: "repair_result_file_oversized", message: "repair result file exceeds the byte limit" };
    }
    sourcePhysical = await realpath(candidate);
  } catch {
    return { status: "failed", reason: "repair_result_file_missing", message: "repair result file is missing or unreadable" };
  }
  if (relative(rootPhysical, sourcePhysical).startsWith("..")) {
    return { status: "failed", reason: "repair_result_file_escape", message: "repair result file escapes physical workspace containment" };
  }
  let bytes: Buffer;
  try {
    bytes = await readFile(sourcePhysical);
  } catch {
    return { status: "failed", reason: "repair_result_file_missing", message: "repair result file is unreadable" };
  }
  if (bytes.byteLength > MAX_REPAIR_RESULT_FILE_BYTES) {
    return { status: "failed", reason: "repair_result_file_oversized", message: "repair result file exceeds the byte limit" };
  }
  try {
    return {
      status: "ok",
      result: validateRepairResult(JSON.parse(bytes.toString("utf8"))),
      sourceFileHash: createHash("sha256").update(bytes).digest("hex"),
      sourcePath: sourcePhysical
    };
  } catch (error) {
    return { status: "failed", reason: "repair_result_file_invalid", message: error instanceof Error ? error.message : String(error) };
  }
}
