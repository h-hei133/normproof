import { readCache, writeCache } from "../../workspace-cache/store.js";
import { ConfigParseCache } from "../../sidecar-file/workspace/parse-cache.js";
import {
  decodeIndex, encodeRow, exceedsIndexBudget, indexBytes, indexFilename, indexKey, MAX_INDEX_BYTES, type IndexRow
} from "./codec.js";
import { moduleFactsFromSource, sourceIdentity, type ModuleFacts } from "./facts.js";
import { probeSources, readSource, resolveWorkspace, sameStamp, scanSources, sourceBudgetFailure } from "./source.js";

export { moduleFactsFromSource, type ModuleFacts } from "./facts.js";

const STAT_BATCH_SIZE = 32;
const MAX_MEMORY_CACHE_ENTRIES = 8;

type Failure = { failure: string };
export type ModuleIndexMemoryCache = Map<string, Map<string, IndexRow>>;
export type WriteGateMemoryCache = { modules: ModuleIndexMemoryCache; configs: ConfigParseCache };

export function createWriteGateMemoryCache(): WriteGateMemoryCache {
  return { modules: new Map(), configs: new ConfigParseCache() };
}

async function loadRow(
  root: string, path: string, stamp: IndexRow["entry"]["stamp"], previous?: IndexRow
): Promise<IndexRow | Failure> {
  const captured = await readSource(root, path, stamp);
  if ("failure" in captured) return captured;
  const facts = previous?.entry.hash === captured.hash
    ? previous.entry.facts
    : moduleFactsFromSource(captured.bytes.toString("utf8"), path);
  if ("failure" in facts) return facts;
  return encodeRow({ path, stamp, hash: captured.hash, facts }) ??
    { failure: "oversized: indexed source facts exceed their record bounds" };
}

/** Workspace-local, disposable facts for write decisions. The proof path collects its own inputs. */
export async function loadModuleIndex(
  workspaceRoot: string, pattern: string, memoryCache?: ModuleIndexMemoryCache, exclude?: readonly string[]
): Promise<{ modules: ReadonlyMap<string, ModuleFacts> } | Failure> {
  const workspace = await resolveWorkspace(workspaceRoot);
  if ("failure" in workspace) return workspace;
  const { root } = workspace;
  const scope = exclude === undefined ? pattern : JSON.stringify([pattern, [...new Set(exclude)].sort()]);
  const key = indexKey(workspace, scope, sourceIdentity);
  const filename = indexFilename(scope);
  const inMemory = memoryCache?.get(key);
  const pendingCache = inMemory !== undefined
    ? Promise.resolve(inMemory)
    : readCache(root, filename, MAX_INDEX_BYTES)
      .then(stored => stored === undefined ? undefined : decodeIndex(stored, key));
  const [captured, cached] = await Promise.all([scanSources(root, pattern, exclude), pendingCache]);
  if ("failure" in captured) return captured;

  const modules = new Map<string, ModuleFacts>();
  const rows: IndexRow[] = [];
  let dirty = cached?.size !== captured.paths.length;
  let sourceBytes = 0;
  let rowBytes = 0;
  for (let offset = 0; offset < captured.paths.length; offset += STAT_BATCH_SIZE) {
    const paths = captured.paths.slice(offset, offset + STAT_BATCH_SIZE);
    const stamps = await probeSources(root, paths);
    for (const [index, path] of paths.entries()) {
      const stamp = stamps[index]!;
      if ("failure" in stamp) return stamp;
      sourceBytes += stamp.size;
      const budgetFailure = sourceBudgetFailure(sourceBytes);
      if (budgetFailure) return budgetFailure;
      const previous = cached?.get(path);
      const row = previous && sameStamp(previous.entry.stamp, stamp)
        ? previous : await loadRow(root, path, stamp, previous);
      if ("failure" in row) return row;
      rowBytes += row.byteSize;
      if (exceedsIndexBudget(rowBytes)) return { failure: "oversized: workspace index exceeds its byte ceiling" };
      rows.push(row);
      modules.set(path, row.entry.facts);
      dirty ||= row !== previous;
    }
  }
  const finalWorkspace = await resolveWorkspace(workspaceRoot);
  if ("failure" in finalWorkspace) return finalWorkspace;
  if (finalWorkspace.root !== root || finalWorkspace.device !== workspace.device || finalWorkspace.inode !== workspace.inode) {
    return { failure: "stale: workspace changed during index collection" };
  }
  const directoryFailure = await captured.recheck();
  if (directoryFailure !== undefined) return { failure: directoryFailure };
  if (dirty) await writeCache(root, filename, indexBytes(key, rows));
  if (memoryCache !== undefined && (inMemory === undefined || dirty)) {
    if (memoryCache.size >= MAX_MEMORY_CACHE_ENTRIES && !memoryCache.has(key)) memoryCache.clear();
    memoryCache.set(key, new Map(rows.map(row => [row.entry.path, row])));
  }
  return { modules };
}
