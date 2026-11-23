import type { ModuleGraphEdge } from "../../contracts/sidecar/module-graph.js";
import { isWorkspacePackageConfig, type WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import type { WriteGraphChange } from "../../runtime/write-gate/workspace.js";
import type { WriteGraph } from "../../runtime/write-gate/graph.js";
import { collectModuleRecords, resolveModuleDependency } from "../sidecar-file/module-graph.js";
import { readTsconfigPaths, readWorkspacePackages, type TsconfigPaths, type WorkspacePackages } from "../sidecar-file/workspace/exports.js";
import type { TsconfigRead, TsconfigReadOptions } from "../sidecar-file/workspace/tsconfig-paths.js";
import { loadModuleIndex, type ModuleFacts, type WriteGateMemoryCache } from "./index/index.js";

export function captureWriteTsconfig(root: string, config: string, options?: TsconfigReadOptions): Promise<TsconfigRead> {
  return readTsconfigPaths(root, config, { sources: Object.create(null), paths: [], limits: {} }, undefined, undefined, options);
}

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
  { rules, configOverlays, memoryCache, capturedTsconfig }: {
    rules: Pick<WriteRuleSet, "graphExclude" | "workspaceSourceCondition" | "tsconfigPath" | "workspacePackages">;
    configOverlays: ReadonlyMap<string, string | null>;
    memoryCache?: WriteGateMemoryCache;
    capturedTsconfig?: TsconfigRead;
  }
): Promise<WriteGraphChange | { failure: string }> {
  const { workspaceSourceCondition, tsconfigPath, workspacePackages, graphExclude } = rules;
  const indexed = await loadModuleIndex(root, pattern, memoryCache?.modules, graphExclude);
  if ("failure" in indexed) return indexed;
  const rootImportsOnly = workspacePackages === "root-imports";
  const parseCache = memoryCache?.configs;
  const packageOptions = { scope: workspacePackages, parseCache };
  const usesWorkspacePackages = workspacePackages !== undefined || workspaceSourceCondition !== undefined;
  const beforeWorkspace = usesWorkspacePackages ?
    await readWorkspacePackages(root, workspaceSourceCondition, { sources: Object.create(null), paths: [], limits: {} }, packageOptions) : undefined;
  if (beforeWorkspace && "failure" in beforeWorkspace) return beforeWorkspace;
  const hasPackageOverlay = usesWorkspacePackages &&
    [...configOverlays.keys()].some(path => isWorkspacePackageConfig(path, rootImportsOnly));
  const afterWorkspace = hasPackageOverlay
    ? await readWorkspacePackages(root, workspaceSourceCondition, { sources: Object.create(null), paths: [], limits: {} }, { ...packageOptions, overlay: configOverlays })
    : beforeWorkspace;
  if (afterWorkspace && "failure" in afterWorkspace) return afterWorkspace;
  const beforeTsconfig = tsconfigPath === undefined ? undefined : capturedTsconfig ??
    await captureWriteTsconfig(root, tsconfigPath, { parseCache });
  if (beforeTsconfig && "failure" in beforeTsconfig) return beforeTsconfig;
  const hasTsconfigOverlay = beforeTsconfig !== undefined &&
    [...configOverlays.keys()].some(path => beforeTsconfig.files.has(path));
  const afterTsconfig = hasTsconfigOverlay && tsconfigPath !== undefined
    ? await captureWriteTsconfig(root, tsconfigPath, { overlay: configOverlays, parseCache })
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
