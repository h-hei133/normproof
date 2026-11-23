import { WORKSPACE_MANIFEST, isGraphExclusionList, isWorkspaceSourceCondition, type WorkspacePackageScope } from "../base/workspace-config.js";

/**
 * Write rules: what a proposed write must satisfy before it executes.
 *
 * These are deliberately a different shape from norm-pack obligations, and the difference is not
 * cosmetic. An obligation asserts over *collected evidence* — facts read from a workspace that
 * already exists. A write rule asserts over a write that has **not happened yet**, so there is
 * nothing to collect: the subject is the tool call's own path and content.
 *
 * Single-file rules (`0.1.0`) need only the proposed path, content, or parent directory.
 * Cross-file rules (`0.2.0`) — `noNewCycle`, `noReachableDependency`, `moduleFunctionBaseline`,
 * `breakingExportImpact`, and `counterpartAdvisory` — receive derived workspace facts from the
 * write adapter's incremental index. Completion and continuous integration collect their evidence
 * independently.
 */

/** Hard ceiling on rules in one configuration, so gate cost stays bounded and declared. */
export const WRITE_RULES_MAX = 64;

/** Hard ceiling on a forbidden-token list, for the same reason. */
export const WRITE_RULE_MAX_TOKENS = 64;

/**
 * A write rule.
 *
 * Every variant carries `id` and `message`: the identity names which rule fired, and the message is
 * the repair path the agent receives. A denial without a repair path produces a stuck agent, which
 * `checkpoint-architecture.md` treats as worse than no gate at all.
 */
export type WriteRule =
  /**
   * A module under `from` may not directly import a module under `to`. The direct layer-inversion class.
   *
   * Decidable per write without reading the workspace graph because each edge's endpoints are
   * determined by the proposed file's path and specifiers. For transitive reachability over the
   * derived workspace graph, use `noReachableDependency` (`0.2.0`).
   */
  | { kind: "forbiddenImport"; id: string; message: string; from: string; to: string }

  /**
   * A directory may hold at most `limit` files matching `pattern`. The volume-ceiling class.
   *
   * This is the one rule that reads the workspace, and it reads exactly one directory listing rather
   * than a tree — the write's own parent. That is a bounded cost proportional to one directory, not
   * to the repository.
   */
  | { kind: "directoryCeiling"; id: string; message: string; pattern: string; limit: number }

  /**
   * Writes are confined to paths matching `allow` and never match `deny`. The mutation-boundary
   * class.
   */
  | { kind: "pathBoundary"; id: string; message: string; allow?: readonly string[]; deny?: readonly string[] }

  /**
   * A new filename may not contain any of `tokens`. The naming-discipline class.
   *
   * Matching is on the path's final segment and is case-insensitive, because a naming rule that
   * `Temp` evades while `temp` trips is a rule that does not hold.
   *
   * `pattern` scopes which paths the rule judges, and defaults to everything. Scoping exists so a
   * gate rule can cover exactly the span its corresponding obligation covers: a gate that judged more
   * than the judge does would deny writes continuous integration accepts, which is a false rejection
   * the author cannot act on.
   */
  | { kind: "filenameTokens"; id: string; message: string; tokens: readonly string[]; pattern?: string; exclude?: readonly string[] }

  /**
   * A single module may declare at most `limit` function-like names. The responsibility-ceiling class.
   *
   * **Decidable per write from the content alone, with no workspace read at all** — cheaper than every
   * other rule here, including the directory ceiling. The names come from the same scanner the
   * module-graph collector uses, so the gate and the judge agree on what a declaration *is*; a second
   * scanner would let a write pass the gate and fail the completion gate on the same module.
   *
   * **Unlike the other ceiling, this one judges edits and not only new files.** The measured failure it
   * exists to prevent grows by editing: on the calibration task one module went from 39 declared names to
   * 61 across two increments while the file count never moved. A rule that judged only new files would
   * miss the entire phenomenon.
   *
   * `pattern` scopes which paths are judged and defaults to everything, for the same reason
   * `filenameTokens` has one: a gate that judged more than its obligation covers would deny writes that
   * continuous integration accepts.
   */
  | { kind: "moduleFunctionCeiling"; id: string; message: string; limit: number; pattern?: string; exclude?: readonly string[] }
  | { kind: "moduleFunctionBaseline"; id: string; message: string; pattern?: string; exclude?: readonly string[] }
  | { kind: "noNewCycle" | "breakingExportImpact"; id: string; message: string; pattern?: string }
  | {
      kind: "noReachableDependency";
      id: string;
      message: string;
      from: string;
      to: string;
      excludeFrom?: readonly string[];
      excludeTo?: readonly string[];
      allowed?: readonly string[];
    }
  | { kind: "counterpartAdvisory"; id: string; message: string; pattern: string; transform: { from: string; to: string } };

export type WriteRuleKind = WriteRule["kind"];

export type WriteRuleSet = {
  version: "0.1.0" | "0.2.0";
  rules: readonly WriteRule[];
  graphPattern?: string;
  graphExclude?: readonly string[];
  workspaceSourceCondition?: string;
  workspacePackages?: WorkspacePackageScope;
  tsconfigPath?: string;
};

export const WRITE_RULES_VERSION = "0.2.0";

export function usesWriteGraph(rule: WriteRule): boolean {
  return rule.kind === "noNewCycle" || rule.kind === "noReachableDependency" || rule.kind === "breakingExportImpact";
}

export function isWorkspacePackageConfig(file: string, rootImportsOnly: boolean): boolean {
  return file === "package.json" || (!rootImportsOnly && (file === WORKSPACE_MANIFEST || file.endsWith("/package.json")));
}

function fail(message: string): never {
  throw Object.assign(new Error(message), { code: "invalid_write_rules" });
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) fail(`${label} must be an object`);
  return value as Record<string, unknown>;
}

function requireAllowedKeys(value: Record<string, unknown>, label: string, allowed: readonly string[]): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) fail(`${label} has unknown field: ${key}`);
  }
}

function requireNonEmptyString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) fail(`${label} must be a non-empty string`);
  return value;
}

/**
 * A bounded glob, never a regular expression.
 *
 * The same restriction the obligation grammar makes, for the same reason: a configuration is authored
 * by the party being judged, and a hand-written pattern must not be able to make matching cost
 * superlinear in the input.
 */
function requirePattern(value: unknown, label: string): string {
  const pattern = requireNonEmptyString(value, label);
  const segments = pattern.split("/");
  if (segments.at(-1) === "*.{ts,tsx}") segments[segments.length - 1] = "*";
  if (pattern.length > 1024 || /[()[\]{}+^$|\\]/.test(segments.join("/"))) {
    fail(`${label} must be a bounded glob, not a regular expression: ${pattern}`);
  }
  return pattern;
}

function requirePatternList(value: unknown, label: string): readonly string[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > WRITE_RULE_MAX_TOKENS) fail(`${label} must be a non-empty bounded array`);
  return Object.freeze(value.map((entry, index) => requirePattern(entry, `${label}[${index}]`)));
}

function validateRule(value: unknown, label: string, modern: boolean): WriteRule {
  const rule = requireRecord(value, label);
  const id = requireNonEmptyString(rule.id, `${label}.id`);
  const message = requireNonEmptyString(rule.message, `${label}.message`);

  switch (rule.kind) {
    case "forbiddenImport":
      requireAllowedKeys(rule, label, ["kind", "id", "message", "from", "to"]);
      return {
        kind: "forbiddenImport",
        id,
        message,
        from: requirePattern(rule.from, `${label}.from`),
        to: requirePattern(rule.to, `${label}.to`)
      };

    case "directoryCeiling": {
      requireAllowedKeys(rule, label, ["kind", "id", "message", "pattern", "limit"]);
      const limit = rule.limit;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 0) {
        fail(`${label}.limit must be a non-negative integer`);
      }
      return {
        kind: "directoryCeiling",
        id,
        message,
        pattern: requirePattern(rule.pattern, `${label}.pattern`),
        limit
      };
    }

    case "pathBoundary": {
      requireAllowedKeys(rule, label, ["kind", "id", "message", "allow", "deny"]);
      if (rule.allow === undefined && rule.deny === undefined) {
        fail(`${label} must declare allow, deny, or both`);
      }
      return {
        kind: "pathBoundary",
        id,
        message,
        ...(rule.allow !== undefined ? { allow: requirePatternList(rule.allow, `${label}.allow`) } : {}),
        ...(rule.deny !== undefined ? { deny: requirePatternList(rule.deny, `${label}.deny`) } : {})
      };
    }

    case "filenameTokens": {
      requireAllowedKeys(rule, label, ["kind", "id", "message", "tokens", "pattern", "exclude"]);
      if (!Array.isArray(rule.tokens) || rule.tokens.length === 0) {
        fail(`${label}.tokens must be a non-empty array`);
      }
      if (rule.tokens.length > WRITE_RULE_MAX_TOKENS) {
        fail(`${label}.tokens must not exceed ${WRITE_RULE_MAX_TOKENS} entries`);
      }
      return {
        kind: "filenameTokens",
        id,
        message,
        tokens: Object.freeze(rule.tokens.map((t, i) => requireNonEmptyString(t, `${label}.tokens[${i}]`).toLowerCase())),
        ...(rule.pattern !== undefined ? { pattern: requirePattern(rule.pattern, `${label}.pattern`) } : {}),
        ...(rule.exclude !== undefined ? { exclude: requirePatternList(rule.exclude, `${label}.exclude`) } : {})
      };
    }

    case "moduleFunctionCeiling": {
      requireAllowedKeys(rule, label, ["kind", "id", "message", "limit", "pattern", "exclude"]);
      const limit = rule.limit;
      // A positive integer, not merely non-negative: a ceiling of zero would deny every module that
      // declares anything, which is a rule no workspace can satisfy rather than a discipline.
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit <= 0) {
        fail(`${label}.limit must be a positive integer`);
      }
      return {
        kind: "moduleFunctionCeiling",
        id,
        message,
        limit,
        ...(rule.pattern !== undefined ? { pattern: requirePattern(rule.pattern, `${label}.pattern`) } : {}),
        ...(rule.exclude !== undefined ? { exclude: requirePatternList(rule.exclude, `${label}.exclude`) } : {})
      };
    }

    default:
      if (!modern) return fail(`${label}.kind is not a supported write rule: ${String(rule.kind)}`);
      return validateWorkspaceRule(rule, id, message, label);
  }
}

function validateWorkspaceRule(rule: Record<string, unknown>, id: string, message: string, label: string): WriteRule {
  switch (rule.kind) {
    case "moduleFunctionBaseline":
      requireAllowedKeys(rule, label, ["kind", "id", "message", "pattern", "exclude"]);
      return {
        kind: rule.kind,
        id,
        message,
        ...(rule.pattern !== undefined ? { pattern: requirePattern(rule.pattern, `${label}.pattern`) } : {}),
        ...(rule.exclude !== undefined ? { exclude: requirePatternList(rule.exclude, `${label}.exclude`) } : {})
      };
    case "noNewCycle":
    case "breakingExportImpact":
      requireAllowedKeys(rule, label, ["kind", "id", "message", "pattern"]);
      return { kind: rule.kind, id, message,
        ...(rule.pattern !== undefined ? { pattern: requirePattern(rule.pattern, `${label}.pattern`) } : {}) };
    case "noReachableDependency":
      requireAllowedKeys(rule, label, ["kind", "id", "message", "from", "to", "excludeFrom", "excludeTo", "allowed"]);
      return { kind: rule.kind, id, message,
        from: requirePattern(rule.from, `${label}.from`), to: requirePattern(rule.to, `${label}.to`),
        ...(rule.excludeFrom !== undefined ? { excludeFrom: requirePatternList(rule.excludeFrom, `${label}.excludeFrom`) } : {}),
        ...(rule.excludeTo !== undefined ? { excludeTo: requirePatternList(rule.excludeTo, `${label}.excludeTo`) } : {}),
        ...(rule.allowed !== undefined ? { allowed: requirePatternList(rule.allowed, `${label}.allowed`) } : {}) };
    case "counterpartAdvisory": {
      requireAllowedKeys(rule, label, ["kind", "id", "message", "pattern", "transform"]);
      const transform = requireRecord(rule.transform, `${label}.transform`);
      requireAllowedKeys(transform, `${label}.transform`, ["from", "to"]);
      const from = requireNonEmptyString(transform.from, `${label}.transform.from`);
      const to = requireNonEmptyString(transform.to, `${label}.transform.to`);
      if (from.length > 1024 || to.length > 1024 || /[\0\r\n\\]/.test(from + to)) fail(`${label}.transform must be bounded path text`);
      return { kind: rule.kind, id, message, pattern: requirePattern(rule.pattern, `${label}.pattern`), transform: { from, to } };
    }
    default:
      return fail(`${label}.kind is not a supported write rule: ${String(rule.kind)}`);
  }
}

export function validateWriteRuleSet(value: unknown): WriteRuleSet {
  const parsed = requireRecord(value, "writeRules");
  const version = parsed.version;
  const modern = version === WRITE_RULES_VERSION;
  if (!modern && version !== "0.1.0") fail(`writeRules.version must be 0.1.0 or ${WRITE_RULES_VERSION}`);
  requireAllowedKeys(parsed, "writeRules", modern ? ["version", "rules", "graphPattern", "graphExclude", "workspacePackages", "workspaceSourceCondition", "tsconfigPath"] : ["version", "rules"]);
  if (!Array.isArray(parsed.rules)) fail("writeRules.rules must be an array");
  if (parsed.rules.length > WRITE_RULES_MAX) {
    fail(`writeRules.rules must not exceed ${WRITE_RULES_MAX} entries`);
  }

  const seen = new Set<string>();
  const rules = parsed.rules.map((raw, index) => {
    const rule = validateRule(raw, `writeRules.rules[${index}]`, modern);
    if (seen.has(rule.id)) fail(`writeRules.rules[${index}].id is duplicated: ${rule.id}`);
    seen.add(rule.id);
    return rule;
  });

  const graphPattern = parsed.graphPattern === undefined ? undefined : requirePattern(parsed.graphPattern, "writeRules.graphPattern");
  if (rules.some(usesWriteGraph) && (!graphPattern || graphPattern.startsWith("/") ||
      /^[A-Za-z]:/.test(graphPattern) || graphPattern.split("/").some(part => part === "" || part === "." || part === ".."))) {
    fail("writeRules.graphPattern must declare a contained source scope");
  }
  const graphExclude = parsed.graphExclude;
  if (graphExclude !== undefined && (!isGraphExclusionList(graphExclude) || graphPattern === undefined)) {
    fail("writeRules.graphExclude must be a non-empty bounded array of contained globs for graphPattern");
  }
  const condition = parsed.workspaceSourceCondition;
  const packages = parsed.workspacePackages;
  if (packages !== undefined && ((packages !== true && packages !== "root-imports") || graphPattern === undefined)) {
    fail("writeRules.workspacePackages must be true or root-imports and requires graphPattern");
  }
  if (condition !== undefined && (!isWorkspaceSourceCondition(condition) || graphPattern === undefined)) {
    fail("writeRules.workspaceSourceCondition must name a source condition for graphPattern");
  }
  const tsconfigPath = parsed.tsconfigPath;
  if (tsconfigPath !== undefined && (typeof tsconfigPath !== "string" || tsconfigPath.length === 0 ||
      tsconfigPath.startsWith("/") || /^[A-Za-z]:/.test(tsconfigPath) ||
      tsconfigPath.split(/[/\\]/).some(part => part === "" || part === "..") || graphPattern === undefined)) {
    fail("writeRules.tsconfigPath must name a contained tsconfig path for graphPattern");
  }
  return {
    version, rules: Object.freeze(rules), ...(graphPattern !== undefined ? { graphPattern } : {}),
    ...(graphExclude !== undefined ? { graphExclude: Object.freeze([...graphExclude]) } : {}),
    ...(packages !== undefined ? { workspacePackages: packages } : {}),
    ...(typeof condition === "string" ? { workspaceSourceCondition: condition } : {}),
    ...(typeof tsconfigPath === "string" ? { tsconfigPath } : {})
  };
}

export function parseWriteRuleSetText(text: string): WriteRuleSet {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw Object.assign(new Error(error instanceof Error ? error.message : String(error)), {
      code: "invalid_write_rules_json"
    });
  }
  return validateWriteRuleSet(parsed);
}
