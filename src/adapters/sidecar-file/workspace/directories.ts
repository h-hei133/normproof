import { statSync } from "node:fs";
import { lstat, opendir } from "node:fs/promises";
import { resolve } from "node:path";
import { isModuleGraphPath } from "../../../contracts/sidecar/module-graph.js";
import { assertOrdinaryDirectoryPathContained } from "../../../runtime/run-records/record-paths.js";
import { compareUnicodeCodeUnits } from "../../../utils/canonical-json.js";
import { globPatternToRegExp } from "../../../utils/glob-pattern.js";

export const MAX_PACKAGES = 256;
const MAX_GLOB_ENTRIES = 4096;
const IGNORED_GLOB_DIRS = new Set([".git", "node_modules", "dist", "build", "out", ".normproof", ".tmp"]);
const ENTRY_LIMIT = { failure: "oversized: workspace glob exceeds directory-entry ceiling" };
const PACKAGE_LIMIT = { failure: "oversized: workspace package count exceeds its ceiling" };
const MANIFEST = "package.json";

type Failure = { failure: string };
type Segments = readonly (RegExp | "**")[];

export function isPackagePath(value: string): boolean {
  return isModuleGraphPath(value) && Buffer.byteLength(value) <= 1024 &&
    !/[\\:%?#*\[\]{}]/.test(value) && value.split("/").every(part =>
      part !== "" && part !== "." && part !== ".." && part.toLowerCase() !== "node_modules");
}

export function isWorkspaceDeclaration(value: unknown): value is string {
  if (typeof value !== "string" || Buffer.byteLength(value) > 1024) return false;
  const pattern = value.startsWith("!") ? value.slice(1) : value;
  if (pattern === ".") return true;
  return !pattern.startsWith("!") && pattern.split("/").every(segment =>
    segment === "**" || (segment.indexOf("*") === segment.lastIndexOf("*") && isPackagePath(segment.replace("*", "_"))));
}

function joinPath(parent: string, name: string): string {
  return parent ? `${parent}/${name}` : name;
}

function missing(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | undefined)?.code === "ENOENT";
}

// A globstar can consume a component or advance without consuming one. Keep positions unique.
function advance(segments: Segments, positions: readonly number[], name?: string): number[] {
  const next = new Set<number>();
  for (const index of positions) {
    const segment = segments[index];
    if (name === undefined || segment === "**") next.add(index);
    else if (segment?.test(name)) next.add(index + 1);
  }
  for (const index of next) if (segments[index] === "**") next.add(index + 1);
  return [...next];
}

function matches(segments: Segments, directory: string): boolean {
  let positions = advance(segments, [0]);
  for (const name of directory.split("/")) positions = advance(segments, positions, name);
  return positions.includes(segments.length);
}

function overlayChildren(overlay?: ReadonlyMap<string, string | null>): Map<string, Set<string>> | Failure {
  const directories = new Map<string, Set<string>>();
  let entries = 0;
  for (const [file, content] of overlay ?? []) {
    if (content === null || !file.endsWith(`/${MANIFEST}`) || !isPackagePath(file)) continue;
    let parent = "";
    for (const name of file.split("/").slice(0, -1)) {
      if (IGNORED_GLOB_DIRS.has(name)) break;
      const children = directories.get(parent) ?? new Set<string>();
      if (!children.has(name) && ++entries > MAX_GLOB_ENTRIES) return ENTRY_LIMIT;
      children.add(name);
      directories.set(parent, children);
      parent = joinPath(parent, name);
    }
  }
  return directories;
}

async function hasManifest(root: string, directory: string, overlay?: ReadonlyMap<string, string | null>): Promise<boolean | Failure> {
  const file = joinPath(directory, MANIFEST);
  if (overlay?.has(file)) return overlay.get(file) !== null;
  try {
    const info = await lstat(resolve(root, file));
    return info.isFile() ? true : { failure: "denied: workspace package manifest must be an ordinary file" };
  } catch (error) {
    return missing(error) ? false : { failure: "unreadable: workspace package manifest could not be inspected" };
  }
}

/** Expands contained package directories in declaration order using one budget for all scans. */
export async function expandWorkspaceDirectories(
  root: string, declarations: readonly string[], overlay?: ReadonlyMap<string, string | null>
): Promise<{ directories: string[] } | Failure> {
  const virtual = overlayChildren(overlay);
  if ("failure" in virtual) return virtual;
  const resolved = new Set<string>();
  const listings = new Map<string, readonly string[]>();
  let visited = 0;
  const children = async (directory: string): Promise<readonly string[] | Failure> => {
    const cached = listings.get(directory);
    if (cached) return cached;
    const absolute = resolve(root, directory);
    try {
      if (directory) await assertOrdinaryDirectoryPathContained(root, absolute);
      else if (!(await lstat(absolute)).isDirectory()) throw new Error("not an ordinary directory");
    } catch {
      return { failure: "denied: workspace glob directory is outside the workspace or is not an ordinary directory" };
    }
    const names = new Set<string>();
    try {
      const handle = await opendir(absolute);
      for await (const entry of handle) {
        if (++visited > MAX_GLOB_ENTRIES) return ENTRY_LIMIT;
        if (entry.isSymbolicLink()) {
          if (entry.name === MANIFEST) return { failure: "denied: workspace package manifest must be an ordinary file" };
          try {
            if (statSync(resolve(absolute, entry.name)).isDirectory()) {
              return { failure: "denied: workspace glob contains a symbolic link" };
            }
          } catch {
            return { failure: "denied: workspace glob contains a symbolic link" };
          }
          continue;
        }
        if (entry.isDirectory() && !IGNORED_GLOB_DIRS.has(entry.name) && isPackagePath(joinPath(directory, entry.name))) {
          names.add(entry.name);
        }
      }
    } catch (error) {
      if (!missing(error)) return { failure: "unreadable: workspace glob directory could not be read" };
    }
    for (const name of virtual.get(directory) ?? []) {
      if (!names.has(name) && ++visited > MAX_GLOB_ENTRIES) return ENTRY_LIMIT;
      names.add(name);
    }
    const sorted = [...names].sort(compareUnicodeCodeUnits);
    listings.set(directory, sorted);
    return sorted;
  };

  for (const declaration of declarations) {
    const negative = declaration.startsWith("!");
    const pattern = negative ? declaration.slice(1) : declaration;
    if (!pattern.includes("*")) {
      const directory = pattern === "." ? "" : pattern;
      if (negative) resolved.delete(directory);
      else resolved.add(directory);
      if (resolved.size > MAX_PACKAGES) return PACKAGE_LIMIT;
      continue;
    }

    const parts = pattern.split("/");
    const segments = parts.map(segment => segment === "**" ? segment : globPatternToRegExp(segment));
    if (negative) {
      for (const directory of resolved) if (directory && matches(segments, directory)) resolved.delete(directory);
      continue;
    }

    const firstWildcard = parts.findIndex(segment => segment.includes("*"));
    const pending = [{ directory: parts.slice(0, firstWildcard).join("/"), positions: advance(segments, [firstWildcard]) }];
    while (pending.length) {
      const { directory, positions } = pending.pop()!;
      const expand = positions.some(index => index < segments.length);
      const names = expand ? await children(directory) : [];
      if ("failure" in names) return names;
      if (directory && !resolved.has(directory) && positions.includes(segments.length)) {
        const member = await hasManifest(root, directory, overlay);
        if (typeof member !== "boolean") return member;
        if (member) resolved.add(directory);
        if (resolved.size > MAX_PACKAGES) return PACKAGE_LIMIT;
      }
      for (const name of names) {
        const next = advance(segments, positions, name);
        if (next.length) pending.push({ directory: joinPath(directory, name), positions: next });
      }
    }
  }
  return { directories: [...resolved].sort(compareUnicodeCodeUnits) };
}
