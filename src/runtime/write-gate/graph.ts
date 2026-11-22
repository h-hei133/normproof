import { GRAPH_SAFETY } from "../../contracts/sidecar/graph-budget.js";
import type { ModuleGraphEdge } from "../../contracts/sidecar/module-graph.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";

export type WriteGraph = {
  paths: Iterable<string>;
  edges(path: string): { edges: readonly ModuleGraphEdge[]; incomplete: boolean; boundaries?: readonly ModuleGraphEdge[] };
};

type Finding = { detail?: string; uncertain?: boolean };
type Adjacency = ReturnType<WriteGraph["edges"]>;
type PathStep = {
  node: string;
  length: number;
  previous?: PathStep;
};

class Traversal {
  private remaining: number = GRAPH_SAFETY.evalSteps;
  private readonly cache = new Map<WriteGraph, Map<string, Adjacency>>();
  uncertain = false;

  constructor(private readonly matchesBoundaryTarget?: (path: string) => boolean) {}

  spend(count = 1): boolean {
    this.remaining -= count;
    if (this.remaining >= 0) return true;
    this.uncertain = true;
    return false;
  }

  read(graph: WriteGraph, path: string): Adjacency {
    let entries = this.cache.get(graph);
    if (!entries) this.cache.set(graph, entries = new Map());
    const cached = entries.get(path);
    if (cached) return cached;
    const adjacency = graph.edges(path);
    const { boundaries = [] } = adjacency;
    // An invalid relative import can witness a forbidden destination without becoming a cycle edge.
    const matched = boundaries.filter(edge => this.matchesBoundaryTarget?.(edge.to));
    const result = boundaries.length
      ? { edges: [...adjacency.edges, ...matched], incomplete: adjacency.incomplete || matched.length !== boundaries.length }
      : adjacency;
    entries.set(path, result);
    return result;
  }

  result(detail?: string): Finding {
    return { ...(detail ? { detail } : {}), ...(this.uncertain ? { uncertain: true } : {}) };
  }
}

function addedEdges(
  before: WriteGraph, after: WriteGraph, paths: Iterable<string>, valueOnly: boolean, work: Traversal
): ModuleGraphEdge[] {
  const added: ModuleGraphEdge[] = [];
  for (const path of paths) {
    if (!work.spend()) break;
    const old = work.read(before, path);
    const next = work.read(after, path);
    if (!work.spend(old.edges.length + next.edges.length)) break;
    if (old.incomplete || next.incomplete) work.uncertain = true;
    const known = new Set(old.edges.filter(edge => !valueOnly || edge.kind === "value").map(edge => edge.to));
    for (const edge of next.edges) {
      if ((!valueOnly || edge.kind === "value") && !known.has(edge.to)) added.push(edge);
    }
  }
  return added;
}

function pathNodes(step: PathStep): string[] {
  const path: string[] = [];
  for (let current: PathStep | undefined = step; current; current = current.previous) path.push(current.node);
  return path.reverse();
}

function formatPath(path: readonly string[]): string {
  return (path.length <= 10 ? path : [...path.slice(0, 5), `... (${path.length - 8} modules)`, ...path.slice(-3)]).join(" -> ");
}

/** Returns a shortest value-only return path from the new edge's target to its source. */
function cycleReturn(
  graph: WriteGraph, added: ModuleGraphEdge, maxLength: number, work: Traversal
): PathStep | undefined {
  const queue: PathStep[] = [{ node: added.to, length: 0 }];
  const visited = new Set([added.to]);
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head]!;
    if (current.node === added.from) return current;
    if (current.length >= maxLength) continue;
    if (!work.spend()) break;
    const outgoing = work.read(graph, current.node);
    if (outgoing.incomplete) work.uncertain = true;
    for (const edge of outgoing.edges) {
      if (!work.spend()) return undefined;
      if (edge.kind !== "value" || visited.has(edge.to)) continue;
      visited.add(edge.to);
      queue.push({ node: edge.to, previous: current, length: current.length + 1 });
    }
  }
  return undefined;
}

/** Only a newly joined pair or a type-to-value promotion can add a qualifying cycle. */
export function noNewCycle(before: WriteGraph, after: WriteGraph, changed: ReadonlySet<string>, pattern?: string): Finding {
  const matcher = pattern === undefined ? undefined : globPatternToRegExp(pattern);
  const paths = [...changed].filter(path => !matcher || matcher.test(path)).sort(compareUnicodeCodeUnits);
  const work = new Traversal();
  let shortest: { path: string[]; value: ModuleGraphEdge } | undefined;
  for (const added of addedEdges(before, after, paths, true, work)) {
    const limit = shortest === undefined ? GRAPH_SAFETY.paths : shortest.path.length - 3;
    if (limit < 0 || !work.spend()) break;
    const witness = cycleReturn(after, added, limit, work);
    if (witness) shortest = { path: [added.from, ...pathNodes(witness)], value: added };
  }
  return work.result(shortest && `new cycle ${formatPath(shortest.path)} (value edge ${shortest.value.from} -> ${shortest.value.to})`);
}

function pathsFrom(graph: WriteGraph, sources: Iterable<string>, work: Traversal, stopAt?: (path: string) => boolean) {
  const queue = Array.from(new Set(sources), (node): PathStep => ({ node, length: 0 }));
  const found = new Map(queue.map(step => [step.node, step]));
  let incomplete = false;
  for (let head = 0; head < queue.length; head += 1) {
    if (!work.spend()) return { found, incomplete: true };
    const current = queue[head]!;
    if (stopAt?.(current.node)) return { found, incomplete };
    const outgoing = work.read(graph, current.node);
    incomplete ||= outgoing.incomplete;
    for (const edge of outgoing.edges) {
      if (!work.spend()) return { found, incomplete: true };
      if (found.has(edge.to)) continue;
      const next = { node: edge.to, previous: current, length: current.length + 1 };
      found.set(edge.to, next);
      queue.push(next);
    }
  }
  return { found, incomplete };
}

function upstream(graph: WriteGraph, origins: ReadonlySet<string>, work: Traversal): Set<string> {
  const incoming = new Map<string, string[]>();
  for (const path of graph.paths) {
    if (!work.spend()) break;
    const adjacency = work.read(graph, path);
    if (adjacency.incomplete) work.uncertain = true;
    for (const edge of adjacency.edges) {
      if (!work.spend()) return new Set(origins);
      const previous = incoming.get(edge.to);
      if (previous) previous.push(path);
      else incoming.set(edge.to, [path]);
    }
  }

  const found = new Set(origins);
  for (const path of found) {
    if (!work.spend()) break;
    for (const previous of incoming.get(path) ?? []) {
      if (!work.spend()) return found;
      found.add(previous);
    }
  }
  return found;
}

/** Report a newly reachable forbidden source-target pair, including unchanged upstream sources. */
export function noReachableDependency(
  before: WriteGraph,
  after: WriteGraph,
  changed: ReadonlySet<string>,
  from: string,
  to: string,
  allowed?: readonly string[],
  excludeFrom?: readonly string[],
  excludeTo?: readonly string[]
): Finding {
  const sourceRe = globPatternToRegExp(from);
  const targetRe = globPatternToRegExp(to);
  const excludeFromRe = excludeFrom?.map(globPatternToRegExp);
  const excludeToRe = excludeTo?.map(globPatternToRegExp);
  const sourceMatches = (path: string) => sourceRe.test(path) && !(excludeFromRe?.some(re => re.test(path)) ?? false);
  const targetMatches = (path: string) => targetRe.test(path) && !(excludeToRe?.some(re => re.test(path)) ?? false);
  const work = new Traversal(targetMatches);
  const added = addedEdges(before, after, changed, false, work);
  if (added.length === 0) return work.result();
  const destinations = pathsFrom(after, added.map(edge => edge.to), work, targetMatches);
  if (destinations.incomplete) work.uncertain = true;
  if (![...destinations.found.keys()].some(targetMatches)) return work.result();

  const origins = new Set(added.map(edge => edge.from));
  for (const path of [...upstream(after, origins, work)].filter(sourceMatches).sort(compareUnicodeCodeUnits)) {
    const next = pathsFrom(after, [path], work);
    const reached = [...next.found].filter(([id]) => id !== path && targetMatches(id));
    if (next.incomplete) work.uncertain = true;
    if (reached.length === 0) continue;
    const old = pathsFrom(before, [path], work);
    for (const [id, witness] of reached) {
      if (old.found.has(id)) continue;
      if (old.incomplete) {
        work.uncertain = true;
        continue;
      }
      const permitted = allowed?.length ? `. Allowed dependency layers ${allowed.join(", ")}` : "";
      return work.result(`new forbidden dependency ${formatPath(pathNodes(witness))}${permitted}`);
    }
  }
  return work.result();
}
