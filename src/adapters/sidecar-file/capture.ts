import { createHash } from "node:crypto";
import {
  accessSync, closeSync, constants, fstatSync, lstatSync, openSync, opendirSync, readlinkSync, type BigIntStats, type Dirent
} from "node:fs";
import { lstat, open, opendir, realpath } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { assertOrdinaryDirectoryPathContained, assertPhysicalPathContained, isWithinRoot } from "../../runtime/run-records/record-paths.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";
import type { EvidenceLimits, EvidencePointer } from "../../contracts/base/types.js";

export type CaptureObservation = {
  sources: Record<string, string>;
  paths: string[];
  limits: EvidenceLimits;
  directories?: ScannedDirectory[];
};

export type ScannedDirectory = { path: string; stamp: BigIntStats };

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

const LINUX_DESCRIPTOR_DIRECTORY = "/proc/self/fd";
const DIRECTORY_DENIED = "denied: collection directory is outside the workspace or is not an ordinary directory";
const DIRECTORY_STALE = "stale: collection directory changed during collection";

type Directory = { path: string; depth: number };
type WalkResult = { paths: string[] } | { failure: string };

function descriptorWalkAvailable(): boolean {
  if (process.platform !== "linux") return false;
  try {
    accessSync(LINUX_DESCRIPTOR_DIRECTORY, constants.R_OK | constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function sameDirectory(before: BigIntStats, after: BigIntStats): boolean {
  return after.isDirectory() && after.dev === before.dev && after.ino === before.ino
    && after.mtimeNs === before.mtimeNs && after.ctimeNs === before.ctimeNs;
}

function directoryRecheckFailure(error: unknown): string {
  const code = (error as NodeJS.ErrnoException).code;
  return code === "ENOENT" || code === "ENOTDIR" || code === "ELOOP" ? DIRECTORY_STALE : captureError(error);
}

/** Enumerate the admitted inode and recheck its lexical identity after the scan. */
function scanCanonicalDirectory(
  path: string, accept: (entry: Dirent) => string | undefined, directories?: ScannedDirectory[]
): string | undefined {
  let fd: number;
  try {
    fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    return code === "ELOOP" || code === "ENOTDIR" ? DIRECTORY_DENIED : captureError(error);
  }
  const descriptorPath = `${LINUX_DESCRIPTOR_DIRECTORY}/${fd}`;
  try {
    if (readlinkSync(descriptorPath) !== path) return DIRECTORY_DENIED;
    const before = fstatSync(fd, { bigint: true });
    const directory = opendirSync(descriptorPath);
    try {
      for (let entry = directory.readSync(); entry !== null; entry = directory.readSync()) {
        const failure = accept(entry);
        if (failure !== undefined) return failure;
      }
    } finally {
      directory.closeSync();
    }
    try {
      const after = lstatSync(path, { bigint: true });
      if (readlinkSync(descriptorPath) !== path || !sameDirectory(before, after)) return DIRECTORY_STALE;
      directories?.push({ path, stamp: after });
    } catch (error) {
      return directoryRecheckFailure(error);
    }
  } finally {
    closeSync(fd);
  }
}

async function scanDirectory(
  root: string, path: string, rejectLinks: boolean, accept: (entry: Dirent) => string | undefined,
  directories?: ScannedDirectory[]
): Promise<string | undefined> {
  try {
    if (rejectLinks && resolve(root) !== path) await assertOrdinaryDirectoryPathContained(root, path);
    else await assertPhysicalPathContained(root, path);
  } catch (error) {
    return typeof error === "object" && error !== null && "code" in error ? captureError(error) : DIRECTORY_DENIED;
  }
  const before = directories && await lstat(path, { bigint: true });
  if (before && !before.isDirectory()) return DIRECTORY_DENIED;
  const directory = await opendir(path);
  for await (const entry of directory) {
    const failure = accept(entry);
    if (failure !== undefined) return failure;
  }
  if (directories && before) {
    try {
      const after = await lstat(path, { bigint: true });
      if (!sameDirectory(before, after)) return DIRECTORY_STALE;
      directories.push({ path, stamp: after });
    } catch (error) {
      return directoryRecheckFailure(error);
    }
  }
}

/** Detect directory changes observable between enumeration and index publication. */
export async function recheckCapturedDirectories(root: string, directories: readonly ScannedDirectory[]): Promise<string | undefined> {
  const prefix = directories[0]?.path;
  if (prefix === undefined) return undefined;
  try {
    // The prefix's ancestors are outside the scan. Recheck them once before probing its descendants.
    if (process.platform === "linux") {
      if (await realpath(prefix) !== prefix) return DIRECTORY_STALE;
      for (const { path, stamp } of directories) {
        if (!sameDirectory(stamp, lstatSync(path, { bigint: true }))) return DIRECTORY_STALE;
      }
    } else {
      if (prefix !== root) await assertOrdinaryDirectoryPathContained(root, prefix);
      for (const { path, stamp } of directories) {
        if (!sameDirectory(stamp, await lstat(path, { bigint: true }))) return DIRECTORY_STALE;
      }
    }
  } catch (error) {
    return error instanceof Error && !("code" in error) ? DIRECTORY_STALE : directoryRecheckFailure(error);
  }
}

type DirectoryWalk = {
  next(): Directory | undefined;
  accept(current: Directory, entry: Dirent): string | undefined;
  checkPath(path: string): string | undefined;
  result(): WalkResult;
  relativePath(path: string): string;
};

function directoryWalk(
  prefix: string, root: string, matcher: RegExp, maxPaths: number, rejectLinks: boolean, limits?: TraversalLimits,
  excludes?: readonly RegExp[]
): DirectoryWalk {
  const paths: string[] = [];
  const pending: Directory[] = [{ path: prefix, depth: 0 }];
  let visited = 0;
  let regularFiles = 0;
  const checkPath = (path: string) => limits !== undefined && Buffer.byteLength(path) > limits.maxPathBytes
    ? `oversized: collection path exceeds the ${limits.maxPathBytes} byte ceiling` : undefined;
  return {
    next: () => pending.pop(),
    checkPath,
    relativePath: path => toPosix(relative(root, path)),
    accept(current, entry) {
      if (limits !== undefined && ++visited > limits.maxEntries) {
        return `oversized: collection exceeds the ${limits.maxEntries} directory-entry ceiling`;
      }
      if (entry.isSymbolicLink()) return rejectLinks ? "denied: module traversal contains a symbolic link" : undefined;
      const path = current.path === "" ? entry.name : `${current.path}/${entry.name}`;
      const failure = checkPath(path);
      if (failure !== undefined) return failure;
      if (entry.isDirectory()) {
        if (IGNORED_DIRECTORIES.has(entry.name)) return undefined;
        const depth = current.depth + 1;
        if (limits !== undefined && depth > limits.maxDepth) {
          return `oversized: collection exceeds the ${limits.maxDepth} directory-depth ceiling`;
        }
        if (limits !== undefined && pending.length >= limits.maxPendingDirectories) {
          return `oversized: collection exceeds the ${limits.maxPendingDirectories} pending-directory ceiling`;
        }
        pending.push({ path: join(root, path), depth });
      } else if (entry.isFile()) {
        const matches = matcher.test(path) && !(excludes?.some(re => re.test(path)) ?? false);
        // Unconfigured callers count every file under the literal prefix.
        if ((limits === undefined || matches) && ++regularFiles > maxPaths) {
          return `oversized: file-set exceeds the ${maxPaths} path ceiling; narrow the pattern`;
        }
        if (matches) paths.push(path);
      }
    },
    result: () => ({ paths: paths.sort(compareUnicodeCodeUnits) })
  };
}

async function walkFiles(
  walk: DirectoryWalk, root: string, rejectLinks: boolean, descriptorWalk: boolean, directories?: ScannedDirectory[]
): Promise<WalkResult> {
  try {
    for (let current = walk.next(); current; current = walk.next()) {
      const relative = { path: walk.relativePath(current.path), depth: current.depth };
      const pathFailure = walk.checkPath(relative.path);
      if (pathFailure !== undefined) return { failure: pathFailure };
      const accept = (entry: Dirent) => walk.accept(relative, entry);
      const failure = descriptorWalk ? scanCanonicalDirectory(current.path, accept, directories)
        : await scanDirectory(root, current.path, rejectLinks, accept, directories);
      if (failure !== undefined) return { failure };
    }
    return walk.result();
  } catch (error) {
    return { failure: captureError(error) };
  }
}

/** One physically contained traversal shared by every collection source. */
export async function capturePaths(
  root: string,
  pattern: string,
  maxPaths: number,
  observation: CaptureObservation,
  rejectLinks = false,
  limits?: TraversalLimits,
  rootKind?: "canonical",
  exclude?: readonly string[]
): Promise<{ paths: string[] } | { failure: string }> {
  observation.limits.maxPaths = maxPaths;
  if (limits !== undefined) {
    observation.limits.maxDirectoryEntries = limits.maxEntries;
    observation.limits.maxPendingDirectories = limits.maxPendingDirectories;
    observation.limits.maxDirectoryDepth = limits.maxDepth;
    observation.limits.maxPathBytes = limits.maxPathBytes;
  }
  const prefix = resolve(root, literalPrefix(pattern));
  if (!isWithinRoot(root, prefix)) return { failure: DIRECTORY_DENIED };
  const descriptorWalk = rejectLinks && rootKind === "canonical" && descriptorWalkAvailable();
  const excludes = exclude?.map(globPatternToRegExp);
  const walk = directoryWalk(prefix, root, globPatternToRegExp(pattern), maxPaths, rejectLinks, limits, excludes);
  const result = await walkFiles(walk, root, rejectLinks, descriptorWalk, observation.directories);
  if ("paths" in result) observation.paths = result.paths;
  return result;
}
