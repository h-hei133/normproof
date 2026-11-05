import { relative, resolve, sep } from "node:path";
import type { EvidenceAuthority, EvidencePointer } from "../../contracts/base/types.js";
import {
  EVIDENCE_MANIFEST_MAX_RECORDS,
  EVIDENCE_MANIFEST_MAX_FILE_BYTES,
  EVIDENCE_MANIFEST_MAX_SET_PATHS,
  evidenceSourceAuthority,
  validateEvidenceManifest,
  type EvidenceBaselineSource,
  type EvidenceManifest,
  type EvidenceManifestEntry,
  type EvidenceRecordProjectionSource
} from "../../contracts/sidecar/evidence-manifest-contracts.js";
import { classifyEvidenceFailure } from "../../contracts/proof/obligation-expression.js";
import { parseBaseline } from "../../contracts/proof/baseline.js";
import { canonicalJsonText, compareUnicodeCodeUnits, navigateToRecords, type RecordNavigation } from "../../utils/canonical-json.js";
import {
  MODULE_GRAPH_MAX_EDGES,
  SOURCE_BUNDLE,
  SOURCE_PARSER,
  type ModuleGraphEdge,
  buildModuleFunctions,
  buildModuleGraph,
  formatModuleFunctions,
  formatModuleGraph
} from "./module-graph.js";
import { captureFile, capturePaths, byteHash, type CaptureObservation } from "./capture.js";
import type { EvidenceCaptureMetadata } from "../../contracts/sidecar/evidence-envelope.js";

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
  captureMetadata: EvidenceCaptureMetadata;
  /** Captured file text or synthesized collection artifacts, keyed by evidence id; never proof input. */
  fileSetListings: Record<string, string>;
  /** Structured collection facts for acceptance; never attached to RunInputs. */
  moduleEdges: Record<string, readonly ModuleGraphEdge[]>;
  moduleFunctionCounts: Record<string, Record<string, number>>;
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

function toPosix(path: string): string {
  return sep === "/" ? path : path.split(sep).join("/");
}

function failedPointer(id: string, path: string, error: string): EvidencePointer {
  return { id, path, present: false, byteSize: 0, contentLoaded: false, error };
}

async function collectFile(
  entry: EvidenceManifestEntry & { source: { kind: "file"; path: string } },
  workspaceRoot: string,
  maxFileBytes: number,
  observation: CaptureObservation
): Promise<{ pointer: EvidencePointer; listing?: string }> {
  const captured = await captureFile(workspaceRoot, entry.source.path, maxFileBytes, observation);
  if ("failure" in captured) return { pointer: {
    ...failedPointer(entry.id, entry.source.path, captured.failure),
    ...(captured.byteSize !== undefined ? { present: true, byteSize: captured.byteSize } : {})
  } };
  return {
    pointer: { id: entry.id, path: entry.source.path, present: true, byteSize: captured.bytes.length, contentLoaded: false, hash: captured.hash },
    listing: captured.bytes.toString("utf8")
  };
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
  contains: string | undefined,
  maxFileBytes: number,
  observation: CaptureObservation
): Promise<{ matched: string[] } | { failure: string }> {
  const matched: string[] = [];
  for (const path of paths) {
    const captured = await captureFile(workspaceRoot, path, maxFileBytes, observation);
    if ("failure" in captured) return captured;
    if (contains === undefined || captured.bytes.toString("utf8").includes(contains)) matched.push(path);
  }
  return { matched };
}

async function collectFileSet(
  entry: EvidenceManifestEntry & { source: { kind: "file-set"; pattern: string; contains?: string } },
  workspaceRoot: string,
  maxFileBytes: number,
  observation: CaptureObservation
): Promise<{ pointer: EvidencePointer; listing?: string }> {
  const pattern = entry.source.pattern;
  const capturedPaths = await capturePaths(workspaceRoot, pattern, EVIDENCE_MANIFEST_MAX_SET_PATHS, observation);
  if ("failure" in capturedPaths) return { pointer: failedPointer(entry.id, pattern, capturedPaths.failure) };
  const pathMatched = capturedPaths.paths;

  const filtered = await filterByContent(pathMatched, workspaceRoot, entry.source.contains, maxFileBytes, observation);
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
  manifest = validateEvidenceManifest(manifest);
  const workspaceRoot = resolve(manifestDir, manifest.workspace);
  const maxFileBytes = manifest.maxFileBytes ?? EVIDENCE_MANIFEST_MAX_FILE_BYTES;
  const evidences: Record<string, EvidencePointer> = Object.create(null);
  const fileSetListings: Record<string, string> = Object.create(null);
  const authorities: Record<string, EvidenceAuthority> = Object.create(null);
  const moduleEdges: CollectedEvidence["moduleEdges"] = Object.create(null);
  const moduleFunctionCounts: CollectedEvidence["moduleFunctionCounts"] = Object.create(null);
  const captures: EvidenceCaptureMetadata["captures"] = Object.create(null);

  for (const entry of [...manifest.entries].sort((a, b) => compareUnicodeCodeUnits(a.id, b.id))) {
    const observation: CaptureObservation = { sources: Object.create(null), paths: [], limits: {} };
    const source = entry.source;
    const result: { pointer: EvidencePointer; listing?: string; edges?: readonly ModuleGraphEdge[]; counts?: Record<string, number> } = await (() => {
      switch (source.kind) {
        case "file": return collectFile({ id: entry.id, source }, workspaceRoot, maxFileBytes, observation);
        case "file-set": return collectFileSet({ id: entry.id, source }, workspaceRoot, maxFileBytes, observation);
        case "module-graph": return collectModuleGraph({ id: entry.id, source }, workspaceRoot, maxFileBytes, observation);
        case "module-functions": return collectModuleFunctions({ id: entry.id, source }, workspaceRoot, maxFileBytes, observation);
        case "record-projection": return collectRecordProjection({ id: entry.id, source }, workspaceRoot, maxFileBytes, observation);
        case "baseline": return collectBaseline({ id: entry.id, source }, workspaceRoot, maxFileBytes, observation);
      }
    })();
    if (result.edges) moduleEdges[entry.id] = result.edges;
    if (result.counts) moduleFunctionCounts[entry.id] = result.counts;
    const pointer = result.pointer;
    if ("path" in entry.source) pointer.hash ??= observation.sources[entry.source.path];
    if (result.listing !== undefined) {
      fileSetListings[entry.id] = result.listing;
      pointer.hash ??= byteHash(result.listing);
    }
    evidences[entry.id] = pointer;
    authorities[entry.id] = evidenceSourceAuthority(entry.source);
    const status = pointer.error !== undefined ? classifyEvidenceFailure(pointer.error) : pointer.present ? "present" : "missing";
    captures[entry.id] = {
      path: pointer.path, sourceKind: entry.source.kind,
      collector: entry.source.kind === "module-graph" || entry.source.kind === "module-functions"
        ? { id: `filesystem/${entry.source.kind}`, version: "2", parser: SOURCE_PARSER, bundle: SOURCE_BUNDLE }
        : { id: `filesystem/${entry.source.kind}`, version: "1" },
      authority: authorities[entry.id], status,
      artifactHash: pointer.hash ?? null,
      sourceSnapshot: byteHash(canonicalJsonText({ source: entry.source, sources: observation.sources, paths: observation.paths, status })),
      limits: observation.limits
    };
  }
  const captureMetadata: EvidenceCaptureMetadata = {
    workspace: toPosix(relative(manifestDir, workspaceRoot)) || ".",
    manifestHash: byteHash(canonicalJsonText(manifest)),
    sourceSnapshot: byteHash(canonicalJsonText(Object.fromEntries(
      Object.entries(captures).map(([id, capture]) => [id, capture.sourceSnapshot])
    ))),
    captures
  };
  return { evidences, fileSetListings, authorities, captureMetadata, moduleEdges, moduleFunctionCounts };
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
  maxFileBytes: number,
  observation: CaptureObservation
): Promise<{ pointer: EvidencePointer; listing?: string; edges?: readonly ModuleGraphEdge[] }> {
  const pattern = entry.source.pattern;
  const capturedPaths = await capturePaths(workspaceRoot, pattern, EVIDENCE_MANIFEST_MAX_SET_PATHS, observation, true);
  if ("failure" in capturedPaths) return { pointer: failedPointer(entry.id, pattern, capturedPaths.failure) };
  const modules = capturedPaths.paths;

  const sources = new Map<string, string>();

  for (const modulePath of modules) {
    const captured = await captureFile(workspaceRoot, modulePath, maxFileBytes, observation);
    if ("failure" in captured) return { pointer: failedPointer(entry.id, pattern, captured.failure) };
    if (!/\.(?:[cm]?[jt]s|[jt]sx)$/.test(modulePath)) {
      return { pointer: failedPointer(entry.id, pattern, "unsupported: module syntax is outside the collector scope") };
    }
    sources.set(modulePath, captured.bytes.toString("utf8"));
  }

  observation.limits.maxGraphEdges = MODULE_GRAPH_MAX_EDGES;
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
    listing, edges: graph.edges
  };
}

/**
 * Collects per-module declared function names: the module graph's own walk, containment, and
 * ceilings, with captured source handed to the AST parser instead of the edge builder.
 *
 * The listing is one `module -> name` line in canonical order. A module that cannot be read fails
 * the set — a module with no declared functions is not the same as a module that could not be
 * inspected.
 */
async function collectModuleFunctions(
  entry: EvidenceManifestEntry & { source: { kind: "module-functions"; pattern: string } },
  workspaceRoot: string,
  maxFileBytes: number,
  observation: CaptureObservation
): Promise<{ pointer: EvidencePointer; listing?: string; counts?: Record<string, number> }> {
  const pattern = entry.source.pattern;
  const capturedPaths = await capturePaths(workspaceRoot, pattern, EVIDENCE_MANIFEST_MAX_SET_PATHS, observation, true);
  if ("failure" in capturedPaths) return { pointer: failedPointer(entry.id, pattern, capturedPaths.failure) };
  const modules = capturedPaths.paths;

  const sources = new Map<string, string>();

  for (const modulePath of modules) {
    const captured = await captureFile(workspaceRoot, modulePath, maxFileBytes, observation);
    if ("failure" in captured) return { pointer: failedPointer(entry.id, pattern, captured.failure) };
    if (!/\.(?:[cm]?[jt]s|[jt]sx)$/.test(modulePath)) {
      return { pointer: failedPointer(entry.id, pattern, "unsupported: module syntax is outside the collector scope") };
    }
    sources.set(modulePath, captured.bytes.toString("utf8"));
  }

  const result = buildModuleFunctions(sources);
  if ("failure" in result) return { pointer: failedPointer(entry.id, pattern, result.failure) };
  const { modules: functionModules } = result;
  const listing = formatModuleFunctions(functionModules);
  return {
    pointer: {
      id: entry.id,
      path: pattern,
      present: true,
      byteSize: Buffer.byteLength(listing, "utf8"),
      contentLoaded: false
    },
    listing, counts: Object.fromEntries([...functionModules].map(([module, names]) => [module, names.length]))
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
  maxFileBytes: number,
  observation: CaptureObservation
): Promise<{ pointer: EvidencePointer; listing?: string }> {
  const declaredPath = entry.source.path;
  const captured = await captureFile(workspaceRoot, declaredPath, maxFileBytes, observation);
  if ("failure" in captured) return { pointer: failedPointer(entry.id, declaredPath, captured.failure) };
  let parsed: unknown;
  try { parsed = JSON.parse(captured.bytes.toString("utf8")); }
  catch { return { pointer: failedPointer(entry.id, declaredPath, "invalid: baseline is not valid JSON") }; }
  const result = parseBaseline(parsed);
  if (result.status === "invalid" || result.status === "unavailable") {
    return { pointer: failedPointer(entry.id, declaredPath, `invalid: ${result.failure}`) };
  }
  // A legacy document was successfully read. Migration is a baseline contract, not an I/O failure.
  // Preserve it so the engine's typed reader can report baseline-migration stale.
  const listing = canonicalJsonText(result.status === "ready" ? result.baseline : parsed) + "\n";
  return {
    pointer: { id: entry.id, path: declaredPath, present: true,
      byteSize: Buffer.byteLength(listing, "utf8"), contentLoaded: false },
    listing
  };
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
  maxFileBytes: number,
  observation: CaptureObservation
): Promise<{ pointer: EvidencePointer; listing?: string }> {
  const declaredPath = entry.source.path;
  const captured = await captureFile(workspaceRoot, declaredPath, maxFileBytes, observation);
  if ("failure" in captured) return { pointer: failedPointer(entry.id, declaredPath, captured.failure) };
  const text = captured.bytes.toString("utf8");

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return {
      pointer: failedPointer(
        entry.id,
        declaredPath,
        "invalid: document is not valid JSON"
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

  observation.limits.maxRecords = EVIDENCE_MANIFEST_MAX_RECORDS;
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
