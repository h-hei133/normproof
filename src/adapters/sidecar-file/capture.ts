import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { open, readdir } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { assertPhysicalPathContained } from "../../runtime/run-records/record-paths.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";
import type { EvidenceLimits } from "../../contracts/base/types.js";

export type CaptureObservation = {
  sources: Record<string, string>;
  paths: string[];
  limits: EvidenceLimits;
};

export function byteHash(bytes: string | Uint8Array): string {
  return `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
}

/** Report-safe causes; never expose OS messages, absolute paths or file bodies. */
export function captureError(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  if (code === "ENOENT") return "missing: evidence path does not exist";
  if (code === "EACCES" || code === "EPERM") return "unreadable: evidence path cannot be read";
  if (code === "ENOTDIR" || code === "EIO" || code === "ELOOP") return "unreadable: evidence path cannot be read";
  return "invalid: evidence acquisition could not be classified";
}

/** A bounded acquisition hashes exactly the bytes returned; consumers reuse them. */
export async function captureFile(
  root: string,
  path: string,
  maxBytes: number,
  observation: CaptureObservation
): Promise<{ bytes: Buffer; hash: string } | { failure: string; byteSize?: number }> {
  const absolute = resolve(root, path);
  if (!observation.paths.includes(path)) observation.paths.push(path);
  try {
    await assertPhysicalPathContained(root, absolute);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error) return { failure: captureError(error) };
    return { failure: "denied: evidence path resolves outside the workspace" };
  }
  observation.limits.maxFileBytes = maxBytes;
  try {
    const handle = await open(absolute, constants.O_RDONLY | constants.O_NONBLOCK);
    try {
      const info = await handle.stat();
      if (!info.isFile()) return { failure: "denied: evidence path is not a regular file" };
      if (info.size > maxBytes) return { failure: `oversized: ${path} exceeds the ${maxBytes} byte ceiling`, byteSize: info.size };
      const buffer = Buffer.alloc(Math.min(info.size + 1, maxBytes + 1));
      let offset = 0;
      while (offset < buffer.length) {
        const { bytesRead } = await handle.read(buffer, offset, buffer.length - offset, null);
        if (bytesRead === 0) break;
        offset += bytesRead;
      }
      const after = await handle.stat();
      if (offset > maxBytes) return { failure: `oversized: ${path} exceeds the ${maxBytes} byte ceiling`, byteSize: offset };
      if (offset !== info.size || after.size !== info.size || after.mtimeMs !== info.mtimeMs || after.ctimeMs !== info.ctimeMs) {
        return { failure: "invalid: evidence changed during acquisition" };
      }
      const bytes = buffer.subarray(0, offset);
      const hash = byteHash(bytes);
      observation.sources[path] = hash;
      return { bytes, hash };
    } finally {
      await handle.close();
    }
  } catch (error) {
    return { failure: captureError(error) };
  }
}

function toPosix(path: string): string {
  return sep === "/" ? path : path.split(sep).join("/");
}

function literalPrefix(pattern: string): string {
  const segments = pattern.split("/");
  const literal: string[] = [];
  for (const segment of segments) {
    if (segment.includes("*") || segment.includes("?")) break;
    literal.push(segment);
  }
  // The final literal segment may be the filename itself, which is not a directory to walk.
  if (literal.length === segments.length) literal.pop();
  return literal.join("/");
}

type WalkResult = {
  paths: string[];
  /** True when the walk stopped at the cap, so `paths` is incomplete and must not be judged. */
  truncated: boolean;
  failure?: string;
};

/**
 * Lists regular files under `root`, relative to `relativeTo`.
 *
 * Symbolic links are neither followed nor reported, so a link cannot widen collection beyond the
 * workspace. Hitting the cap is reported rather than silently truncating the result.
 */
const IGNORED_DIRECTORIES = new Set([
  ".git", ".hg", ".svn", "node_modules", "dist", "build", "out", "target",
  "coverage", ".next", ".nuxt", ".venv", "venv", "__pycache__", ".normproof",
  ".idea", ".vscode", ".cache", "vendor"
]);

async function walkFiles(root: string, relativeTo: string, maxPaths: number, rejectLinks = false): Promise<WalkResult> {
  const found: string[] = [];
  const pending: string[] = [root];
  while (pending.length > 0) {
    const current = pending.pop() as string;
    try {
      await assertPhysicalPathContained(relativeTo, current);
    } catch (error) {
      return { paths: found, truncated: false, failure: typeof error === "object" && error !== null && "code" in error
        ? captureError(error) : "denied: collection directory resolves outside the workspace" };
    }
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch (error) {
      return { paths: found, truncated: false, failure: captureError(error) };
    }
    for (const entry of entries.sort((a, b) => compareUnicodeCodeUnits(a.name, b.name))) {
      if (entry.isSymbolicLink()) {
        if (rejectLinks) return { paths: found, truncated: false, failure: "denied: module traversal contains a symbolic link" };
        continue;
      }
      const absolutePath = join(current, entry.name);
      if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.has(entry.name)) pending.push(absolutePath);
        continue;
      }
      if (!entry.isFile()) continue;
      if (found.length >= maxPaths) return { paths: found, truncated: true };
      found.push(toPosix(relative(relativeTo, absolutePath)));
    }
  }
  return { paths: found.sort(compareUnicodeCodeUnits), truncated: false };
}

/** One bounded, physically contained traversal shared by every collection source. */
export async function capturePaths(root: string, pattern: string, maxPaths: number, observation: CaptureObservation, rejectLinks = false): Promise<{ paths: string[] } | { failure: string }> {
  observation.limits.maxPaths = maxPaths;
  const result = await walkFiles(resolve(root, literalPrefix(pattern)), root, maxPaths, rejectLinks);
  if (result.failure) return { failure: result.failure };
  if (result.truncated) return { failure: `oversized: file-set exceeds the ${maxPaths} path ceiling; narrow the pattern` };
  const matcher = globPatternToRegExp(pattern);
  const paths = result.paths.filter(path => matcher.test(path));
  observation.paths = paths;
  return { paths };
}
