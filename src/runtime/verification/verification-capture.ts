import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import {
  AGENT_PROTOCOL_VERSION,
  validateVerificationResult,
  type VerificationResult
} from "../../contracts/v2/agent-protocol/index.js";
import { isWithinRoot } from "../checkpoint/path-safety.js";
import {
  resolveAllowedCommand,
  type VerificationAllowlist
} from "./command-allowlist.js";

export const DEFAULT_OUTPUT_BYTE_LIMIT = 64 * 1024;

export type CommandRunResult = {
  exitCode: number;
  stdout: Buffer;
  stderr: Buffer;
  durationMs: number;
};

export type CommandRunner = (input: {
  argv: string[];
  cwd: string;
}) => Promise<CommandRunResult>;

export type CaptureVerificationInput = {
  runId: string;
  checkpointId: string;
  commandId: string;
  allowlist: VerificationAllowlist;
  runRoot: string;
  workspaceRoot: string;
  maxStdoutBytes?: number;
  maxStderrBytes?: number;
  runner?: CommandRunner;
};

export type CaptureVerificationOk = {
  status: "ok";
  packet: VerificationResult;
  resultPath: string;
  stdoutPath: string;
  stderrPath: string;
  stdoutAbsolutePath: string;
  stderrAbsolutePath: string;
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

function boundBuffer(input: Buffer, maxBytes: number): { data: Buffer; truncated: boolean } {
  if (input.byteLength <= maxBytes) {
    return { data: input, truncated: false };
  }
  return {
    data: input.subarray(0, maxBytes),
    truncated: true
  };
}

export async function defaultCommandRunner(input: {
  argv: string[];
  cwd: string;
}): Promise<CommandRunResult> {
  const started = Date.now();
  return new Promise((resolvePromise, reject) => {
    const [command, ...args] = input.argv;
    const child = spawn(command!, args, {
      cwd: input.cwd,
      shell: false,
      env: process.env
    });
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => {
      stdoutChunks.push(Buffer.from(chunk));
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderrChunks.push(Buffer.from(chunk));
    });
    child.on("error", (error) => {
      reject(error);
    });
    child.on("close", (code) => {
      resolvePromise({
        exitCode: code ?? 1,
        stdout: Buffer.concat(stdoutChunks),
        stderr: Buffer.concat(stderrChunks),
        durationMs: Date.now() - started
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

  const maxStdout = input.maxStdoutBytes ?? DEFAULT_OUTPUT_BYTE_LIMIT;
  const maxStderr = input.maxStderrBytes ?? DEFAULT_OUTPUT_BYTE_LIMIT;
  const runner = input.runner ?? defaultCommandRunner;

  let run: CommandRunResult;
  try {
    run = await runner({
      argv: resolved.command.argv,
      cwd: workspaceRoot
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

  const stdoutBound = boundBuffer(run.stdout, maxStdout);
  const stderrBound = boundBuffer(run.stderr, maxStderr);
  const truncated = stdoutBound.truncated || stderrBound.truncated;

  const relativeStdout = join("verification", input.commandId, "stdout.txt").replaceAll("\\", "/");
  const relativeStderr = join("verification", input.commandId, "stderr.txt").replaceAll("\\", "/");
  const relativeResult = join("verification", input.commandId, "result.json").replaceAll("\\", "/");
  const stdoutAbsolutePath = join(runRoot, relativeStdout);
  const stderrAbsolutePath = join(runRoot, relativeStderr);
  const resultPath = join(runRoot, relativeResult);

  if (!isWithinRoot(runRoot, stdoutAbsolutePath) || !isWithinRoot(runRoot, stderrAbsolutePath)) {
    return {
      status: "failed",
      reason: "path_escape",
      message: "verification output path escapes runRoot",
      proofEvidence: false
    };
  }

  await mkdir(dirname(stdoutAbsolutePath), { recursive: true });
  await writeFile(stdoutAbsolutePath, stdoutBound.data);
  await writeFile(stderrAbsolutePath, stderrBound.data);

  // Keep a non-packet side file for duration/exit for store consumers (not proof).
  const metaPath = join(runRoot, "verification", input.commandId, "meta.json");
  await writeFile(
    metaPath,
    `${JSON.stringify(
      {
        commandId: input.commandId,
        exitCode: run.exitCode,
        durationMs: run.durationMs,
        stdoutHash: createHash("sha256").update(stdoutBound.data).digest("hex"),
        stderrHash: createHash("sha256").update(stderrBound.data).digest("hex"),
        stdoutTruncated: stdoutBound.truncated,
        stderrTruncated: stderrBound.truncated,
        proofEvidence: false,
        proofTruth: false
      },
      null,
      2
    )}\n`,
    "utf8"
  );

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

  const packetJson = JSON.stringify(packet);
  if (packetJson.includes(stdoutBound.data.toString("utf8").slice(0, 40)) && stdoutBound.data.byteLength > 40) {
    // soft check only for large bodies; primary rule is no stdout/stderr keys
  }
  if ("stdout" in (packet as object) || "stderr" in (packet as object)) {
    return {
      status: "failed",
      reason: "raw_output_embedded",
      message: "verification packet must not embed raw stdout/stderr",
      proofEvidence: false
    };
  }

  await writeFile(resultPath, `${JSON.stringify(packet, null, 2)}\n`, "utf8");

  return {
    status: "ok",
    packet,
    resultPath,
    stdoutPath: relativeStdout,
    stderrPath: relativeStderr,
    stdoutAbsolutePath,
    stderrAbsolutePath,
    proofEvidence: false,
    proofTruth: false
  };
}
