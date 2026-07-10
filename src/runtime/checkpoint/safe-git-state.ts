import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  collectChangedPaths,
  isSecretPath,
  normalizeRelPath,
  partitionSecretPaths,
  secretPathMarker
} from "./path-safety.js";

const execFileAsync = promisify(execFile);

export type SafeGitState = {
  allChangedPaths: string[];
  safeChangedPaths: string[];
  secretChangedPaths: string[];
  /** Path-scoped non-secret tracked diff only (may be empty). */
  safeTrackedDiff: string;
  /** Untracked non-secret path names only. */
  safeUntrackedNames: string[];
  /** Redacted secret path markers (no bodies). */
  secretPathMarkers: string[];
  /**
   * Deterministic dirty material for dirtyDiffHash:
   * safe tracked diff + safe untracked names + secret path markers.
   * Never includes secret file bodies.
   */
  dirtyMaterial: string;
  dirtyDiffHash: string;
};

export type SafeGitStateOptions = {
  ignoredPathPrefixes?: string[];
};

function isIgnoredPath(path: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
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

/**
 * Build secret-safe git dirty state for revision hashing and observation diffs.
 * Secret path bodies are never read; secret path names become redacted markers.
 */
export async function buildSafeGitState(
  workspaceRoot: string,
  options: SafeGitStateOptions = {}
): Promise<SafeGitState> {
  const nameStatus = await runGit(workspaceRoot, ["diff", "HEAD", "--name-status"]);
  const untrackedRaw = await runGit(workspaceRoot, ["ls-files", "--others", "--exclude-standard"]);
  const ignoredPathPrefixes = (options.ignoredPathPrefixes ?? []).map(normalizeRelPath);
  const allChangedPaths = collectChangedPaths(nameStatus, untrackedRaw).filter(
    (path) => !isIgnoredPath(path, ignoredPathPrefixes)
  );
  const { safePaths, secretPaths } = partitionSecretPaths(allChangedPaths);

  const safeUntrackedNames = untrackedRaw
    .split("\n")
    .map((line) => normalizeRelPath(line.trim()))
    .filter(
      (line) =>
        line.length > 0 &&
        !isSecretPath(line) &&
        !isIgnoredPath(line, ignoredPathPrefixes)
    )
    .sort();

  let safeTrackedDiff = "";
  if (safePaths.length > 0) {
    safeTrackedDiff = await runGit(workspaceRoot, ["diff", "HEAD", "--", ...safePaths]);
  }

  const secretPathMarkers = secretPaths.map(secretPathMarker).sort();

  const dirtyMaterial = [
    "# safe-tracked-diff",
    safeTrackedDiff,
    "# safe-untracked-names",
    safeUntrackedNames.join("\n"),
    "# secret-path-markers",
    secretPathMarkers.join("\n"),
    ""
  ].join("\n");

  const dirtyDiffHash = createHash("sha256").update(dirtyMaterial).digest("hex");

  return {
    allChangedPaths,
    safeChangedPaths: safePaths,
    secretChangedPaths: secretPaths,
    safeTrackedDiff,
    safeUntrackedNames,
    secretPathMarkers,
    dirtyMaterial,
    dirtyDiffHash
  };
}

/** Test-facing helper: dirty material string used for dirtyDiffHash (no secret bodies). */
export async function buildDirtyDiffMaterial(workspaceRoot: string): Promise<string> {
  const state = await buildSafeGitState(workspaceRoot);
  return state.dirtyMaterial;
}
