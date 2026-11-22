import { parseModuleGraphRecord, type ModuleGraphEdge, type UnresolvedSpecifier } from "../../../contracts/sidecar/module-graph.js";
import { graphOverflow, GRAPH_SAFETY, type GraphBudgets } from "../../../contracts/sidecar/graph-budget.js";
import { listingMembers, readListing, type EvidenceReadContext } from "./evidence-readers.js";

type Graph = ReadonlyMap<string, readonly string[]>;
type Failure = { failure: string };
type Cycle = { path: readonly string[]; valueEdge: ModuleGraphEdge };
type Witness = { node: string; destination: string; next?: Witness };
type Reachability = { count: number; witnesses: readonly string[][] };

const NO_NEIGHBORS: readonly string[] = [];
export const MAX_GRAPH_WITNESSES = 5;

function append(graph: Map<string, string[]>, from: string, to: string): void {
  const neighbors = graph.get(from);
  if (neighbors) neighbors.push(to);
  else graph.set(from, [to]);
}

function stepBudget(maxSteps: number): { spend: () => boolean; failure: Failure } {
  let steps = 0;
  return {
    spend: () => ++steps <= maxSteps,
    failure: { failure: graphOverflow("evalSteps", maxSteps) }
  };
}

function restorePath(previous: ReadonlyMap<string, string | undefined>, target: string): string[] {
  const path: string[] = [];
  for (let step: string | undefined = target; step !== undefined; step = previous.get(step)) {
    path.push(step);
  }
  return path.reverse();
}

type PathMatcher = RegExp | ((path: string) => boolean);

function matchesPath(matcher: PathMatcher, path: string): boolean {
  return typeof matcher === "function" ? matcher(path) : matcher.test(path);
}

/**
 * A reverse breadth-first search finds the nearest distinct targets for each module. A module
 * matching both patterns uses its second target when the first is itself.
 */
export function reachablePaths(
  edges: readonly ModuleGraphEdge[],
  from: PathMatcher,
  to: PathMatcher,
  maxSteps: number
): Reachability | Failure {
  const budget = stepBudget(maxSteps);
  const incoming = new Map<string, string[]>();
  const sources = new Set<string>();
  for (const edge of edges) {
    if (!budget.spend()) return budget.failure;
    append(incoming, edge.to, edge.from);
    if (matchesPath(from, edge.from)) sources.add(edge.from);
  }
  if (sources.size === 0) return { count: 0, witnesses: [] };

  const queue: Witness[] = [];
  const labels = new Map<string, Witness[]>();
  for (const node of incoming.keys()) {
    if (!matchesPath(to, node)) continue;
    const start = { node, destination: node };
    queue.push(start);
    labels.set(node, [start]);
  }
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head]!;
    for (const node of incoming.get(current.node) ?? NO_NEIGHBORS) {
      if (!budget.spend()) return budget.failure;
      const previous = labels.get(node);
      if (previous && (previous.length === 2 || previous[0]?.destination === current.destination)) continue;
      const witness = { node, destination: current.destination, next: current };
      queue.push(witness);
      if (previous) previous.push(witness);
      else labels.set(node, [witness]);
    }
  }

  const witnesses: string[][] = [];
  let count = 0;
  for (const source of sources) {
    const first = labels.get(source)?.find(witness => witness.destination !== source);
    if (!first) continue;
    count += 1;
    if (witnesses.length >= MAX_GRAPH_WITNESSES) continue;
    const path: string[] = [];
    for (let step: Witness | undefined = first; step !== undefined; step = step.next) path.push(step.node);
    witnesses.push(path);
  }
  return { count, witnesses };
}

function finishOrder(graph: Graph, spend: () => boolean): string[] | null {
  const finished: string[] = [];
  const visited = new Set<string>();
  for (const root of graph.keys()) {
    if (visited.has(root)) continue;
    visited.add(root);
    const stack = [{ node: root, offset: 0 }];
    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const next = (graph.get(frame.node) ?? NO_NEIGHBORS)[frame.offset++];
      if (next === undefined) {
        finished.push(frame.node);
        stack.pop();
        continue;
      }
      if (!spend()) return null;
      if (visited.has(next)) continue;
      visited.add(next);
      stack.push({ node: next, offset: 0 });
    }
  }
  return finished;
}

function assignComponents(order: readonly string[], incoming: Graph, spend: () => boolean): Map<string, string> | null {
  const component = new Map<string, string>();
  for (let index = order.length - 1; index >= 0; index -= 1) {
    const root = order[index]!;
    if (component.has(root)) continue;
    component.set(root, root);
    const pending = [root];
    while (pending.length > 0) {
      const node = pending.pop()!;
      for (const next of incoming.get(node) ?? NO_NEIGHBORS) {
        if (!spend()) return null;
        if (component.has(next)) continue;
        component.set(next, root);
        pending.push(next);
      }
    }
  }
  return component;
}

function cyclePath(
  edge: ModuleGraphEdge,
  outgoing: Graph,
  components: ReadonlyMap<string, string>,
  budget: ReturnType<typeof stepBudget>
): Cycle | Failure {
  const component = components.get(edge.to);
  const previous = new Map<string, string | undefined>([[edge.to, undefined]]);
  const queue = [edge.to];
  for (let head = 0; head < queue.length; head += 1) {
    const node = queue[head]!;
    if (node === edge.from) return { path: [edge.from, ...restorePath(previous, node)], valueEdge: edge };
    for (const next of outgoing.get(node) ?? NO_NEIGHBORS) {
      if (!budget.spend()) return budget.failure;
      if (components.get(next) !== component || previous.has(next)) continue;
      previous.set(next, node);
      queue.push(next);
    }
  }
  return { failure: "invalid: module graph component does not contain a return path" };
}

/**
 * Find strongly connected components of the value subgraph, then return a bounded witness.
 */
export function findValueCycle(edges: readonly ModuleGraphEdge[], maxSteps: number): Cycle | Failure | null {
  const budget = stepBudget(maxSteps);
  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();
  for (const edge of edges) {
    if (!budget.spend()) return budget.failure;
    if (edge.kind !== "value") continue;
    append(outgoing, edge.from, edge.to);
    append(incoming, edge.to, edge.from);
    if (!outgoing.has(edge.to)) outgoing.set(edge.to, []);
  }
  const order = finishOrder(outgoing, budget.spend);
  if (order === null) return budget.failure;
  const components = assignComponents(order, incoming, budget.spend);
  if (components === null) return budget.failure;
  for (const edge of edges) {
    if (!budget.spend()) return budget.failure;
    if (edge.kind === "value" && components.get(edge.from) === components.get(edge.to)) {
      return cyclePath(edge, outgoing, components, budget);
    }
  }
  return null;
}

/**
 * Reads a collected module graph as its edge list.
 *
 * The collector and reader independently enforce the same budget and row encoding.
 */
type DecodedGraph = {
  edges: readonly ModuleGraphEdge[];
  unresolved: readonly UnresolvedSpecifier[];
  evalSteps: number;
};

type CachedGraph = { content: string; limits: string; graph: DecodedGraph };
export type GraphReadCache = object;
const decodedGraphs = new WeakMap<GraphReadCache, CachedGraph>();

export async function readModuleGraph(
  evidenceId: string,
  context: EvidenceReadContext & { graphBudgets?: GraphBudgets; graphCache?: GraphReadCache }
): Promise<DecodedGraph | { failure: string }> {
  const budget = context.graphBudgets?.[evidenceId] ?? GRAPH_SAFETY;
  const listing = await readListing(evidenceId, context, budget.listingBytes);
  if ("failure" in listing) return listing;

  context.observeLimit?.(evidenceId, "expressionMaxGraphEdges", budget.resolvedEdges);
  const limits = `${budget.resolvedEdges}/${budget.unresolvedHoles}/${budget.specifierBytes}/${budget.pathBytes}/${budget.paths}/${budget.evalSteps}`;
  const cached = context.graphCache === undefined ? undefined : decodedGraphs.get(context.graphCache);
  if (cached?.content === listing.content && cached.limits === limits) return cached.graph;
  const edges: ModuleGraphEdge[] = [];
  const unresolved: UnresolvedSpecifier[] = [];
  const paths = new Set<string>();
  for (const member of listingMembers(listing.content)) {
    const record = parseModuleGraphRecord(member);
    if (!record) return { failure: `invalid: evidence ${evidenceId} is not a module graph` };
    if (record.kind === "unresolved") {
      if (unresolved.length >= budget.unresolvedHoles) return { failure: graphOverflow("unresolvedHoles", budget.unresolvedHoles) };
      if (Buffer.byteLength(record.specifier) > budget.specifierBytes) return { failure: graphOverflow("specifierBytes", budget.specifierBytes) };
      unresolved.push({ from: record.from, specifier: record.specifier });
    } else {
      if (edges.length >= budget.resolvedEdges) return { failure: graphOverflow("resolvedEdges", budget.resolvedEdges) };
      if (Buffer.byteLength(record.to) > budget.pathBytes) return { failure: graphOverflow("pathBytes", budget.pathBytes) };
      paths.add(record.to);
      edges.push(record);
    }
    if (Buffer.byteLength(record.from) > budget.pathBytes) return { failure: graphOverflow("pathBytes", budget.pathBytes) };
    paths.add(record.from);
    if (paths.size > budget.paths) return { failure: graphOverflow("paths", budget.paths) };
  }
  const graph = { edges, unresolved, evalSteps: budget.evalSteps };
  if (context.graphCache !== undefined) {
    for (const edge of edges) Object.freeze(edge);
    for (const hole of unresolved) Object.freeze(hole);
    Object.freeze(edges);
    Object.freeze(unresolved);
    Object.freeze(graph);
    decodedGraphs.set(context.graphCache, { content: listing.content, limits, graph });
  }
  return graph;
}
