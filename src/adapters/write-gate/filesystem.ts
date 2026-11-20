import { lstat, opendir } from "node:fs/promises";
import { posix, relative, resolve, sep } from "node:path";
import type { WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import { assertPhysicalPathContained, isWithinRoot } from "../../runtime/run-records/record-paths.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";
import { candidatePaths, resolveSpecifier } from "../sidecar-file/module-graph.js";

export const WRITE_GATE_MAX_DIRECTORY_ENTRIES = 4_096;

type Failure = { failure: string };

export async function inspectWriteTarget(
  workspace: string, path: string
): Promise<{ relativePath: string; isNewFile: boolean } | Failure> {
  const absolute = resolve(workspace, path);
  if (!isWithinRoot(workspace, absolute)) return { failure: "proposed write resolves outside the workspace" };
  try {
    await assertPhysicalPathContained(workspace, absolute);
  } catch {
    return { failure: "unknown: proposed write target physical containment could not be determined" };
  }
  const relativePath = relative(workspace, absolute).split(sep).join("/");
  try {
    const target = await lstat(absolute);
    // The prepared spelling does not establish whether a host follows or replaces a leaf link.
    if (target.isSymbolicLink()) return { failure: "unknown: proposed write target is a symbolic link" };
    if (!target.isFile()) return { failure: "unknown: proposed write target is not a regular file" };
    return { relativePath, isNewFile: false };
  } catch (error) {
    if (error !== null && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      return { relativePath, isNewFile: true };
    }
    return { failure: "unknown: proposed write target could not be inspected" };
  }
}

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

type DirectoryListing = { files: ReadonlySet<string>; symbolicLinks: ReadonlySet<string> };
type DirectoryRead = DirectoryListing | "missing" | null;

async function readDirectory(workspace: string, directory: string): Promise<DirectoryRead> {
  const absolute = resolve(workspace, directory);
  try {
    await assertPhysicalPathContained(workspace, absolute);
  } catch {
    return null;
  }
  let handle;
  try {
    handle = await opendir(absolute);
  } catch (error) {
    if (error !== null && typeof error === "object" && "code" in error &&
      (error.code === "ENOENT" || error.code === "ENOTDIR")) return "missing";
    return null;
  }
  const files = new Set<string>();
  const symbolicLinks = new Set<string>();
  let visited = 0;
  try {
    for await (const entry of handle) {
      if (++visited > WRITE_GATE_MAX_DIRECTORY_ENTRIES) return null;
      if (entry.isFile()) files.add(entry.name);
      else if (entry.isSymbolicLink()) symbolicLinks.add(entry.name);
    }
  } catch {
    return null;
  }
  return { files, symbolicLinks };
}

/** Shares the checked listing across imports and ceiling rules for a single target. */
export class WriteDirectories {
  private readonly listings = new Map<string, DirectoryRead>();

  constructor(private readonly workspace: string) {}

  private async names(directory: string): Promise<DirectoryRead> {
    const known = this.listings.get(directory);
    if (known !== undefined) return known;
    const listing = await readDirectory(this.workspace, directory);
    this.listings.set(directory, listing);
    return listing;
  }

  private async resolveImport(from: string, specifier: string): Promise<{ target: string | null } | Failure> {
    const resolved = resolveSpecifier(from, specifier);
    if (resolved === null) return { target: null };
    const candidates = candidatePaths(resolved, specifier);
    if (candidates.length === 1) return { target: resolved };

    for (const candidate of candidates) {
      const names = await this.names(posix.dirname(candidate));
      if (names === null) return { failure: "unknown: proposed import target could not be determined" };
      if (names === "missing") continue;
      const name = posix.basename(candidate);
      if (names.symbolicLinks.has(name)) return { failure: "unknown: proposed import target is a symbolic link" };
      if (names.files.has(name)) return { target: candidate };
    }
    // Known absence retains the lexical path without asserting target existence.
    return { target: resolved };
  }

  async imports(path: string, specifiers: readonly string[]): Promise<{ declaredImports: string[] } | Failure> {
    const declaredImports: string[] = [];
    for (const specifier of specifiers) {
      const resolved = await this.resolveImport(path, specifier);
      if ("failure" in resolved) return resolved;
      if (resolved.target !== null) declaredImports.push(resolved.target);
    }
    return { declaredImports };
  }

  async counts(path: string, rules: WriteRuleSet): Promise<{ directoryCounts: Record<string, number> } | Failure> {
    const directory = posix.dirname(path);
    const target = posix.basename(path);
    const directoryCounts: Record<string, number> = {};
    for (const rule of rules.rules) {
      if (rule.kind !== "directoryCeiling") continue;
      const matcher = globPatternToRegExp(rule.pattern);
      if (!matcher.test(path)) continue;
      const prefix = literalPrefix(rule.pattern);
      if (prefix.length > 0 && directory !== prefix && !directory.startsWith(`${prefix}/`)) {
        return { failure: "unknown: directory ceiling could not be measured" };
      }
      const listing = await this.names(directory);
      if (listing === null || listing === "missing") return { failure: "unknown: directory ceiling could not be measured" };
      let count = 0;
      for (const name of listing.files) {
        if (name !== target && matcher.test(directory === "." ? name : `${directory}/${name}`)) count += 1;
      }
      directoryCounts[rule.id] = count;
    }
    return { directoryCounts };
  }
}
