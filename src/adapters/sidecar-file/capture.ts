import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { open, opendir } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { assertOrdinaryDirectoryPathContained, assertPhysicalPathContained } from "../../runtime/run-records/record-paths.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";
import type { EvidenceLimits, EvidencePointer } from "../../contracts/base/types.js";

export type CaptureObservation = {
  sources: Record<string, string>;
  paths: string[];
  limits: EvidenceLimits;
};

export function failedPointer(id: string, path: string, error: string): EvidencePointer {
  return { id, path, present: false, byteSize: 0, contentLoaded: false, error };
}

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

export type TraversalLimits = Readonly<{
  maxEntries: number;
  maxPendingDirectories: number;
  maxDepth: number;
  maxPathBytes: number;
}>;

const IGNORED_DIRECTORIES = new Set([
  ".git", ".hg", ".svn", "node_modules", "dist", "build", "out", "target",
  "coverage", ".next", ".nuxt", ".venv", "venv", "__pycache__", ".normproof",
  ".idea", ".vscode", ".cache", "vendor"
]);

/** Only admitted matches are retained. Successful scans are sorted once, after all handles close. */
async function walkFiles(
  root: string,
  relativeTo: string,
  matcher: RegExp,
  maxPaths: number,
  rejectLinks: boolean,
  limits: TraversalLimits | undefined
): Promise<{ paths: string[] } | { failure: string }> {
  const found: string[] = [];
  const pending = [{ path: root, depth: 0 }];
  let visited = 0;
  let regularFiles = 0;
  while (pending.length > 0) {
    const current = pending.pop()!;
    const relativePath = toPosix(relative(relativeTo, current.path));
    if (limits !== undefined && Buffer.byteLength(relativePath) > limits.maxPathBytes) {
      return { failure: `oversized: collection path exceeds the ${limits.maxPathBytes} byte ceiling` };
    }
    try {
      if (rejectLinks && relativePath !== "") {
        await assertOrdinaryDirectoryPathContained(relativeTo, current.path);
      } else {
        await assertPhysicalPathContained(relativeTo, current.path);
      }
    } catch (error) {
      return { failure: typeof error === "object" && error !== null && "code" in error
        ? captureError(error) : "denied: collection directory is outside the workspace or is not an ordinary directory" };
    }
    try {
      const directory = await opendir(current.path);
      for await (const entry of directory) {
        if (limits !== undefined && ++visited > limits.maxEntries) {
          return { failure: `oversized: collection exceeds the ${limits.maxEntries} directory-entry ceiling` };
        }
        if (entry.isSymbolicLink()) {
          if (rejectLinks) return { failure: "denied: module traversal contains a symbolic link" };
          continue;
        }
        const path = relativePath === "" ? entry.name : `${relativePath}/${entry.name}`;
        if (limits !== undefined && Buffer.byteLength(path) > limits.maxPathBytes) {
          return { failure: `oversized: collection path exceeds the ${limits.maxPathBytes} byte ceiling` };
        }
        if (entry.isDirectory()) {
          if (IGNORED_DIRECTORIES.has(entry.name)) continue;
          const depth = current.depth + 1;
          if (limits !== undefined && depth > limits.maxDepth) {
            return { failure: `oversized: collection exceeds the ${limits.maxDepth} directory-depth ceiling` };
          }
          if (limits !== undefined && pending.length >= limits.maxPendingDirectories) {
            return { failure: `oversized: collection exceeds the ${limits.maxPendingDirectories} pending-directory ceiling` };
          }
          pending.push({ path: join(current.path, entry.name), depth });
          continue;
        }
        if (!entry.isFile()) continue;
        const matches = matcher.test(path);
        // Unconfigured callers retain the original cap on all regular files under the literal prefix.
        if (limits === undefined || matches) {
          if (++regularFiles > maxPaths) {
            return { failure: `oversized: file-set exceeds the ${maxPaths} path ceiling; narrow the pattern` };
          }
        }
        if (matches) found.push(path);
      }
    } catch (error) {
      return { failure: captureError(error) };
    }
  }
  return { paths: found.sort(compareUnicodeCodeUnits) };
}

/** One physically contained traversal shared by every collection source. */
export async function capturePaths(
  root: string,
  pattern: string,
  maxPaths: number,
  observation: CaptureObservation,
  rejectLinks = false,
  limits?: TraversalLimits
): Promise<{ paths: string[] } | { failure: string }> {
  observation.limits.maxPaths = maxPaths;
  if (limits !== undefined) {
    observation.limits.maxDirectoryEntries = limits.maxEntries;
    observation.limits.maxPendingDirectories = limits.maxPendingDirectories;
    observation.limits.maxDirectoryDepth = limits.maxDepth;
    observation.limits.maxPathBytes = limits.maxPathBytes;
  }
  const result = await walkFiles(
    resolve(root, literalPrefix(pattern)), root, globPatternToRegExp(pattern), maxPaths, rejectLinks, limits
  );
  if ("paths" in result) observation.paths = result.paths;
  return result;
}
