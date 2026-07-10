import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import {
  rejectUnknown,
  requireCompactId,
  requireObj,
  requireStringArray,
  unique,
  type WorkspaceRevision
} from "../../contracts/v2/common.js";
import {
  isWithinRoot,
  matchesAnyPath
} from "./path-safety.js";
import { buildSafeGitState } from "./safe-git-state.js";
import { captureWorkspaceRevision } from "./workspace-revision.js";
import { writeContainedJsonFileAtomic } from "../run-records/json-files.js";
import { validateByteLimit } from "../run-records/byte-limits.js";
import {
  assertPhysicalPathContained,
  resolveContainedRecordPath
} from "../run-records/record-paths.js";

export const DEFAULT_DIFF_BYTE_LIMIT = 64 * 1024;

export type PathPolicy = {
  allowedPathPatterns: string[];
  forbiddenPathPatterns: string[];
};

const PATH_POLICY_KEYS = new Set(["allowedPathPatterns", "forbiddenPathPatterns"]);

export function validatePathPolicy(value: unknown): PathPolicy {
  const obj = requireObj(value, "PathPolicy");
  rejectUnknown(obj, PATH_POLICY_KEYS, "PathPolicy");
  return {
    allowedPathPatterns: unique(
      requireStringArray(obj.allowedPathPatterns, "PathPolicy.allowedPathPatterns"),
      "PathPolicy.allowedPathPatterns"
    ),
    forbiddenPathPatterns: unique(
      requireStringArray(obj.forbiddenPathPatterns, "PathPolicy.forbiddenPathPatterns"),
      "PathPolicy.forbiddenPathPatterns"
    )
  };
}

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
      reason: "path_escape" | "run_root_outside_workspace";
      message: string;
    };

export { isSecretPath } from "./path-safety.js";

/**
 * Capture bounded workspace observation metadata for a checkpoint.
 * Diff bodies are non-secret only; policy status uses all changed path names.
 */
export async function captureWorkspaceObservation(options: {
  workspaceRoot: string;
  runRoot: string;
  runId: string;
  checkpointId: string;
  pathPolicy: PathPolicy;
  maxDiffBytes?: number;
}): Promise<WorkspaceObservationResult> {
  for (const [value, label, reason] of [
    [options.runId, "runId", "invalid_run_id"],
    [options.checkpointId, "checkpointId", "invalid_checkpoint_id"]
  ] as const) {
    try {
      requireCompactId(value, label);
    } catch (error) {
      return {
        status: "unsupported",
        reason,
        message: error instanceof Error ? error.message : String(error)
      };
    }
  }
  let pathPolicy: PathPolicy;
  try {
    pathPolicy = validatePathPolicy(options.pathPolicy);
  } catch (error) {
    return {
      status: "unsupported",
      reason: "invalid_path_policy",
      message: error instanceof Error ? error.message : String(error)
    };
  }
  const limit = validateByteLimit(options.maxDiffBytes, DEFAULT_DIFF_BYTE_LIMIT, "maxDiffBytes");
  if (limit.status !== "ok") {
    return {
      status: "unsupported",
      reason: "invalid_limit",
      message: limit.message
    };
  }
  const workspaceRoot = resolve(options.workspaceRoot);
  const runRoot = resolve(options.runRoot);
  const maxDiffBytes = limit.value;

  if (!isWithinRoot(workspaceRoot, runRoot)) {
    return {
      status: "denied",
      reason: "run_root_outside_workspace",
      message: "runRoot is outside workspaceRoot"
    };
  }
  try {
    await assertPhysicalPathContained(workspaceRoot, runRoot);
  } catch {
    return {
      status: "denied",
      reason: "run_root_outside_workspace",
      message: "runRoot is outside the physical workspace root"
    };
  }

  const ignoredPathPrefixes = [relative(workspaceRoot, runRoot).replaceAll("\\", "/")];

  const revisionResult = await captureWorkspaceRevision(workspaceRoot, { ignoredPathPrefixes });
  if (revisionResult.status !== "ok") {
    return {
      status: "unsupported",
      reason: revisionResult.reason,
      message: revisionResult.message
    };
  }

  let safeState;
  try {
    safeState = await buildSafeGitState(workspaceRoot, { ignoredPathPrefixes });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "unsupported",
      reason: "git_command_failed",
      message
    };
  }

  // Policy status uses all changed path names (including secret names).
  const policyPaths = safeState.allChangedPaths;

  let pathEscapeDenied = false;
  for (const pathId of policyPaths) {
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
    pathPolicy.allowedPathPatterns.length === 0
      ? true
      : policyPaths.every((path) => matchesAnyPath(path, pathPolicy.allowedPathPatterns));
  const forbiddenHit =
    pathPolicy.forbiddenPathPatterns.length > 0 &&
    policyPaths.some((path) => matchesAnyPath(path, pathPolicy.forbiddenPathPatterns));

  // Diff body: non-secret only.
  let diffText = safeState.safeTrackedDiff;
  if (safeState.safeUntrackedNames.length > 0) {
    diffText += `\n# untracked paths (names only)\n${safeState.safeUntrackedNames.join("\n")}\n`;
  }

  const diffBuffer = Buffer.from(diffText, "utf8");
  const truncated = diffBuffer.byteLength > maxDiffBytes;
  const boundedDiff = truncated ? diffBuffer.subarray(0, maxDiffBytes) : diffBuffer;
  const diffHash = createHash("sha256").update(boundedDiff).digest("hex");
  const relativeDiffPath = join("observations", `diff-${options.checkpointId}.patch`).replaceAll("\\", "/");
  const absoluteDiffPath = resolveContainedRecordPath(runRoot, relativeDiffPath);
  if (!isWithinRoot(runRoot, absoluteDiffPath)) {
    return {
      status: "denied",
      reason: "path_escape",
      message: "diff pointer path escapes the run root"
    };
  }

  try {
    await assertPhysicalPathContained(runRoot, absoluteDiffPath);
  } catch {
    return {
      status: "denied",
      reason: "path_escape",
      message: "diff pointer path is not physically contained by runRoot"
    };
  }
  try {
    await mkdir(dirname(absoluteDiffPath), { recursive: true });
    await assertPhysicalPathContained(runRoot, absoluteDiffPath);
    await writeFile(absoluteDiffPath, boundedDiff);
    await assertPhysicalPathContained(runRoot, absoluteDiffPath);
  } catch (error) {
    return {
      status: "unsupported",
      reason: "observation_write_failed",
      message: error instanceof Error ? error.message : String(error)
    };
  }

  // pathIds list all changed names (including secret names) for awareness; bodies never stored.
  const observation: WorkspaceObservationMetadata = {
    checkpointId: options.checkpointId,
    runId: options.runId,
    workspaceRevision: revisionResult.revision,
    changedFileSummary: {
      changedCount: policyPaths.length,
      pathIds: policyPaths
    },
    diffPointer: {
      path: relativeDiffPath,
      hash: diffHash,
      byteSize: boundedDiff.byteLength,
      truncated
    },
    allowedPathStatus: allowed ? "pass" : "violation",
    forbiddenPathStatus: forbiddenHit ? "violation" : "pass",
    pathEscapeDenied: false,
    proofEvidence: false,
    proofTruth: false
  };

  const observationPath = resolveContainedRecordPath(
    runRoot,
    "observations",
    `observation-${options.checkpointId}.json`
  );
  try {
    await assertPhysicalPathContained(runRoot, observationPath);
  } catch {
    return {
      status: "denied",
      reason: "path_escape",
      message: "observation path is not physically contained by runRoot"
    };
  }
  try {
    await writeContainedJsonFileAtomic(runRoot, observationPath, observation);
  } catch (error) {
    return {
      status: "unsupported",
      reason: "observation_write_failed",
      message: error instanceof Error ? error.message : String(error)
    };
  }

  return {
    status: "ok",
    observation,
    observationPath,
    diffAbsolutePath: absoluteDiffPath
  };
}
