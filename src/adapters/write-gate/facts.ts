import { readdir, stat } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import type { ProposedWrite } from "../../contracts/hooks/write-gate-contracts.js";
import type { WriteRule, WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import type { WriteGateFacts } from "../../runtime/write-gate/decision.js";
import { resolveSpecifier, candidatePaths } from "../sidecar-file/module-graph.js";
import { assertPhysicalPathContained, isWithinRoot } from "../../runtime/run-records/record-paths.js";
import { parseModuleSource } from "../sidecar-file/source-parser.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";

/**
 * Gathers the facts a write-gate decision needs from a proposed write.
 *
 * Every workspace read is here, and every one is bounded: at most one `stat` on the target, one
 * `readdir` per `directoryCeiling` rule whose pattern the write matches, and one `readdir` per
 * distinct directory that a `.js`/`.jsx`/`.mjs`/`.cjs` specifier points into. Nothing walks a tree.
 * That bound is what separates this path from evidence collection, which measured ~375 ms on this
 * repository — a cost a per-write gate cannot pay. Listing a directory once per directory, rather
 * than stating once per import, keeps a 51-import file at ~0.7 ms instead of ~10 ms.
 *
 * Import extraction reuses the scanner the module-graph collector already owns, and candidate
 * selection reuses `candidatePaths`, so the gate and the judge agree on what an import *is* and on
 * which file it may name. A second scanner or a second candidate policy would let a write pass the
 * gate and fail CI on the same edge, which is worse than having no gate on that class.
 */

/** Bounds how many entries one directory listing contributes, so a huge directory cannot stall the gate. */
export const WRITE_GATE_MAX_DIRECTORY_ENTRIES = 4_096;

/** Source extensions whose authored form may differ from the file that actually exists. */
const RESOLVED_EXTENSIONS = [".js", ".jsx", ".mjs", ".cjs"] as const;

function toPosix(path: string): string {
  return sep === "/" ? path : path.split(sep).join("/");
}

/** The literal directory prefix of a glob: the leading segments before the first wildcard. */
function literalPrefix(pattern: string): string {
  const segments = pattern.split("/");
  const literal: string[] = [];
  for (const segment of segments) {
    if (segment.includes("*") || segment.includes("?")) break;
    literal.push(segment);
  }
  if (literal.length === segments.length) literal.pop();
  return literal.join("/");
}

/** Whether a rule needs the complete proposed content before it can be evaluated. */
function contentRuleApplies(rule: WriteRule, relativePath: string): boolean {
  switch (rule.kind) {
    case "forbiddenImport":
      return globPatternToRegExp(rule.from).test(relativePath);
    case "moduleFunctionCeiling":
      return rule.pattern === undefined || globPatternToRegExp(rule.pattern).test(relativePath);
    default:
      return false;
  }
}

/**
 * Directory listings, one per directory, shared by every specifier that points into it.
 *
 * A `null` value means the directory could not be listed or exceeded the entry bound. Callers treat
 * that as "membership unknown" rather than "empty", the same contract `countDirectoryFiles` uses.
 */
class DirectoryIndex {
  private readonly listings = new Map<string, ReadonlySet<string> | null>();

  constructor(private readonly workspaceRoot: string) {}

  /** Names present in `directory`, or null when it could not be listed. */
  async names(directory: string): Promise<ReadonlySet<string> | null> {
    const cached = this.listings.get(directory);
    if (cached !== undefined) return cached;
    let entries;
    try {
      entries = await readdir(resolve(this.workspaceRoot, directory), { withFileTypes: true });
    } catch {
      this.listings.set(directory, null);
      return null;
    }
    const names = entries.length > WRITE_GATE_MAX_DIRECTORY_ENTRIES
      ? null
      : new Set(entries.filter(entry => entry.isFile()).map(entry => entry.name));
    this.listings.set(directory, names);
    return names;
  }
}

/**
 * The path an import names, chosen from the candidates the graph would also consider.
 *
 * The ambiguity is real: in a TypeScript project `import "./x.js"` names `x.ts`, and in a plain
 * JavaScript project it names `x.js`. Neither the specifier nor the workspace config settles it, so
 * the filesystem is asked — the same authority TypeScript and Node consult. The first candidate
 * that exists wins, which gives `.ts` precedence over a build-emitted `.js` exactly as the graph's
 * fixed candidate order does.
 *
 * When no candidate exists the answer is undecidable. The lexical `.ts` mapping is returned because
 * that is what the resolver produced, and the contract states the gate does not assert target
 * existence; inventing a second path here would only move the guess.
 */
async function resolveImportTarget(
  index: DirectoryIndex,
  fromModule: string,
  specifier: string
): Promise<string | null> {
  const resolved = resolveSpecifier(fromModule, specifier);
  if (resolved === null) return null;
  if (!RESOLVED_EXTENSIONS.some(extension => specifier.endsWith(extension))) return resolved;

  for (const candidate of candidatePaths(resolved, specifier)) {
    const directory = dirname(candidate);
    const names = await index.names(directory === "" ? "." : directory);
    if (names === null) return resolved;
    if (names.has(candidate.split("/").pop()!)) return candidate;
  }
  return resolved;
}


/**
 * Counts existing files matching a ceiling rule's pattern in the write's own directory.
 *
 * Scoped to one directory rather than the pattern's whole span: a ceiling is a property of a
 * directory, and listing only the write's parent keeps the cost independent of repository size. The
 * file being written is excluded so a replacement is never counted twice.
 *
 * Returns null when the directory cannot be listed. The caller turns that into a typed unknown
 * result, because an unknown count is not a count of zero.
 */
async function countDirectoryFiles(
  workspaceRoot: string,
  relativePath: string,
  pattern: string
): Promise<number | null> {
  const directory = dirname(relativePath);
  // A ceiling on `src/core/*.ts` must not be evaluated against a write to `src/runtime/`, so the
  // pattern's literal prefix has to actually contain this write's directory.
  const prefix = literalPrefix(pattern);
  if (prefix.length > 0 && directory !== prefix && !directory.startsWith(`${prefix}/`)) return null;

  const absoluteDirectory = resolve(workspaceRoot, directory);
  if (!isWithinRoot(workspaceRoot, absoluteDirectory)) return null;

  let entries;
  try {
    entries = await readdir(absoluteDirectory, { withFileTypes: true });
  } catch {
    return null;
  }
  if (entries.length > WRITE_GATE_MAX_DIRECTORY_ENTRIES) return null;

  const matcher = globPatternToRegExp(pattern);
  const target = relativePath.split("/").pop();
  let count = 0;
  for (const entry of entries) {
    if (!entry.isFile() || entry.name === target) continue;
    if (matcher.test(directory === "." ? entry.name : `${directory}/${entry.name}`)) count += 1;
  }
  return count;
}

export type WriteGateFactsResult =
  | { facts: WriteGateFacts }
  /** The write could not be turned into facts. The caller allows and reports the cause. */
  | { failure: string };

/**
 * Turns a proposed write into the facts a decision needs.
 *
 * A write resolving outside the workspace produces a failure rather than a denial. That may read as
 * lenient, but a path outside the workspace is outside what these rules describe, and the host's own
 * permission flow — which the gate falls through to by staying silent — is the owner of that question.
 */
export async function collectWriteGateFacts(
  write: ProposedWrite,
  workspaceRoot: string,
  rules: WriteRuleSet
): Promise<WriteGateFactsResult> {
  const absolutePath = resolve(workspaceRoot, write.path);
  if (!isWithinRoot(workspaceRoot, absolutePath)) {
    return { failure: "proposed write resolves outside the workspace" };
  }
  // The parent must be physically contained: a symbolic link inside the workspace can point out of
  // it, and `resolve` is lexical. The target itself may not exist yet, so its parent is what is
  // checked, reusing the containment owner rather than adding a second one.
  try {
    await assertPhysicalPathContained(workspaceRoot, dirname(absolutePath));
  } catch {
    return { failure: "proposed write resolves outside the workspace" };
  }

  const relativePath = toPosix(relative(workspaceRoot, absolutePath));

  let isNewFile = true;
  try {
    isNewFile = !(await stat(absolutePath)).isFile();
  } catch {
    isNewFile = true;
  }

  // Imports and declaration counts come from the content the host reported. A tool that edits
  // without sending full content leaves an applicable content rule undecidable. Preserve that
  // uncertainty instead of turning missing input into an empty set that can be reported as clean.
  if (write.content === undefined && rules.rules.some(rule => contentRuleApplies(rule, relativePath))) {
    return { failure: "unknown: proposed content was not provided" };
  }

  const declaredImports: string[] = [];
  const parsed = write.content === undefined ? undefined : parseModuleSource(write.content, relativePath);
  if (parsed && parsed.status !== "parsed") return { failure: parsed.failure };
  if (parsed) {
    if (parsed.unresolved.length > 0) return { failure: "invalid: proposed dependencies cannot be fully determined" };
    // Imports and declaration counts come from the content the host reported. Which file a `.js`
    // specifier names depends on the project, so the candidates the graph would consider are
    // resolved against the workspace's own directory listings. The gate still has no captured
    // module set, so a directory that cannot be listed leaves the lexical answer in place and the
    // contract keeps saying target existence is not asserted here.
    const index = new DirectoryIndex(workspaceRoot);
    for (const specifier of parsed.specifiers) {
      const resolved = await resolveImportTarget(index, relativePath, specifier);
      if (resolved !== null) declaredImports.push(resolved);
    }
  }

  const directoryCounts: Record<string, number> = {};
  for (const rule of rules.rules) {
    if (rule.kind !== "directoryCeiling") continue;
    // A replacement does not change the directory count, so it does not need a listing. A new
    // file whose applicable listing cannot be read remains unknown; it must not become a clean
    // result merely because the count was omitted.
    if (!isNewFile || !globPatternToRegExp(rule.pattern).test(relativePath)) continue;
    const count = await countDirectoryFiles(workspaceRoot, relativePath, rule.pattern);
    if (count === null) return { failure: "unknown: directory ceiling could not be measured" };
    directoryCounts[rule.id] = count;
  }

  const wantsFunctionCount = rules.rules.some((rule) => rule.kind === "moduleFunctionCeiling");
  const declaredFunctionCount = wantsFunctionCount ? parsed?.functions.length : undefined;

  return {
    facts: {
      relativePath,
      declaredImports,
      directoryCounts,
      isNewFile,
      ...(declaredFunctionCount !== undefined ? { declaredFunctionCount } : {})
    }
  };
}
