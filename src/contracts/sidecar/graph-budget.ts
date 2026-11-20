/** Per-graph safety limits for the streaming collector and iterative evaluator. */
export const GRAPH_SAFETY = Object.freeze({
  paths: 12_000,
  totalSourceBytes: 256 * 1024 * 1024,
  resolvedEdges: 64_000,
  unresolvedHoles: 16_000,
  listingBytes: 12 * 1024 * 1024,
  evalSteps: 1_000_000,
  directoryEntries: 120_000,
  pendingDirectories: 8_000,
  depth: 64,
  pathBytes: 1024,
  specifierBytes: 1024
});

export type GraphDimension = keyof typeof GRAPH_SAFETY;
export type GraphBudget = Readonly<Record<GraphDimension, number>>;
export type GraphBudgets = Readonly<Record<string, GraphBudget>>;

export type GraphResourceAcceptance = Readonly<{
  version: "1";
  sourceSnapshot: string;
  accepted: GraphBudget;
  growth: Readonly<Partial<GraphBudget>>;
}>;

const dimensions = Object.keys(GRAPH_SAFETY) as GraphDimension[];

function readDimensions(value: unknown, label: string, optional: boolean): Partial<GraphBudget> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  const result: Partial<Record<GraphDimension, number>> = {};
  for (const [key, quantity] of Object.entries(value)) {
    if (!Object.hasOwn(GRAPH_SAFETY, key)) throw new Error(`${label} contains an unknown resource dimension`);
    if (!Number.isSafeInteger(quantity) || quantity < 0) throw new Error(`${label}.${key} must be a non-negative safe integer`);
    result[key as GraphDimension] = quantity;
  }
  if (!optional && dimensions.some(key => !Object.hasOwn(result, key))) {
    throw new Error(`${label} must declare every resource dimension`);
  }
  return Object.freeze(result);
}

export function parseGraphResourceAcceptance(value: unknown): GraphResourceAcceptance {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("must be an object");
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some(key => !["version", "sourceSnapshot", "accepted", "growth"].includes(key))) {
    throw new Error("contains an unknown field");
  }
  if (record.version !== "1") throw new Error("version must be 1");
  if (typeof record.sourceSnapshot !== "string" || !/^sha256:[0-9a-f]{64}$/.test(record.sourceSnapshot)) {
    throw new Error("sourceSnapshot must be a SHA-256 digest");
  }
  return Object.freeze({
    version: "1",
    sourceSnapshot: record.sourceSnapshot,
    accepted: readDimensions(record.accepted, "accepted", false) as GraphBudget,
    growth: readDimensions(record.growth === undefined ? {} : record.growth, "growth", true)
  });
}

export function deriveGraphBudget(acceptance?: GraphResourceAcceptance): GraphBudget | { failure: string } {
  if (!acceptance) return GRAPH_SAFETY;
  const budget = {} as Record<GraphDimension, number>;
  for (const dimension of dimensions) {
    const accepted = acceptance.accepted[dimension];
    const safety = GRAPH_SAFETY[dimension];
    if (accepted > safety) return { failure: graphOverflow(dimension, safety) };
    budget[dimension] = accepted + Math.min(acceptance.growth[dimension] ?? 0, safety - accepted);
  }
  return Object.freeze(budget);
}

export function graphOverflow(dimension: GraphDimension, limit: number): string {
  return `oversized: module graph ${dimension} exceeds its ceiling of ${limit}`;
}
