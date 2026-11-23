import { lstat, readdir } from "node:fs/promises";
import { join } from "node:path";
import type { WorkspacePackageScope } from "../../contracts/base/workspace-config.js";
import type { CaptureObservation } from "../sidecar-file/capture.js";
import { readTsconfigPaths, readWorkspacePackages, type PublicEntry, type WorkspacePackages } from "../sidecar-file/workspace/exports.js";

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
  /** Declared named packages, including packages outside the main source directory. */
  packageRoots?: readonly string[];
  workspacePackages?: WorkspacePackageScope;
  workspaceSourceCondition?: string;
  tsconfigPath?: string;
  tsconfigAliasesUnavailable?: true;
  discoveryFailure?: string;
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
  mixedTypeScript?: true;
  /**
   * How many files of the dominant extension detection counted under the source root, bounded by the
   * same scan ceiling as every other observation. Absent when no dominant extension was found.
   *
   * This is a discovery observation. It is neither a quality ceiling nor an accepted baseline.
   */
  sourceFileCount: number | undefined;
  /**
   * True when the count scan hit its entry ceiling before finishing, so `sourceFileCount` is a
   * floor rather than a total. Generation reports this uncertainty independently of judgement.
   */
  sourceScanTruncated: boolean;
  /** True when a .specify/ directory was observed at the workspace root. */
  hasSpecify: boolean;
};

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await lstat(path)).isDirectory();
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
 * Returns whether the scan hit its entry ceiling so a partial observation remains attributable.
 */
type ExtensionObservation = {
  extension: string;
  count: number;
  truncated: boolean;
  mixedTypeScript?: true;
};

async function dominantExtension(roots: readonly string[], typescriptOnly = false): Promise<ExtensionObservation | undefined> {
  const counts = new Map<string, number>();
  const pending = [...roots];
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
      if (typescriptOnly && extension !== ".ts" && extension !== ".tsx") continue;
      counts.set(extension, (counts.get(extension) ?? 0) + 1);
    }
  }

  const ts = counts.get(".ts") ?? 0;
  const tsx = counts.get(".tsx") ?? 0;
  const mixedTypeScript = ts > 0 && tsx > 0;
  if (mixedTypeScript) {
    counts.set(".ts", ts + tsx);
    counts.delete(".tsx");
  }
  let best: string | undefined;
  let bestCount = 0;
  for (const [extension, count] of counts) {
    if (count > bestCount) {
      best = extension;
      bestCount = count;
    }
  }
  // Two files of a language establish a scope in undeclared trees. The bar has to clear a
  // genuinely small project — a two-module workspace is exactly who this generator serves — while
  // still keeping a lone `.json` or `.md` beside no source from deciding the pattern every generated
  // obligation is written against.
  if (best === undefined || (!typescriptOnly && bestCount < 2)) return undefined;
  return { extension: best, count: bestCount, truncated: truncated || pending.length > 0,
    ...(best === ".ts" && mixedTypeScript ? { mixedTypeScript: true } : {}) };
}

/** Adopt a condition that selects TypeScript source while preserving already resolvable entries. */
function selectsWorkspaceSource(automatic: WorkspacePackages, explicit: WorkspacePackages): boolean {
  if (automatic.size !== explicit.size || automatic.subpathImports?.size !== explicit.subpathImports?.size) return false;
  let selected = false;
  const preserves = (previous: PublicEntry, next: PublicEntry | undefined) => {
    if (!next || (previous.source && !next.source) || (previous.types && !next.types)) return false;
    if (next.source && previous.source !== next.source) {
      if (!/\.(?:[cm]?ts|tsx)$/.test(next.source) || /\.d\.[cm]?ts$/.test(next.source)) return false;
      selected = true;
    }
    return true;
  };
  for (const [name, entries] of automatic) {
    const selectedEntries = explicit.get(name);
    if (!selectedEntries || entries.size !== selectedEntries.size) return false;
    for (const [specifier, entry] of entries) if (!preserves(entry, selectedEntries.get(specifier))) return false;
  }
  for (const [owner, imports] of automatic.subpathImports ?? []) {
    const selectedImports = explicit.subpathImports?.get(owner);
    if (!selectedImports || imports.length !== selectedImports.length) return false;
    for (const [index, rule] of imports.entries()) {
      const next = selectedImports[index];
      if (next?.pattern !== rule.pattern || !preserves(rule.entry, next.entry)) return false;
    }
  }
  return selected;
}

export async function detectWorkspace(workspaceRoot: string): Promise<DetectedWorkspace> {
  const sourceRoot = await firstExistingDirectory(workspaceRoot, SOURCE_DIRECTORY_NAMES);
  const testRoot = await firstExistingDirectory(workspaceRoot, TEST_DIRECTORY_NAMES);
  const observation: CaptureObservation = { sources: Object.create(null), paths: [], limits: {} };
  const declarations = await readWorkspacePackages(workspaceRoot, undefined, observation, { discover: true });
  const packageRoots = "packages" in declarations ? declarations.packages.roots ?? [] : [];
  const workspacePackages = packageRoots.length > 0 ? true :
    "packages" in declarations && declarations.packages.subpathImports?.has("") ? "root-imports" : undefined;
  const tsconfig = await readTsconfigPaths(workspaceRoot, "tsconfig.json", observation);
  const tsconfigPath = "config" in tsconfig && (tsconfig.config.hasBaseUrl || tsconfig.config.rules.length > 0)
    ? "tsconfig.json" : undefined;
  const tsconfigAliasesUnavailable = "failure" in tsconfig && tsconfig.externalPresetWithoutPaths;
  const discoveryFailure = "failure" in declarations ? declarations.failure
    : "failure" in tsconfig && !tsconfig.missingRoot && !tsconfigAliasesUnavailable ? tsconfig.failure : undefined;
  let workspaceSourceCondition: string | undefined;
  if (workspacePackages && "packages" in declarations && "config" in tsconfig && tsconfig.sourceCondition !== undefined) {
    const selected = await readWorkspacePackages(workspaceRoot, tsconfig.sourceCondition, observation, { scope: workspacePackages });
    if ("packages" in selected && selectsWorkspaceSource(declarations.packages, selected.packages)) {
      workspaceSourceCondition = tsconfig.sourceCondition;
    }
  }

  let sourceLayers: string[] = [];
  let dominant: ExtensionObservation | undefined;

  if (packageRoots.length > 0) {
    const roots = packageRoots.filter(directory => !packageRoots.some(parent =>
      parent !== directory && (parent === "" || directory.startsWith(`${parent}/`))));
    dominant = await dominantExtension(roots.map(directory => join(workspaceRoot, directory)), true);
  } else if (sourceRoot !== undefined) {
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
    dominant = await dominantExtension([absoluteSource]);
  }

  const hasSpecify = await isDirectory(join(workspaceRoot, ".specify"));

  return {
    sourceRoot,
    ...(packageRoots.length ? { packageRoots } : {}),
    ...(workspacePackages ? { workspacePackages } : {}),
    ...(workspaceSourceCondition ? { workspaceSourceCondition } : {}),
    ...(tsconfigPath ? { tsconfigPath } : {}),
    ...(tsconfigAliasesUnavailable ? { tsconfigAliasesUnavailable } : {}),
    ...(discoveryFailure ? { discoveryFailure } : {}),
    testRoot,
    sourceLayers: Object.freeze(sourceLayers),
    sourceExtension: dominant?.extension,
    ...(dominant?.mixedTypeScript ? { mixedTypeScript: true } : {}),
    sourceFileCount: dominant?.count,
    sourceScanTruncated: dominant?.truncated ?? false,
    hasSpecify
  };
}
