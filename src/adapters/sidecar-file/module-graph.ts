import { dirname, join, normalize } from "node:path";
import { EVIDENCE_SET_MAX_BYTES, EVIDENCE_SET_MAX_MEMBERS, type EvidencePointer } from "../../contracts/base/types.js";
import { deriveGraphBudget, graphOverflow, GRAPH_SAFETY, type GraphBudget } from "../../contracts/sidecar/graph-budget.js";
import type { EvidenceManifestEntry, EvidenceModuleGraphSource } from "../../contracts/sidecar/evidence-manifest-contracts.js";
import { findUnresolvedModuleReferences } from "../../contracts/sidecar/symbol-resolution.js";
import type { ModuleSymbols } from "../../contracts/sidecar/module-symbols.js";
import {
  crossesWorkspaceBoundary,
  readTsconfigPaths,
  readWorkspacePackages,
  resolveTsconfigTarget,
  workspaceSubpathImport,
  workspaceTarget,
  type TsconfigPaths,
  type WorkspacePackages
} from "./workspace/exports.js";
import { moduleFileCapture, capturePaths, failedPointer, type CaptureObservation } from "./capture.js";
import {
  formatModuleGraphRecord,
  isModuleGraphPath,
  type ModuleGraphEdge,
  type ModuleGraphRecord,
  type UnresolvedSpecifier
} from "../../contracts/sidecar/module-graph.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

import { createFunctionFacts, functionFacts } from "./source-facts.js";
import { parseModuleSource, requireParsedSource, type ParsedSource, type SourceDiagnosticObserver } from "./source-parser.js";
export { SOURCE_BUNDLE, SOURCE_PARSER } from "./source-parser.js";
export type { SourceDiagnosticObserver } from "./source-parser.js";
export { createFunctionFacts } from "./source-facts.js";
export type { GraphBudget, GraphBudgets } from "../../contracts/sidecar/graph-budget.js";
export type { ModuleGraphEdge, UnresolvedSpecifier } from "../../contracts/sidecar/module-graph.js";
export { formatModuleGraph, parseModuleGraph, parseUnresolvedSpecifiers } from "../../contracts/sidecar/module-graph.js";

/** Every literal dependency in source order, deduplicated. Invalid syntax throws a typed error. */
export function declaredSpecifiers(source: string, path?: string): readonly string[] {
  return requireParsedSource(source, path).specifiers;
}

/**
 * Resolves a relative specifier against the importing module's own path.
 *
 * The repository compiles to ESM and writes `.js` specifiers for `.ts` sources, so the extension is
 * rewritten back. A specifier that is not relative names a package rather than a module in the set,
 * and resolves to null: the graph describes the collected set, not the world outside it.
 */
export function resolveSpecifier(fromModule: string, specifier: string): string | null {
  if (!specifier.startsWith(".")) return null;

  const joined = normalize(join(dirname(fromModule), specifier)).replaceAll("\\", "/");
  if (joined.startsWith("..")) return null;

  if (joined.endsWith(".mjs")) return `${joined.slice(0, -4)}.mts`;
  if (joined.endsWith(".cjs")) return `${joined.slice(0, -4)}.cts`;
  if (joined.endsWith(".js")) return `${joined.slice(0, -3)}.ts`;
  if (joined.endsWith(".ts")) return joined;
  // A specifier that already carries a different extension names that exact file: `.json` with an
  // import attribute, and the asset kinds a bundler resolves the same way. Rewriting it to `.ts`
  // would resolve to a path that is not the file the author wrote, and the miss is recorded as a
  // hole in the graph — which is how a two-line theme import made a sound graph read as broken.
  if (/\.[A-Za-z][\w]*$/.test(joined)) return joined;
  // An extensionless specifier names either the module or its directory index; both are candidates,
  // and the caller keeps whichever exists in the collected set.
  return `${joined}.ts`;
}

/**
 * Candidate policy for the captured source graph. The shared resolver supplies the lexical target;
 * this function is the single owner of "which files may a specifier name". The write gate reuses it
 * with a directory listing in place of the captured module set, so the two consumers cannot drift.
 *
 * Two different questions are kept apart. "May an explicit path fall through to a *different*
 * file?" — no: `./dep.js` must not reach `dep/index.ts` or `dep.js.ts`, and `./dep.ts` must not
 * reach `dep.tsx` or `dep/index.ts`. "May an explicit path name *itself*?" — yes: the resolver
 * rewrites `.js` to `.ts` for the ESM-source convention, so the candidate list has to put the
 * extension the author actually wrote back into the family it came from. Without that, a real
 * `dep.js` in a collected set becomes a hole, and a JavaScript workspace fails its blocking
 * unresolved-specifier obligation while every import in it is correct.
 *
 * Order is fixed and does not depend on set membership: the TypeScript source wins over the
 * sibling a build step would emit, so a checked-in `.ts` next to a generated `.js` resolves to the
 * `.ts`. Extensionless paths keep their full candidate list, which is the behaviour the collector's
 * supported extensions (`[cm]?[jt]s` and `[jt]sx`) require.
 *
 * `.mts`/`.cts` mirror `.mjs`/`.cjs`: each pair maps to itself and to its counterpart, so neither
 * direction of the pair is reachable only by accident of which one the resolver rewrote.
 */
export function candidatePaths(resolved: string, specifier: string): readonly string[] {
  const swap = (from: RegExp, to: string) => resolved.replace(from, to);
  if (specifier.endsWith(".mjs")) return [resolved, swap(/\.mts$/, ".mjs")];
  if (specifier.endsWith(".cjs")) return [resolved, swap(/\.cts$/, ".cjs")];
  if (specifier.endsWith(".mts")) return [resolved, swap(/\.mts$/, ".mjs")];
  if (specifier.endsWith(".cts")) return [resolved, swap(/\.cts$/, ".cjs")];
  if (specifier.endsWith(".js")) {
    return [resolved, swap(/\.ts$/, ".tsx"), swap(/\.ts$/, ".js")];
  }
  // `.jsx` mirrors `.js`: a TSX project writes `./view.jsx` for `view.tsx`, and a plain JSX project
  // means the `.jsx` it wrote. The resolver does not rewrite it, so the family is built here, with
  // the TypeScript source first for the same reason `.ts` precedes `.js`.
  if (specifier.endsWith(".jsx")) {
    return [swap(/\.jsx$/, ".tsx"), resolved];
  }
  if (/\.[A-Za-z][\w]*$/.test(specifier)) return [resolved];

  const stem = resolved.endsWith(".ts") ? resolved.slice(0, -3) : resolved;
  return [resolved, `${stem}.tsx`, `${stem}.js`, `${stem}.jsx`,
    `${stem}/index.ts`, `${stem}/index.tsx`, `${stem}/index.js`, `${stem}/index.jsx`];
}

/**
 * Specifier targets that are real files but not source modules: `.json` with an import attribute,
 * and the asset kinds a bundler resolves the same way. The collected set holds source modules only,
 * so membership can never answer for these — and recording them as holes made a sound graph read as
 * broken. A `.js` or extensionless specifier is a source module and still has to be in the set.
 */
const NON_SOURCE_SPECIFIER_EXTENSIONS: readonly string[] = [
  ".json", ".css", ".scss", ".sass", ".less", ".svg", ".png", ".jpg", ".jpeg", ".gif", ".webp",
  ".html", ".htm", ".txt", ".md", ".yaml", ".yml", ".wasm", ".node", ".graphql", ".glsl"
];

export function isAliasSpecifier(specifier: string): boolean {
  return (
    specifier.startsWith("@/") ||
    specifier.startsWith("~/") ||
    specifier.startsWith("#") ||
    specifier.startsWith("@app/") ||
    specifier.startsWith("@src/")
  );
}

function resolveCandidateInSet(
  workspacePath: string,
  rawSpecifier: string,
  modules: ReadonlySet<string>
): string | undefined {
  const rewritten = resolveSpecifier(".", `./${workspacePath}`);
  if (rewritten === null) return undefined;
  return candidatePaths(rewritten, rawSpecifier).find(candidate => modules.has(candidate));
}

type ModuleResolution = { kind: "resolved" | "boundary"; target: string } | { kind: "unresolved" };
type CapturedRecord = ModuleGraphEdge | (UnresolvedSpecifier & { kind: "unresolved"; boundary?: ModuleGraphEdge });

export function resolveModuleDependency(
  from: string, specifier: string, modules: ReadonlySet<string>,
  workspace?: WorkspacePackages, kind: ModuleGraphEdge["kind"] = "value",
  tsconfig?: TsconfigPaths
): ModuleResolution | undefined {
  const resolveCandidate = (targetPath: string, raw: string) => resolveCandidateInSet(targetPath, raw, modules);
  const alias = resolveTsconfigTarget(tsconfig, specifier, resolveCandidate);
  if (alias?.target !== undefined) return { kind: "resolved", target: alias.target };
  const declared = workspaceTarget(workspace, specifier, kind) ??
    workspaceSubpathImport(workspace, from, specifier, kind, resolveCandidate) ?? alias;
  if (declared) return declared.target !== undefined && modules.has(declared.target)
    ? { kind: "resolved", target: declared.target } : { kind: "unresolved" };
  if (isAliasSpecifier(specifier)) return { kind: "unresolved" };
  if (!specifier.startsWith(".") || NON_SOURCE_SPECIFIER_EXTENSIONS.some(extension => specifier.endsWith(extension))) {
    return undefined;
  }
  const resolved = resolveSpecifier(from, specifier);
  const target = resolved === null ? undefined : candidatePaths(resolved, specifier).find(candidate => modules.has(candidate));
  if (target === undefined) return { kind: "unresolved" };
  return { kind: crossesWorkspaceBoundary(workspace, from, target) ? "boundary" : "resolved", target };
}

export function resolveCapturedModule(
  from: string, specifier: string, modules: ReadonlySet<string>,
  workspace?: WorkspacePackages, kind: ModuleGraphEdge["kind"] = "value",
  tsconfig?: TsconfigPaths
): string | undefined {
  const resolution = resolveModuleDependency(from, specifier, modules, workspace, kind, tsconfig);
  return resolution?.kind === "resolved" ? resolution.target : undefined;
}

/** Resolves one source's dependencies over the captured module set. */
export function* collectModuleRecords(
  from: string,
  parsed: Pick<ParsedSource, "dependencies" | "unresolved">,
  modules: ReadonlySet<string>,
  workspace?: WorkspacePackages,
  tsconfig?: TsconfigPaths
): Iterable<CapturedRecord> {
  for (const specifier of parsed.unresolved) {
    yield { from, specifier, kind: "unresolved" };
  }
  for (const { specifier, kind } of parsed.dependencies) {
    const resolution = resolveModuleDependency(from, specifier, modules, workspace, kind, tsconfig);
    if (!resolution) continue;
    if (resolution.kind === "resolved") yield { from, to: resolution.target, kind };
    else {
      yield { from, specifier, kind: "unresolved",
        ...(resolution.kind === "boundary" ? { boundary: { from, to: resolution.target, kind } } : {}) };
    }
  }
}

export function buildModuleGraph(
  sources: ReadonlyMap<string, string>
): { edges: ModuleGraphEdge[]; unresolved: UnresolvedSpecifier[] } | { failure: string } {
  const modules = new Set(sources.keys());
  const edges: ModuleGraphEdge[] = [];
  const unresolved: UnresolvedSpecifier[] = [];

  if ([...modules].some(path => !isModuleGraphPath(path))) {
    return { failure: "invalid: module path cannot be represented in module evidence" };
  }
  for (const [from, text] of [...sources].sort(([a], [b]) => compareUnicodeCodeUnits(a, b))) {
    if (NON_SOURCE_SPECIFIER_EXTENSIONS.some(extension => from.endsWith(extension))) continue;
    const parsed = parseModuleSource(text, from);
    if (parsed.status !== "parsed") return { failure: parsed.failure };
    for (const record of collectModuleRecords(from, parsed, modules)) {
      if (record.kind === "unresolved") unresolved.push({ from, specifier: record.specifier });
      else edges.push(record);
    }
  }

  edges.sort(
    (left, right) =>
      compareUnicodeCodeUnits(left.from, right.from) || compareUnicodeCodeUnits(left.to, right.to)
  );
  unresolved.sort(
    (left, right) =>
      compareUnicodeCodeUnits(left.from, right.from)
      || compareUnicodeCodeUnits(left.specifier, right.specifier)
  );
  return { edges, unresolved };
}

/** Unique declared function-like names, excluding anonymous callbacks and constructors. */
export function declaredFunctionNames(source: string, path?: string): readonly string[] {
  return requireParsedSource(source, path).functions;
}

function captureModulePaths(
  root: string, pattern: string, budget: GraphBudget, observation: CaptureObservation, exclude?: readonly string[]
) {
  return capturePaths(root, pattern, budget.paths, observation, true, {
    maxEntries: budget.directoryEntries,
    maxPendingDirectories: budget.pendingDirectories,
    maxDepth: budget.depth,
    maxPathBytes: budget.pathBytes
  }, "if-canonical", exclude);
}

type ModuleCollection = { functions?: ReturnType<typeof createFunctionFacts>; onDiagnostic?: SourceDiagnosticObserver };

async function* readModules(
  root: string, paths: Iterable<string>, maxFileBytes: number, budget: GraphBudget, observation: CaptureObservation,
  usedBytes = 0
): AsyncIterable<{ path: string; bytes: Buffer; hash: string } | { failure: string }> {
  let remaining = budget.totalSourceBytes - usedBytes;
  const capture = await moduleFileCapture(root);
  for (const path of paths) {
    if (!isModuleGraphPath(path)) {
      yield { failure: "invalid: module path cannot be represented in an evidence listing" };
      return;
    }
    const captured = await capture(path, Math.min(maxFileBytes, remaining), observation);
    observation.limits.maxFileBytes = maxFileBytes;
    if ("failure" in captured) {
      yield { failure: remaining < maxFileBytes && captured.byteSize !== undefined && captured.byteSize > remaining
        ? graphOverflow("totalSourceBytes", budget.totalSourceBytes) : captured.failure };
      return;
    }
    remaining -= captured.bytes.length;
    yield { path, ...captured };
  }
}

export async function collectModuleGraph(
  entry: EvidenceManifestEntry & { source: EvidenceModuleGraphSource },
  workspaceRoot: string,
  maxFileBytes: number,
  observation: CaptureObservation,
  collection?: ModuleCollection
): Promise<{ pointer: EvidencePointer; listing?: string; edges?: readonly ModuleGraphEdge[]; budget?: GraphBudget }> {
  const pattern = entry.source.pattern;
  const fail = (reason: string) => ({ pointer: failedPointer(entry.id, pattern, reason) });
  const budget = deriveGraphBudget(entry.source.resources);
  if ("failure" in budget) return fail(budget.failure);
  Object.assign(observation.limits, {
    maxGraphEdges: budget.resolvedEdges, maxGraphHoles: budget.unresolvedHoles,
    maxGraphListingBytes: budget.listingBytes, maxGraphSourceBytes: budget.totalSourceBytes,
    maxGraphSpecifierBytes: budget.specifierBytes
  });
  const captured = await captureModulePaths(workspaceRoot, pattern, budget, observation);
  if ("failure" in captured) return fail(captured.failure);
  const modules = new Set(captured.paths);
  const workspace = !entry.source.workspacePackages && entry.source.workspaceSourceCondition === undefined ? undefined :
    await readWorkspacePackages(workspaceRoot, entry.source.workspaceSourceCondition, observation, {
      maxFileBytes, maxTotalBytes: budget.totalSourceBytes, rootImportsOnly: entry.source.workspacePackages === "root-imports"
    });
  if (workspace && "failure" in workspace) return fail(workspace.failure);
  const tsconfig = entry.source.tsconfigPath === undefined ? undefined :
    await readTsconfigPaths(
      workspaceRoot,
      entry.source.tsconfigPath,
      observation,
      maxFileBytes,
      budget.totalSourceBytes - (workspace?.bytes ?? 0)
    );
  if (tsconfig && "failure" in tsconfig) return fail(tsconfig.failure);
  const edges: ModuleGraphEdge[] = [];
  const rows: string[] = [];
  const symbols = new Map<string, ModuleSymbols>();
  const facts = collection?.functions === undefined ? undefined : functionFacts.get(collection.functions);
  let holes = 0;
  let bytes = 0;
  let symbolBytes = 0;
  const append = (record: ModuleGraphRecord): string | undefined => {
    if (record.kind === "unresolved") {
      if (holes >= budget.unresolvedHoles) return graphOverflow("unresolvedHoles", budget.unresolvedHoles);
      if (Buffer.byteLength(record.specifier) > budget.specifierBytes) return graphOverflow("specifierBytes", budget.specifierBytes);
    } else if (edges.length >= budget.resolvedEdges) {
      return graphOverflow("resolvedEdges", budget.resolvedEdges);
    }
    const row = formatModuleGraphRecord(record);
    bytes += Buffer.byteLength(row) + 1;
    if (bytes > budget.listingBytes) return graphOverflow("listingBytes", budget.listingBytes);
    if (record.kind === "unresolved") holes += 1;
    else edges.push(record);
    rows.push(row);
  };
  for await (const item of readModules(
    workspaceRoot, modules, maxFileBytes, budget, observation,
    (workspace?.bytes ?? 0) + (tsconfig?.bytes ?? 0)
  )) {
    if ("failure" in item) return fail(item.failure);
    const parsed = parseModuleSource(item.bytes.toString("utf8"), item.path, {
      symbols: entry.source.checkExports ? true : undefined,
      onDiagnostic: collection?.onDiagnostic
    });
    if (parsed.status !== "parsed") return fail(parsed.failure);
    facts?.remember(item.path, item.hash, parsed.functions);
    for (const dependency of parsed.specifiers) {
      if (Buffer.byteLength(dependency) > budget.specifierBytes) return fail(graphOverflow("specifierBytes", budget.specifierBytes));
    }
    if (parsed.symbols) {
      symbolBytes += Buffer.byteLength(JSON.stringify(parsed.symbols));
      if (symbolBytes > budget.listingBytes) return fail(graphOverflow("listingBytes", budget.listingBytes));
      symbols.set(item.path, parsed.symbols);
    }
    for (const record of collectModuleRecords(item.path, parsed, modules, workspace?.packages, tsconfig?.config)) {
      const failure = append(record);
      if (failure) return fail(failure);
    }
  }
  if (entry.source.checkExports) {
    const result = findUnresolvedModuleReferences(symbols,
      (from, specifier, kind) => resolveCapturedModule(from, specifier, modules, workspace?.packages, kind, tsconfig?.config), {
      maxSteps: budget.evalSteps, maxMissing: budget.unresolvedHoles - holes,
      ...(workspace === undefined && tsconfig === undefined ? {} : {
        isWorkspaceReference: (from: string, specifier: string) =>
          workspaceTarget(workspace?.packages, specifier, "value") !== undefined ||
          workspaceSubpathImport(workspace?.packages, from, specifier, "value", (p, raw) => resolveCandidateInSet(p, raw, modules)) !== undefined ||
          resolveTsconfigTarget(tsconfig?.config, specifier, (p, raw) => resolveCandidateInSet(p, raw, modules)) !== undefined
      })
    });
    if ("failure" in result) return fail(result.failure);
    for (const { from, specifier, symbol } of result.missing) {
      const failure = append({ kind: "unresolved", from, specifier: `${specifier}#${encodeURIComponent(symbol)}` });
      if (failure) return fail(failure);
    }
    if (result.uncertain && holes === 0) return fail("unsupported: export references could not be established within the declared source scope");
  }
  return {
    pointer: { id: entry.id, path: pattern, present: true, byteSize: bytes, contentLoaded: false },
    listing: rows.length === 0 ? "" : `${rows.sort(compareUnicodeCodeUnits).join("\n")}\n`,
    edges, budget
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
export async function collectModuleFunctions(
  entry: EvidenceManifestEntry & { source: { kind: "module-functions"; pattern: string; exclude?: readonly string[] } },
  workspaceRoot: string,
  maxFileBytes: number,
  observation: CaptureObservation,
  collection?: ModuleCollection
): Promise<{ pointer: EvidencePointer; listing?: string; counts?: Record<string, number> }> {
  const pattern = entry.source.pattern;
  const fail = (reason: string) => ({ pointer: failedPointer(entry.id, pattern, reason) });
  const captured = await captureModulePaths(workspaceRoot, pattern, GRAPH_SAFETY, observation, entry.source.exclude);
  if ("failure" in captured) return fail(captured.failure);
  const counts: Record<string, number> = Object.create(null);
  const rows: string[] = [];
  const facts = collection?.functions === undefined ? undefined : functionFacts.get(collection.functions);
  let bytes = 0;
  for await (const item of readModules(workspaceRoot, captured.paths, maxFileBytes, GRAPH_SAFETY, observation)) {
    if ("failure" in item) return fail(item.failure);
    let names = facts?.get(item.path, item.hash);
    if (!names) {
      const parsed = parseModuleSource(item.bytes.toString("utf8"), item.path, { onDiagnostic: collection?.onDiagnostic });
      if (parsed.status !== "parsed") return fail(parsed.failure);
      names = parsed.functions;
      facts?.remember(item.path, item.hash, names);
    }
    counts[item.path] = names.length;
    for (const name of names) {
      const row = `${item.path} -> ${name}`;
      bytes += Buffer.byteLength(row) + Number(rows.length > 0);
      if (rows.length >= EVIDENCE_SET_MAX_MEMBERS || bytes > EVIDENCE_SET_MAX_BYTES) {
        return fail("oversized: module function listing exceeds its resource ceiling");
      }
      rows.push(row);
    }
  }
  return {
    pointer: { id: entry.id, path: pattern, present: true, byteSize: bytes, contentLoaded: false },
    listing: rows.join("\n"), counts
  };
}
