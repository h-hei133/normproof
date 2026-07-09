import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  validateVerificationResult,
  type VerificationResult
} from "../../contracts/v2/agent-protocol/index.js";
import {
  createStoredCheckpoint,
  type CreateStoredCheckpointResult,
  type PathPolicy
} from "../checkpoint/index.js";
import {
  resolveAllowedCommand,
  type VerificationAllowlist
} from "./command-allowlist.js";
import {
  captureVerificationCommand,
  type CaptureVerificationResult,
  type CommandRunner
} from "./verification-capture.js";

export type RunVerificationInput = {
  runId: string;
  workspaceRoot: string;
  runRoot: string;
  commandId: string;
  allowlist: VerificationAllowlist;
  taskManifestHash: string;
  pathPolicy?: PathPolicy;
  /** Prefer binding to the latest stored checkpoint when omitted. */
  checkpointId?: string;
  maxStdoutBytes?: number;
  maxStderrBytes?: number;
  runner?: CommandRunner;
};

export type RunVerificationOk = {
  status: "ok";
  capture: Extract<CaptureVerificationResult, { status: "ok" }>;
  checkpoint: Extract<CreateStoredCheckpointResult, { status: "ok" }>;
  proofEvidence: false;
  proofTruth: false;
};

export type RunVerificationFailed = {
  status: "failed";
  reason: string;
  message: string;
  proofEvidence: false;
};

export type RunVerificationResult = RunVerificationOk | RunVerificationFailed;

export async function listStoredVerificationCommandIds(runRoot: string): Promise<string[]> {
  const dir = join(runRoot, "verification");
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  } catch {
    return [];
  }
}

export async function readStoredVerificationResult(
  runRoot: string,
  commandId: string
): Promise<VerificationResult> {
  const path = join(runRoot, "verification", commandId, "result.json");
  const text = await readFile(path, "utf8");
  return validateVerificationResult(JSON.parse(text));
}

export async function loadStoredVerificationResults(runRoot: string): Promise<VerificationResult[]> {
  const ids = await listStoredVerificationCommandIds(runRoot);
  const results: VerificationResult[] = [];
  for (const commandId of ids) {
    try {
      results.push(await readStoredVerificationResult(runRoot, commandId));
    } catch {
      // skip unreadable entries
    }
  }
  return results;
}

/**
 * Capture one allowlisted command, store verification process records, and
 * create a verification-kind checkpoint. Process records only — not proof truth.
 *
 * Allowlist resolution runs first so unknown/invalid command ids never write
 * checkpoint, observation, stdout, stderr, or result records.
 */
export async function runAndStoreVerification(
  input: RunVerificationInput
): Promise<RunVerificationResult> {
  const resolved = resolveAllowedCommand(input.allowlist, input.commandId);
  if (resolved.status !== "ok") {
    return {
      status: "failed",
      reason: resolved.reason,
      message: resolved.message,
      proofEvidence: false
    };
  }

  const checkpointResult = await createStoredCheckpoint({
    runId: input.runId,
    workspaceRoot: input.workspaceRoot,
    runRoot: input.runRoot,
    taskManifestHash: input.taskManifestHash,
    pathPolicy: input.pathPolicy,
    kind: "verification",
    checkpointId: input.checkpointId
  });

  if (checkpointResult.status !== "ok") {
    return {
      status: "failed",
      reason: checkpointResult.reason,
      message: checkpointResult.message,
      proofEvidence: false
    };
  }

  const capture = await captureVerificationCommand({
    runId: input.runId,
    checkpointId: checkpointResult.record.checkpointId,
    commandId: input.commandId,
    allowlist: input.allowlist,
    runRoot: input.runRoot,
    workspaceRoot: input.workspaceRoot,
    maxStdoutBytes: input.maxStdoutBytes,
    maxStderrBytes: input.maxStderrBytes,
    runner: input.runner
  });

  if (capture.status !== "ok") {
    return {
      status: "failed",
      reason: capture.reason,
      message: capture.message,
      proofEvidence: false
    };
  }

  return {
    status: "ok",
    capture,
    checkpoint: checkpointResult,
    proofEvidence: false,
    proofTruth: false
  };
}
