import { createHash } from "node:crypto";
import { accessSync, closeSync, constants, fstatSync, openSync, readlinkSync, readSync, type BigIntStats, type Stats } from "node:fs";
import { open, realpath } from "node:fs/promises";
import { resolve } from "node:path";
import type { EvidenceLimits } from "../../contracts/base/types.js";
import { assertPhysicalPathContained, isWithinRoot } from "../../runtime/run-records/record-paths.js";

export type CaptureObservation = {
  sources: Record<string, string>;
  paths: string[];
  limits: EvidenceLimits;
  directories?: ScannedDirectory[];
};

export type ScannedDirectory = { path: string; stamp: BigIntStats };
type CapturedFile = { bytes: Buffer; hash: string } | { failure: string; byteSize?: number };

const capturedPathSets = new WeakMap<string[], Set<string>>();

function recordCapturePath(paths: string[], path: string): void {
  const captured = capturedPathSets.get(paths);
  if (captured === undefined) {
    if (!paths.includes(path)) paths.push(path);
    return;
  }
  if (captured.has(path)) return;
  paths.push(path);
  captured.add(path);
}

export function recordCapturedPaths(observation: CaptureObservation, paths: string[]): void {
  observation.paths = paths;
  capturedPathSets.set(paths, new Set(paths));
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
): Promise<CapturedFile> {
  const absolute = resolve(root, path);
  recordCapturePath(observation.paths, path);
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
      return finishCapture(path, maxBytes, observation, buffer, offset, info, after);
    } finally {
      await handle.close();
    }
  } catch (error) {
    return { failure: captureError(error) };
  }
}

function finishCapture(path: string, maxBytes: number, observation: CaptureObservation,
  buffer: Buffer, offset: number, before: Stats, after: Stats): CapturedFile {
  if (offset > maxBytes) return { failure: `oversized: ${path} exceeds the ${maxBytes} byte ceiling`, byteSize: offset };
  if (offset !== before.size || after.size !== before.size || after.mtimeMs !== before.mtimeMs || after.ctimeMs !== before.ctimeMs) {
    return { failure: "invalid: evidence changed during acquisition" };
  }
  const bytes = buffer.subarray(0, offset);
  const hash = byteHash(bytes);
  observation.sources[path] = hash;
  return { bytes, hash };
}

export const LINUX_DESCRIPTOR_DIRECTORY = "/proc/self/fd";

export function descriptorWalkAvailable(): boolean {
  if (process.platform !== "linux") return false;
  try {
    accessSync(LINUX_DESCRIPTOR_DIRECTORY, constants.R_OK | constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

/** Use the admitted Linux inode for ordinary module files. The general reader owns other layouts. */
export async function moduleFileCapture(root: string) {
  const canonical = descriptorWalkAvailable() && await realpath(root).then(path => path === root, () => false);
  return (path: string, maxBytes: number, observation: CaptureObservation): CapturedFile | Promise<CapturedFile> => {
    if (canonical) {
      const absolute = resolve(root, path);
      if (isWithinRoot(root, absolute)) {
        const captured = captureOrdinaryFile(absolute, path, maxBytes, observation);
        if (captured !== undefined) return captured;
      }
    }
    return captureFile(root, path, maxBytes, observation);
  };
}

function captureOrdinaryFile(absolute: string, path: string, maxBytes: number, observation: CaptureObservation): CapturedFile | undefined {
  let fd: number;
  try { fd = openSync(absolute, constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW); }
  catch { return undefined; }
  const descriptorPath = `${LINUX_DESCRIPTOR_DIRECTORY}/${fd}`;
  try {
    if (readlinkSync(descriptorPath) !== absolute) return undefined;
    recordCapturePath(observation.paths, path);
    observation.limits.maxFileBytes = maxBytes;
    const before = fstatSync(fd);
    if (!before.isFile()) return { failure: "denied: evidence path is not a regular file" };
    if (before.size > maxBytes) return { failure: `oversized: ${path} exceeds the ${maxBytes} byte ceiling`, byteSize: before.size };
    const buffer = Buffer.alloc(Math.min(before.size + 1, maxBytes + 1));
    let offset = 0;
    while (offset < buffer.length) {
      const bytes = readSync(fd, buffer, offset, buffer.length - offset, null);
      if (bytes === 0) break;
      offset += bytes;
    }
    const after = fstatSync(fd);
    if (readlinkSync(descriptorPath) !== absolute) return { failure: "invalid: evidence changed during acquisition" };
    return finishCapture(path, maxBytes, observation, buffer, offset, before, after);
  } catch (error) {
    return { failure: captureError(error) };
  } finally {
    closeSync(fd);
  }
}
