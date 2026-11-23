import { lstat, opendir } from "node:fs/promises";
import { posix, resolve } from "node:path";
import { captureFile, type CaptureObservation } from "../capture.js";
import { WORKSPACE_MANIFEST, type WorkspacePackageScope } from "../../../contracts/base/workspace-config.js";
import { isModuleGraphPath, type ModuleDependencyKind } from "../../../contracts/sidecar/module-graph.js";
import { assertOrdinaryDirectoryPathContained } from "../../../runtime/run-records/record-paths.js";
import { compareUnicodeCodeUnits } from "../../../utils/canonical-json.js";
import { isNonSourceSpecifier } from "../specifier.js";
import { configText, parseConfig, type ConfigInput, type ConfigParseCache } from "./parse-cache.js";

export { readTsconfigPaths, resolveTsconfigTarget, type TsconfigPaths } from "./tsconfig-paths.js";

export type PublicEntry = { source?: string; types?: string };
type SubpathImportRule = {
  pattern: string;
  prefix: string;
  suffix: string;
  wildcard: boolean;
  entry: PublicEntry;
};

export type WorkspacePackages = ReadonlyMap<string, ReadonlyMap<string, PublicEntry>> & {
  readonly roots?: readonly string[];
  readonly subpathImports?: ReadonlyMap<string, readonly SubpathImportRule[]>;
};

const MAX_PACKAGES = 256;
const MAX_BYTES = 1024 * 1024;
const MAX_EXPORTS = 4096;
const MAX_GLOB_ENTRIES = 4096;
const IGNORED_GLOB_DIRS = new Set([".git", "node_modules", "dist", "build", "out", ".normproof", ".tmp"]);

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function path(value: string): boolean {
  return isModuleGraphPath(value) && Buffer.byteLength(value) <= 1024 &&
    !/[\\:%?#*\[\]{}]/.test(value) && value.split("/").every(part =>
      part !== "" && part !== "." && part !== ".." && part.toLowerCase() !== "node_modules");
}

function validDeclaration(value: unknown): value is string {
  if (typeof value !== "string" || value.startsWith("!")) return false;
  return path(value) || (value.endsWith("/*") && path(value.slice(0, -2)));
}

function entryTarget(directory: string, value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("./")) return undefined;
  const rel = value.slice(2);
  if (!path(rel)) return undefined;
  return directory === "" ? rel : `${directory}/${rel}`;
}

function subpathTarget(directory: string, value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("./")) return undefined;
  const rel = value.slice(2);
  const stars = rel.split("*").length - 1;
  if (stars > 1) return undefined;
  const marker = "__normproof_star__";
  const safe = rel.replace("*", marker);
  if (!path(safe)) return undefined;
  const combined = directory === "" ? safe : `${directory}/${safe}`;
  return combined.replace(marker, "*");
}

function sourceTarget(target: string | undefined): string | undefined {
  return target !== undefined && /\.(?:[cm]?ts|tsx)$/.test(target) && !/\.d\.[cm]?ts$/.test(target)
    ? target : undefined;
}

function sourceSelection(directory: string, value: unknown, allowWildcard: boolean): PublicEntry {
  const resolveTarget = allowWildcard ? subpathTarget : entryTarget;
  if (typeof value === "string") {
    const target = resolveTarget(directory, value);
    return { source: sourceTarget(target), types: target };
  }
  const options = record(value);
  if (!options) return {};
  const targets = Object.entries(options).filter(([key]) => key !== "types")
    .map(([, target]) => sourceTarget(resolveTarget(directory, target)));
  const source = targets.every(target => target === targets[0]) ? targets[0] : undefined;
  const types = Object.hasOwn(options, "types") ? resolveTarget(directory, options.types) : source;
  return { source, types };
}

function selection(directory: string, value: unknown, condition: string | undefined, allowWildcard = false): PublicEntry {
  if (condition === undefined) return sourceSelection(directory, value, allowWildcard);
  const resolveTarget = allowWildcard ? subpathTarget : entryTarget;
  if (typeof value === "string") {
    const source = resolveTarget(directory, value);
    return { source: source !== undefined && !isNonSourceSpecifier(source) ? source : undefined, types: source };
  }
  const options = record(value);
  if (!options) return {};
  const hasCondition = Object.hasOwn(options, condition);
  if (!hasCondition && !allowWildcard) return sourceSelection(directory, value, false);
  const source = resolveTarget(directory, hasCondition ? options[condition] : undefined)
    ?? (allowWildcard ? resolveTarget(directory, Object.hasOwn(options, "default") ? options.default : undefined) : undefined);
  const types = Object.hasOwn(options, "types") ? resolveTarget(directory, options.types) : source;
  return { source, types };
}

function publicEntries(directory: string, exports: unknown, condition: string | undefined): Map<string, PublicEntry> {
  const entries = new Map<string, PublicEntry>();
  const mapping = record(exports);
  if (mapping && Object.keys(mapping).some(key => key.startsWith("."))) {
    if (Object.keys(mapping).some(key => !key.startsWith("."))) return entries;
    for (const [key, value] of Object.entries(mapping)) {
      if (key === "." || key.startsWith("./") && path(key.slice(2))) {
        entries.set(key, selection(directory, value, condition));
      }
    }
  } else if (exports !== undefined) {
    entries.set(".", selection(directory, exports, condition));
  }
  return entries;
}

function parseSubpathImports(directory: string, imports: unknown, condition: string | undefined): readonly SubpathImportRule[] {
  const mapping = record(imports);
  if (!mapping) return [];
  const rules: SubpathImportRule[] = [];
  for (const [key, value] of Object.entries(mapping)) {
    if (!key.startsWith("#") || key.length < 2 || Buffer.byteLength(key) > 512) continue;
    const stars = key.split("*").length - 1;
    if (stars > 1) continue;
    const starIndex = key.indexOf("*");
    rules.push({
      pattern: key,
      prefix: starIndex < 0 ? key : key.slice(0, starIndex),
      suffix: starIndex < 0 ? "" : key.slice(starIndex + 1),
      wildcard: starIndex >= 0,
      entry: selection(directory, value, condition, starIndex >= 0)
    });
  }
  rules.sort((a, b) =>
    Number(a.wildcard) - Number(b.wildcard) ||
    b.prefix.length - a.prefix.length ||
    b.suffix.length - a.suffix.length ||
    compareUnicodeCodeUnits(a.pattern, b.pattern)
  );
  return Object.freeze(rules);
}

async function expandWorkspaceDirectories(
  root: string,
  declarations: readonly string[],
  overlay?: ReadonlyMap<string, string | null>
): Promise<{ directories: string[] } | { failure: string }> {
  const resolved = new Set<string>();
  for (const entry of declarations) {
    if (path(entry)) {
      if (resolved.has(entry)) return { failure: "invalid: duplicate workspace package directory" };
      resolved.add(entry);
      if (resolved.size > MAX_PACKAGES) return { failure: "oversized: workspace package count exceeds its ceiling" };
      continue;
    }
    const prefix = entry.slice(0, -2);
    const parentAbs = resolve(root, prefix);
    try {
      await assertOrdinaryDirectoryPathContained(root, parentAbs);
    } catch {
      return { failure: "denied: workspace glob directory is outside the workspace or is not an ordinary directory" };
    }
    const candidates = new Set<string>();
    let seen = 0;
    try {
      const dir = await opendir(parentAbs);
      for await (const dirent of dir) {
        if (++seen > MAX_GLOB_ENTRIES) {
          return { failure: "oversized: workspace glob exceeds directory-entry ceiling" };
        }
        if (dirent.isSymbolicLink()) return { failure: "denied: workspace glob contains a symbolic link" };
        if (!dirent.isDirectory() || IGNORED_GLOB_DIRS.has(dirent.name)) continue;
        const child = `${prefix}/${dirent.name}`;
        if (!path(child)) continue;
        const manifestRel = `${child}/package.json`;
        if (overlay?.has(manifestRel)) {
          if (overlay.get(manifestRel) !== null) candidates.add(child);
          continue;
        }
        try {
          const info = await lstat(resolve(root, manifestRel));
          if (!info.isFile()) return { failure: "denied: workspace package manifest must be an ordinary file" };
          candidates.add(child);
        } catch (error) {
          if (typeof error !== "object" || error === null || !("code" in error) || error.code !== "ENOENT") {
            return { failure: "unreadable: workspace package manifest could not be inspected" };
          }
        }
      }
    } catch {
      return { failure: "unreadable: workspace glob directory could not be read" };
    }
    if (overlay) {
      const childPrefix = `${prefix}/`;
      for (const [file, content] of overlay) {
        if (content === null || !file.startsWith(childPrefix) || !file.endsWith("/package.json")) continue;
        const rest = file.slice(childPrefix.length, -"/package.json".length);
        if (rest.length > 0 && !rest.includes("/") && path(`${prefix}/${rest}`)) {
          candidates.add(`${prefix}/${rest}`);
        }
      }
    }
    for (const child of [...candidates].sort(compareUnicodeCodeUnits)) {
      if (resolved.has(child)) return { failure: "invalid: duplicate workspace package directory" };
      resolved.add(child);
      if (resolved.size > MAX_PACKAGES) return { failure: "oversized: workspace package count exceeds its ceiling" };
    }
  }
  return { directories: [...resolved].sort(compareUnicodeCodeUnits) };
}

async function parsePnpmWorkspace(text: string): Promise<readonly unknown[] | { failure: string } | undefined> {
  try {
    const { parseDocument, visit } = await import("yaml");
    const document = parseDocument(text, { schema: "core", strict: true, uniqueKeys: true });
    if (document.errors.length || document.warnings.length) {
      return { failure: "invalid: pnpm workspace manifest is not valid YAML" };
    }
    if (document.contents === null) return undefined;
    let hasAlias = false;
    visit(document, { Alias() { hasAlias = true; return visit.BREAK; } });
    if (hasAlias) return { failure: "unsupported: pnpm workspace manifest cannot contain YAML aliases" };
    const body = record(document.toJS({ maxAliasCount: 0 }));
    if (body && (body.packages === undefined || Array.isArray(body.packages))) return body.packages;
  } catch { /* Present, unsupported or invalid declarations cannot select a default scope. */ }
  return { failure: "unsupported: pnpm workspace manifest requires a packages array without aliases" };
}

type WorkspaceReadOptions = {
  maxFileBytes?: number;
  maxTotalBytes?: number;
  overlay?: ReadonlyMap<string, string | null>;
  discover?: true;
  scope?: WorkspacePackageScope;
  parseCache?: ConfigParseCache;
};

/** Reads workspace manifests named by exact paths or single-level `dir/*` globs, applying any in-memory overlay. */
export async function readWorkspacePackages(
  root: string,
  condition: string | undefined,
  observation: CaptureObservation,
  { maxFileBytes = MAX_BYTES, maxTotalBytes = MAX_BYTES, overlay, discover, scope, parseCache }: WorkspaceReadOptions = {}
): Promise<{ packages: WorkspacePackages; bytes: number } | { failure: string }> {
  const rootImportsOnly = scope === "root-imports";
  const maximum = Math.min(maxTotalBytes, MAX_BYTES);
  let bytes = 0;
  const readInput = async (file: string): Promise<ConfigInput | { failure: string }> => {
    if (overlay?.has(file)) {
      const proposed = overlay.get(file);
      if (proposed === null || proposed === undefined) {
        return { failure: "missing: workspace manifest was removed in the proposed patch" };
      }
      const size = Buffer.byteLength(proposed, "utf8");
      if (size > Math.min(maxFileBytes, maximum - bytes)) {
        return { failure: "oversized: workspace package manifest exceeds byte limit" };
      }
      bytes += size;
      return { text: proposed };
    }
    const captured = await captureFile(root, file, Math.min(maxFileBytes, maximum - bytes), observation);
    if ("failure" in captured) return captured;
    bytes += captured.bytes.length;
    return captured;
  };
  const read = async (file: string): Promise<{ manifest: Record<string, unknown> } | { failure: string }> => {
    const captured = await readInput(file);
    if ("failure" in captured) return captured;
    try {
      const manifest = parseConfig("package", captured, text => record(JSON.parse(text)), parseCache);
      if (manifest !== undefined) return { manifest };
    } catch { /* The capture cause below deliberately omits the input text. */ }
    return { failure: "invalid: workspace package manifest is not a JSON object" };
  };
  const rootRead = await read("package.json");
  if ("failure" in rootRead && (rootImportsOnly || !rootRead.failure.startsWith("missing:"))) return rootRead;
  const rootPackage = "manifest" in rootRead ? rootRead.manifest : {};
  const config = rootImportsOnly ? undefined : rootPackage.workspaces;
  const pnpm = rootImportsOnly ? undefined : await readInput(WORKSPACE_MANIFEST);
  if (pnpm && "failure" in pnpm && !pnpm.failure.startsWith("missing:")) return pnpm;
  const rootImports = parseSubpathImports("", rootPackage.imports, condition);
  let declared: unknown = Array.isArray(config) ? config : record(config)?.packages;
  const unsupported = { failure: "unsupported: workspace package declarations must contain exact relative paths or single-level 'dir/*' globs" };
  if (config !== undefined && (!Array.isArray(declared) || !declared.every(validDeclaration))) return unsupported;
  const parsed = pnpm && !("failure" in pnpm) ? await parsePnpmWorkspace(configText(pnpm)) : undefined;
  const hasDeclarations = config !== undefined || parsed !== undefined;
  if (parsed !== undefined) {
    if ("failure" in parsed) return parsed;
    if (parsed.length > MAX_PACKAGES) return { failure: "oversized: workspace package count exceeds its ceiling" };
    if (!parsed.every(validDeclaration)) return unsupported;
    if (Array.isArray(declared)) {
      const sorted = [...parsed].sort(compareUnicodeCodeUnits);
      if (declared.length !== sorted.length || [...declared].sort(compareUnicodeCodeUnits).some((pattern, index) => pattern !== sorted[index])) {
        return { failure: "invalid: package.json and pnpm-workspace.yaml declare different workspace packages" };
      }
    }
    declared = parsed;
  } else if (config === undefined && (discover || rootImportsOnly)) {
    declared = [];
  }
  if (!Array.isArray(declared)) {
    return { failure: "missing: configured workspace package declarations are absent" };
  }
  if (declared.length > MAX_PACKAGES) return { failure: "oversized: workspace package count exceeds its ceiling" };
  const expanded = await expandWorkspaceDirectories(root, declared, overlay);
  if ("failure" in expanded) return expanded;
  if (expanded.directories.length === 0 && !rootImportsOnly && (scope === true || condition === undefined) &&
      (!discover || hasDeclarations)) {
    return { failure: "missing: workspace package declarations select no members" };
  }

  const packages = new Map<string, ReadonlyMap<string, PublicEntry>>() as Map<string, ReadonlyMap<string, PublicEntry>> & {
    roots?: readonly string[];
    subpathImports?: Map<string, readonly SubpathImportRule[]>;
  };
  const subpathImports = new Map<string, readonly SubpathImportRule[]>();
  if (rootImports.length > 0) subpathImports.set("", rootImports);

  let exportsCount = rootImports.length;
  for (const directory of expanded.directories) {
    try {
      await assertOrdinaryDirectoryPathContained(root, resolve(root, directory));
    } catch {
      return { failure: "denied: workspace package directory must be ordinary and contained" };
    }
    const member = await read(`${directory}/package.json`);
    if ("failure" in member) return member;
    const { name } = member.manifest;
    if (typeof name !== "string" || name.length > 214 || !/^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/.test(name) ||
        name.startsWith(".") || packages.has(name)) {
      return { failure: "invalid: workspace packages must have unique supported names" };
    }
    const entries = publicEntries(directory, member.manifest.exports, condition);
    const memberImports = parseSubpathImports(directory, member.manifest.imports, condition);
    exportsCount += entries.size + memberImports.length;
    if (exportsCount > MAX_EXPORTS) return { failure: "oversized: workspace package exports exceed their ceiling" };
    packages.set(name, entries);
    if (memberImports.length > 0) subpathImports.set(directory, memberImports);
  }

  packages.roots = Object.freeze([...expanded.directories].sort((a, b) => b.length - a.length || compareUnicodeCodeUnits(a, b)));
  packages.subpathImports = subpathImports;
  return { packages, bytes };
}

/** Longest workspace package root owning `modulePath`, or undefined when outside all workspace packages. */
export function workspacePackageOwner(
  packages: WorkspacePackages | undefined,
  modulePath: string
): string | undefined {
  const roots = packages?.roots;
  if (!roots || roots.length === 0) return undefined;
  return roots.find(root => modulePath.startsWith(`${root}/`));
}

/** True when a relative import crosses a declared workspace package boundary. */
export function crossesWorkspaceBoundary(
  packages: WorkspacePackages | undefined,
  from: string,
  target: string
): boolean {
  const roots = packages?.roots;
  if (!roots || roots.length === 0) return false;
  return workspacePackageOwner(packages, from) !== workspacePackageOwner(packages, target);
}

/** Resolves a `#...` package subpath import declared in the importing package's `package.json`. */
export function workspaceSubpathImport(
  packages: WorkspacePackages | undefined,
  from: string,
  specifier: string,
  kind: ModuleDependencyKind,
  resolveCandidate: (workspacePath: string, rawSpecifier: string) => string | undefined
): { target: string | undefined } | undefined {
  if (!packages?.subpathImports || !specifier.startsWith("#")) return undefined;
  const owner = workspacePackageOwner(packages, from) ?? "";
  const rules = packages.subpathImports.get(owner);
  if (!rules || rules.length === 0) return undefined;

  for (const rule of rules) {
    let captured = "";
    if (!rule.wildcard) {
      if (specifier !== rule.pattern) continue;
    } else if (
      specifier.length >= rule.prefix.length + rule.suffix.length &&
      specifier.startsWith(rule.prefix) &&
      specifier.endsWith(rule.suffix)
    ) {
      captured = specifier.slice(rule.prefix.length, specifier.length - rule.suffix.length);
    } else {
      continue;
    }
    const rawTarget = kind === "type-only" ? rule.entry.types : rule.entry.source;
    if (rawTarget === undefined) return { target: undefined };
    const expanded = rule.wildcard && rawTarget.includes("*") ? rawTarget.replace("*", () => captured) : rawTarget;
    const normalized = posix.normalize(expanded);
    if (normalized.startsWith("..") || normalized.startsWith("/") || (owner !== "" && !normalized.startsWith(`${owner}/`))) {
      return { target: undefined };
    }
    const hit = resolveCandidate(normalized, expanded);
    if (hit !== undefined && (kind === "value" && /\.d\.[cm]?ts$/.test(hit))) return { target: undefined };
    return { target: hit };
  }
  return undefined;
}

/** Undefined means external. A known package can have a private or unavailable entry. */
export function workspaceTarget(
  packages: WorkspacePackages | undefined,
  specifier: string,
  kind: ModuleDependencyKind
): { target: string | undefined } | undefined {
  if (!packages) return undefined;
  const separator = specifier.indexOf("/", specifier.startsWith("@") ? specifier.indexOf("/") + 1 : 0);
  const name = separator < 0 ? specifier : specifier.slice(0, separator);
  const entries = packages.get(name);
  if (!entries) return undefined;
  const entry = entries.get(separator < 0 ? "." : `./${specifier.slice(separator + 1)}`);
  const target = kind === "type-only" ? entry?.types : entry?.source;
  return { target: kind === "value" && /\.d\.[cm]?ts$/.test(target ?? "") ? undefined : target };
}
