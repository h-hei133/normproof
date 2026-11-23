import { randomUUID } from "node:crypto";
import type { BigIntStats } from "node:fs";
import { link, lstat, mkdir, open, opendir, rename, unlink } from "node:fs/promises";
import { join } from "node:path";
import { WORKSPACE_CONFIG_DIR } from "../../contracts/base/workspace-config.js";
import { assertOrdinaryDirectoryPathContained } from "../../runtime/run-records/record-paths.js";
import { captureFile } from "../sidecar-file/capture.js";

const CACHE_DIRECTORY = `${WORKSPACE_CONFIG_DIR}/cache`;
const CACHE_FILENAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;

function sameFile(left: BigIntStats, right: BigIntStats): boolean {
  return left.dev === right.dev && left.ino === right.ino;
}

async function ordinaryDirectory(root: string, path: string): Promise<BigIntStats> {
  await assertOrdinaryDirectoryPathContained(root, path);
  const info = await lstat(path, { bigint: true });
  if (!info.isDirectory()) throw new Error("cache path is not an ordinary directory");
  return info;
}

async function createDirectory(path: string): Promise<void> {
  try {
    await mkdir(path, { mode: 0o700 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
}

type CacheRead = { status: "read"; text: string } | { status: "missing" | "unavailable" };

export async function readCacheRecord(root: string, filename: string, maxBytes: number): Promise<CacheRead> {
  if (!CACHE_FILENAME.test(filename)) return { status: "unavailable" };
  const directory = join(root, CACHE_DIRECTORY);
  const path = join(directory, filename);
  let found = false;
  try {
    const beforeDirectory = await ordinaryDirectory(root, directory);
    const before = await lstat(path, { bigint: true });
    found = true;
    if (!before.isFile()) return { status: "unavailable" };
    const captured = await captureFile(root, `${CACHE_DIRECTORY}/${filename}`, maxBytes,
      { paths: [], sources: {}, limits: {} });
    if ("failure" in captured) return { status: "unavailable" };
    const after = await lstat(path, { bigint: true });
    if (sameFile(before, after) && before.ctimeNs === after.ctimeNs && before.mtimeNs === after.mtimeNs &&
      sameFile(beforeDirectory, await ordinaryDirectory(root, directory))) {
      return { status: "read", text: captured.bytes.toString("utf8") };
    }
  } catch (error) {
    if (!found && (error as NodeJS.ErrnoException).code === "ENOENT") return { status: "missing" };
  }
  return { status: "unavailable" };
}

export async function readCache(root: string, filename: string, maxBytes: number): Promise<string | undefined> {
  const record = await readCacheRecord(root, filename, maxBytes);
  return record.status === "read" ? record.text : undefined;
}

/** Each writer owns a unique temporary file. Readers see a complete old or new generation. */
export async function writeCache(
  root: string,
  filename: string,
  text: string,
  mode: "replace" | "exclusive" = "replace"
): Promise<boolean> {
  if (!CACHE_FILENAME.test(filename)) return false;
  const config = join(root, WORKSPACE_CONFIG_DIR);
  const directory = join(root, CACHE_DIRECTORY);
  const pending = join(directory, `.${filename}.${randomUUID()}.tmp`);
  let directoryIdentity: BigIntStats | undefined;
  let pendingIdentity: BigIntStats | undefined;
  try {
    await createDirectory(config);
    await ordinaryDirectory(root, config);
    await createDirectory(directory);
    directoryIdentity = await ordinaryDirectory(root, directory);
    const handle = await open(pending, "wx", 0o600);
    try {
      pendingIdentity = await handle.stat({ bigint: true });
      await handle.writeFile(text, "utf8");
    } finally {
      await handle.close();
    }
    if (sameFile(directoryIdentity, await ordinaryDirectory(root, directory)) &&
      sameFile(pendingIdentity, await lstat(pending, { bigint: true }))) {
      const destination = join(directory, filename);
      if (mode === "exclusive") await link(pending, destination);
      else {
        await rename(pending, destination);
        pendingIdentity = undefined;
      }
      return true;
    }
  } catch {
    // A failed cache publication cannot change the freshly collected facts.
  } finally {
    if (directoryIdentity && pendingIdentity) {
      try {
        if (sameFile(directoryIdentity, await ordinaryDirectory(root, directory)) &&
          sameFile(pendingIdentity, await lstat(pending, { bigint: true }))) {
          await unlink(pending);
        }
      } catch {
        // Leave changed or unobservable paths alone.
      }
    }
  }
  return false;
}

export async function removeCache(root: string, filename: string, condition?: {
  maxBytes: number;
  matches(text: string): boolean;
}): Promise<void> {
  if (!CACHE_FILENAME.test(filename)) return;
  const directory = join(root, CACHE_DIRECTORY);
  const path = join(directory, filename);
  try {
    const beforeDirectory = await ordinaryDirectory(root, directory);
    const before = await lstat(path, { bigint: true });
    if (condition) {
      const record = await readCache(root, filename, condition.maxBytes);
      if (record === undefined || !condition.matches(record)) return;
    }
    if (!before.isFile() || !sameFile(beforeDirectory, await ordinaryDirectory(root, directory))) return;
    const current = await lstat(path, { bigint: true });
    if (sameFile(before, current) && before.ctimeNs === current.ctimeNs && before.mtimeNs === current.mtimeNs) await unlink(path);
  } catch {
    // A missing or replaced cache record needs no cleanup.
  }
}

export async function listCache(root: string, matches: (name: string) => boolean, limit: number): Promise<string[]> {
  const directory = join(root, CACHE_DIRECTORY);
  try {
    const before = await ordinaryDirectory(root, directory);
    const handle = await opendir(directory, { bufferSize: 128 });
    try {
      if (!sameFile(before, await ordinaryDirectory(root, directory))) return [];
      const names: string[] = [];
      for (let scanned = 0; scanned < 8192 && names.length < limit; scanned += 1) {
        const entry = await handle.read();
        if (!entry) break;
        if (entry.isFile() && CACHE_FILENAME.test(entry.name) && matches(entry.name)) names.push(entry.name);
      }
      return names;
    } finally {
      await handle.close();
    }
  } catch {
    return [];
  }
}
