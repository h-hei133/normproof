import type { EvidenceLimitObserver, EvidencePointer, RunInputs } from "../../../contracts/base/types.js";
import { BASELINE_FIELDS } from "../../../contracts/proof/obligation-expression.js";
import { lookupEvidencePointer } from "../../../core/evidence-helpers.js";
import { navigateToRecords, type RecordNavigation } from "../../../utils/canonical-json.js";
import type { EvidenceContentReader } from "../../../contracts/base/types.js";

/**
 * Turns a named evidence id into the facts an expression asserts over.
 *
 * This is separated from evaluation because the two answer different questions: reading decides what
 * a named fact *is* (its members, records, edges, or recorded numbers) and evaluation decides whether
 * a predicate holds over it. `AGENTS.md` keeps evidence access in the engine behind a bounded,
 * contained reader, so every read here goes through the context's reader and every bound is declared.
 *
 * **Nothing here throws and nothing here guesses.** A fact that cannot be read returns a failure
 * carrying the cause the collector established, because an unreadable fact must never become an empty
 * one: an obligation over a missing set would otherwise pass by having nothing to check.
 */

/** Bounds how many members of a set a quantifier will examine. */
export const OBLIGATION_EXPRESSION_MAX_SET_MEMBERS = 1024;

/**
 * Bounds how many edges a graph predicate will read.
 *
 * Higher than the set-member ceiling because the two count different things: a file set has one
 * member per file, while a graph has one member per *import*, which is several per file in any real
 * codebase. Reusing the set ceiling would make a graph over a few hundred modules fail as oversized —
 * a bound that rejects ordinary input is a miscalibration, not a safeguard. This matches the
 * collector's own edge ceiling, so a graph that collects successfully can always be evaluated.
 */
export const OBLIGATION_EXPRESSION_MAX_GRAPH_EDGES = 8192;

/**
 * Bounds how far a reachability traversal will search.
 *
 * Hitting this is an attributed failure rather than a "no path found", because a truncated search
 * that reads as clean is the dangerous outcome: a layering obligation would pass over paths it never
 * examined.
 */
export const OBLIGATION_EXPRESSION_MAX_GRAPH_STEPS = 20_000;

/** The evidence-facing half of an evaluation context: what the caller supplies for reading. */
export type EvidenceReadContext = {
  observeLimit?: EvidenceLimitObserver;
  inputs: RunInputs;
  reader: EvidenceContentReader;
};

/**
 * Reads a collected set as its member list.
 *
 * A set's content is the sorted path listing the collector synthesized, one member per line, so
 * membership is a read rather than a directory walk. A set that failed to read has no members and
 * the caller reports the failure rather than treating it as empty.
 */
export async function readSetMembers(
  evidenceId: string,
  context: EvidenceReadContext,
  maxMembers = OBLIGATION_EXPRESSION_MAX_GRAPH_EDGES
): Promise<{ members: readonly string[] } | { failure: string }> {
  const pointer = lookupEvidencePointer(context.inputs, evidenceId);
  if (!pointer) return { failure: `evidence ${evidenceId} is not declared` };
  if (pointer.error !== undefined) return { failure: `evidence ${evidenceId} could not be read: ${pointer.error}` };
  if (!pointer.present) return { failure: `evidence ${evidenceId} is not present` };

  const result = await context.reader(pointer);
  if (result.content === null) {
    return { failure: `evidence ${evidenceId} could not be read: ${result.error ?? "no content"}` };
  }

  const members = result.content.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
  context.observeLimit?.(evidenceId, "expressionMaxSetMembers", maxMembers);
  if (members.length > maxMembers) {
    return {
      failure: `evidence ${evidenceId} has ${members.length} members, exceeding the ${maxMembers} member ceiling`
    };
  }
  return { members };
}

/** Phrases a navigation cause as an expression reason. The collector phrases the same causes its own way. */
export function describeNavigationFailure(navigation: RecordNavigation, recordsPath?: string): string {
  switch (navigation.status) {
    case "not_navigable":
      return `is not an object, so ${navigation.segment} cannot be read`;
    case "absent":
      return `declares no ${navigation.segment}`;
    case "not_an_array":
      return recordsPath === undefined
        ? "is not a record set: expected an array"
        : `field ${recordsPath} is not a record set: expected an array`;
    case "member_not_a_record":
      return `record ${navigation.index} is not an object`;
    default:
      return "could not be read as a record set";
  }
}

/** Reads a collected record projection as its record list. */
export async function readRecordSet(
  evidenceId: string,
  context: EvidenceReadContext,
  recordsPath?: string,
  maxRecords = OBLIGATION_EXPRESSION_MAX_SET_MEMBERS
): Promise<{ records: readonly Record<string, unknown>[] } | { failure: string }> {
  const pointer = lookupEvidencePointer(context.inputs, evidenceId);
  if (!pointer) return { failure: `evidence ${evidenceId} is not declared` };
  if (pointer.error !== undefined) return { failure: `evidence ${evidenceId} could not be read: ${pointer.error}` };
  if (!pointer.present) return { failure: `evidence ${evidenceId} is not present` };

  const result = await context.reader(pointer);
  if (result.content === null) {
    return { failure: `evidence ${evidenceId} could not be read: ${result.error ?? "no content"}` };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(result.content);
  } catch (error) {
    return {
      failure: `evidence ${evidenceId} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`
    };
  }

  const navigated = navigateToRecords(parsed, recordsPath);
  if (navigated.status !== "records") {
    return { failure: `evidence ${evidenceId} ${describeNavigationFailure(navigated, recordsPath)}` };
  }
  const records = navigated.records;
  context.observeLimit?.(evidenceId, "expressionMaxSetMembers", maxRecords);

  if (records.length > maxRecords) {
    return { failure: `evidence ${evidenceId} has ${records.length} records, exceeding the ${maxRecords} record ceiling` };
  }
  for (let i = 0; i < records.length; i++) {
    const item = records[i];
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return { failure: `evidence ${evidenceId} record at index ${i} is not an object` };
    }
  }
  return { records: records as Record<string, unknown>[] };
}

/**
 * Reads a collected module graph as its edge list.
 *
 * The graph is a set with structure, so it reuses the same member reader: the collector wrote one
 * `from -> to` per line, and a line that is not an edge is a malformed graph rather than a member to
 * skip — silently dropping it would shrink the graph an obligation asserts over.
 */
export async function readModuleGraph(
  evidenceId: string,
  context: EvidenceReadContext
): Promise<
  | {
      edges: readonly { from: string; to: string }[];
      unresolved: readonly { from: string; specifier: string }[];
    }
  | { failure: string }
> {
  const set = await readSetMembers(evidenceId, context, OBLIGATION_EXPRESSION_MAX_GRAPH_EDGES);
  if ("failure" in set) return set;

  const edges: { from: string; to: string }[] = [];
  const unresolved: { from: string; specifier: string }[] = [];
  for (const member of set.members) {
    if (member.startsWith("unresolved: ")) {
      const payload = member.slice("unresolved: ".length);
      const separator = payload.indexOf(" -> ");
      if (separator >= 0) {
        unresolved.push({ from: payload.slice(0, separator), specifier: payload.slice(separator + 4) });
      }
      continue;
    }
    const separator = member.indexOf(" -> ");
    if (separator < 0) {
      return { failure: `evidence ${evidenceId} is not a module graph: ${member}` };
    }
    edges.push({ from: member.slice(0, separator), to: member.slice(separator + 4) });
  }
  // The existing member budget bounds the serialized graph, including unresolved records.
  // Only resolved records count as edges; report the two budgets separately.
  context.observeLimit?.(evidenceId, "expressionMaxGraphEdges", OBLIGATION_EXPRESSION_MAX_GRAPH_EDGES);
  if (edges.length > OBLIGATION_EXPRESSION_MAX_GRAPH_EDGES) {
    return { failure: `evidence ${evidenceId} exceeds the graph edge ceiling` };
  }
  return { edges, unresolved };
}

/**
 * Reads a committed baseline into the numeric quantities it records.
 *
 * **Absence is a failure, never a zero.** A judgement with no baseline has not been given the number
 * its obligation asks for, and reading 0 would make every unjudged workspace look like a perfect
 * improvement over itself. The failure text carries the collector's own cause (`missing`,
 * `unreadable`, `invalid`) so a `failed` expression can branch on it and say what a first run does.
 */
export async function readBaseline(
  context: EvidenceReadContext,
  evidenceId: string
): Promise<{ values: Record<string, number> } | { failure: string }> {
  const pointer: EvidencePointer | undefined = lookupEvidencePointer(context.inputs, evidenceId);
  if (!pointer) return { failure: `evidence ${evidenceId} is not declared` };
  if (pointer.error !== undefined) return { failure: `baseline ${evidenceId} is unavailable: ${pointer.error}` };
  if (!pointer.present) return { failure: `baseline ${evidenceId} is not present` };

  const result = await context.reader(pointer);
  if (result.content === null) {
    return { failure: `baseline ${evidenceId} could not be read: ${result.error ?? "no content"}` };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(result.content);
  } catch {
    return { failure: `baseline ${evidenceId} is not valid JSON` };
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { failure: `baseline ${evidenceId} must be a JSON object` };
  }

  const values: Record<string, number> = {};
  for (const field of BASELINE_FIELDS) {
    const raw = Object.entries(parsed).find(([key]) => key === field)?.[1];
    if (raw === undefined) continue;
    if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 0) {
      return { failure: `baseline ${evidenceId} field '${field}' must be a non-negative integer` };
    }
    values[field] = raw;
  }
  return { values };
}
