import { readdir, stat } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";
import type { ProposedWrite } from "../../contracts/hooks/write-gate-contracts.js";
import type { WriteRule, WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import type { WriteGateFacts } from "../../runtime/write-gate/decision.js";
import { resolveSpecifier } from "../sidecar-file/module-graph.js";
import { assertPhysicalPathContained, isWithinRoot } from "../../runtime/run-records/record-paths.js";
import { parseModuleSource } from "../sidecar-file/source-parser.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";

/**
 * Gathers the facts a write-gate decision needs from a proposed write.
 *
 * Every workspace read is here, and every one is bounded: at most one `stat` on the target and one
 * `readdir` per `directoryCeiling` rule whose pattern the write matches. Nothing walks a tree. That
 * bound is what separates this path from evidence collection, which measured ~375 ms on this
 * repository — a cost a per-write gate cannot pay.
 *
 * Import extraction reuses the scanner the module-graph collector already owns, so the gate and the
 * judge agree on what an import *is*. A second scanner would let a write pass the gate and fail CI on
 * the same edge, which is worse than having no gate on that class.
 */

/** Bounds how many entries one directory listing contributes, so a huge directory cannot stall the gate. */
export const WRITE_GATE_MAX_DIRECTORY_ENTRIES = 4_096;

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
    // Write facts use the shared lexical mapping as the proposed import path. They do not have the
    // graph's captured module set, so candidate fallback (TSX/index) and target existence remain
    // graph-scope questions; this keeps one resolver without pretending the consumers have one scope.
    for (const specifier of parsed.specifiers) {
      const resolved = resolveSpecifier(relativePath, specifier);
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
