import { createHash } from "node:crypto";
import type { Stats } from "node:fs";
import { lstat, open, realpath, type FileHandle } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { matchesAnyPath, normalizeRelPath } from "../../../runtime/checkpoint/path-safety.js";
import type { PathPolicy } from "../../../runtime/checkpoint/workspace-observation.js";

export type StructuredInputFailureCategory =
  | "unsafe_path"
  | "policy_denied"
  | "missing"
  | "invalid_file"
  | "oversized"
  | "physical_escape"
  | "replaced"
  | "read_failed"
  | "cleanup_failed";

export type ReadBoundedStructuredInputFileResult =
  | { status: "ok"; bytes: Buffer; sourceFileHash: string }
  | { status: "failed"; category: StructuredInputFailureCategory };

function escapesRoot(root: string, candidate: string): boolean {
  const child = relative(root, candidate);
  return child === ".." || child.startsWith(`..${sep}`) || isAbsolute(child);
}

function sameFileIdentity(left: Stats, right: Stats): boolean {
  return left.dev === right.dev
    && left.ino === right.ino
    && left.size === right.size
    && left.mtimeMs === right.mtimeMs
    && left.ctimeMs === right.ctimeMs;
}

async function closeHandle(handle: FileHandle): Promise<boolean> {
  try {
    await handle.close();
    return true;
  } catch {
    return false;
  }
}

export async function readBoundedStructuredInputFile(input: {
  workspaceRoot: string;
  relativePath: string;
  maximumBytes: number;
  pathPolicy?: PathPolicy;
}): Promise<ReadBoundedStructuredInputFileResult> {
  if (
    !input.relativePath
    || isAbsolute(input.relativePath)
    || input.relativePath.replaceAll("\\", "/").split("/").includes("..")
  ) {
    return { status: "failed", category: "unsafe_path" };
  }

  const workspaceRoot = resolve(input.workspaceRoot);
  const candidate = resolve(workspaceRoot, input.relativePath);
  if (escapesRoot(workspaceRoot, candidate)) return { status: "failed", category: "unsafe_path" };

  const normalizedPath = normalizeRelPath(relative(workspaceRoot, candidate));
  if (
    input.pathPolicy !== undefined
    && ((input.pathPolicy.allowedPathPatterns.length > 0
      && !matchesAnyPath(normalizedPath, input.pathPolicy.allowedPathPatterns))
      || matchesAnyPath(normalizedPath, input.pathPolicy.forbiddenPathPatterns))
  ) {
    return { status: "failed", category: "policy_denied" };
  }

  let rootPhysical: string;
  let sourcePhysical: string;
  let sourceStat: Stats;
  try {
    rootPhysical = await realpath(workspaceRoot);
    sourceStat = await lstat(candidate);
    if (!sourceStat.isFile() || sourceStat.isSymbolicLink()) {
      return { status: "failed", category: "invalid_file" };
    }
    if (sourceStat.size > input.maximumBytes) return { status: "failed", category: "oversized" };
    sourcePhysical = await realpath(candidate);
  } catch {
    return { status: "failed", category: "missing" };
  }
  if (escapesRoot(rootPhysical, sourcePhysical)) return { status: "failed", category: "physical_escape" };

  let handle: FileHandle;
  try {
    handle = await open(sourcePhysical, "r");
  } catch {
    return { status: "failed", category: "read_failed" };
  }

  let result: ReadBoundedStructuredInputFileResult;
  let openedStat: Stats;
  try {
    openedStat = await handle.stat();
  } catch {
    result = { status: "failed", category: "read_failed" };
    if (!await closeHandle(handle)) return { status: "failed", category: "cleanup_failed" };
    return result;
  }

  if (!openedStat.isFile() || !sameFileIdentity(sourceStat, openedStat)) {
    result = { status: "failed", category: "replaced" };
  } else {
    const bytes = Buffer.alloc(sourceStat.size);
    try {
      const read = await handle.read(bytes, 0, bytes.byteLength, 0);
      result = read.bytesRead === bytes.byteLength
        ? { status: "ok", bytes, sourceFileHash: createHash("sha256").update(bytes).digest("hex") }
        : { status: "failed", category: "replaced" };
    } catch {
      result = { status: "failed", category: "read_failed" };
    }

    if (result.status === "ok") {
      try {
        const readStat = await handle.stat();
        const finalStat = await lstat(candidate);
        const finalPhysical = await realpath(candidate);
        if (
          finalStat.isSymbolicLink()
          || !finalStat.isFile()
          || !sameFileIdentity(sourceStat, finalStat)
          || !sameFileIdentity(openedStat, readStat)
          || finalPhysical !== sourcePhysical
        ) {
          result = { status: "failed", category: "replaced" };
        }
      } catch {
        result = { status: "failed", category: "replaced" };
      }
    }
  }

  if (!await closeHandle(handle)) return { status: "failed", category: "cleanup_failed" };
  return result;
}
