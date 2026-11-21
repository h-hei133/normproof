import type { ModuleGraphEdge } from "../../contracts/sidecar/module-graph.js";
import type { WriteGraphChange } from "../../runtime/write-gate/workspace.js";
import type { WriteGraph } from "../../runtime/write-gate/graph.js";
import { collectModuleRecords, resolveCapturedModule } from "../sidecar-file/module-graph.js";
import { readWorkspacePackages, type WorkspacePackages } from "../sidecar-file/workspace/exports.js";
import { loadModuleIndex, type ModuleFacts, type ModuleIndexMemoryCache } from "./index/index.js";

function view(
  modules: ReadonlyMap<string, ModuleFacts>, paths: ReadonlySet<string>, workspace?: WorkspacePackages,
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
      let incomplete = false;
      if (module) for (const record of collectModuleRecords(path, module, paths, workspace)) {
        if (record.kind === "unresolved") incomplete = true;
        else edges.push(record);
      }
      const result = { edges, incomplete };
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
  packageOverlays?: ReadonlyMap<string, string | null>,
  memoryCache?: ModuleIndexMemoryCache
): Promise<WriteGraphChange | { failure: string }> {
  const indexed = await loadModuleIndex(root, pattern, memoryCache);
  if ("failure" in indexed) return indexed;
  const beforeWorkspace = workspaceSourceCondition === undefined ? undefined :
    await readWorkspacePackages(root, workspaceSourceCondition, { sources: Object.create(null), paths: [], limits: {} });
  if (beforeWorkspace && "failure" in beforeWorkspace) return beforeWorkspace;
  const hasPackageOverlay = workspaceSourceCondition !== undefined && packageOverlays !== undefined && packageOverlays.size > 0;
  const afterWorkspace = hasPackageOverlay
    ? await readWorkspacePackages(root, workspaceSourceCondition, { sources: Object.create(null), paths: [], limits: {} }, undefined, undefined, packageOverlays)
    : beforeWorkspace;
  if (afterWorkspace && "failure" in afterWorkspace) return afterWorkspace;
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
  const resolve: WriteGraphChange["resolve"] = (side, from, specifier, kind) =>
    resolveCapturedModule(
      from,
      specifier,
      side === "before" ? beforePaths : afterPaths,
      side === "before" ? beforeWorkspace?.packages : afterWorkspace?.packages,
      kind
    );
  const touched = new Set(candidates.keys());
  const changed = new Set(touched);
  // Adding/removing a candidate or updating workspace manifests can redirect an untouched import.
  if (membershipChanged || hasPackageOverlay) for (const [path, module] of after) {
    if (!touched.has(path) && module.dependencies.some(({ specifier, kind }) =>
      resolve("before", path, specifier, kind) !== resolve("after", path, specifier, kind))) changed.add(path);
  }
  const previous = view(before, beforePaths, beforeWorkspace?.packages);
  return {
    before: previous,
    after: view(after, afterPaths, afterWorkspace?.packages, membershipChanged || hasPackageOverlay ? undefined : { previous, changed }),
    resolve, changed, touched, membershipChanged: membershipChanged || hasPackageOverlay,
    beforeSymbols: new Map([...before].map(([path, module]) => [path, module.symbols])),
    afterSymbols: new Map([...after].map(([path, module]) => [path, module.symbols]))
  };
}
