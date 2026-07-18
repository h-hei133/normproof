import { createHash } from "node:crypto";
import { open } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";
import type { VerificationResult } from "../../contracts/v2/agent-protocol/index.js";
import {
  MAX_PROCESS_RECORD_BYTE_LIMIT,
  validateByteLimit
} from "../run-records/byte-limits.js";
import {
  assertPhysicalPathContained,
  isWithinRoot
} from "../run-records/record-paths.js";
import type { VerificationRecordMeta } from "./verification-meta.js";

export type VerificationPointerFailureReason =
  | "verification_pointer_missing"
  | "verification_pointer_invalid"
  | "verification_pointer_oversized"
  | "verification_pointer_hash_mismatch";

export type VerificationPointerCheckResult =
  | { status: "ok" }
  | { status: "failed"; reason: VerificationPointerFailureReason; message: string };

function isMissingFileError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}

function resolvePointerPath(
  runRoot: string,
  recordRoot: string,
  pointer: string
): string | null {
  if (pointer.length === 0 || pointer.includes("\\") || isAbsolute(pointer)) return null;
  const path = resolve(runRoot, pointer);
  return isWithinRoot(recordRoot, path) ? path : null;
}

async function readBoundedPointer(
  path: string,
  byteLimit: number
): Promise<
  | { status: "ok"; data: Buffer }
  | { status: "failed"; reason: VerificationPointerFailureReason; message: string }
> {
  let handle;
  try {
    handle = await open(path, "r");
  } catch (error) {
    return isMissingFileError(error)
      ? { status: "failed", reason: "verification_pointer_missing", message: "pointer file is missing" }
      : { status: "failed", reason: "verification_pointer_invalid", message: "pointer file is unreadable" };
  }
  try {
    const stat = await handle.stat();
    if (!stat.isFile()) {
      return {
        status: "failed",
        reason: "verification_pointer_invalid",
        message: "pointer path is not a regular file"
      };
    }
    if (stat.size > byteLimit || stat.size > MAX_PROCESS_RECORD_BYTE_LIMIT) {
      return {
        status: "failed",
        reason: "verification_pointer_oversized",
        message: "pointer file exceeds its byte limit"
      };
    }
    const buffer = Buffer.alloc(stat.size);
    let offset = 0;
    while (offset < buffer.byteLength) {
      const read = await handle.read(buffer, offset, buffer.byteLength - offset, offset);
      if (read.bytesRead === 0) break;
      offset += read.bytesRead;
    }
    const extra = Buffer.alloc(1);
    const extraRead = await handle.read(extra, 0, 1, offset);
    if (extraRead.bytesRead > 0) {
      return {
        status: "failed",
        reason: "verification_pointer_oversized",
        message: "pointer file grew beyond its byte limit"
      };
    }
    return { status: "ok", data: buffer.subarray(0, offset) };
  } catch {
    return {
      status: "failed",
      reason: "verification_pointer_invalid",
      message: "pointer file could not be read safely"
    };
  } finally {
    await handle.close().catch(() => undefined);
  }
}

async function checkPointer(input: {
  runRoot: string;
  recordRoot: string;
  pointer: string;
  byteLimit: number | undefined;
  byteSize: number | undefined;
  hash: string | undefined;
  stream: "stdout" | "stderr" | "command" | "exitCode";
}): Promise<VerificationPointerCheckResult> {
  const inspected = await inspectPointer(input);
  if (inspected.status !== "ok") return inspected;
  const read = await readBoundedPointer(inspected.path, inspected.byteLimit);
  if (read.status !== "ok") return read;
  if (read.data.byteLength !== inspected.byteSize) {
    return {
      status: "failed",
      reason: "verification_pointer_invalid",
      message: `${input.stream} pointer byte size does not match meta`
    };
  }
  const hash = createHash("sha256").update(read.data).digest("hex");
  if (hash !== input.hash) {
    return {
      status: "failed",
      reason: "verification_pointer_hash_mismatch",
      message: `${input.stream} pointer hash does not match meta`
    };
  }
  return { status: "ok" };
}

async function inspectPointer(input: {
  runRoot: string;
  recordRoot: string;
  pointer: string;
  byteLimit: number | undefined;
  byteSize: number | undefined;
  hash: string | undefined;
  stream: "stdout" | "stderr" | "command" | "exitCode";
}): Promise<
  | { status: "ok"; path: string; byteLimit: number; byteSize: number }
  | { status: "failed"; reason: VerificationPointerFailureReason; message: string }
> {
  const limit = validateByteLimit(input.byteLimit, -1, `${input.stream}ByteLimit`);
  const size = validateByteLimit(input.byteSize, -1, `${input.stream}ByteSize`);
  if (limit.status !== "ok" || size.status !== "ok" || input.hash === undefined) {
    return {
      status: "failed",
      reason: "verification_pointer_invalid",
      message: `${input.stream} pointer metadata is incomplete or invalid`
    };
  }
  if (size.value > limit.value) {
    return {
      status: "failed",
      reason: "verification_pointer_oversized",
      message: `${input.stream} recorded size exceeds its byte limit`
    };
  }
  const path = resolvePointerPath(input.runRoot, input.recordRoot, input.pointer);
  if (path === null) {
    return {
      status: "failed",
      reason: "verification_pointer_invalid",
      message: `${input.stream} pointer escapes its verification record directory`
    };
  }
  try {
    await assertPhysicalPathContained(input.recordRoot, path);
  } catch {
    return {
      status: "failed",
      reason: "verification_pointer_invalid",
      message: `${input.stream} pointer is not physically contained`
    };
  }
  let handle;
  try {
    handle = await open(path, "r");
  } catch (error) {
    return isMissingFileError(error)
      ? { status: "failed", reason: "verification_pointer_missing", message: "pointer file is missing" }
      : { status: "failed", reason: "verification_pointer_invalid", message: "pointer file is unreadable" };
  }
  try {
    const info = await handle.stat();
    if (!info.isFile()) {
      return {
        status: "failed",
        reason: "verification_pointer_invalid",
        message: "pointer path is not a regular file"
      };
    }
    if (info.size > limit.value || info.size > MAX_PROCESS_RECORD_BYTE_LIMIT) {
      return {
        status: "failed",
        reason: "verification_pointer_oversized",
        message: "pointer file exceeds its byte limit"
      };
    }
    if (info.size !== size.value) {
      return {
        status: "failed",
        reason: "verification_pointer_invalid",
        message: `${input.stream} pointer byte size does not match meta`
      };
    }
  } catch {
    return {
      status: "failed",
      reason: "verification_pointer_invalid",
      message: `${input.stream} pointer could not be inspected safely`
    };
  } finally {
    await handle.close().catch(() => undefined);
  }
  return { status: "ok", path, byteLimit: limit.value, byteSize: size.value };
}

export async function verifyVerificationPointers(input: {
  runRoot: string;
  commandId: string;
  recordId: string;
  packet: VerificationResult;
  meta: VerificationRecordMeta;
}): Promise<VerificationPointerCheckResult> {
  const recordRoot = resolve(
    input.runRoot,
    "verification",
    input.commandId,
    input.recordId
  );
  const stdout = await checkPointer({
    runRoot: input.runRoot,
    recordRoot,
    pointer: input.packet.stdoutPointer,
    byteLimit: input.meta.stdoutByteLimit,
    byteSize: input.meta.stdoutByteSize,
    hash: input.meta.stdoutHash,
    stream: "stdout"
  });
  if (stdout.status !== "ok") return stdout;
  const stderr = await checkPointer({
    runRoot: input.runRoot,
    recordRoot,
    pointer: input.packet.stderrPointer,
    byteLimit: input.meta.stderrByteLimit,
    byteSize: input.meta.stderrByteSize,
    hash: input.meta.stderrHash,
    stream: "stderr"
  });
  if (stderr.status !== "ok" || input.meta.commandPointer === undefined) return stderr;
  const command = await checkPointer({
    runRoot: input.runRoot,
    recordRoot,
    pointer: input.meta.commandPointer,
    byteLimit: input.meta.commandByteSize,
    byteSize: input.meta.commandByteSize,
    hash: input.meta.commandHash,
    stream: "command"
  });
  if (command.status !== "ok") return command;
  return checkPointer({
    runRoot: input.runRoot,
    recordRoot,
    pointer: input.meta.exitCodePointer!,
    byteLimit: input.meta.exitCodeByteSize,
    byteSize: input.meta.exitCodeByteSize,
    hash: input.meta.exitCodeHash,
    stream: "exitCode"
  });
}

export async function verifyVerificationPointerMetadata(input: {
  runRoot: string;
  commandId: string;
  recordId: string;
  packet: VerificationResult;
  meta: VerificationRecordMeta;
}): Promise<VerificationPointerCheckResult> {
  const recordRoot = resolve(
    input.runRoot,
    "verification",
    input.commandId,
    input.recordId
  );
  const stdout = await inspectPointer({
    runRoot: input.runRoot,
    recordRoot,
    pointer: input.packet.stdoutPointer,
    byteLimit: input.meta.stdoutByteLimit,
    byteSize: input.meta.stdoutByteSize,
    hash: input.meta.stdoutHash,
    stream: "stdout"
  });
  if (stdout.status !== "ok") return stdout;
  const stderr = await inspectPointer({
    runRoot: input.runRoot,
    recordRoot,
    pointer: input.packet.stderrPointer,
    byteLimit: input.meta.stderrByteLimit,
    byteSize: input.meta.stderrByteSize,
    hash: input.meta.stderrHash,
    stream: "stderr"
  });
  if (stderr.status !== "ok" || input.meta.commandPointer === undefined) {
    return stderr.status === "ok" ? { status: "ok" } : stderr;
  }
  const command = await inspectPointer({
    runRoot: input.runRoot,
    recordRoot,
    pointer: input.meta.commandPointer,
    byteLimit: input.meta.commandByteSize,
    byteSize: input.meta.commandByteSize,
    hash: input.meta.commandHash,
    stream: "command"
  });
  if (command.status !== "ok") return command;
  const exitCode = await inspectPointer({
    runRoot: input.runRoot,
    recordRoot,
    pointer: input.meta.exitCodePointer!,
    byteLimit: input.meta.exitCodeByteSize,
    byteSize: input.meta.exitCodeByteSize,
    hash: input.meta.exitCodeHash,
    stream: "exitCode"
  });
  return exitCode.status === "ok" ? { status: "ok" } : exitCode;
}
