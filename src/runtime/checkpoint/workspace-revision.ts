import { createHash } from "node:crypto";
import { access } from "node:fs/promises";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { WorkspaceRevision } from "../../contracts/v2/common.js";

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

async function runGit(workspaceRoot: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync("git", args, {
    cwd: workspaceRoot,
    maxBuffer: 2 * 1024 * 1024,
    env: {
      ...process.env,
      GIT_OPTIONAL_LOCKS: "0"
    }
  });
}

/**
 * Capture HEAD sha and a hash of the dirty worktree diff for git workspaces.
 * Non-git workspaces return a controlled unsupported result.
 */
export async function captureWorkspaceRevision(workspaceRoot: string): Promise<WorkspaceRevisionResult> {
  const gitDir = join(workspaceRoot, ".git");
  if (!(await pathExists(gitDir))) {
    return {
      status: "unsupported",
      reason: "not_a_git_workspace",
      message: "workspace is not a git repository"
    };
  }

  try {
    const head = await runGit(workspaceRoot, ["rev-parse", "HEAD"]);
    const headSha = head.stdout.trim();
    if (!/^[a-f0-9]{7,128}$/i.test(headSha)) {
      return {
        status: "unsupported",
        reason: "git_command_failed",
        message: "git rev-parse HEAD returned an invalid sha"
      };
    }

    // Include tracked dirty content and a stable listing of untracked paths (names only).
    const diff = await runGit(workspaceRoot, ["diff", "HEAD"]);
    const untracked = await runGit(workspaceRoot, ["ls-files", "--others", "--exclude-standard"]);
    const dirtyMaterial = `${diff.stdout}\n# untracked\n${untracked.stdout}`;
    const dirtyDiffHash = createHash("sha256").update(dirtyMaterial).digest("hex");

    return {
      status: "ok",
      revision: {
        headSha,
        dirtyDiffHash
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
