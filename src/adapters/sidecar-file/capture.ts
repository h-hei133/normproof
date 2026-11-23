import {
  closeSync, constants, fstatSync, lstatSync, openSync, opendirSync, readlinkSync, statSync, type BigIntStats, type Dirent
} from "node:fs";
import { lstat, opendir, realpath } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { assertOrdinaryDirectoryPathContained, assertPhysicalPathContained, isWithinRoot } from "../../runtime/run-records/record-paths.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";
import type { EvidencePointer } from "../../contracts/base/types.js";
import {
  captureError, descriptorWalkAvailable, LINUX_DESCRIPTOR_DIRECTORY, recordCapturedPaths,
  type CaptureObservation, type ScannedDirectory
} from "./capture-file.js";

export { byteHash, captureError, captureFile, moduleFileCapture, type CaptureObservation, type ScannedDirectory } from "./capture-file.js";

export function failedPointer(id: string, path: string, error: string): EvidencePointer {
  return { id, path, present: false, byteSize: 0, contentLoaded: false, error };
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

const DIRECTORY_DENIED = "denied: collection directory is outside the workspace or is not an ordinary directory";
const DIRECTORY_STALE = "stale: collection directory changed during collection";

type Directory = { path: string; depth: number };
type WalkResult = { paths: string[] } | { failure: string };
type Exclusion = { matcher: RegExp; subtree: boolean };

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
  excludes?: readonly Exclusion[]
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
      const path = current.path === "" ? entry.name : `${current.path}/${entry.name}`;
      const failure = checkPath(path);
      if (failure !== undefined) return failure;
      if (entry.isSymbolicLink()) {
        if (!rejectLinks) return undefined;
        try {
          if (statSync(join(root, current.path, entry.name)).isDirectory() || matcher.test(path)) {
            return "denied: module traversal contains a symbolic link";
          }
          return undefined;
        } catch {
          return "denied: module traversal contains a symbolic link";
        }
      }
      if (entry.isDirectory()) {
        if (IGNORED_DIRECTORIES.has(entry.name) || excludes?.some(exclude => exclude.subtree && exclude.matcher.test(path))) return undefined;
        const depth = current.depth + 1;
        if (limits !== undefined && depth > limits.maxDepth) {
          return `oversized: collection exceeds the ${limits.maxDepth} directory-depth ceiling`;
        }
        if (limits !== undefined && pending.length >= limits.maxPendingDirectories) {
          return `oversized: collection exceeds the ${limits.maxPendingDirectories} pending-directory ceiling`;
        }
        pending.push({ path: join(root, path), depth });
      } else if (entry.isFile()) {
        const matches = matcher.test(path) && !(excludes?.some(exclude => exclude.matcher.test(path)) ?? false);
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
  rootKind?: "canonical" | "if-canonical",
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
  const excludes = exclude?.map(glob => ({ matcher: globPatternToRegExp(glob), subtree: glob.endsWith("/**") }));
  const relativePrefix = toPosix(relative(root, prefix));
  const walk = directoryWalk(prefix, root, globPatternToRegExp(pattern), maxPaths, rejectLinks, limits, excludes);
  if (relativePrefix && excludes?.some(exclusion => exclusion.subtree && exclusion.matcher.test(relativePrefix))) {
    const pathFailure = walk.checkPath(relativePrefix);
    if (pathFailure !== undefined) return { failure: pathFailure };
    try {
      await assertOrdinaryDirectoryPathContained(root, prefix);
      const stamp = await lstat(prefix, { bigint: true });
      if (!stamp.isDirectory()) return { failure: DIRECTORY_DENIED };
      observation.directories?.push({ path: prefix, stamp });
    } catch (error) {
      return typeof error === "object" && error !== null && "code" in error
        ? { failure: captureError(error) } : { failure: DIRECTORY_DENIED };
    }
    return { paths: [] };
  }
  const descriptorWalk = rejectLinks && rootKind !== undefined && descriptorWalkAvailable() &&
    (rootKind === "canonical" || await realpath(root).then(path => path === root, () => false));
  const result = await walkFiles(walk, root, rejectLinks, descriptorWalk, observation.directories);
  if ("paths" in result) {
    recordCapturedPaths(observation, result.paths);
  }
  return result;
}
