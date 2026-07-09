import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { WorkspaceRevision } from "../../contracts/v2/common.js";
import { captureWorkspaceRevision } from "./workspace-revision.js";

const execFileAsync = promisify(execFile);

export const DEFAULT_DIFF_BYTE_LIMIT = 64 * 1024;

export type PathPolicy = {
  allowedPathPatterns: string[];
  forbiddenPathPatterns: string[];
};

export type DiffPointerMetadata = {
  path: string;
  hash: string;
  byteSize: number;
  truncated: boolean;
};

export type WorkspaceObservationMetadata = {
  checkpointId: string;
  runId: string;
  workspaceRevision: WorkspaceRevision;
  changedFileSummary: {
    changedCount: number;
    pathIds: string[];
  };
  diffPointer: DiffPointerMetadata;
  allowedPathStatus: "pass" | "violation";
  forbiddenPathStatus: "pass" | "violation";
  pathEscapeDenied: boolean;
  /** Process metadata only; never proof truth. */
  proofEvidence: false;
  proofTruth: false;
};

export type WorkspaceObservationResult =
  | {
      status: "ok";
      observation: WorkspaceObservationMetadata;
      observationPath: string;
      diffAbsolutePath: string;
    }
  | {
      status: "unsupported";
      reason: string;
      message: string;
    }
  | {
      status: "denied";
      reason: "path_escape";
      message: string;
    };

function isWithinRoot(root: string, candidate: string): boolean {
  const relativePath = relative(root, candidate);
  return relativePath === "" || (!relativePath.startsWith("..") && !isAbsolute(relativePath));
}

function normalizeRelPath(path: string): string {
  return path.replaceAll("\\", "/").replace(/^\.\//, "");
}

function matchPattern(path: string, pattern: string): boolean {
  const normalizedPath = normalizeRelPath(path);
  const normalizedPattern = normalizeRelPath(pattern);
  if (normalizedPattern.endsWith("/**")) {
    const prefix = normalizedPattern.slice(0, -3);
    return normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`);
  }
  if (normalizedPattern.includes("*")) {
    const escaped = normalizedPattern
      .replaceAll(".", "\\.")
      .replaceAll("**", ".*")
      .replaceAll("*", "[^/]*");
    return new RegExp(`^${escaped}$`).test(normalizedPath);
  }
  return normalizedPath === normalizedPattern;
}

function matchesAny(path: string, patterns: string[]): boolean {
  return patterns.some((pattern) => matchPattern(path, pattern));
}

const SECRET_PATH_FRAGMENTS = [
  ".env",
  "secret",
  "secrets",
  "credential",
  "credentials",
  "private_key",
  "id_rsa",
  ".pem",
  "auth.json"
];

export function isSecretPath(path: string): boolean {
  const lower = normalizeRelPath(path).toLowerCase();
  return SECRET_PATH_FRAGMENTS.some((fragment) => lower.includes(fragment));
}

async function runGit(workspaceRoot: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync("git", args, {
    cwd: workspaceRoot,
    maxBuffer: 4 * 1024 * 1024,
    env: {
      ...process.env,
      GIT_OPTIONAL_LOCKS: "0"
    }
  });
  return stdout;
}

function collectChangedPaths(nameStatus: string, untracked: string): string[] {
  const paths = new Set<string>();
  for (const line of nameStatus.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    // e.g. "M\tpath" or "R100\told\tnew"
    const parts = trimmed.split("\t");
    if (parts.length >= 3) {
      paths.add(parts[2]!);
    } else if (parts.length === 2) {
      paths.add(parts[1]!);
    }
  }
  for (const line of untracked.split("\n")) {
    const trimmed = line.trim();
    if (trimmed) paths.add(trimmed);
  }
  return [...paths].map(normalizeRelPath).sort();
}

/**
 * Capture bounded workspace observation metadata for a checkpoint.
 * Writes a compact diff pointer file; does not embed full file bodies.
 */
export async function captureWorkspaceObservation(options: {
  workspaceRoot: string;
  runRoot: string;
  runId: string;
  checkpointId: string;
  pathPolicy: PathPolicy;
  maxDiffBytes?: number;
}): Promise<WorkspaceObservationResult> {
  const workspaceRoot = resolve(options.workspaceRoot);
  const runRoot = resolve(options.runRoot);
  const maxDiffBytes = options.maxDiffBytes ?? DEFAULT_DIFF_BYTE_LIMIT;

  if (!isWithinRoot(workspaceRoot, runRoot) && !runRoot.startsWith(workspaceRoot)) {
    // runRoot may live under workspaceRoot/.normproof — check containment
  }
  // Deny path escape for observation relative paths later via isWithinRoot on written files.

  const revisionResult = await captureWorkspaceRevision(workspaceRoot);
  if (revisionResult.status !== "ok") {
    return {
      status: "unsupported",
      reason: revisionResult.reason,
      message: revisionResult.message
    };
  }

  let nameStatus = "";
  let untracked = "";
  let diffText = "";
  try {
    nameStatus = await runGit(workspaceRoot, ["diff", "HEAD", "--name-status"]);
    untracked = await runGit(workspaceRoot, ["ls-files", "--others", "--exclude-standard"]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "unsupported",
      reason: "git_command_failed",
      message
    };
  }

  const allChangedPaths = collectChangedPaths(nameStatus, untracked);
  const changedPaths = allChangedPaths.filter((path) => !isSecretPath(path));
  const untrackedSafeNames = untracked
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !isSecretPath(line));

  try {
    // Path-scoped diff only for non-secret paths so secret file bodies are never captured.
    if (changedPaths.length > 0) {
      diffText = await runGit(workspaceRoot, ["diff", "HEAD", "--", ...changedPaths]);
    } else {
      diffText = "";
    }
    if (untrackedSafeNames.length > 0) {
      diffText += `\n# untracked paths (names only)\n${untrackedSafeNames.join("\n")}\n`;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "unsupported",
      reason: "git_command_failed",
      message
    };
  }

  let pathEscapeDenied = false;
  for (const pathId of changedPaths) {
    const absolute = resolve(workspaceRoot, pathId);
    if (!isWithinRoot(workspaceRoot, absolute)) {
      pathEscapeDenied = true;
      break;
    }
  }
  if (pathEscapeDenied) {
    return {
      status: "denied",
      reason: "path_escape",
      message: "changed path escapes the workspace root"
    };
  }

  const allowed =
    options.pathPolicy.allowedPathPatterns.length === 0
      ? true
      : changedPaths.every((path) => matchesAny(path, options.pathPolicy.allowedPathPatterns));
  const forbiddenHit =
    options.pathPolicy.forbiddenPathPatterns.length > 0 &&
    changedPaths.some((path) => matchesAny(path, options.pathPolicy.forbiddenPathPatterns));

  const truncated = Buffer.byteLength(diffText, "utf8") > maxDiffBytes;
  const boundedDiff = truncated
    ? Buffer.from(diffText, "utf8").subarray(0, maxDiffBytes).toString("utf8") + "\n# truncated\n"
    : diffText;
  const diffHash = createHash("sha256").update(boundedDiff).digest("hex");
  const relativeDiffPath = join("observations", `diff-${options.checkpointId}.patch`).replaceAll("\\", "/");
  const absoluteDiffPath = join(runRoot, relativeDiffPath);
  if (!isWithinRoot(runRoot, absoluteDiffPath)) {
    return {
      status: "denied",
      reason: "path_escape",
      message: "diff pointer path escapes the run root"
    };
  }

  await mkdir(dirname(absoluteDiffPath), { recursive: true });
  await writeFile(absoluteDiffPath, boundedDiff, "utf8");

  const observation: WorkspaceObservationMetadata = {
    checkpointId: options.checkpointId,
    runId: options.runId,
    workspaceRevision: revisionResult.revision,
    changedFileSummary: {
      changedCount: changedPaths.length,
      pathIds: changedPaths
    },
    diffPointer: {
      path: relativeDiffPath,
      hash: diffHash,
      byteSize: Buffer.byteLength(boundedDiff, "utf8"),
      truncated
    },
    allowedPathStatus: allowed ? "pass" : "violation",
    forbiddenPathStatus: forbiddenHit ? "violation" : "pass",
    pathEscapeDenied: false,
    proofEvidence: false,
    proofTruth: false
  };

  const observationPath = join(runRoot, "observations", `observation-${options.checkpointId}.json`);
  await mkdir(dirname(observationPath), { recursive: true });
  await writeFile(observationPath, `${JSON.stringify(observation, null, 2)}\n`, "utf8");

  return {
    status: "ok",
    observation,
    observationPath,
    diffAbsolutePath: absoluteDiffPath
  };
}
