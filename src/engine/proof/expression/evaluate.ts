import type {
  EvidenceLimitObserver,
  EvidenceAuthority,
  EvidenceContentReader,
  EvidencePointer,
  RunInputs
} from "../../../contracts/base/types.js";
import {
  classifyEvidenceFailure,
  type ComparisonOperator,
  type EvidenceFailureCause,
  type ObligationExpression,
  type ObligationOffendingMember,
  type ObligationValue
} from "../../../contracts/proof/obligation-expression.js";
import { lookupEvidencePointer } from "../../../core/evidence-helpers.js";
import { isModuleIdentity, moduleFunctionCeiling, type Baseline } from "../../../contracts/proof/baseline.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import { compareUnicodeCodeUnits, navigateToRecords, type RecordNavigation } from "../../../utils/canonical-json.js";
import { globPatternToRegExp, transformMember } from "../../../utils/glob-pattern.js";
import { bindClaimsToEvidence, type ClaimBindingRecord } from "../../../core/claim-binding.js";
import type { ClaimMapContract } from "../../../contracts/proof/claim-map-contracts.js";
import type { ClaimSupportStatus } from "../../../contracts/proof/claim-map-contracts.js";
import type { GraphBudgets } from "../../../contracts/sidecar/graph-budget.js";
import { findValueCycle, MAX_GRAPH_WITNESSES, reachablePaths, readModuleGraph, type GraphReadCache } from "./graph.js";
import {
  describeNavigationFailure,
  readBaseline,
  readRecordSet,
  readSetMembers,
  OBLIGATION_EXPRESSION_MAX_SET_MEMBERS
} from "./evidence-readers.js";

export { OBLIGATION_EXPRESSION_MAX_SET_MEMBERS };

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



export type ObligationExpressionContext = {
  observeLimit?: EvidenceLimitObserver;
  inputs: RunInputs;
  reader: EvidenceContentReader;
  graphBudgets?: GraphBudgets;
  graphCache?: GraphReadCache;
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
  /** Offending members when the expression asserts over a collection or set. */
  offendingMembers?: readonly ObligationOffendingMember[];
  /** Claim bindings when the expression asserts over claim records. */
  claimBindings?: readonly ClaimBindingRecord[];
};

type EvaluateResult =
  | { satisfied: true; reason?: string; claimBindings?: readonly ClaimBindingRecord[] }
  | {
      satisfied: false;
      reason: string;
      offendingMembers?: readonly ObligationOffendingMember[];
      claimBindings?: readonly ClaimBindingRecord[];
    };

/**
 * Classifies a pointer's error string into the cause an expression can branch on.
 *
 * The collector writes these causes as a `cause: detail` prefix. Anything unrecognized is
 * `invalid` rather than assigned a fabricated read cause.
 */
export function evidenceFailureCause(pointer: EvidencePointer): EvidenceFailureCause | null {
  return pointer.error === undefined ? null : classifyEvidenceFailure(pointer.error);
}


/**
 * Reads a collected record projection as its record list.
 */
/** A record's declared references, whether the field holds a list or a single id. */
function referencesOf(record: Record<string, unknown>, field: string): string[] {
  const raw = record[field];
  if (Array.isArray(raw)) return raw.map(String);
  return typeof raw === "string" ? [raw] : [];
}

/**
 * Whether evidence declared as an alternative satisfies this record on its own.
 *
 * `alternateWhenField` names the record field that must be `true` for the alternative to apply, so the
 * gate is the pack's to state. Without that field the alternative applies to every record in the set.
 */
function satisfiedByAlternate(
  record: Record<string, unknown>,
  expression: { alternateEvidence?: string; alternateWhenField?: string },
  context: ObligationExpressionContext
): boolean {
  if (expression.alternateEvidence === undefined) return false;
  if (expression.alternateWhenField !== undefined && record[expression.alternateWhenField] !== true) return false;
  const pointer = lookupEvidencePointer(context.inputs, expression.alternateEvidence);
  return pointer !== undefined && pointer.present && pointer.error === undefined;
}


/** Bounds how many modules a reported path names. */
const MAX_REPORTED_PATH_LENGTH = 12;

function describePath(path: readonly string[]): string {
  return path.length <= MAX_REPORTED_PATH_LENGTH
    ? path.join(" -> ")
    : `${path.slice(0, MAX_REPORTED_PATH_LENGTH).join(" -> ")}, and ${path.length - MAX_REPORTED_PATH_LENGTH} more`;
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

  if (value.kind === "baseline") {
    const baseline = await readBaseline(context, value.evidenceId);
    if ("failure" in baseline) return baseline;
    const recorded = baseline.baseline.values[value.field];
    if (recorded === undefined) {
      return {
        failure: `baseline evidence ${value.evidenceId} does not record '${value.field}'`
      };
    }
    return { value: recorded };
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
): Promise<EvaluateResult> {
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
      const fold = (value: string) => expression.caseInsensitive ? value.toLowerCase() : value;
      const matcher = globPatternToRegExp(fold(expression.matches));
      const expectedMatch = expression.kind === "every";
      const offenders = set.members.filter(member => matcher.test(fold(member)) !== expectedMatch);
      if (offenders.length === 0) return { satisfied: true };
      return {
        satisfied: false,
        reason: expression.kind === "every"
          ? `${offenders.length} member(s) of ${expression.evidenceId} do not match ${expression.matches}: ${describeOffenders(offenders)}`
          : `${offenders.length} member(s) of ${expression.evidenceId} match ${expression.matches} but must not: ${describeOffenders(offenders)}`,
        offendingMembers: Object.freeze(offenders.map((id) => ({ id })))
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
        const expected = transformMember(member, expression.transform.from, expression.transform.to);
        // A member the transform does not apply to is out of scope for this rule rather than a
        // violation of it; the rule states what must exist for members it names.
        if (expected === null) continue;
        if (!present.has(expected)) missing.push(expected);
      }
      if (missing.length === 0) return { satisfied: true };
      return {
        satisfied: false,
        reason: `${missing.length} counterpart(s) missing from ${expression.inEvidenceId}: ${describeOffenders(missing)}`,
        offendingMembers: Object.freeze(missing.map((id) => ({ id })))
      };
    }

    case "noDependency": {
      consulted.add(expression.evidenceId);
      const graph = await readModuleGraph(expression.evidenceId, context);
      if ("failure" in graph) return { satisfied: false, reason: graph.failure };

      const fromRe = globPatternToRegExp(expression.from);
      const toRe = globPatternToRegExp(expression.to);
      const excludeFromRe = expression.excludeFrom?.map(globPatternToRegExp);
      const excludeToRe = expression.excludeTo?.map(globPatternToRegExp);
      const fromMatches = (path: string) => fromRe.test(path) && !(excludeFromRe?.some(re => re.test(path)) ?? false);
      const toMatches = (path: string) => toRe.test(path) && !(excludeToRe?.some(re => re.test(path)) ?? false);
      if (expression.reachable === true) context.observeLimit?.(expression.evidenceId, "expressionMaxGraphSteps", graph.evalSteps);
      const direct = expression.reachable === true ? [] :
        graph.edges.filter((edge) => fromMatches(edge.from) && toMatches(edge.to));
      const violations = expression.reachable === true
        ? reachablePaths(graph.edges, fromMatches, toMatches, graph.evalSteps)
        : {
            count: direct.length,
            witnesses: direct.slice(0, MAX_GRAPH_WITNESSES).map(edge => [edge.from, edge.to])
          };

      if ("failure" in violations) return { satisfied: false, reason: violations.failure };
      if (violations.count === 0) {
        if (graph.unresolved.length > 0) {
          return {
            satisfied: true,
            reason: `no dependencies from ${expression.from} to ${expression.to} found, but graph is incomplete (${graph.unresolved.length} unresolved specifier(s): ${describeOffenders(graph.unresolved.map((u) => `${u.from} -> ${u.specifier}`))})`
          };
        }
        return { satisfied: true };
      }
      const unresolvedNote =
        graph.unresolved.length > 0 ? ` (graph has ${graph.unresolved.length} unresolved specifier(s))` : "";
      const shown = violations.witnesses.map(describePath).join(", ");
      const remaining = violations.count - violations.witnesses.length;
      return {
        satisfied: false,
        reason: `${violations.count} dependenc${violations.count === 1 ? "y" : "ies"} from ${expression.from} to ${expression.to}${unresolvedNote}: ${shown}${remaining > 0 ? `, and ${remaining} more` : ""}`
      };
    }

    case "acyclic": {
      consulted.add(expression.evidenceId);
      const graph = await readModuleGraph(expression.evidenceId, context);
      if ("failure" in graph) return { satisfied: false, reason: graph.failure };
      context.observeLimit?.(expression.evidenceId, "expressionMaxGraphSteps", graph.evalSteps);
      const cycle = findValueCycle(graph.edges, graph.evalSteps);
      if (cycle === null) {
        if (graph.unresolved.length > 0) {
          return {
            satisfied: true,
            reason: `no dependency cycles found, but graph is incomplete (${graph.unresolved.length} unresolved specifier(s): ${describeOffenders(graph.unresolved.map((u) => `${u.from} -> ${u.specifier}`))})`
          };
        }
        return { satisfied: true };
      }
      if ("failure" in cycle) return { satisfied: false, reason: cycle.failure };
      const unresolvedNote =
        graph.unresolved.length > 0 ? ` (graph has ${graph.unresolved.length} unresolved specifier(s))` : "";
      return {
        satisfied: false,
        reason: `dependency cycle${unresolvedNote}: ${describePath(cycle.path)} (value edge: ${cycle.valueEdge.from} -> ${cycle.valueEdge.to})`
      };
    }
    case "groupSizeUnder": {
      consulted.add(expression.evidenceId);
      const set = await readSetMembers(expression.evidenceId, context);
      if ("failure" in set) return { satisfied: false, reason: set.failure };

      let accepted: Baseline | undefined;
      if (typeof expression.ceiling !== "number") {
        consulted.add(expression.ceiling.evidenceId);
        const baseline = await readBaseline(context, expression.ceiling.evidenceId);
        if ("failure" in baseline) return { satisfied: false, reason: baseline.failure };
        accepted = baseline.baseline;
      }

      if (set.members.length === 0) {
        return expression.onEmpty === "satisfied"
          ? { satisfied: true }
          : { satisfied: false, reason: `listing ${expression.evidenceId} is empty and was required to be non-empty` };
      }

      const counts = new Map<string, string[]>();
      for (const line of set.members) {
        const separator = line.lastIndexOf(" -> ");
        if (separator < 0) {
          return {
            satisfied: false,
            reason: `listing ${expression.evidenceId} has a line with no group separator: ${describeOffenders([line])}`
          };
        }
        const group = line.slice(0, separator);
        const members = counts.get(group);
        if (members) members.push(line.slice(separator + 4));
        else counts.set(group, [line.slice(separator + 4)]);
      }

      const offenders: ObligationOffendingMember[] = [];
      for (const [group, members] of [...counts].sort(([a], [b]) => compareUnicodeCodeUnits(a, b))) {
        if (accepted && !isModuleIdentity(group)) {
          return { satisfied: false, reason: `listing ${expression.evidenceId} has an invalid module identity` };
        }
        const ceiling = accepted ? moduleFunctionCeiling(accepted, group) : expression.ceiling as number;
        if (members.length > ceiling) {
          offenders.push({
            id: group,
            missingReferences: [],
            reason: `${members.length} declared names against a ceiling of ${ceiling}`
          });
        }
      }
      if (offenders.length === 0) return { satisfied: true };
      const ceilingSource =
        typeof expression.ceiling === "number"
          ? ""
          : ` (accepted ceiling from baseline ${expression.ceiling.evidenceId})`;
      return {
        satisfied: false,
        offendingMembers: offenders,
        reason: typeof expression.ceiling === "number"
          ? `${offenders.length} module(s) exceed the ${expression.ceiling}-name ceiling: ${describeOffenders(offenders.map((o) => o.id))}`
          : `${offenders.length} module(s) exceed their name ceiling${ceilingSource}: ${describeOffenders(offenders.map((o) => `${o.id} (${o.reason})`))}`
      };
    }
    case "everyReferenceResolves": {
      consulted.add(expression.evidenceId);
      if (expression.targetRecordSet) consulted.add(expression.targetRecordSet.evidenceId);
      if (expression.alternateEvidence) consulted.add(expression.alternateEvidence);

      const set = await readRecordSet(expression.evidenceId, context, expression.recordsPath);
      if ("failure" in set) return { satisfied: false, reason: set.failure };

      let targetSet: { records: readonly Record<string, unknown>[] } | undefined;
      if (expression.targetRecordSet) {
        const targetResult = await readRecordSet(
          expression.targetRecordSet.evidenceId,
          context,
          expression.targetRecordSet.recordsPath
        );
        if ("failure" in targetResult) return { satisfied: false, reason: targetResult.failure };
        targetSet = targetResult;
      }

      // Filter records if filter is specified
      let records = set.records;
      if (expression.filter) {
        const { field, equals, notEquals, contains } = expression.filter;
        records = records.filter((rec) => {
          const val = rec[field];
          if (equals !== undefined && val !== equals) return false;
          if (notEquals !== undefined && val === notEquals) return false;
          if (contains !== undefined) {
            if (!Array.isArray(val) || !val.includes(contains)) return false;
          }
          return true;
        });
      }

      if (records.length === 0) {
        return expression.onEmpty === "satisfied"
          ? { satisfied: true }
          : { satisfied: false, reason: `record set ${expression.evidenceId} has no matching records and was required to be non-empty` };
      }

      const offenders: ObligationOffendingMember[] = [];
      for (let i = 0; i < records.length; i++) {
        const record = records[i];
        const idField = expression.idField ?? "id";
        const id = String(record[idField] ?? `record_${i}`);

        // A record the alternate evidence satisfies on its own is never an offender, whatever its status
        // or references say. The rule it replaces made the alternate a peer of support rather than a
        // fallback from it, and collapsing the two would have quietly weakened the obligation.
        if (satisfiedByAlternate(record, expression, context)) continue;

        // Which field carries status is declared by the pack. Reading `supportStatus` and falling back
        // to `status` put one domain's field names in the engine, and the prose that went with them
        // named that domain's document. Both are the pack's to say.
        if (expression.allowedStatuses !== undefined && expression.statusField !== undefined) {
          const status = record[expression.statusField];
          if (typeof status === "string" && !expression.allowedStatuses.includes(status)) {
            const declared = referencesOf(record, expression.referencesField);
            offenders.push({
              id,
              missingReferences: Object.freeze(
                expression.requestOnMissing ?? (declared.length > 0 ? declared : [expression.evidenceId])
              ),
              reason: `record ${id} has ${expression.statusField} "${status}", which is not one of [${expression.allowedStatuses.join(", ")}]`
            });
            continue;
          }
        }

        let refs = referencesOf(record, expression.referencesField);

        // If targetRecordSet is specified, resolve against target records
        if (expression.targetRecordSet && targetSet) {
          const targetIdField = expression.targetRecordSet.idField ?? "id";
          const backRefField = expression.targetRecordSet.backReferenceField;
          let hasUnresolved = false;
          if (refs.length === 0) {
            hasUnresolved = true;
          }
          for (const ref of refs) {
            const targetRecord = targetSet.records.find((tr) => String(tr[targetIdField]) === ref);
            if (!targetRecord) {
              hasUnresolved = true;
              break;
            }
            if (backRefField) {
              const backRefs = targetRecord[backRefField];
              if (!Array.isArray(backRefs) || !backRefs.includes(id)) {
                hasUnresolved = true;
                break;
              }
            }
          }
          if (hasUnresolved) {
            offenders.push({
              id,
              missingReferences: Object.freeze([expression.targetRecordSet.evidenceId])
            });
          }
          continue;
        }

        // References the pack declares as not counting toward support are removed before the presence
        // check. A record left with none is unsatisfied, and what to request in that case is declared
        // too — an evidence id chosen by the engine would be one domain's vocabulary again.
        if (expression.disallowedReferences !== undefined) {
          const concreteRefs = refs.filter((ref) => !expression.disallowedReferences?.includes(ref));
          if (concreteRefs.length === 0) {
            offenders.push({
              id,
              missingReferences: Object.freeze(
                expression.requestOnMissing
                  ?? (expression.alternateEvidence !== undefined ? [expression.alternateEvidence] : [expression.evidenceId])
              )
            });
            continue;
          }
          refs = concreteRefs;
        }

        // Check providedField if specified
        const providedRaw = expression.providedField ? record[expression.providedField] : undefined;
        const provided = Array.isArray(providedRaw) ? providedRaw.map(String) : undefined;

        const missingRefs: string[] = [];
        for (const ref of refs) {
          consulted.add(ref);
          if (provided !== undefined && !provided.includes(ref)) {
            missingRefs.push(ref);
            continue;
          }
          const pointer = lookupEvidencePointer(context.inputs, ref);
          const isPresent = pointer !== undefined && pointer.present && pointer.error === undefined;
          if (!isPresent) {
            missingRefs.push(ref);
          }
        }

        if (missingRefs.length > 0) {
          offenders.push({
            id,
            missingReferences: Object.freeze(missingRefs)
          });
        }
      }

      // Claim bindings come from `bindClaimsToEvidence`, the existing owner in core, rather than from a
      // second copy of its status ladder. The copy this replaces reimplemented the causal/rejected/
      // unsupported ordering, leaving two producers of one artifact free to drift — and left the owner
      // reachable only from its own test. Records that carry the claim-map contract's fields are that
      // contract, so they are passed through rather than re-mapped field by field.
      const claimBindings: ClaimBindingRecord[] = expression.emitClaimBindings === true
        ? bindClaimsToEvidence(
            { claims: records as unknown as ClaimMapContract["claims"] } as ClaimMapContract,
            context.inputs,
            { claimMapEvidenceId: expression.evidenceId }
          ).bindings
        : [];

      if (offenders.length === 0) {
        return {
          satisfied: true,
          ...(claimBindings.length > 0 ? { claimBindings: Object.freeze(claimBindings) } : {})
        };
      }

      const descriptions = offenders.map(
        (o) => `${o.id} (missing: [${(o.missingReferences ?? []).join(", ")}])`
      );
      return {
        satisfied: false,
        reason: `${offenders.length} record(s) in ${expression.evidenceId} have unresolved references: ${describeOffenders(descriptions)}`,
        offendingMembers: Object.freeze(offenders),
        ...(claimBindings.length > 0 ? { claimBindings: Object.freeze(claimBindings) } : {})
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
    ? {
        satisfied: true,
        consultedEvidenceIds,
        ...(result.reason !== undefined ? { reason: result.reason } : {}),
        ...(result.claimBindings !== undefined ? { claimBindings: result.claimBindings } : {})
      }
    : {
        satisfied: false,
        consultedEvidenceIds,
        reason: result.reason,
        ...(result.offendingMembers !== undefined ? { offendingMembers: result.offendingMembers } : {}),
        ...(result.claimBindings !== undefined ? { claimBindings: result.claimBindings } : {})
      };
}
