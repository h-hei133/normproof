import { dirname, posix } from "node:path";
import ts from "typescript";
import { captureFile, type CaptureObservation } from "../capture.js";
import { isWorkspaceSourceCondition } from "../../../contracts/base/workspace-config.js";
import { isModuleGraphPath } from "../../../contracts/sidecar/module-graph.js";
import { compareUnicodeCodeUnits } from "../../../utils/canonical-json.js";
import { parseConfig, type ConfigInput, type ConfigParseCache } from "./parse-cache.js";

export type TsconfigPathRule = {
  pattern: string;
  prefix: string;
  suffix: string;
  wildcard: boolean;
  targets: readonly string[];
};

export type TsconfigPaths = {
  baseDir: string;
  hasBaseUrl: boolean;
  rules: readonly TsconfigPathRule[];
};

type TsconfigReadFailure = { failure: string; missingRoot?: true; externalPresetWithoutPaths?: true };
export type TsconfigRead = { config: TsconfigPaths; bytes: number; files: ReadonlySet<string>; sourceCondition?: string } | TsconfigReadFailure;
export type TsconfigReadOptions = { overlay?: ReadonlyMap<string, string | null>; parseCache?: ConfigParseCache };

const MAX_BYTES = 1024 * 1024;
const MAX_EXTENDS_DEPTH = 4;
const MAX_PATH_PATTERNS = 256;
const MAX_PATTERN_TARGETS = 8;

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function normalizeContained(baseDir: string, raw: string): string | undefined {
  if (typeof raw !== "string" || raw.length === 0 || Buffer.byteLength(raw) > 1024) return undefined;
  if (raw.startsWith("/") || /^[A-Za-z]:/.test(raw) || raw.includes("\\")) return undefined;
  const joined = posix.normalize(baseDir === "" ? raw : `${baseDir}/${raw}`);
  if (joined === "." || joined === "./") return "";
  if (joined === ".." || joined.startsWith("../") || joined.startsWith("/")) return undefined;
  const trimmed = joined.endsWith("/") ? joined.slice(0, -1) : joined;
  return isModuleGraphPath(trimmed) ? trimmed : undefined;
}

function normalizePatternTarget(baseDir: string, raw: string): string | undefined {
  if (typeof raw !== "string" || raw.length === 0 || Buffer.byteLength(raw) > 1024) return undefined;
  const stars = raw.split("*").length - 1;
  if (stars > 1) return undefined;
  const marker = "__normproof_star__";
  const replaced = normalizeContained(baseDir, raw.replace("*", marker));
  if (replaced === undefined) return undefined;
  return replaced.replace(marker, "*");
}

function parseExtendsTarget(currentDir: string, value: unknown): string | null | undefined {
  if (typeof value !== "string" || value.length === 0) return null;
  if (value.startsWith("/") || /^[A-Za-z]:/.test(value) || value.includes("\\")) return undefined;
  if (!value.startsWith(".")) return null;
  const withExt = value.endsWith(".json") ? value : `${value}.json`;
  return normalizeContained(currentDir, withExt);
}

function isPackagePreset(value: string): boolean {
  return Buffer.byteLength(value) <= 1024 && !value.includes("..") &&
    /^(?:@[a-z0-9][a-z0-9_.-]*\/)?[a-z0-9][a-z0-9_.-]*(?:\/[a-zA-Z0-9_][a-zA-Z0-9_.-]*)*$/.test(value);
}

/**
 * Reads declared `compilerOptions.baseUrl` and `compilerOptions.paths` from a workspace-contained
 * tsconfig file (following bounded local `extends`), applying any in-memory overlay.
 */
export async function readTsconfigPaths(
  root: string,
  tsconfigPath: string,
  observation: CaptureObservation,
  maxFileBytes = MAX_BYTES,
  maxTotalBytes = MAX_BYTES,
  { overlay, parseCache }: TsconfigReadOptions = {}
): Promise<TsconfigRead> {
  const maximum = Math.min(maxTotalBytes, MAX_BYTES);
  let bytes = 0;
  const chain: Array<{ dir: string; baseUrl?: string; paths?: Record<string, unknown> }> = [];
  let customConditions: unknown;
  const visited = new Set<string>();
  let current: string | undefined = normalizeContained("", tsconfigPath);
  if (current === undefined || current === "") {
    return { failure: "denied: tsconfigPath must stay inside the workspace" };
  }

  for (let depth = 0; current !== undefined; depth += 1) {
    if (depth > MAX_EXTENDS_DEPTH) {
      return { failure: "oversized: tsconfig extends chain exceeds its depth ceiling" };
    }
    if (visited.has(current)) {
      return { failure: "invalid: tsconfig extends chain contains a cycle" };
    }
    visited.add(current);

    let input: ConfigInput;
    if (overlay?.has(current)) {
      const proposed = overlay.get(current);
      if (proposed === null || proposed === undefined) {
        return { failure: "missing: tsconfig was removed in the proposed patch" };
      }
      const size = Buffer.byteLength(proposed, "utf8");
      if (size > Math.min(maxFileBytes, maximum - bytes)) {
        return { failure: "oversized: tsconfig exceeds byte limit" };
      }
      bytes += size;
      input = { text: proposed };
    } else {
      const captured = await captureFile(root, current, Math.min(maxFileBytes, maximum - bytes), observation);
      if ("failure" in captured) {
        if (!captured.failure.startsWith("missing:")) return captured;
        return depth === 0 ? { ...captured, missingRoot: true }
          : { failure: "missing: tsconfig extends target does not exist" };
      }
      bytes += captured.bytes.length;
      input = captured;
    }

    const path = current;
    const body = parseConfig(`tsconfig:${path}`, input, text => {
      const parsed = ts.parseConfigFileTextToJson(path, text);
      return parsed.error ? undefined : asRecord(parsed.config);
    }, parseCache);
    if (!body) return { failure: "invalid: tsconfig is not valid JSON" };

    const dir = dirname(current) === "." ? "" : dirname(current).replaceAll("\\", "/");
    const compilerOptions = asRecord(body.compilerOptions);
    if (body.compilerOptions !== undefined && compilerOptions === undefined) {
      return { failure: "invalid: tsconfig compilerOptions must be an object" };
    }
    const rawBaseUrl = compilerOptions?.baseUrl;
    if (rawBaseUrl !== undefined && typeof rawBaseUrl !== "string") {
      return { failure: "invalid: tsconfig baseUrl must be a string" };
    }
    const paths = asRecord(compilerOptions?.paths);
    if (compilerOptions?.paths !== undefined && paths === undefined) {
      return { failure: "invalid: tsconfig paths must be an object" };
    }
    if (customConditions === undefined) customConditions = compilerOptions?.customConditions;
    chain.push({ dir, baseUrl: rawBaseUrl, paths });

    if (body.extends === undefined) {
      current = undefined;
    } else if (typeof body.extends === "string") {
      const next = parseExtendsTarget(dir, body.extends);
      if (next === undefined) {
        return { failure: "denied: tsconfig extends escapes the workspace" };
      }
      if (next === null) {
        const externalPresetWithoutPaths = isPackagePreset(body.extends) &&
          chain.every(layer => layer.baseUrl === undefined && layer.paths === undefined);
        return { failure: "unsupported: tsconfig extends must name one local file",
          ...(externalPresetWithoutPaths ? { externalPresetWithoutPaths: true } : {}) };
      }
      current = next;
    } else {
      return { failure: "unsupported: tsconfig extends must name one local file" };
    }
  }

  // A child paths option replaces the entire inherited option.
  const ordered = chain.reverse();
  let baseDir = ordered[ordered.length - 1]!.dir;
  let hasBaseUrl = false;
  const mergedPaths = new Map<string, { dir: string; targets: readonly string[] }>();

  for (const layer of ordered) {
    if (layer.baseUrl !== undefined) {
      const resolvedBase = normalizeContained(layer.dir, layer.baseUrl);
      if (resolvedBase === undefined) {
        return { failure: "denied: tsconfig baseUrl escapes the workspace" };
      }
      baseDir = resolvedBase;
      hasBaseUrl = true;
    }
    if (layer.paths !== undefined) {
      mergedPaths.clear();
      for (const [pattern, rawTargets] of Object.entries(layer.paths)) {
        if (mergedPaths.size >= MAX_PATH_PATTERNS && !mergedPaths.has(pattern)) {
          return { failure: "oversized: tsconfig paths count exceeds its ceiling" };
        }
        const stars = pattern.split("*").length - 1;
        if (pattern.length === 0 || Buffer.byteLength(pattern) > 512 || stars > 1) {
          return { failure: "invalid: tsconfig paths pattern must contain at most one wildcard" };
        }
        if (!Array.isArray(rawTargets) || rawTargets.length === 0 || rawTargets.length > MAX_PATTERN_TARGETS) {
          return { failure: "invalid: tsconfig paths targets must be a bounded non-empty array" };
        }
        const targets: string[] = [];
        for (const rawTarget of rawTargets) {
          if (typeof rawTarget !== "string") {
            return { failure: "invalid: tsconfig paths target must be a string" };
          }
          targets.push(rawTarget);
        }
        mergedPaths.set(pattern, { dir: layer.dir, targets });
      }
    }
  }

  const rules: TsconfigPathRule[] = [];
  for (const [pattern, entry] of mergedPaths) {
    const anchorDir = hasBaseUrl ? baseDir : entry.dir;
    const normalizedTargets: string[] = [];
    for (const rawTarget of entry.targets) {
      const normalized = normalizePatternTarget(anchorDir, rawTarget);
      if (normalized === undefined) {
        return { failure: "denied: tsconfig paths target escapes the workspace" };
      }
      normalizedTargets.push(normalized);
    }
    const starIndex = pattern.indexOf("*");
    rules.push({
      pattern,
      prefix: starIndex < 0 ? pattern : pattern.slice(0, starIndex),
      suffix: starIndex < 0 ? "" : pattern.slice(starIndex + 1),
      wildcard: starIndex >= 0,
      targets: Object.freeze(normalizedTargets)
    });
  }

  rules.sort((a, b) =>
    Number(a.wildcard) - Number(b.wildcard) ||
    b.prefix.length - a.prefix.length ||
    b.suffix.length - a.suffix.length ||
    compareUnicodeCodeUnits(a.pattern, b.pattern)
  );

  const sourceCondition = Array.isArray(customConditions) && customConditions.length === 1 &&
    isWorkspaceSourceCondition(customConditions[0]) ? customConditions[0] : undefined;
  return { config: { baseDir, hasBaseUrl, rules: Object.freeze(rules) }, bytes, files: visited,
    ...(sourceCondition !== undefined ? { sourceCondition } : {}) };
}

/**
 * Resolves a non-relative specifier against declared tsconfig `paths` and `baseUrl`.
 * Returns `{ matched: true, target }` when a `paths` pattern matched (even if missing in `modules`)
 * or when `baseUrl` hit a module in `modules`; returns `undefined` for external packages.
 */
export function resolveTsconfigTarget(
  tsconfig: TsconfigPaths | undefined,
  specifier: string,
  resolveCandidate: (workspacePath: string, rawSpecifier: string) => string | undefined
): { matched: true; target: string | undefined } | undefined {
  if (!tsconfig || specifier.startsWith(".") || specifier.startsWith("node:")) return undefined;

  for (const rule of tsconfig.rules) {
    if (!rule.wildcard) {
      if (specifier !== rule.pattern) continue;
      for (const target of rule.targets) {
        const hit = resolveCandidate(target, target);
        if (hit !== undefined) return { matched: true, target: hit };
      }
      return { matched: true, target: undefined };
    }
    if (
      specifier.length >= rule.prefix.length + rule.suffix.length &&
      specifier.startsWith(rule.prefix) &&
      specifier.endsWith(rule.suffix)
    ) {
      const captured = specifier.slice(rule.prefix.length, specifier.length - rule.suffix.length);
      for (const template of rule.targets) {
        const expanded = template.includes("*") ? template.replace("*", () => captured) : template;
        const normalized = normalizeContained("", expanded);
        if (normalized === undefined || normalized === "") continue;
        const hit = resolveCandidate(normalized, expanded);
        if (hit !== undefined) return { matched: true, target: hit };
      }
      return { matched: true, target: undefined };
    }
  }

  if (tsconfig.hasBaseUrl) {
    const candidate = normalizeContained(tsconfig.baseDir, specifier);
    if (candidate !== undefined && candidate !== "") {
      const hit = resolveCandidate(candidate, specifier);
      if (hit !== undefined) return { matched: true, target: hit };
    }
  }

  return undefined;
}
