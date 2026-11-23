/**
 * Evidence manifest: the declarative half of the judge's input.
 *
 * A judgement needs two declarations that must not be mixed:
 *
 * - this manifest declares *what evidence to collect* from a workspace;
 * - the norm pack declares *what must hold* over the collected facts.
 *
 * `AGENTS.md` forbids norm packs from performing filesystem access or command execution, so the
 * manifest is where collection is stated and an adapter is what performs it. The manifest itself is
 * inert data: it names paths, never opens them.
 *
 * Sources are files, file sets, and module graphs — all of them workspace reads. Command evidence is
 * deliberately out of scope: verification command execution already has an owner in the supervisor,
 * and a second executor here would be a duplicate semantic owner.
 */

import { isGraphExclusionList, isWorkspaceSourceCondition, type WorkspacePackageScope } from "../base/workspace-config.js";
import { parseGraphResourceAcceptance, type GraphResourceAcceptance } from "./graph-budget.js";

export const EVIDENCE_MANIFEST_VERSION = "0.1.0";

/** Hard ceiling on a single collected file. Larger files are reported as oversized, never truncated. */
export const EVIDENCE_MANIFEST_MAX_FILE_BYTES = 1_048_576;

/** Hard ceiling on entries in one manifest, so collection stays bounded. */
export const EVIDENCE_MANIFEST_MAX_ENTRIES = 256;

/** Hard ceiling on paths a single file-set entry may match. */
export const EVIDENCE_MANIFEST_MAX_SET_PATHS = 4096;

/** Hard ceiling on a file-set `contains` literal, so the filter stays a substring test. */
export const EVIDENCE_MANIFEST_MAX_CONTAINS_LENGTH = 256;

/** Hard ceiling on records a single record-projection entry may emit. */
export const EVIDENCE_MANIFEST_MAX_RECORDS = 1024;

/** Hard ceiling on fields a single record-projection entry may project. */
export const EVIDENCE_MANIFEST_MAX_RECORD_FIELDS = 32;

/**
 * A single file. The collector acquires and hashes its bounded bytes; the pointer stays metadata-only
 * and the reader exposes the captured content only when a closure rule asks for it.
 */
export type EvidenceFileSource = {
  kind: "file";
  path: string;
};

/**
 * A set of files matched by a bounded glob, optionally narrowed to those whose content contains a
 * literal. The collected content is the sorted list of matched workspace-relative paths, one per
 * line — never the file bodies.
 *
 * `pattern` narrows by path; `contains` narrows by content. Both filters run in the collector, which
 * is what lets an obligation assert over what a file contains while norm packs keep no filesystem
 * access at all. The obligation sees a path list and can count it, quantify over it, or join it.
 *
 * `contains` is a literal substring, deliberately not a regular expression: a manifest is authored
 * by the party being judged, and a literal has no backtracking cost to reason about. A rule needing
 * more than a literal is recorded as a requirement in `docs/product-direction/norm-language.md`
 * rather than met by widening this.
 */
export type EvidenceFileSetSource = {
  kind: "file-set";
  pattern: string;
  contains?: string;
};

/**
 * The directed import graph of a set of modules matched by a bounded glob.
 *
 * The collected content is the edge list — one `from -> to` line per declared import, both sides
 * workspace-relative — not the module bodies. That makes dependency direction, transitive
 * reachability, and cycle freedom decidable by an obligation without the rule language ever opening
 * a file, which is the boundary `AGENTS.md` draws and D9 keeps structural.
 *
 * **Edges are declared, not bundler-resolved.** The pinned TypeScript parser extracts literal
 * imports, exports, import-equals and dynamic/import-type dependencies. Relative targets resolve
 * only against the captured set, including source extension and directory-index candidates.
 * Aliases, missing targets, computed imports, unknown/shadowed runtime require calls and unsupported
 * loader aliases remain unresolved records. A direct `node:module` `createRequire` chain is admitted
 * only by the parser's bounded provenance contract and still resolves against the captured set.
 * Packages and non-source assets are outside this graph; their existence is not asserted.
 * Unsupported extensions, parser diagnostics and contained-read failures never become empty graphs.
 */
export type EvidenceModuleGraphSource = {
  kind: "module-graph";
  pattern: string;
  exclude?: readonly string[];
  resources?: GraphResourceAcceptance;
  checkExports?: true;
  workspacePackages?: WorkspacePackageScope;
  workspaceSourceCondition?: string;
  tsconfigPath?: string;
};

/**
 * Quantities the workspace accepted in an earlier judgement, read from a committed baseline file.
 *
 * A baseline is what lets an obligation state a bound the repository chose rather than one the pack
 * author guessed: "no module worse than you accepted" instead of "no module above twenty". The
 * collected content is a canonical JSON object of the documented numeric fields; a `baseline` value
 * term then reads one of them by name.
 *
 * The file is an ordinary part of the evidence set — path-resolved, contained, size-bounded — which
 * is what keeps the verdict deterministic. A judgement that read ambient run history instead would
 * depend on which machine happened to run, and would break "the same pack over the same evidence
 * yields the same verdict". Reading the baseline as declared evidence preserves it, because a
 * different baseline is a different input, not a different machine.
 *
 * **Absence is a typed failure, never a zero.** A missing baseline yields a pointer whose error
 * cause is `missing`, and a `failed` expression can branch on it, so a pack can say what happens on
 * a first run. An unreadable or malformed file keeps its own cause for the same reason. Coercing any
 * of them to 0 would make an unjudged workspace look like an improvement.
 */
export type EvidenceBaselineSource = {
  kind: "baseline";
  path: string;
};

/**
 * A projection of records from a structured JSON document.
 *
 * Reads one document, navigates to the records array at `recordsPath` (or root array if omitted),
 * and projects the declared `fields` from each record into a canonical JSON array.
 */
export type EvidenceRecordProjectionSource = {
  kind: "record-projection";
  path: string;
  recordsPath?: string;
  fields: readonly string[];
};

/**
 * The public functions each module in a matched set declares.
 *
 * The collected content is one `module -> name` line per function-like declaration the scanner
 * recognises, workspace-relative — not the module bodies. That makes a per-module responsibility
 * ceiling decidable by an obligation without the rule language ever opening a file, which is the
 * boundary D9 keeps structural: what counts as a declared function is a property of the collector,
 * and how many are too many is a declaration only a pack can make.
 *
 * The AST collector counts unique identifier names of function declarations, methods, accessors,
 * and variables initialized directly with functions or arrows. Constructors, anonymous callbacks,
 * class fields, property assignments and non-identifier names are outside this metric. Names
 * deduplicate within each file, including overloads and get/set pairs. Export visibility is not
 * distinguished. Parsing failures retain their typed cause; the heuristic ceiling stays advisory.
 */
export type EvidenceModuleFunctionsSource = {
  kind: "module-functions";
  pattern: string;
  exclude?: readonly string[];
};

export type EvidenceSource =
  | EvidenceFileSource
  | EvidenceFileSetSource
  | EvidenceModuleGraphSource
  | EvidenceModuleFunctionsSource
  | EvidenceRecordProjectionSource
  | EvidenceBaselineSource;

/**
 * The authority a collected fact carries, determined by where it came from.
 *
 * Every source kind reads the workspace deterministically through a contained reader, so all produce
 * A0. A manifest cannot declare its own authority: `AGENTS.md` places authority with the collector
 * precisely so that the party being judged cannot assert its evidence upward.
 *
 * When a source kind is added whose authority differs — a human approval record is A2, a host's own
 * claim is A4 — it belongs in this mapping, not in a caller.
 */
export function evidenceSourceAuthority(source: EvidenceSource): "A0" {
  switch (source.kind) {
    case "file":
    case "file-set":
    case "module-graph":
    case "module-functions":
      return "A0";
    case "record-projection":
      return "A0";
    case "baseline":
      return "A0";
  }
}

export type EvidenceManifestEntry = {
  /** Evidence id an obligation refers to. Must be unique within the manifest. */
  id: string;
  source: EvidenceSource;
};

export type EvidenceManifest = {
  version: typeof EVIDENCE_MANIFEST_VERSION;
  /** Workspace root, resolved relative to the manifest file. Collection is contained within it. */
  workspace: string;
  /** Optional per-file ceiling. Defaults to `EVIDENCE_MANIFEST_MAX_FILE_BYTES` and may not exceed it. */
  maxFileBytes?: number;
  entries: EvidenceManifestEntry[];
};

function fail(message: string): never {
  throw Object.assign(new Error(message), { code: "invalid_evidence_manifest" });
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    fail(`${label} must be an object`);
  }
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
 * A collected path must stay inside the workspace and must be a plain relative path.
 *
 * Absolute paths, parent traversal, and Windows drive prefixes are rejected here rather than at read
 * time so an unsafe manifest never reaches the filesystem.
 */
function requireContainedRelativePath(value: unknown, label: string): string {
  const path = requireNonEmptyString(value, label);
  if (path.startsWith("/") || path.startsWith("\\")) fail(`${label} must be relative: ${path}`);
  if (/^[A-Za-z]:/.test(path)) fail(`${label} must be relative: ${path}`);
  const segments = path.split(/[/\\]/);
  if (segments.includes("..")) fail(`${label} must not traverse outside the workspace: ${path}`);
  if (segments.some((segment) => segment.length === 0)) fail(`${label} must not contain empty segments: ${path}`);
  return path;
}

function validateSource(value: unknown, label: string): EvidenceSource {
  const source = requireRecord(value, label);
  const kind = source.kind;
  if (kind === "file") {
    requireAllowedKeys(source, label, ["kind", "path"]);
    return { kind: "file", path: requireContainedRelativePath(source.path, `${label}.path`) };
  }
  if (kind === "file-set") {
    requireAllowedKeys(source, label, ["kind", "pattern", "contains"]);
    const pattern = requireContainedRelativePath(source.pattern, `${label}.pattern`);
    if (source.contains === undefined) return { kind: "file-set", pattern };
    const contains = requireNonEmptyString(source.contains, `${label}.contains`);
    if (contains.length > EVIDENCE_MANIFEST_MAX_CONTAINS_LENGTH) {
      fail(`${label}.contains must not exceed ${EVIDENCE_MANIFEST_MAX_CONTAINS_LENGTH} characters`);
    }
    return { kind: "file-set", pattern, contains };
  }
  if (kind === "module-graph") {
    requireAllowedKeys(source, label, ["kind", "pattern", "exclude", "resources", "checkExports", "workspacePackages", "workspaceSourceCondition", "tsconfigPath"]);
    const pattern = requireContainedRelativePath(source.pattern, `${label}.pattern`);
    const exclude = source.exclude;
    if (exclude !== undefined && !isGraphExclusionList(exclude)) fail(`${label}.exclude must be a non-empty bounded array of contained globs`);
    if (source.checkExports !== undefined && source.checkExports !== true) fail(`${label}.checkExports must be true when present`);
    const packages = source.workspacePackages;
    if (packages !== undefined && packages !== true && packages !== "root-imports") fail(`${label}.workspacePackages must be true or root-imports`);
    const condition = source.workspaceSourceCondition;
    if (condition !== undefined && !isWorkspaceSourceCondition(condition)) fail(`${label}.workspaceSourceCondition must name a source condition`);
    const tsconfigPath = source.tsconfigPath === undefined ? undefined : requireContainedRelativePath(source.tsconfigPath, `${label}.tsconfigPath`);
    const graph: EvidenceModuleGraphSource = {
      kind: "module-graph", pattern,
      ...(exclude !== undefined ? { exclude: Object.freeze([...exclude]) } : {}),
      ...(source.checkExports === true ? { checkExports: true } : {}),
      ...(packages !== undefined ? { workspacePackages: packages } : {}),
      ...(typeof condition === "string" ? { workspaceSourceCondition: condition } : {}),
      ...(tsconfigPath !== undefined ? { tsconfigPath } : {})
    };
    if (source.resources === undefined) return graph;
    try {
      return { ...graph, resources: parseGraphResourceAcceptance(source.resources) };
    } catch (error) {
      return fail(`${label}.resources ${error instanceof Error ? error.message : "is invalid"}`);
    }
  }
  if (kind === "module-functions") {
    requireAllowedKeys(source, label, ["kind", "pattern", "exclude"]);
    const pattern = requireContainedRelativePath(source.pattern, `${label}.pattern`);
    let exclude: readonly string[] | undefined;
    if (source.exclude !== undefined) {
      if (!Array.isArray(source.exclude) || source.exclude.length === 0 || source.exclude.length > 64) {
        fail(`${label}.exclude must be a non-empty bounded array of glob patterns`);
      }
      exclude = Object.freeze(source.exclude.map((item, index) => {
        const entry = requireContainedRelativePath(item, `${label}.exclude[${index}]`);
        if (entry.length > 1024 || /[()[\]{}+^$|\\]/.test(entry)) {
          fail(`${label}.exclude[${index}] must be a bounded glob, not a regular expression`);
        }
        return entry;
      }));
    }
    return {
      kind: "module-functions",
      pattern,
      ...(exclude !== undefined ? { exclude } : {})
    };
  }
  if (kind === "record-projection") {
    requireAllowedKeys(source, label, ["kind", "path", "recordsPath", "fields"]);
    const path = requireContainedRelativePath(source.path, `${label}.path`);
    let recordsPath: string | undefined;
    if (source.recordsPath !== undefined) {
      recordsPath = requireNonEmptyString(source.recordsPath, `${label}.recordsPath`);
    }
    if (!Array.isArray(source.fields) || source.fields.length === 0) {
      fail(`${label}.fields must be a non-empty array of field names`);
    }
    if (source.fields.length > EVIDENCE_MANIFEST_MAX_RECORD_FIELDS) {
      fail(`${label}.fields must not exceed ${EVIDENCE_MANIFEST_MAX_RECORD_FIELDS} fields`);
    }
    const seenFields = new Set<string>();
    const fields = source.fields.map((field, index) => {
      const fieldName = requireNonEmptyString(field, `${label}.fields[${index}]`);
      if (seenFields.has(fieldName)) {
        fail(`${label}.fields has duplicate field: ${fieldName}`);
      }
      seenFields.add(fieldName);
      return fieldName;
    });
    return {
      kind: "record-projection",
      path,
      ...(recordsPath !== undefined ? { recordsPath } : {}),
      fields: Object.freeze(fields)
    };
  }
  if (kind === "baseline") {
    requireAllowedKeys(source, label, ["kind", "path"]);
    return { kind: "baseline", path: requireContainedRelativePath(source.path, `${label}.path`) };
  }
  return fail(
    `${label}.kind must be "file", "file-set", "module-graph", "module-functions", "record-projection", or "baseline"`
  );
}

export function validateEvidenceManifest(value: unknown): EvidenceManifest {
  const manifest = requireRecord(value, "evidenceManifest");
  requireAllowedKeys(manifest, "evidenceManifest", ["version", "workspace", "maxFileBytes", "entries"]);

  if (manifest.version !== EVIDENCE_MANIFEST_VERSION) {
    fail(`evidenceManifest.version must be ${EVIDENCE_MANIFEST_VERSION}`);
  }

  const workspace = requireNonEmptyString(manifest.workspace, "evidenceManifest.workspace");

  let maxFileBytes = EVIDENCE_MANIFEST_MAX_FILE_BYTES;
  if (manifest.maxFileBytes !== undefined) {
    const declared = manifest.maxFileBytes;
    if (typeof declared !== "number" || !Number.isInteger(declared) || declared <= 0) {
      fail("evidenceManifest.maxFileBytes must be a positive integer");
    }
    if (declared > EVIDENCE_MANIFEST_MAX_FILE_BYTES) {
      fail(`evidenceManifest.maxFileBytes must not exceed ${EVIDENCE_MANIFEST_MAX_FILE_BYTES}`);
    }
    maxFileBytes = declared;
  }

  if (!Array.isArray(manifest.entries)) fail("evidenceManifest.entries must be an array");
  if (manifest.entries.length === 0) fail("evidenceManifest.entries must not be empty");
  if (manifest.entries.length > EVIDENCE_MANIFEST_MAX_ENTRIES) {
    fail(`evidenceManifest.entries must not exceed ${EVIDENCE_MANIFEST_MAX_ENTRIES} entries`);
  }

  const seen = new Set<string>();
  const entries = manifest.entries.map((raw, index) => {
    const label = `evidenceManifest.entries[${index}]`;
    const entry = requireRecord(raw, label);
    requireAllowedKeys(entry, label, ["id", "source"]);
    const id = requireNonEmptyString(entry.id, `${label}.id`);
    if (seen.has(id)) fail(`${label}.id is duplicated: ${id}`);
    seen.add(id);
    return { id, source: validateSource(entry.source, `${label}.source`) };
  });

  return { version: EVIDENCE_MANIFEST_VERSION, workspace, maxFileBytes, entries };
}

export function parseEvidenceManifestText(text: string): EvidenceManifest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw Object.assign(
      new Error(error instanceof Error ? error.message : String(error)),
      { code: "invalid_evidence_manifest_json" }
    );
  }
  return validateEvidenceManifest(parsed);
}
