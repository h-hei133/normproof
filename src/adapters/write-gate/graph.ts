import type { ModuleGraphEdge } from "../../contracts/sidecar/module-graph.js";
import type { WriteGraphChange } from "../../runtime/write-gate/workspace.js";
import type { WriteGraph } from "../../runtime/write-gate/graph.js";
import { collectModuleRecords, resolveModuleDependency } from "../sidecar-file/module-graph.js";
import { readTsconfigPaths, readWorkspacePackages, type TsconfigPaths, type WorkspacePackages } from "../sidecar-file/workspace/exports.js";
import { loadModuleIndex, type ModuleFacts, type ModuleIndexMemoryCache } from "./index/index.js";

function view(
  modules: ReadonlyMap<string, ModuleFacts>, paths: ReadonlySet<string>, workspace?: WorkspacePackages,
  tsconfig?: TsconfigPaths,
  shared?: { previous: WriteGraph; changed: ReadonlySet<string> }
): WriteGraph {
  const memo = new Map<string, ReturnType<WriteGraph["edges"]>>();
  return {
    paths,
    edges(path) {
      if (shared && !shared.changed.has(path)) return shared.previous.edges(path);
      const cached = memo.get(path);
      if (cached) return cached;
      const module = modules.get(path);
      const edges: ModuleGraphEdge[] = [];
      const boundaries: ModuleGraphEdge[] = [];
      let incomplete = false;
      if (module) for (const record of collectModuleRecords(path, module, paths, workspace, tsconfig)) {
        if (record.kind === "unresolved") {
          if (record.boundary) boundaries.push(record.boundary);
          else incomplete = true;
        }
        else edges.push(record);
      }
      const result = { edges, incomplete, ...(boundaries.length ? { boundaries } : {}) };
      memo.set(path, result);
      return result;
    }
  };
}

export async function collectWriteGraph(
  root: string,
  pattern: string,
  candidates: ReadonlyMap<string, ModuleFacts | null>,
  workspaceSourceCondition?: string,
  configOverlays?: ReadonlyMap<string, string | null>,
  memoryCache?: ModuleIndexMemoryCache,
  tsconfigPath?: string
): Promise<WriteGraphChange | { failure: string }> {
  const indexed = await loadModuleIndex(root, pattern, memoryCache);
  if ("failure" in indexed) return indexed;
  const beforeWorkspace = workspaceSourceCondition === undefined ? undefined :
    await readWorkspacePackages(root, workspaceSourceCondition, { sources: Object.create(null), paths: [], limits: {} });
  if (beforeWorkspace && "failure" in beforeWorkspace) return beforeWorkspace;
  const hasPackageOverlay = workspaceSourceCondition !== undefined && configOverlays !== undefined &&
    [...configOverlays.keys()].some(path => path === "package.json" || path.endsWith("/package.json"));
  const afterWorkspace = hasPackageOverlay
    ? await readWorkspacePackages(root, workspaceSourceCondition, { sources: Object.create(null), paths: [], limits: {} }, undefined, undefined, configOverlays)
    : beforeWorkspace;
  if (afterWorkspace && "failure" in afterWorkspace) return afterWorkspace;
  const beforeTsconfig = tsconfigPath === undefined ? undefined :
    await readTsconfigPaths(root, tsconfigPath, { sources: Object.create(null), paths: [], limits: {} });
  if (beforeTsconfig && "failure" in beforeTsconfig) return beforeTsconfig;
  const hasTsconfigOverlay = tsconfigPath !== undefined && configOverlays !== undefined &&
    [...configOverlays.keys()].some(path => path === tsconfigPath || path.endsWith(".json"));
  const afterTsconfig = hasTsconfigOverlay
    ? await readTsconfigPaths(root, tsconfigPath, { sources: Object.create(null), paths: [], limits: {} }, undefined, undefined, configOverlays)
    : beforeTsconfig;
  if (afterTsconfig && "failure" in afterTsconfig) return afterTsconfig;

  const before = indexed.modules;
  const after = new Map(before);
  let membershipChanged = false;
  for (const [path, module] of candidates) {
    if (module === null) membershipChanged = after.delete(path) || membershipChanged;
    else {
      membershipChanged ||= !before.has(path);
      after.set(path, module);
    }
  }
  const beforePaths = new Set(before.keys());
  const afterPaths = membershipChanged ? new Set(after.keys()) : beforePaths;
  const resolution = (side: "before" | "after", from: string, specifier: string, kind?: ModuleGraphEdge["kind"]) =>
    resolveModuleDependency(
      from,
      specifier,
      side === "before" ? beforePaths : afterPaths,
      side === "before" ? beforeWorkspace?.packages : afterWorkspace?.packages,
      kind,
      side === "before" ? beforeTsconfig?.config : afterTsconfig?.config
    );
  const resolve: WriteGraphChange["resolve"] = (side, from, specifier, kind) => {
    const hit = resolution(side, from, specifier, kind);
    return hit?.kind === "resolved" ? hit.target : undefined;
  };
  const touched = new Set(candidates.keys());
  const changed = new Set(touched);
  const configChanged = hasPackageOverlay || hasTsconfigOverlay;
  // Adding/removing a candidate or updating workspace/tsconfig manifests can redirect an untouched import.
  if (membershipChanged || configChanged) for (const [path, module] of after) {
    if (!touched.has(path) && module.dependencies.some(({ specifier, kind }) => {
      const previous = resolution("before", path, specifier, kind);
      const next = resolution("after", path, specifier, kind);
      return previous?.kind !== next?.kind ||
        (previous && "target" in previous ? previous.target : undefined) !== (next && "target" in next ? next.target : undefined);
    })) changed.add(path);
  }
  const previous = view(before, beforePaths, beforeWorkspace?.packages, beforeTsconfig?.config);
  return {
    before: previous,
    after: view(after, afterPaths, afterWorkspace?.packages, afterTsconfig?.config, membershipChanged || configChanged ? undefined : { previous, changed }),
    resolve, changed, touched, membershipChanged: membershipChanged || configChanged,
    beforeSymbols: new Map([...before].map(([path, module]) => [path, module.symbols])),
    afterSymbols: new Map([...after].map(([path, module]) => [path, module.symbols]))
  };
}
