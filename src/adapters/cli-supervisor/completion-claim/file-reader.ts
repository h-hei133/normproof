import { createHash } from "node:crypto";
import { lstat, open, realpath } from "node:fs/promises";
import { isAbsolute, relative, resolve } from "node:path";
import {
  validateCompletionClaim,
  type CompletionClaim
} from "../../../contracts/v2/agent-protocol/index.js";
import { matchesAnyPath, normalizeRelPath } from "../../../runtime/checkpoint/path-safety.js";
import type { PathPolicy } from "../../../runtime/checkpoint/workspace-observation.js";

export const MAX_COMPLETION_CLAIM_FILE_BYTES = 256 * 1024;

export type ReadCompletionClaimFileResult =
  | { status: "ok"; claim: CompletionClaim; sourceFileHash: string }
  | { status: "failed"; reason: string; message: string };

export async function readCompletionClaimFile(input: {
  workspaceRoot: string;
  relativePath: string;
  pathPolicy?: PathPolicy;
}): Promise<ReadCompletionClaimFileResult> {
  if (
    !input.relativePath ||
    isAbsolute(input.relativePath) ||
    input.relativePath.replaceAll("\\", "/").split("/").includes("..")
  ) {
    return {
      status: "failed",
      reason: "completion_claim_file_unsafe",
      message: "completion claim file path must be a safe relative path"
    };
  }
  const workspaceRoot = resolve(input.workspaceRoot);
  const candidate = resolve(workspaceRoot, input.relativePath);
  if (relative(workspaceRoot, candidate).startsWith("..")) {
    return {
      status: "failed",
      reason: "completion_claim_file_unsafe",
      message: "completion claim file path escapes the workspace"
    };
  }
  const normalizedPath = normalizeRelPath(relative(workspaceRoot, candidate));
  if (
    input.pathPolicy !== undefined &&
    ((input.pathPolicy.allowedPathPatterns.length > 0 &&
      !matchesAnyPath(normalizedPath, input.pathPolicy.allowedPathPatterns)) ||
      matchesAnyPath(normalizedPath, input.pathPolicy.forbiddenPathPatterns))
  ) {
    return {
      status: "failed",
      reason: "completion_claim_file_policy_denied",
      message: "completion claim file is outside the workspace path policy"
    };
  }
  let rootPhysical: string;
  let sourcePhysical: string;
  let sourceStat;
  try {
    rootPhysical = await realpath(workspaceRoot);
    sourceStat = await lstat(candidate);
    if (!sourceStat.isFile() || sourceStat.isSymbolicLink()) {
      return {
        status: "failed",
        reason: "completion_claim_file_invalid",
        message: "completion claim file must be a regular non-symlink file"
      };
    }
    if (sourceStat.size > MAX_COMPLETION_CLAIM_FILE_BYTES) {
      return {
        status: "failed",
        reason: "completion_claim_file_oversized",
        message: "completion claim file exceeds the byte limit"
      };
    }
    sourcePhysical = await realpath(candidate);
  } catch {
    return {
      status: "failed",
      reason: "completion_claim_file_missing",
      message: "completion claim file is missing or unreadable"
    };
  }
  if (relative(rootPhysical, sourcePhysical).startsWith("..")) {
    return {
      status: "failed",
      reason: "completion_claim_file_escape",
      message: "completion claim file escapes physical workspace containment"
    };
  }
  let bytes: Buffer;
  let handle;
  try {
    handle = await open(sourcePhysical, "r");
    const openedStat = await handle.stat();
    if (
      !openedStat.isFile() ||
      openedStat.dev !== sourceStat.dev ||
      openedStat.ino !== sourceStat.ino ||
      openedStat.size !== sourceStat.size ||
      openedStat.mtimeMs !== sourceStat.mtimeMs ||
      openedStat.ctimeMs !== sourceStat.ctimeMs
    ) {
      return {
        status: "failed",
        reason: "completion_claim_file_replaced",
        message: "completion claim file changed before reading"
      };
    }
    bytes = await handle.readFile();
    const readStat = await handle.stat();
    const finalStat = await lstat(candidate);
    const finalPhysical = await realpath(candidate);
    if (
      finalStat.isSymbolicLink() ||
      !finalStat.isFile() ||
      finalStat.dev !== sourceStat.dev ||
      finalStat.ino !== sourceStat.ino ||
      finalStat.size !== sourceStat.size ||
      finalStat.mtimeMs !== sourceStat.mtimeMs ||
      finalStat.ctimeMs !== sourceStat.ctimeMs ||
      readStat.size !== openedStat.size ||
      readStat.mtimeMs !== openedStat.mtimeMs ||
      readStat.ctimeMs !== openedStat.ctimeMs ||
      finalPhysical !== sourcePhysical
    ) {
      return {
        status: "failed",
        reason: "completion_claim_file_replaced",
        message: "completion claim file changed while reading"
      };
    }
  } catch {
    return {
      status: "failed",
      reason: "completion_claim_file_missing",
      message: "completion claim file is unreadable"
    };
  } finally {
    await handle?.close();
  }
  if (bytes.byteLength > MAX_COMPLETION_CLAIM_FILE_BYTES) {
    return {
      status: "failed",
      reason: "completion_claim_file_oversized",
      message: "completion claim file exceeds the byte limit"
    };
  }
  try {
    return {
      status: "ok",
      claim: validateCompletionClaim(JSON.parse(bytes.toString("utf8"))),
      sourceFileHash: createHash("sha256").update(bytes).digest("hex")
    };
  } catch {
    return {
      status: "failed",
      reason: "completion_claim_file_invalid",
      message: "completion claim file does not contain a valid CompletionClaim"
    };
  }
}
