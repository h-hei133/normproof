import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";

/**
 * Detects the structure of a workspace so configuration can be generated for it.
 *
 * `docs/product-direction/product-thesis.md` names a user who configures nothing. Copying this
 * repository's configuration into their project would name `AGENTS.md`, `src/runtime`, and
 * `src/engine/proof/closures` — paths their project does not have — and the collector would report
 * every one as missing evidence. A judge that fails for reasons the user cannot act on is worse than
 * no judge.
 *
 * So detection is conservative by construction: it reports only what it observed, and the generator
 * writes obligations only for what was reported. What cannot be detected is omitted rather than
 * guessed. The generated configuration is smaller than a hand-authored one, and every rule in it
 * holds against a real path.
 */

/** Bounds the scan so `init` stays fast on a large repository and never walks a whole tree. */
export const WORKSPACE_SCAN_MAX_ENTRIES = 512;

/** Directory names that are never a project's own source, regardless of layout. */
const IGNORED_DIRECTORIES = new Set([
  ".git", ".hg", ".svn", "node_modules", "dist", "build", "out", "target",
  "coverage", ".next", ".nuxt", ".venv", "venv", "__pycache__", ".normproof",
  ".idea", ".vscode", ".cache", "vendor"
]);

/** Directory names that conventionally hold a project's source. */
const SOURCE_DIRECTORY_NAMES = ["src", "lib", "app", "source", "packages"];

/** Directory names that conventionally hold tests. */
const TEST_DIRECTORY_NAMES = ["test", "tests", "spec", "__tests__"];

export type DetectedWorkspace = {
  /** Top-level directory holding source, workspace-relative. Absent when none was recognized. */
  sourceRoot: string | undefined;
  /** Top-level directory holding tests, workspace-relative. Absent when none was recognized. */
  testRoot: string | undefined;
  /**
   * Immediate subdirectories of the source root — a project's own layer names.
   *
   * These are what a dependency-direction rule would be written against, and they are detected
   * rather than assumed precisely because one project's `runtime` is another's `services`.
   */
  sourceLayers: readonly string[];
  /** File extension the source predominantly uses, including the dot. Absent when unclear. */
  sourceExtension: string | undefined;
  /**
   * How many files of the dominant extension detection counted under the source root, bounded by the
   * same scan ceiling as every other observation. Absent when no dominant extension was found.
   *
   * Generation derives the volume ceiling from this number so the bound constrains growth from where
   * the codebase actually is; a literal the repository is already far from cannot fail.
   */
  sourceFileCount: number | undefined;
  /**
   * True when the count scan hit its entry ceiling before finishing, so `sourceFileCount` is a
   * floor rather than a total. Generation declines to derive a bound from a partial count.
   */
  sourceScanTruncated: boolean;
  /** True when a .specify/ directory was observed at the workspace root. */
  hasSpecify: boolean;
};

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

async function firstExistingDirectory(
  workspaceRoot: string,
  candidates: readonly string[]
): Promise<string | undefined> {
  for (const candidate of candidates) {
    if (await isDirectory(join(workspaceRoot, candidate))) return candidate;
  }
  return undefined;
}

/**
 * Counts source files by extension under a root, bounded and shallow-first.
 *
 * Generated, vendored, and build directories (`node_modules`, `dist`, `build`, `vendor`, etc.) are
 * skipped so vendored bundles are not mistaken for a project's own source language.
 *
 * Returns whether the scan hit its entry ceiling, because a truncated count must not be used to
 * derive a bound: a ceiling computed from a partial count is the inert-literal defect wearing a
 * derivation.
 */
async function dominantExtension(root: string): Promise<{
  extension: string;
  count: number;
  truncated: boolean;
} | undefined> {
  const counts = new Map<string, number>();
  const pending: string[] = [root];
  let seen = 0;
  let truncated = false;

  while (pending.length > 0 && seen < WORKSPACE_SCAN_MAX_ENTRIES) {
    const current = pending.shift() as string;
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (seen >= WORKSPACE_SCAN_MAX_ENTRIES) {
        truncated = true;
        break;
      }
      seen += 1;
      if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.has(entry.name)) pending.push(join(current, entry.name));
        continue;
      }
      if (!entry.isFile()) continue;
      const dot = entry.name.lastIndexOf(".");
      if (dot <= 0) continue;
      const extension = entry.name.slice(dot);
      counts.set(extension, (counts.get(extension) ?? 0) + 1);
    }
  }

  let best: string | undefined;
  let bestCount = 0;
  for (const [extension, count] of counts) {
    if (count > bestCount) {
      best = extension;
      bestCount = count;
    }
  }
  // Two files of a kind is a language; one is a stray. The bar sits here because it has to clear a
  // genuinely small project — a two-module workspace is exactly who this generator serves — while
  // still keeping a lone `.json` or `.md` beside no source from deciding the pattern every generated
  // obligation is written against.
  if (best === undefined || bestCount < 2) return undefined;
  return { extension: best, count: bestCount, truncated };
}

export async function detectWorkspace(workspaceRoot: string): Promise<DetectedWorkspace> {
  const sourceRoot = await firstExistingDirectory(workspaceRoot, SOURCE_DIRECTORY_NAMES);
  const testRoot = await firstExistingDirectory(workspaceRoot, TEST_DIRECTORY_NAMES);

  let sourceLayers: string[] = [];
  let dominant: { extension: string; count: number; truncated: boolean } | undefined;

  if (sourceRoot !== undefined) {
    const absoluteSource = join(workspaceRoot, sourceRoot);
    try {
      // Layer names are layout vocabulary, so this one listing keeps the ignore filter — unlike the
      // count scan, which must mirror the collector's unfiltered walk.
      sourceLayers = (await readdir(absoluteSource, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory() && !IGNORED_DIRECTORIES.has(entry.name))
        .map((entry) => entry.name)
        .sort();
    } catch {
      sourceLayers = [];
    }
    dominant = await dominantExtension(absoluteSource);
  }

  const hasSpecify = await isDirectory(join(workspaceRoot, ".specify"));

  return {
    sourceRoot,
    testRoot,
    sourceLayers: Object.freeze(sourceLayers),
    sourceExtension: dominant?.extension,
    sourceFileCount: dominant?.count,
    sourceScanTruncated: dominant?.truncated ?? false,
    hasSpecify
  };
}
