import { randomBytes } from "node:crypto";
import { link, lstat, mkdir, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { TextDecoder } from "node:util";
import { basename, dirname, join } from "node:path";
import { assertPhysicalPathContained } from "./record-paths.js";

export type ValidatedJsonReadResult<T> =
  | { status: "ok"; value: T }
  | { status: "missing" }
  | { status: "invalid"; message: string };

export type ValidatedJsonReadOptions = {
  maximumBytes?: number;
};

const fatalDecoder = new TextDecoder("utf-8", { fatal: true });

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}

export async function readValidatedJsonFile<T>(
  path: string,
  validate: (value: unknown) => T
): Promise<ValidatedJsonReadResult<T>> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (error) {
    if (isMissingFileError(error)) {
      return { status: "missing" };
    }
    return { status: "invalid", message: "record file is unreadable" };
  }
  try {
    return { status: "ok", value: validate(JSON.parse(text)) };
  } catch {
    return { status: "invalid", message: "record file contains invalid data" };
  }
}

export async function writeJsonFileAtomic(path: string, value: unknown): Promise<void> {
  const directory = dirname(path);
  await mkdir(directory, { recursive: true });
  const tempPath = join(
    directory,
    `.${basename(path)}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`
  );
  try {
    await writeFile(tempPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
    await rename(tempPath, path);
  } finally {
    await rm(tempPath, { force: true });
  }
}

export async function readContainedValidatedJsonFile<T>(
  root: string,
  path: string,
  validate: (value: unknown) => T,
  options: ValidatedJsonReadOptions = {}
): Promise<ValidatedJsonReadResult<T>> {
  try {
    await assertPhysicalPathContained(root, path);
  } catch {
    return { status: "invalid", message: "record path is not physically contained" };
  }
  if (options.maximumBytes !== undefined) {
    return readBoundedValidatedJsonFile(path, validate, options.maximumBytes);
  }
  return readValidatedJsonFile(path, validate);
}

function sameRecordIdentity(
  left: { dev: number; ino: number; mode: number; size: number },
  right: { dev: number; ino: number; mode: number; size: number }
): boolean {
  return left.dev === right.dev
    && left.ino === right.ino
    && (left.mode & 0o170000) === (right.mode & 0o170000)
    && left.size === right.size;
}

async function readBoundedValidatedJsonFile<T>(
  path: string,
  validate: (value: unknown) => T,
  maximumBytes: number
): Promise<ValidatedJsonReadResult<T>> {
  let initial;
  try {
    initial = await lstat(path);
  } catch (error) {
    return isMissingFileError(error) ? { status: "missing" } : { status: "invalid", message: "record file is unreadable" };
  }
  if (!initial.isFile() || initial.isSymbolicLink()) return { status: "invalid", message: "record file is not a regular file" };
  if (initial.size > maximumBytes) return { status: "invalid", message: "record file exceeds its byte limit" };

  let handle;
  try {
    handle = await open(path, "r");
  } catch (error) {
    return isMissingFileError(error) ? { status: "missing" } : { status: "invalid", message: "record file is unreadable" };
  }
  try {
    const opened = await handle.stat();
    if (!opened.isFile() || !sameRecordIdentity(initial, opened) || opened.size > maximumBytes) {
      return { status: "invalid", message: "record file changed while reading" };
    }
    const bytes = Buffer.alloc(opened.size);
    const read = await handle.read(bytes, 0, bytes.byteLength, 0);
    if (read.bytesRead !== bytes.byteLength) return { status: "invalid", message: "record file changed while reading" };
    const readStat = await handle.stat();
    const final = await lstat(path);
    if (!sameRecordIdentity(initial, readStat) || !sameRecordIdentity(initial, final) || final.isSymbolicLink()) {
      return { status: "invalid", message: "record file changed while reading" };
    }
    try {
      return { status: "ok", value: validate(JSON.parse(fatalDecoder.decode(bytes))) };
    } catch {
      return { status: "invalid", message: "record file contains invalid data" };
    }
  } catch (error) {
    return isMissingFileError(error)
      ? { status: "invalid", message: "record file disappeared while reading" }
      : { status: "invalid", message: "record file is unreadable" };
  } finally {
    try {
      await handle.close();
    } catch {
      // The read result already failed closed if the handle could not settle.
    }
  }
}

export async function writeContainedFileAtomic(
  root: string,
  path: string,
  data: string | Uint8Array
): Promise<void> {
  await assertPhysicalPathContained(root, path);
  const directory = dirname(path);
  await mkdir(directory, { recursive: true });
  await assertPhysicalPathContained(root, path);
  const tempPath = join(
    directory,
    `.${basename(path)}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`
  );
  await assertPhysicalPathContained(root, tempPath);
  try {
    await writeFile(tempPath, data, { flag: "wx" });
    await assertPhysicalPathContained(root, tempPath);
    await rename(tempPath, path);
    await assertPhysicalPathContained(root, path);
  } finally {
    await rm(tempPath, { force: true });
  }
}

export async function writeContainedJsonFileAtomic(
  root: string,
  path: string,
  value: unknown
): Promise<void> {
  await assertPhysicalPathContained(root, path);
  await writeJsonFileAtomic(path, value);
  await assertPhysicalPathContained(root, path);
}

export async function writeContainedJsonFileExclusive(
  root: string,
  path: string,
  value: unknown
): Promise<void> {
  await assertPhysicalPathContained(root, path);
  const directory = dirname(path);
  await mkdir(directory, { recursive: true });
  await assertPhysicalPathContained(root, path);
  const tempPath = join(
    directory,
    `.${basename(path)}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`
  );
  await assertPhysicalPathContained(root, tempPath);
  try {
    await writeFile(tempPath, `${JSON.stringify(value, null, 2)}\n`, {
      encoding: "utf8",
      flag: "wx"
    });
    await assertPhysicalPathContained(root, tempPath);
    await link(tempPath, path);
    await assertPhysicalPathContained(root, path);
  } finally {
    await rm(tempPath, { force: true });
    await assertPhysicalPathContained(root, tempPath);
  }
}
