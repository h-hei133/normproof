/**
 * Where a workspace's NormProof configuration lives.
 *
 * One owner for the layout, because four modules need to agree on it: `init` writes these paths, the
 * judge reads them, and both gates look for their rule file. Before this module each carried its own
 * `".normproof"` literal, and `normproof judge` could not find what `normproof init` had just
 * written — the failure that duplication produces is not a style complaint.
 *
 * These are relative paths, joined against a workspace root by the caller. Nothing here touches the
 * filesystem: a contract that resolved paths would be a second containment owner, and
 * `record-paths.ts` already owns that.
 */

/** The configuration directory, relative to the workspace root. */
export const WORKSPACE_CONFIG_DIR = ".normproof";

/** Require declared workspace members, or resolve only the root package's internal specifiers. */
export type WorkspacePackageScope = true | "root-imports";

export const WORKSPACE_MANIFEST = "pnpm-workspace.yaml";

export function isWorkspaceSourceCondition(value: unknown): value is string {
  return typeof value === "string" && value.length <= 64 && !value.includes("..") &&
    /^(?:[a-zA-Z][a-zA-Z0-9_-]*|@[a-zA-Z0-9][a-zA-Z0-9_.-]*\/[a-zA-Z][a-zA-Z0-9_.-]*)$/.test(value) &&
    value !== "types" && value !== "default";
}

/** Graph exclusions use contained workspace-relative globs in both configuration files. */
export function isGraphExclusionList(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 64 && value.every(pattern =>
    typeof pattern === "string" && pattern.length <= 1024 && !/[:()[\]{}+^$|\\\p{Cc}]/u.test(pattern) &&
    pattern.split("/").every(segment => segment !== "" && segment !== "." && segment !== ".."));
}

/**
 * Files inside the configuration directory, keyed by role.
 *
 * `judgeInput` is the task manifest the judge reads; `evidenceManifest` declares what to collect;
 * `writeRules` configures the per-write gate. A packaged pack lives under `norm-packs/<id>/` because
 * that is the layout `loadNormProfileSource` already resolves.
 */
export const WORKSPACE_CONFIG_PATHS = {
  evidenceManifest: `${WORKSPACE_CONFIG_DIR}/evidence-manifest.json`,
  judgeInput: `${WORKSPACE_CONFIG_DIR}/judge-input.json`,
  writeRules: `${WORKSPACE_CONFIG_DIR}/write-rules.json`,
  ignore: `${WORKSPACE_CONFIG_DIR}/.gitignore`,
  /**
   * Quantities the workspace accepted in an earlier judgement, written by `normproof baseline accept`.
   *
   * One owner for this path because three places must agree on it: the command that writes it, the
   * generated manifest that declares it as evidence, and the reader that resolves it. A second literal
   * anywhere is how a baseline ends up written where the judge does not look.
   */
  baseline: `${WORKSPACE_CONFIG_DIR}/baseline.json`,
  /** Default output directory for a judgement, so a run does not litter the workspace root. */
  outputDir: `${WORKSPACE_CONFIG_DIR}/out`
} as const;

/** Where a generated pack's profile lives, relative to the workspace root. */
export function workspaceProfilePath(profileId: string): string {
  return `${WORKSPACE_CONFIG_DIR}/norm-packs/${profileId}/profile.json`;
}
