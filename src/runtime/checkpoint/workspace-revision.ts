import { access } from "node:fs/promises";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { WorkspaceRevision } from "../../contracts/v2/common.js";
import { buildSafeGitState, type SafeGitStateOptions } from "./safe-git-state.js";

const execFileAsync = promisify(execFile);

export type WorkspaceRevisionOk = {
  status: "ok";
  revision: WorkspaceRevision;
};

export type WorkspaceRevisionUnsupported = {
  status: "unsupported";
  reason: "not_a_git_workspace" | "git_command_failed";
  message: string;
};

export type WorkspaceRevisionResult = WorkspaceRevisionOk | WorkspaceRevisionUnsupported;

async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Capture HEAD sha and a secret-safe dirtyDiffHash for git workspaces.
 * dirtyDiffHash is derived from non-secret path-scoped diffs plus redacted secret
 * path markers — never secret file bodies. Non-git returns unsupported.
 */
export async function captureWorkspaceRevision(
  workspaceRoot: string,
  options: SafeGitStateOptions = {}
): Promise<WorkspaceRevisionResult> {
  const gitDir = join(workspaceRoot, ".git");
  if (!(await pathExists(gitDir))) {
    return {
      status: "unsupported",
      reason: "not_a_git_workspace",
      message: "workspace is not a git repository"
    };
  }

  try {
    const head = await execFileAsync("git", ["rev-parse", "HEAD"], {
      cwd: workspaceRoot,
      maxBuffer: 1024 * 1024,
      env: { ...process.env, GIT_OPTIONAL_LOCKS: "0" }
    });
    const headSha = head.stdout.trim();
    if (!/^[a-f0-9]{7,128}$/i.test(headSha)) {
      return {
        status: "unsupported",
        reason: "git_command_failed",
        message: "git rev-parse HEAD returned an invalid sha"
      };
    }

    const safeState = await buildSafeGitState(workspaceRoot, options);
    return {
      status: "ok",
      revision: {
        headSha,
        dirtyDiffHash: safeState.dirtyDiffHash
      }
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      status: "unsupported",
      reason: "git_command_failed",
      message
    };
  }
}

export function revisionsEqual(a: WorkspaceRevision, b: WorkspaceRevision): boolean {
  return a.headSha === b.headSha && a.dirtyDiffHash === b.dirtyDiffHash;
}
