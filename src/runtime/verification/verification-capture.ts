import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import type { WorkspaceRevision } from "../../contracts/v2/common.js";
import {
  COMPACT_IDENTIFIER,
  ISO_TIMESTAMP_WITH_TZ
} from "../../contracts/v2/common.js";
import {
  AGENT_PROTOCOL_VERSION,
  validateVerificationResult,
  type VerificationResult
} from "../../contracts/v2/agent-protocol/index.js";
import { isWithinRoot } from "../checkpoint/path-safety.js";
import {
  captureWorkspaceRevision,
  revisionsEqual
} from "../checkpoint/workspace-revision.js";
import {
  resolveAllowedCommand,
  type VerificationAllowlist
} from "./command-allowlist.js";
import {
  validateVerificationRecordMeta,
  type VerificationRecordMeta
} from "./verification-meta.js";
import { writeJsonFileAtomic } from "../run-records/json-files.js";
import { resolveContainedRecordPath } from "../run-records/record-paths.js";

export const DEFAULT_OUTPUT_BYTE_LIMIT = 64 * 1024;

/**
 * Retain at most maxBytes while receiving stream data.
 * Continues to accept (and discard) further chunks so the producer can finish.
 */
export class BoundedStreamBuffer {
  private chunks: Buffer[] = [];
  private size = 0;
  private truncatedFlag = false;
  private peak = 0;

  constructor(private readonly maxBytes: number) {}

  push(chunk: Buffer): void {
    if (this.size >= this.maxBytes) {
      this.truncatedFlag = true;
      return;
    }
    if (chunk.byteLength === 0) {
      return;
    }
    const remaining = this.maxBytes - this.size;
    if (chunk.byteLength <= remaining) {
      this.chunks.push(Buffer.from(chunk));
      this.size += chunk.byteLength;
    } else {
      this.chunks.push(Buffer.from(chunk.subarray(0, remaining)));
      this.size = this.maxBytes;
      this.truncatedFlag = true;
    }
    if (this.size > this.peak) {
      this.peak = this.size;
    }
  }

  get truncated(): boolean {
    return this.truncatedFlag;
  }

  get peakRetainedBytes(): number {
    return this.peak;
  }

  get byteLength(): number {
    return this.size;
  }

  toBuffer(): Buffer {
    return this.chunks.length === 0 ? Buffer.alloc(0) : Buffer.concat(this.chunks, this.size);
  }
}

export type CommandRunResult = {
  exitCode: number;
  stdout: Buffer;
  stderr: Buffer;
  durationMs: number;
  stdoutTruncated?: boolean;
  stderrTruncated?: boolean;
  peakStdoutRetainedBytes?: number;
  peakStderrRetainedBytes?: number;
};

export type CommandRunner = (input: {
  argv: string[];
  cwd: string;
  maxStdoutBytes: number;
  maxStderrBytes: number;
}) => Promise<CommandRunResult>;

export type CaptureVerificationInput = {
  runId: string;
  checkpointId: string;
  commandId: string;
  recordId: string;
  createdAt: string;
  checkpointWorkspaceRevision: WorkspaceRevision;
  allowlist: VerificationAllowlist;
  runRoot: string;
  workspaceRoot: string;
  maxStdoutBytes?: number;
  maxStderrBytes?: number;
  runner?: CommandRunner;
};

export type CaptureVerificationOk = {
  status: "ok";
  recordId: string;
  createdAt: string;
  packet: VerificationResult;
  meta: VerificationRecordMeta;
  resultPath: string;
  metaPath: string;
  stdoutPath: string;
  stderrPath: string;
  stdoutAbsolutePath: string;
  stderrAbsolutePath: string;
  peakStdoutRetainedBytes: number;
  peakStderrRetainedBytes: number;
  proofEvidence: false;
  proofTruth: false;
};

export type CaptureVerificationFailed = {
  status: "failed";
  reason: string;
  message: string;
  proofEvidence: false;
};

export type CaptureVerificationResult = CaptureVerificationOk | CaptureVerificationFailed;

function clampBuffer(input: Buffer, maxBytes: number): { data: Buffer; truncated: boolean } {
  if (input.byteLength <= maxBytes) {
    return { data: input, truncated: false };
  }
  return {
    data: input.subarray(0, maxBytes),
    truncated: true
  };
}

/**
 * Default argv runner: bounds stdout/stderr while data is received.
 * After the limit, remaining chunks are discarded but still consumed until close.
 */
export async function defaultCommandRunner(input: {
  argv: string[];
  cwd: string;
  maxStdoutBytes: number;
  maxStderrBytes: number;
}): Promise<CommandRunResult> {
  const started = Date.now();
  return new Promise((resolvePromise, reject) => {
    const [command, ...args] = input.argv;
    const child = spawn(command!, args, {
      cwd: input.cwd,
      shell: false,
      env: process.env
    });
    const stdoutCapture = new BoundedStreamBuffer(input.maxStdoutBytes);
    const stderrCapture = new BoundedStreamBuffer(input.maxStderrBytes);
    child.stdout.on("data", (chunk: Buffer) => {
      stdoutCapture.push(chunk);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderrCapture.push(chunk);
    });
    child.on("error", (error) => {
      reject(error);
    });
    child.on("close", (code) => {
      resolvePromise({
        exitCode: code ?? 1,
        stdout: stdoutCapture.toBuffer(),
        stderr: stderrCapture.toBuffer(),
        durationMs: Date.now() - started,
        stdoutTruncated: stdoutCapture.truncated,
        stderrTruncated: stderrCapture.truncated,
        peakStdoutRetainedBytes: stdoutCapture.peakRetainedBytes,
        peakStderrRetainedBytes: stderrCapture.peakRetainedBytes
      });
    });
  });
}

/**
 * Run one allowlisted verification command as argv and write bounded process records.
 * Does not embed raw stdout/stderr in the JSON packet.
 */
export async function captureVerificationCommand(
  input: CaptureVerificationInput
): Promise<CaptureVerificationResult> {
  const workspaceRoot = resolve(input.workspaceRoot);
  const runRoot = resolve(input.runRoot);
  if (!isWithinRoot(workspaceRoot, runRoot)) {
    return {
      status: "failed",
      reason: "run_root_outside_workspace",
      message: "runRoot is outside workspaceRoot",
      proofEvidence: false
    };
  }

  const resolved = resolveAllowedCommand(input.allowlist, input.commandId);
  if (resolved.status !== "ok") {
    return {
      status: "failed",
      reason: resolved.reason,
      message: resolved.message,
      proofEvidence: false
    };
  }
  if (!COMPACT_IDENTIFIER.test(input.recordId)) {
    return {
      status: "failed",
      reason: "invalid_record_id",
      message: "verification record id must be a compact identifier",
      proofEvidence: false
    };
  }
  if (!ISO_TIMESTAMP_WITH_TZ.test(input.createdAt)) {
    return {
      status: "failed",
      reason: "invalid_created_at",
      message: "verification createdAt must be an ISO timestamp with timezone",
      proofEvidence: false
    };
  }

  const maxStdout = input.maxStdoutBytes ?? DEFAULT_OUTPUT_BYTE_LIMIT;
  const maxStderr = input.maxStderrBytes ?? DEFAULT_OUTPUT_BYTE_LIMIT;
  const runner = input.runner ?? defaultCommandRunner;

  let run: CommandRunResult;
  try {
    run = await runner({
      argv: resolved.command.argv,
      cwd: workspaceRoot,
      maxStdoutBytes: maxStdout,
      maxStderrBytes: maxStderr
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "failed",
      reason: "command_spawn_failed",
      message,
      proofEvidence: false
    };
  }

  const ignoredPathPrefixes = [relative(workspaceRoot, runRoot).replaceAll("\\", "/")];
  const postRevision = await captureWorkspaceRevision(workspaceRoot, { ignoredPathPrefixes });
  if (postRevision.status !== "ok") {
    return {
      status: "failed",
      reason: "workspace_revision_capture_failed",
      message: postRevision.message,
      proofEvidence: false
    };
  }

  // Safety clamp for injectable runners that ignore limits.
  const stdoutBound = clampBuffer(run.stdout, maxStdout);
  const stderrBound = clampBuffer(run.stderr, maxStderr);
  const stdoutTruncated = Boolean(run.stdoutTruncated) || stdoutBound.truncated;
  const stderrTruncated = Boolean(run.stderrTruncated) || stderrBound.truncated;
  const truncated = stdoutTruncated || stderrTruncated;
  const peakStdoutRetainedBytes = Math.min(
    run.peakStdoutRetainedBytes ?? stdoutBound.data.byteLength,
    maxStdout
  );
  const peakStderrRetainedBytes = Math.min(
    run.peakStderrRetainedBytes ?? stderrBound.data.byteLength,
    maxStderr
  );

  const recordRoot = join("verification", input.commandId, input.recordId);
  const relativeStdout = join(recordRoot, "stdout.txt").replaceAll("\\", "/");
  const relativeStderr = join(recordRoot, "stderr.txt").replaceAll("\\", "/");
  const relativeResult = join(recordRoot, "result.json").replaceAll("\\", "/");
  const relativeMeta = join(recordRoot, "meta.json").replaceAll("\\", "/");
  const stdoutAbsolutePath = resolveContainedRecordPath(runRoot, relativeStdout);
  const stderrAbsolutePath = resolveContainedRecordPath(runRoot, relativeStderr);
  const resultPath = resolveContainedRecordPath(runRoot, relativeResult);
  const metaPath = resolveContainedRecordPath(runRoot, relativeMeta);

  if (
    !isWithinRoot(runRoot, stdoutAbsolutePath) ||
    !isWithinRoot(runRoot, stderrAbsolutePath) ||
    !isWithinRoot(runRoot, resultPath) ||
    !isWithinRoot(runRoot, metaPath)
  ) {
    return {
      status: "failed",
      reason: "path_escape",
      message: "verification output path escapes runRoot",
      proofEvidence: false
    };
  }

  const packetCandidate = {
    type: "normproof.verification_result" as const,
    version: AGENT_PROTOCOL_VERSION,
    runId: input.runId,
    checkpointId: input.checkpointId,
    commandId: input.commandId,
    commandText: resolved.command.argv.join(" "),
    exitCode: run.exitCode,
    stdoutPointer: relativeStdout,
    stderrPointer: relativeStderr,
    truncated,
    durationMs: run.durationMs
  };

  let packet: VerificationResult;
  try {
    packet = validateVerificationResult(packetCandidate);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "failed",
      reason: "invalid_verification_packet",
      message,
      proofEvidence: false
    };
  }

  if ("stdout" in (packet as object) || "stderr" in (packet as object)) {
    return {
      status: "failed",
      reason: "raw_output_embedded",
      message: "verification packet must not embed raw stdout/stderr",
      proofEvidence: false
    };
  }

  let meta: VerificationRecordMeta;
  try {
    meta = validateVerificationRecordMeta({
      recordId: input.recordId,
      createdAt: input.createdAt,
      runId: input.runId,
      checkpointId: input.checkpointId,
      commandId: input.commandId,
      checkpointWorkspaceRevision: input.checkpointWorkspaceRevision,
      postExecutionWorkspaceRevision: postRevision.revision,
      stale: !revisionsEqual(input.checkpointWorkspaceRevision, postRevision.revision),
      resultPath: relativeResult,
      stdoutPointer: relativeStdout,
      stderrPointer: relativeStderr,
      exitCode: run.exitCode,
      durationMs: run.durationMs,
      stdoutHash: createHash("sha256").update(stdoutBound.data).digest("hex"),
      stderrHash: createHash("sha256").update(stderrBound.data).digest("hex"),
      stdoutTruncated,
      stderrTruncated,
      peakStdoutRetainedBytes,
      peakStderrRetainedBytes,
      proofEvidence: false,
      proofTruth: false
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "failed",
      reason: "invalid_verification_meta",
      message,
      proofEvidence: false
    };
  }

  await mkdir(dirname(stdoutAbsolutePath), { recursive: true });
  await writeFile(stdoutAbsolutePath, stdoutBound.data);
  await writeFile(stderrAbsolutePath, stderrBound.data);
  await writeJsonFileAtomic(resultPath, packet);
  await writeJsonFileAtomic(metaPath, meta);

  return {
    status: "ok",
    recordId: meta.recordId,
    createdAt: meta.createdAt,
    packet,
    meta,
    resultPath,
    metaPath,
    stdoutPath: relativeStdout,
    stderrPath: relativeStderr,
    stdoutAbsolutePath,
    stderrAbsolutePath,
    peakStdoutRetainedBytes,
    peakStderrRetainedBytes,
    proofEvidence: false,
    proofTruth: false
  };
}
