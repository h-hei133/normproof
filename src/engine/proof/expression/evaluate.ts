import type {
  EvidenceAuthority,
  EvidenceContentReader,
  EvidencePointer,
  RunInputs
} from "../../../contracts/base/types.js";
import {
  type ComparisonOperator,
  type EvidenceFailureCause,
  type ObligationExpression,
  type ObligationValue
} from "../../../contracts/proof/obligation-expression.js";
import { lookupEvidencePointer } from "../../../core/evidence-helpers.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import { compareUnicodeCodeUnits } from "../../../utils/canonical-json.js";

/**
 * Evaluates an obligation expression against collected facts.
 *
 * The expression says what must hold; this decides whether it does. Reading stays here because
 * `AGENTS.md` keeps evidence access in the engine behind a bounded, contained reader — an expression
 * names a fact, and only this evaluator turns a name into content.
 *
 * Evaluation is total: every branch returns, nothing recurses without the depth bound the contract
 * already enforced at validation time, and a fact that cannot be read produces a false predicate
 * with an attributed cause rather than an exception.
 */

/** Bounds how many members of a set a quantifier will examine. */
export const OBLIGATION_EXPRESSION_MAX_SET_MEMBERS = 1024;

/**
 * Bounds how many edges a graph predicate will read.
 *
 * Higher than the set-member ceiling because the two count different things: a file set has one
 * member per file, while a graph has one member per *import*, which is several per file in any real
 * codebase. Reusing the set ceiling would make a graph over a few hundred modules fail as oversized
 * — a bound that rejects ordinary input is a miscalibration, not a safeguard. This matches the
 * collector's own edge ceiling, so a graph that collects successfully can always be evaluated.
 */
export const OBLIGATION_EXPRESSION_MAX_GRAPH_EDGES = 8192;

export type ObligationExpressionContext = {
  inputs: RunInputs;
  reader: EvidenceContentReader;
  /** Authority per evidence id, as established by the collector. */
  authorities?: Readonly<Record<string, EvidenceAuthority>>;
  /** Declared task facts, for applicability expressions. */
  task?: TaskManifest;
};

export type ObligationExpressionResult = {
  satisfied: boolean;
  /** Evidence ids the expression actually consulted, for binding the obligation to its evidence. */
  consultedEvidenceIds: readonly string[];
  /** Why the expression did not hold. Absent when it did. */
  reason?: string;
};

/**
 * Classifies a pointer's error string into the cause an expression can branch on.
 *
 * The collector writes these causes as a `cause: detail` prefix. Anything unrecognized is
 * `unreadable` rather than silently dropped: an unclassifiable failure is still a failure.
 */
export function evidenceFailureCause(pointer: EvidencePointer): EvidenceFailureCause | null {
  if (pointer.error === undefined) return null;
  const prefix = pointer.error.split(":", 1)[0]?.trim().toLowerCase();
  switch (prefix) {
    case "missing":
    case "unreadable":
    case "denied":
    case "oversized":
    case "invalid":
    case "stale":
      return prefix;
    default:
      return "unreadable";
  }
}

/**
 * Converts a bounded glob into an anchored matcher.
 *
 * `*` matches within one path segment and `**` matches any depth, matching the evidence manifest's
 * syntax rather than introducing a second one. The contract already rejected regular-expression
 * metacharacters, so nothing here can produce a catastrophically backtracking pattern.
 */
function globToRegExp(pattern: string): RegExp {
  const escaped = pattern
    .split("/")
    .map((segment) => (segment === "**" ? " DOUBLE " : segment.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]")))
    .join("/");
  const source = escaped
    .replace(/ DOUBLE \//g, "(?:.*/)?")
    .replace(/\/ DOUBLE /g, "(?:/.*)?")
    .replace(/ DOUBLE /g, ".*");
  return new RegExp(`^${source}$`);
}

/**
 * Rewrites a set member into its expected counterpart.
 *
 * The transform is a rename rule: the single `*` in `from` captures a segment, and `to` substitutes
 * it. This is deliberately not a computation — it exists so a norm can say "this source file's test
 * lives at this path" without the pack being able to compute an arbitrary string.
 */
function applyTransform(member: string, from: string, to: string): string | null {
  const captureIndex = from.indexOf("*");
  if (captureIndex < 0) return from === member ? to : null;

  const prefix = from.slice(0, captureIndex);
  const suffix = from.slice(captureIndex + 1);
  if (!member.startsWith(prefix) || !member.endsWith(suffix)) return null;
  const captured = member.slice(prefix.length, member.length - suffix.length);
  if (captured.length === 0) return null;
  return to.replace("*", captured);
}

/**
 * Reads a collected set as its member list.
 *
 * A set's content is the sorted path listing the collector synthesized, one member per line, so
 * membership is a read rather than a directory walk. A set that failed to read has no members and
 * the caller reports the failure rather than treating it as empty.
 */
async function readSetMembers(
  evidenceId: string,
  context: ObligationExpressionContext,
  maxMembers = OBLIGATION_EXPRESSION_MAX_SET_MEMBERS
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
  if (members.length > maxMembers) {
    return {
      failure: `evidence ${evidenceId} has ${members.length} members, exceeding the ${maxMembers} member ceiling`
    };
  }
  return { members };
}

/**
 * Bounds how far a reachability traversal will search.
 *
 * Hitting this is an attributed failure rather than a "no path found", because a truncated search
 * that reads as clean is the dangerous outcome: a layering obligation would pass over paths it never
 * examined.
 */
export const OBLIGATION_EXPRESSION_MAX_GRAPH_STEPS = 20_000;

/** Bounds how many modules a reported cycle names, so one wide violation cannot flood feedback. */
const MAX_REPORTED_CYCLE_LENGTH = 12;

/**
 * Reads a collected module graph as its edge list.
 *
 * The graph is a set with structure, so it reuses the same member reader: the collector wrote one
 * `from -> to` per line, and a line that is not an edge is a malformed graph rather than a member to
 * skip — silently dropping it would shrink the graph an obligation asserts over.
 */
async function readModuleGraph(
  evidenceId: string,
  context: ObligationExpressionContext
): Promise<{ edges: readonly { from: string; to: string }[] } | { failure: string }> {
  const set = await readSetMembers(evidenceId, context, OBLIGATION_EXPRESSION_MAX_GRAPH_EDGES);
  if ("failure" in set) return set;

  const edges: { from: string; to: string }[] = [];
  for (const member of set.members) {
    const separator = member.indexOf(" -> ");
    if (separator < 0) {
      return { failure: `evidence ${evidenceId} is not a module graph: ${member}` };
    }
    edges.push({ from: member.slice(0, separator), to: member.slice(separator + 4) });
  }
  return { edges };
}

function adjacency(edges: readonly { from: string; to: string }[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const edge of edges) {
    const existing = out.get(edge.from);
    if (existing) existing.push(edge.to);
    else out.set(edge.from, [edge.to]);
  }
  return out;
}

/**
 * Finds paths from any module matching `from` to any matching `to`, following edges transitively.
 *
 * This is what separates a layering rule from a substring search: `runtime` may not *reach*
 * `adapters` even through an intermediate module that neither pattern matches. Each source is
 * searched breadth-first so a reported path is a shortest one, which is the most actionable to fix.
 */
function reachablePaths(
  edges: readonly { from: string; to: string }[],
  from: RegExp,
  to: RegExp
): string[][] | { failure: string } {
  const graph = adjacency(edges);
  const sources = [...new Set(edges.map((edge) => edge.from))].filter((node) => from.test(node));
  const found: string[][] = [];
  let steps = 0;

  for (const source of sources) {
    const previous = new Map<string, string>([[source, ""]]);
    const queue: string[] = [source];

    search: while (queue.length > 0) {
      const current = queue.shift() as string;
      for (const next of graph.get(current) ?? []) {
        steps += 1;
        if (steps > OBLIGATION_EXPRESSION_MAX_GRAPH_STEPS) {
          return {
            failure: `module graph traversal exceeded ${OBLIGATION_EXPRESSION_MAX_GRAPH_STEPS} steps; narrow the pattern`
          };
        }
        if (previous.has(next)) continue;
        previous.set(next, current);

        if (to.test(next)) {
          // Walk the predecessor chain back to the source so the reason shows the whole path.
          const path = [next];
          let cursor = current;
          while (cursor.length > 0) {
            path.unshift(cursor);
            cursor = previous.get(cursor) ?? "";
          }
          found.push(path);
          break search;
        }
        queue.push(next);
      }
    }
  }

  return found;
}

/**
 * Returns the modules of one dependency cycle, or null when the graph is acyclic.
 *
 * Depth-first with an explicit stack: the first back edge to a node on the current path closes a
 * cycle, and the path segment from that node is the cycle itself. Reporting one cycle rather than
 * all of them is deliberate — the first is what gets fixed, and enumerating every cycle in a dense
 * graph is exponential.
 */
function findCycle(edges: readonly { from: string; to: string }[]): string[] | null {
  const graph = adjacency(edges);
  const nodes = new Set<string>();
  for (const edge of edges) { nodes.add(edge.from); nodes.add(edge.to); }

  const visited = new Set<string>();
  const onPath = new Set<string>();
  const path: string[] = [];

  const walk = (node: string): string[] | null => {
    visited.add(node);
    onPath.add(node);
    path.push(node);

    for (const next of graph.get(node) ?? []) {
      if (onPath.has(next)) return [...path.slice(path.indexOf(next)), next];
      if (!visited.has(next)) {
        const cycle = walk(next);
        if (cycle) return cycle;
      }
    }

    onPath.delete(node);
    path.pop();
    return null;
  };

  for (const node of nodes) {
    if (visited.has(node)) continue;
    const cycle = walk(node);
    if (cycle) return cycle;
  }
  return null;
}

function describeCycle(cycle: readonly string[]): string {
  return cycle.length <= MAX_REPORTED_CYCLE_LENGTH
    ? cycle.join(" -> ")
    : `${cycle.slice(0, MAX_REPORTED_CYCLE_LENGTH).join(" -> ")}, and ${cycle.length - MAX_REPORTED_CYCLE_LENGTH} more`;
}

const AUTHORITY_RANK: Record<EvidenceAuthority, number> = { A0: 0, A1: 1, A2: 2, A3: 3, A4: 4 };

async function resolveValue(
  value: ObligationValue,
  context: ObligationExpressionContext,
  consulted: Set<string>
): Promise<{ value: string | number | boolean } | { failure: string }> {
  if (value.kind === "literal") return { value: value.value };

  if (value.kind === "task") {
    const task = context.task;
    if (task === undefined) return { failure: `task fact ${value.fact} is not available here` };
    switch (value.fact) {
      case "allowsMutation": return { value: task.allowsMutation };
      case "mode": return { value: task.mode };
      case "verificationCommandCount": return { value: task.verification.commands.length };
    }
  }

  consulted.add(value.evidenceId);
  const pointer = lookupEvidencePointer(context.inputs, value.evidenceId);
  if (!pointer) return { failure: `evidence ${value.evidenceId} is not declared` };

  if (value.kind === "byteSize") return { value: pointer.byteSize };

  if (value.kind === "authority") {
    const authority = context.authorities?.[value.evidenceId];
    if (authority === undefined) {
      return { failure: `evidence ${value.evidenceId} carries no collected authority` };
    }
    return { value: authority };
  }

  const set = await readSetMembers(value.evidenceId, context);
  if ("failure" in set) return set;
  return { value: set.members.length };
}

/**
 * Compares two resolved values.
 *
 * Authority compares by trust rank rather than lexically, so `<= "A1"` means "at least as trusted as
 * A1" rather than a string comparison that happens to agree by accident. Exported so applicability
 * evaluation shares one comparison semantics rather than growing a second.
 */
export function compareObligationValues(
  left: string | number | boolean,
  operator: ComparisonOperator,
  right: string | number | boolean
): boolean {
  const leftRank = typeof left === "string" ? AUTHORITY_RANK[left as EvidenceAuthority] : undefined;
  const rightRank = typeof right === "string" ? AUTHORITY_RANK[right as EvidenceAuthority] : undefined;
  const l = leftRank !== undefined && rightRank !== undefined ? leftRank : left;
  const r = leftRank !== undefined && rightRank !== undefined ? rightRank : right;

  switch (operator) {
    case "==": return l === r;
    case "!=": return l !== r;
    case "<": return l < r;
    case "<=": return l <= r;
    case ">": return l > r;
    case ">=": return l >= r;
    default: return false;
  }
}

async function evaluate(
  expression: ObligationExpression,
  context: ObligationExpressionContext,
  consulted: Set<string>
): Promise<{ satisfied: true } | { satisfied: false; reason: string }> {
  switch (expression.kind) {
    case "always":
      return { satisfied: true };

    case "present": {
      consulted.add(expression.evidenceId);
      const pointer = lookupEvidencePointer(context.inputs, expression.evidenceId);
      if (!pointer) return { satisfied: false, reason: `evidence ${expression.evidenceId} is not declared` };
      if (pointer.error !== undefined) {
        return { satisfied: false, reason: `evidence ${expression.evidenceId} could not be read: ${pointer.error}` };
      }
      if (!pointer.present) return { satisfied: false, reason: `evidence ${expression.evidenceId} is not present` };
      return { satisfied: true };
    }

    case "failed": {
      consulted.add(expression.evidenceId);
      const pointer = lookupEvidencePointer(context.inputs, expression.evidenceId);
      if (!pointer) return { satisfied: false, reason: `evidence ${expression.evidenceId} is not declared` };
      const cause = evidenceFailureCause(pointer);
      if (cause === null) {
        return { satisfied: false, reason: `evidence ${expression.evidenceId} did not fail to read` };
      }
      if (expression.causes && !expression.causes.includes(cause)) {
        return {
          satisfied: false,
          reason: `evidence ${expression.evidenceId} failed as ${cause}, not one of ${expression.causes.join(", ")}`
        };
      }
      return { satisfied: true };
    }

    case "compare": {
      const [left, right] = await Promise.all([
        resolveValue(expression.left, context, consulted),
        resolveValue(expression.right, context, consulted)
      ]);
      if ("failure" in left) return { satisfied: false, reason: left.failure };
      if ("failure" in right) return { satisfied: false, reason: right.failure };
      if (compareObligationValues(left.value, expression.operator, right.value)) return { satisfied: true };
      return {
        satisfied: false,
        reason: `expected ${describeValue(expression.left)} ${expression.operator} ${describeValue(expression.right)}, got ${String(left.value)} and ${String(right.value)}`
      };
    }

    case "every":
    case "none": {
      consulted.add(expression.evidenceId);
      const set = await readSetMembers(expression.evidenceId, context);
      if ("failure" in set) return { satisfied: false, reason: set.failure };
      const matcher = globToRegExp(expression.matches);
      const offenders = expression.kind === "every"
        ? set.members.filter((member) => !matcher.test(member))
        : set.members.filter((member) => matcher.test(member));
      if (offenders.length === 0) return { satisfied: true };
      return {
        satisfied: false,
        reason: expression.kind === "every"
          ? `${offenders.length} member(s) of ${expression.evidenceId} do not match ${expression.matches}: ${describeOffenders(offenders)}`
          : `${offenders.length} member(s) of ${expression.evidenceId} match ${expression.matches} but must not: ${describeOffenders(offenders)}`
      };
    }

    case "everyHasCounterpart": {
      consulted.add(expression.evidenceId);
      consulted.add(expression.inEvidenceId);
      const [source, target] = await Promise.all([
        readSetMembers(expression.evidenceId, context),
        readSetMembers(expression.inEvidenceId, context)
      ]);
      if ("failure" in source) return { satisfied: false, reason: source.failure };
      if ("failure" in target) return { satisfied: false, reason: target.failure };

      const present = new Set(target.members);
      const missing: string[] = [];
      for (const member of source.members) {
        const expected = applyTransform(member, expression.transform.from, expression.transform.to);
        // A member the transform does not apply to is out of scope for this rule rather than a
        // violation of it; the rule states what must exist for members it names.
        if (expected === null) continue;
        if (!present.has(expected)) missing.push(expected);
      }
      if (missing.length === 0) return { satisfied: true };
      return {
        satisfied: false,
        reason: `${missing.length} counterpart(s) missing from ${expression.inEvidenceId}: ${describeOffenders(missing)}`
      };
    }

    case "noDependency": {
      consulted.add(expression.evidenceId);
      const graph = await readModuleGraph(expression.evidenceId, context);
      if ("failure" in graph) return { satisfied: false, reason: graph.failure };

      const from = globToRegExp(expression.from);
      const to = globToRegExp(expression.to);
      const violations = expression.reachable === true
        ? reachablePaths(graph.edges, from, to)
        : graph.edges
            .filter((edge) => from.test(edge.from) && to.test(edge.to))
            .map((edge) => [edge.from, edge.to]);

      if ("failure" in violations) return { satisfied: false, reason: violations.failure };
      if (violations.length === 0) return { satisfied: true };
      return {
        satisfied: false,
        reason: `${violations.length} dependenc${violations.length === 1 ? "y" : "ies"} from ${expression.from} to ${expression.to}: ${describeOffenders(violations.map((path) => path.join(" -> ")))}`
      };
    }

    case "acyclic": {
      consulted.add(expression.evidenceId);
      const graph = await readModuleGraph(expression.evidenceId, context);
      if ("failure" in graph) return { satisfied: false, reason: graph.failure };
      const cycle = findCycle(graph.edges);
      if (cycle === null) return { satisfied: true };
      return {
        satisfied: false,
        reason: `dependency cycle: ${describeCycle(cycle)}`
      };
    }

    case "all": {
      for (const operand of expression.operands) {
        const result = await evaluate(operand, context, consulted);
        if (!result.satisfied) return result;
      }
      return { satisfied: true };
    }

    case "any": {
      const reasons: string[] = [];
      for (const operand of expression.operands) {
        const result = await evaluate(operand, context, consulted);
        if (result.satisfied) return { satisfied: true };
        reasons.push(result.reason);
      }
      return { satisfied: false, reason: `no alternative held: ${reasons.join("; ")}` };
    }

    case "not": {
      const result = await evaluate(expression.operand, context, consulted);
      return result.satisfied
        ? { satisfied: false, reason: "expression held but was required not to" }
        : { satisfied: true };
    }
  }
}

function describeValue(value: ObligationValue): string {
  if (value.kind === "literal") return JSON.stringify(value.value);
  if (value.kind === "task") return `task.${value.fact}`;
  return `${value.kind}(${value.evidenceId})`;
}

/** Bounds a reason so a wide violation cannot flood a gate's feedback budget. */
function describeOffenders(offenders: readonly string[]): string {
  const shown = offenders.slice(0, 5);
  const remainder = offenders.length - shown.length;
  return remainder > 0 ? `${shown.join(", ")}, and ${remainder} more` : shown.join(", ");
}

export async function evaluateObligationExpression(
  expression: ObligationExpression,
  context: ObligationExpressionContext
): Promise<ObligationExpressionResult> {
  const consulted = new Set<string>();
  const result = await evaluate(expression, context, consulted);
  const consultedEvidenceIds = Object.freeze([...consulted].sort(compareUnicodeCodeUnits));
  return result.satisfied
    ? { satisfied: true, consultedEvidenceIds }
    : { satisfied: false, consultedEvidenceIds, reason: result.reason };
}
