import { readFile, readdir, stat } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import type { EvidenceAuthority, EvidencePointer } from "../../contracts/base/types.js";
import {
  EVIDENCE_MANIFEST_MAX_RECORDS,
  EVIDENCE_MANIFEST_MAX_SET_PATHS,
  evidenceSourceAuthority,
  type EvidenceBaselineSource,
  type EvidenceManifest,
  type EvidenceManifestEntry,
  type EvidenceRecordProjectionSource
} from "../../contracts/sidecar/evidence-manifest-contracts.js";
import { BASELINE_FIELDS } from "../../contracts/proof/obligation-expression.js";
import { canonicalJsonText, compareUnicodeCodeUnits, navigateToRecords, type RecordNavigation } from "../../utils/canonical-json.js";
import { assertPhysicalPathContained, isWithinRoot } from "../../runtime/run-records/record-paths.js";
import {
  buildModuleFunctions,
  buildModuleGraph,
  formatModuleFunctions,
  formatModuleGraph,
  maskSource
} from "./module-graph.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";

/**
 * Collects the evidence an evidence manifest declares, turning a workspace into the pointer map the
 * judge evaluates.
 *
 * A read that fails keeps its cause. Missing, denied, oversized, and unreadable are distinct states
 * carried on the pointer, never collapsed into absence and never coerced into empty content — the
 * judge has to be able to tell "this evidence is not there" from "this evidence could not be read".
 */

export type CollectedEvidence = {
  evidences: Record<string, EvidencePointer>;
  /** Workspace-relative paths whose content a file-set entry synthesized, keyed by evidence id. */
  fileSetListings: Record<string, string>;
  /**
   * The authority each collected fact carries, keyed by evidence id.
   *
   * The collector establishes this because authority is a property of where a fact came from. It is
   * reported separately from the pointer because `EvidencePointer` is a frozen proof-input shape;
   * carrying authority on the pointer itself is the wider change recorded in
   * `docs/product-direction/norm-language.md`.
   */
  authorities: Record<string, EvidenceAuthority>;
};

function isContained(root: string, target: string): boolean {
  return isWithinRoot(root, target);
}

function toPosix(path: string): string {
  return sep === "/" ? path : path.split(sep).join("/");
}

function failedPointer(id: string, path: string, error: string): EvidencePointer {
  return { id, path, present: false, byteSize: 0, contentLoaded: false, error };
}

async function collectFile(
  entry: EvidenceManifestEntry & { source: { kind: "file"; path: string } },
  workspaceRoot: string,
  maxFileBytes: number
): Promise<EvidencePointer> {
  const declaredPath = entry.source.path;
  const absolutePath = resolve(workspaceRoot, declaredPath);

  // Lexical containment is not enough: `resolve` does not follow links, so a symbolic link inside
  // the workspace can still point outside it. The physical check resolves the real path before any
  // read, reusing the containment owner the run-record store already established.
  try {
    await assertPhysicalPathContained(workspaceRoot, absolutePath);
  } catch {
    return failedPointer(entry.id, declaredPath, "denied: evidence path resolves outside the workspace");
  }

  let fileStat;
  try {
    fileStat = await stat(absolutePath);
  } catch (error) {
    const cause = error instanceof Error && "code" in error && error.code === "ENOENT"
      ? "missing: evidence file does not exist"
      : `unreadable: ${error instanceof Error ? error.message : String(error)}`;
    return failedPointer(entry.id, declaredPath, cause);
  }

  if (!fileStat.isFile()) {
    return failedPointer(entry.id, declaredPath, "denied: evidence path is not a regular file");
  }
  if (fileStat.size > maxFileBytes) {
    return {
      id: entry.id,
      path: declaredPath,
      present: true,
      byteSize: fileStat.size,
      contentLoaded: false,
      error: `oversized: ${fileStat.size} bytes exceeds the ${maxFileBytes} byte ceiling`
    };
  }

  return { id: entry.id, path: declaredPath, present: true, byteSize: fileStat.size, contentLoaded: false };
}


/**
 * The literal directory prefix of a glob: the leading segments before the first wildcard.
 *
 * Walking is rooted here rather than at the workspace root. A pattern like `src/runtime/**\/*.ts`
 * then never descends into unrelated trees, which keeps collection bounded and keeps the path cap
 * from being spent on files the pattern could never match.
 */
function literalPrefix(pattern: string): string {
  const segments = pattern.split("/");
  const literal: string[] = [];
  for (const segment of segments) {
    if (segment.includes("*") || segment.includes("?")) break;
    literal.push(segment);
  }
  // The final literal segment may be the filename itself, which is not a directory to walk.
  if (literal.length === segments.length) literal.pop();
  return literal.join("/");
}

type WalkResult = {
  paths: string[];
  /** True when the walk stopped at the cap, so `paths` is incomplete and must not be judged. */
  truncated: boolean;
};

/**
 * Lists regular files under `root`, relative to `relativeTo`.
 *
 * Symbolic links are neither followed nor reported, so a link cannot widen collection beyond the
 * workspace. Hitting the cap is reported rather than silently truncating the result.
 */
const IGNORED_DIRECTORIES = new Set([
  ".git", ".hg", ".svn", "node_modules", "dist", "build", "out", "target",
  "coverage", ".next", ".nuxt", ".venv", "venv", "__pycache__", ".normproof",
  ".idea", ".vscode", ".cache", "vendor"
]);

async function walkFiles(root: string, relativeTo: string, maxPaths: number): Promise<WalkResult> {
  const found: string[] = [];
  const pending: string[] = [root];

  while (pending.length > 0) {
    const current = pending.pop() as string;
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const absolutePath = join(current, entry.name);
      if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.has(entry.name)) {
          pending.push(absolutePath);
        }
        continue;
      }
      if (!entry.isFile()) continue;
      if (found.length >= maxPaths) return { paths: found, truncated: true };
      found.push(toPosix(relative(relativeTo, absolutePath)));
    }
  }

  return { paths: found.sort(compareUnicodeCodeUnits), truncated: false };
}

/**
 * Narrows a matched path list to the files whose content contains a literal.
 *
 * A file that cannot be read fails the whole set rather than dropping out of it. Dropping would turn
 * an unreadable file into a passing member of a `count == 0` obligation, which is the exact coercion
 * `AGENTS.md` forbids: a failed read is a proof gap, never silent absence.
 *
 * Reads are bounded by the same per-file ceiling single-file evidence uses, and by the path cap the
 * walk already enforced, so the filter cannot cost more than collecting the set itself.
 */
async function filterByContent(
  paths: readonly string[],
  workspaceRoot: string,
  contains: string,
  maxFileBytes: number
): Promise<{ matched: string[] } | { failure: string }> {
  const matched: string[] = [];
  for (const path of paths) {
    const absolutePath = resolve(workspaceRoot, path);
    try {
      await assertPhysicalPathContained(workspaceRoot, absolutePath);
      const fileStat = await stat(absolutePath);
      if (fileStat.size > maxFileBytes) {
        return {
          failure: `oversized: ${path} is ${fileStat.size} bytes, over the ${maxFileBytes} byte ceiling the content filter must read`
        };
      }
      if ((await readFile(absolutePath, "utf8")).includes(contains)) matched.push(path);
    } catch (error) {
      return {
        failure: `unreadable: ${path} could not be read for the content filter: ${error instanceof Error ? error.message : String(error)}`
      };
    }
  }
  return { matched };
}

async function collectFileSet(
  entry: EvidenceManifestEntry & { source: { kind: "file-set"; pattern: string; contains?: string } },
  workspaceRoot: string,
  maxFileBytes: number
): Promise<{ pointer: EvidencePointer; listing?: string }> {
  const pattern = entry.source.pattern;
  const walkRoot = resolve(workspaceRoot, literalPrefix(pattern));

  if (!isContained(workspaceRoot, walkRoot)) {
    return {
      pointer: failedPointer(entry.id, pattern, "denied: file-set pattern resolves outside the workspace")
    };
  }

  const { paths, truncated } = await walkFiles(walkRoot, workspaceRoot, EVIDENCE_MANIFEST_MAX_SET_PATHS);
  if (truncated) {
    return {
      pointer: failedPointer(
        entry.id,
        pattern,
        `oversized: file-set exceeds the ${EVIDENCE_MANIFEST_MAX_SET_PATHS} path ceiling; narrow the pattern`
      )
    };
  }

  const matcher = globPatternToRegExp(pattern);
  const pathMatched = paths.filter((path) => matcher.test(path));

  const filtered = entry.source.contains === undefined
    ? { matched: pathMatched }
    : await filterByContent(pathMatched, workspaceRoot, entry.source.contains, maxFileBytes);
  if ("failure" in filtered) return { pointer: failedPointer(entry.id, pattern, filtered.failure) };
  const matched = filtered.matched;

  // An empty match is a present, empty listing rather than missing evidence: the set was collected
  // successfully and contains nothing. "No files match" is a fact an obligation may assert on.
  const listing = matched.length > 0 ? `${matched.join("\n")}\n` : "";
  return {
    pointer: {
      id: entry.id,
      path: pattern,
      present: true,
      byteSize: Buffer.byteLength(listing, "utf8"),
      contentLoaded: false
    },
    listing
  };
}

export async function collectEvidence(
  manifest: EvidenceManifest,
  manifestDir: string
): Promise<CollectedEvidence> {
  const workspaceRoot = resolve(manifestDir, manifest.workspace);
  const maxFileBytes = manifest.maxFileBytes ?? Number.POSITIVE_INFINITY;

  const evidences: Record<string, EvidencePointer> = {};
  const fileSetListings: Record<string, string> = {};
  const authorities: Record<string, EvidenceAuthority> = {};

  for (const entry of manifest.entries) {
    // Authority comes from the declared source kind, not from the evidence id and not from anything
    // the manifest author may assert. A failed read still carries the authority its source would
    // have had, so a missing A0 fact never silently becomes a weaker one.
    authorities[entry.id] = evidenceSourceAuthority(entry.source);

    if (entry.source.kind === "file") {
      evidences[entry.id] = await collectFile(
        entry as EvidenceManifestEntry & { source: { kind: "file"; path: string } },
        workspaceRoot,
        maxFileBytes
      );
      continue;
    }

    if (entry.source.kind === "module-graph") {
      const graph = await collectModuleGraph(
        entry as EvidenceManifestEntry & { source: { kind: "module-graph"; pattern: string } },
        workspaceRoot,
        maxFileBytes
      );
      evidences[entry.id] = graph.pointer;
      if (graph.listing !== undefined) fileSetListings[entry.id] = graph.listing;
      continue;
    }
    if (entry.source.kind === "module-functions") {
      const functions = await collectModuleFunctions(
        entry as EvidenceManifestEntry & { source: { kind: "module-functions"; pattern: string } },
        workspaceRoot,
        maxFileBytes
      );
      evidences[entry.id] = functions.pointer;
      if (functions.listing !== undefined) fileSetListings[entry.id] = functions.listing;
      continue;
    }
    if (entry.source.kind === "record-projection") {
      const projection = await collectRecordProjection(
        entry as EvidenceManifestEntry & { source: EvidenceRecordProjectionSource },
        workspaceRoot,
        maxFileBytes
      );
      evidences[entry.id] = projection.pointer;
      if (projection.listing !== undefined) fileSetListings[entry.id] = projection.listing;
      continue;
    }


    if (entry.source.kind === "baseline") {
      const baseline = await collectBaseline(
        entry as EvidenceManifestEntry & { source: EvidenceBaselineSource },
        workspaceRoot,
        maxFileBytes
      );
      evidences[entry.id] = baseline.pointer;
      if (baseline.listing !== undefined) fileSetListings[entry.id] = baseline.listing;
      continue;
    }

    const { pointer, listing } = await collectFileSet(
      entry as EvidenceManifestEntry & { source: { kind: "file-set"; pattern: string; contains?: string } },
      workspaceRoot,
      maxFileBytes
    );
    evidences[entry.id] = pointer;
    if (listing !== undefined) fileSetListings[entry.id] = listing;
  }

  return { evidences, fileSetListings, authorities };
}

/**
 * Collects a module graph: walk the pattern, read every matched module, emit the declared edge list.
 *
 * The walk and containment checks are the file-set's own — one walker, one containment owner. Reads
 * are bounded by the same per-file ceiling as single-file evidence and the same path cap as a file
 * set; the parser additionally fails rather than truncating when the edge list exceeds its ceiling.
 * A module that cannot be read fails the set, because a module with no dependencies is not the same
 * as a module that could not be inspected.
 */
async function collectModuleGraph(
  entry: EvidenceManifestEntry & { source: { kind: "module-graph"; pattern: string } },
  workspaceRoot: string,
  maxFileBytes: number
): Promise<{ pointer: EvidencePointer; listing?: string }> {
  const pattern = entry.source.pattern;
  const walkRoot = resolve(workspaceRoot, literalPrefix(pattern));

  if (!isContained(workspaceRoot, walkRoot)) {
    return {
      pointer: failedPointer(entry.id, pattern, "denied: module-graph pattern resolves outside the workspace")
    };
  }

  const { paths, truncated } = await walkFiles(walkRoot, workspaceRoot, EVIDENCE_MANIFEST_MAX_SET_PATHS);
  if (truncated) {
    return {
      pointer: failedPointer(
        entry.id,
        pattern,
        `oversized: module set exceeds the ${EVIDENCE_MANIFEST_MAX_SET_PATHS} path ceiling; narrow the pattern`
      )
    };
  }

  const matcher = globPatternToRegExp(pattern);
  const modules = paths.filter((path) => matcher.test(path));
  const sources = new Map<string, string>();

  for (const modulePath of modules) {
    const absolutePath = resolve(workspaceRoot, modulePath);
    try {
      await assertPhysicalPathContained(workspaceRoot, absolutePath);
      const fileStat = await stat(absolutePath);
      if (fileStat.size > maxFileBytes) {
        return {
          pointer: failedPointer(
            entry.id,
            pattern,
            `oversized: ${modulePath} is ${fileStat.size} bytes, over the ${maxFileBytes} byte ceiling the module graph must read`
          )
        };
      }
      sources.set(modulePath, await readFile(absolutePath, "utf8"));
    } catch (error) {
      return {
        pointer: failedPointer(
          entry.id,
          pattern,
          `unreadable: ${modulePath} could not be read for the module graph: ${error instanceof Error ? error.message : String(error)}`
        )
      };
    }
  }

  const graph = buildModuleGraph(sources);
  if ("failure" in graph) {
    return { pointer: failedPointer(entry.id, pattern, graph.failure) };
  }

  const listing = formatModuleGraph(graph.edges, graph.unresolved);
  return {
    pointer: {
      id: entry.id,
      path: pattern,
      present: true,
      byteSize: Buffer.byteLength(listing, "utf8"),
      contentLoaded: false
    },
    listing
  };
}

/**
 * Collects per-module declared function names: the module graph's own walk, containment, and
 * ceilings, with the masked source handed to the function scanner instead of the edge builder.
 *
 * The listing is one `module -> name` line in canonical order. A module that cannot be read fails
 * the set — a module with no declared functions is not the same as a module that could not be
 * inspected.
 */
async function collectModuleFunctions(
  entry: EvidenceManifestEntry & { source: { kind: "module-functions"; pattern: string } },
  workspaceRoot: string,
  maxFileBytes: number
): Promise<{ pointer: EvidencePointer; listing?: string }> {
  const pattern = entry.source.pattern;
  const walkRoot = resolve(workspaceRoot, literalPrefix(pattern));

  if (!isContained(workspaceRoot, walkRoot)) {
    return {
      pointer: failedPointer(entry.id, pattern, "denied: module-functions pattern resolves outside the workspace")
    };
  }

  const { paths, truncated } = await walkFiles(walkRoot, workspaceRoot, EVIDENCE_MANIFEST_MAX_SET_PATHS);
  if (truncated) {
    return {
      pointer: failedPointer(
        entry.id,
        pattern,
        `oversized: module set exceeds the ${EVIDENCE_MANIFEST_MAX_SET_PATHS} path ceiling; narrow the pattern`
      )
    };
  }

  const matcher = globPatternToRegExp(pattern);
  const modules = paths.filter((path) => matcher.test(path));
  const sources = new Map<string, string>();

  for (const modulePath of modules) {
    const absolutePath = resolve(workspaceRoot, modulePath);
    try {
      await assertPhysicalPathContained(workspaceRoot, absolutePath);
      const fileStat = await stat(absolutePath);
      if (fileStat.size > maxFileBytes) {
        return {
          pointer: failedPointer(
            entry.id,
            pattern,
            `oversized: ${modulePath} is ${fileStat.size} bytes, over the ${maxFileBytes} byte ceiling the function scan must read`
          )
        };
      }
      sources.set(modulePath, maskSource(await readFile(absolutePath, "utf8")).masked);
    } catch (error) {
      return {
        pointer: failedPointer(
          entry.id,
          pattern,
          `unreadable: ${modulePath} could not be read for the function scan: ${error instanceof Error ? error.message : String(error)}`
        )
      };
    }
  }

  const { modules: functionModules } = buildModuleFunctions(sources);
  const listing = formatModuleFunctions(functionModules);
  return {
    pointer: {
      id: entry.id,
      path: pattern,
      present: true,
      byteSize: Buffer.byteLength(listing, "utf8"),
      contentLoaded: false
    },
    listing
  };
}

/**
 * Collects a committed baseline: read the file, validate its shape, and emit the canonical listing a
 * `baseline` value term reads from.
 *
 * Absence is a typed failure rather than a zero. A judgement with no baseline has not been given the
 * number the obligation asks for, and reporting 0 would make every unjudged workspace look like a
 * perfect improvement over itself — the exact coercion `AGENTS.md` forbids when it requires a failed
 * read to stay attributable. The pack decides what a missing baseline means, through a `failed`
 * expression that can branch on the cause.
 */
async function collectBaseline(
  entry: EvidenceManifestEntry & { source: EvidenceBaselineSource },
  workspaceRoot: string,
  maxFileBytes: number
): Promise<{ pointer: EvidencePointer; listing?: string }> {
  const declaredPath = entry.source.path;
  const absolutePath = resolve(workspaceRoot, declaredPath);

  try {
    await assertPhysicalPathContained(workspaceRoot, absolutePath);
  } catch {
    return {
      pointer: failedPointer(entry.id, declaredPath, "denied: evidence path resolves outside the workspace")
    };
  }

  let text: string;
  let fileStat;
  try {
    fileStat = await stat(absolutePath);
    if (!fileStat.isFile()) {
      return { pointer: failedPointer(entry.id, declaredPath, "missing: baseline path is not a regular file") };
    }
    if (fileStat.size > maxFileBytes) {
      return {
        pointer: failedPointer(
          entry.id,
          declaredPath,
          `oversized: baseline is ${fileStat.size} bytes, over the ${maxFileBytes} byte ceiling`
        )
      };
    }
    text = await readFile(absolutePath, "utf8");
  } catch (error) {
    const cause =
      typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT"
        ? "missing"
        : "unreadable";
    return {
      pointer: failedPointer(entry.id, declaredPath, `${cause}: baseline file could not be read`)
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { pointer: failedPointer(entry.id, declaredPath, "invalid: baseline is not valid JSON") };
  }

  const fields = validateBaselineFields(parsed);
  if ("failure" in fields) {
    return { pointer: failedPointer(entry.id, declaredPath, `invalid: ${fields.failure}`) };
  }

  // Canonical: keys sorted, one field per line. Two baselines recording the same facts must produce
  // identical bytes, because a value term reads this listing and a differing byte order would make
  // the same facts compare differently.
  const listing = `${JSON.stringify(fields.values, Object.keys(fields.values).sort(), 2)}\n`;
  return {
    pointer: {
      id: entry.id,
      path: declaredPath,
      present: true,
      byteSize: Buffer.byteLength(listing, "utf8"),
      contentLoaded: false
    },
    listing
  };
}

/**
 * Validates the numeric fields a baseline may carry.
 *
 * Every field is optional so a baseline recorded by an older version still reads, but a field that is
 * present must be a non-negative integer: a baseline holding a string or a fraction would make the
 * comparison in a `baseline` term meaningless rather than failing it, which is the silent-wrong-answer
 * failure this project treats as worse than a refusal.
 */
function validateBaselineFields(value: unknown): { values: Record<string, number> } | { failure: string } {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return { failure: "baseline must be a JSON object" };
  }
  const record = value as Record<string, unknown>;
  const values: Record<string, number> = {};
  for (const field of BASELINE_FIELDS) {
    const raw = record[field];
    if (raw === undefined) continue;
    if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0) {
      return { failure: `field '${field}' must be a non-negative integer` };
    }
    values[field] = raw;
  }
  return { values };
}

/**
 * Collects a record projection: read one structured JSON document, extract the records at
 * `recordsPath` (or root array), and project only the declared `fields` from each record into a
 * canonical JSON array.
 */
/** Phrases a navigation cause as a pointer error. The judge phrases the same causes its own way. */
function describeNavigation(navigation: RecordNavigation, recordsPath?: string): string {
  switch (navigation.status) {
    case "not_navigable":
      return `records location '${recordsPath ?? ""}' is missing or not an object`;
    case "absent":
      return `records location '${recordsPath ?? ""}' is missing or not an object`;
    case "not_an_array":
      return `records at '${recordsPath ?? ""}' must be an array`;
    case "member_not_a_record":
      return `record ${navigation.index} is not an object`;
    default:
      return "document could not be read as a record set";
  }
}

async function collectRecordProjection(
  entry: EvidenceManifestEntry & { source: EvidenceRecordProjectionSource },
  workspaceRoot: string,
  maxFileBytes: number
): Promise<{ pointer: EvidencePointer; listing?: string }> {
  const declaredPath = entry.source.path;
  const absolutePath = resolve(workspaceRoot, declaredPath);

  try {
    await assertPhysicalPathContained(workspaceRoot, absolutePath);
  } catch {
    return {
      pointer: failedPointer(entry.id, declaredPath, "denied: evidence path resolves outside the workspace")
    };
  }

  let fileStat;
  try {
    fileStat = await stat(absolutePath);
  } catch (error) {
    const cause = error instanceof Error && "code" in error && error.code === "ENOENT"
      ? "missing: evidence file does not exist"
      : `unreadable: ${error instanceof Error ? error.message : String(error)}`;
    return { pointer: failedPointer(entry.id, declaredPath, cause) };
  }

  if (!fileStat.isFile()) {
    return { pointer: failedPointer(entry.id, declaredPath, "denied: evidence path is not a regular file") };
  }

  if (fileStat.size > maxFileBytes) {
    return {
      pointer: failedPointer(
        entry.id,
        declaredPath,
        `oversized: ${fileStat.size} bytes exceeds the ${maxFileBytes} byte ceiling`
      )
    };
  }

  let text: string;
  try {
    text = await readFile(absolutePath, "utf8");
  } catch (error) {
    return {
      pointer: failedPointer(
        entry.id,
        declaredPath,
        `unreadable: ${error instanceof Error ? error.message : String(error)}`
      )
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return {
      pointer: failedPointer(
        entry.id,
        declaredPath,
        `invalid: document is not valid JSON: ${error instanceof Error ? error.message : String(error)}`
      )
    };
  }

  const navigated = navigateToRecords(parsed, entry.source.recordsPath);
  if (navigated.status !== "records") {
    return {
      pointer: failedPointer(entry.id, declaredPath, `invalid: ${describeNavigation(navigated, entry.source.recordsPath)}`)
    };
  }
  const records = navigated.records;

  if (records.length > EVIDENCE_MANIFEST_MAX_RECORDS) {
    return {
      pointer: failedPointer(
        entry.id,
        declaredPath,
        `oversized: record count ${records.length} exceeds the ${EVIDENCE_MANIFEST_MAX_RECORDS} ceiling`
      )
    };
  }

  const projected: Record<string, unknown>[] = [];
  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    if (typeof record !== "object" || record === null || Array.isArray(record)) {
      return {
        pointer: failedPointer(
          entry.id,
          declaredPath,
          `invalid: record at index ${i} is not an object`
        )
      };
    }
    const recObj = record as Record<string, unknown>;
    const projectedRecord: Record<string, unknown> = {};
    for (const field of entry.source.fields) {
      if (!(field in recObj) || recObj[field] === undefined) {
        return {
          pointer: failedPointer(
            entry.id,
            declaredPath,
            `invalid: record at index ${i} is missing required field '${field}'`
          )
        };
      }
      projectedRecord[field] = recObj[field];
    }
    projected.push(projectedRecord);
  }

  const listing = canonicalJsonText(projected);
  const byteSize = Buffer.byteLength(listing, "utf8");

  return {
    pointer: {
      id: entry.id,
      path: declaredPath,
      present: true,
      byteSize,
      contentLoaded: false
    },
    listing
  };
}
