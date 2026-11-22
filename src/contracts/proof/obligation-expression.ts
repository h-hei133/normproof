/**
 * Obligation expressions: the declarative half of a norm pack.
 *
 * An obligation states what must hold over collected facts. This module defines what "what must
 * hold" can say. Decision D9 in `docs/product-direction/decisions.md` settled that this is a closed
 * grammar the project owns rather than an embedded general-purpose policy language, because three
 * `AGENTS.md` invariants are structural properties of a closed grammar and merely policed rules in a
 * general one:
 *
 * - a rule cannot read the filesystem or run a command, because no term can express it;
 * - a rule cannot raise its own evidence's authority, because no term produces authority;
 * - evaluation terminates, because there is no recursion and no unbounded loop.
 *
 * The grammar is deliberately small. Every term below exists because a rule this repository already
 * enforces by hand needed it; see the requirements list in `docs/product-direction/norm-language.md`.
 * Adding a term is a decision, not a convenience.
 */

import type { EvidenceAuthority } from "../base/types.js";
import { compareUnicodeCodeUnits } from "../../utils/canonical-json.js";

/** Guards recursion depth so a hand-written pack cannot make evaluation cost unbounded. */
export const OBLIGATION_EXPRESSION_MAX_DEPTH = 8;

/** Guards the width of a boolean combination for the same reason. */
export const OBLIGATION_EXPRESSION_MAX_OPERANDS = 32;

/**
 * Why a fact could not be read.
 *
 * These mirror the causes the collector attributes and the engine maps to proof gaps. An obligation
 * may branch on the cause, which is requirement 13: "missing" and "denied" are different situations
 * and a norm may legitimately treat them differently.
 */
export const EVIDENCE_FAILURE_CAUSES = [
  "missing",
  "unreadable",
  "denied",
  "oversized",
  "invalid",
  "stale",
  "unsupported"
] as const;

export type EvidenceFailureCause = (typeof EVIDENCE_FAILURE_CAUSES)[number];

/** Unknown compatibility error prefixes are invalid evidence, never an invented read cause. */
export function classifyEvidenceFailure(error: string): EvidenceFailureCause {
  const prefix = error.split(":", 1)[0]?.trim().toLowerCase();
  return (EVIDENCE_FAILURE_CAUSES as readonly string[]).includes(prefix ?? "")
    ? prefix as EvidenceFailureCause
    : "invalid";
}

/**
 * A task fact an applicability expression may read.
 *
 * Deliberately structural and deliberately not the goal text. The condition
 * `task.goal includes package.json scripts` was removed in Block 3 rather than translated: a rule
 * that switches on prose in the goal is matching how a task was phrased, not what it is, and it
 * compiled one software scenario into the evaluation core.
 */
export const TASK_FACTS = ["allowsMutation", "mode", "verificationCommandCount"] as const;

export type TaskFact = (typeof TASK_FACTS)[number];

/**
 * A value an expression can compute or compare against.
 *
 * Deliberately not a general expression tree: a term either names a fact the engine already holds or
 * is a literal written in the pack. There is no arithmetic, so there is no way to build an unbounded
 * computation out of values.
 */
export type ObligationValue =
  /** A literal written in the pack. */
  | { kind: "literal"; value: string | number | boolean }
  /** How many members a collected set has. Requirement 9: aggregate thresholds. */
  | { kind: "count"; evidenceId: string }
  /** The declared byte size of a collected fact. */
  | { kind: "byteSize"; evidenceId: string }
  /** The authority the collector established for a fact. Never settable, only readable. */
  | { kind: "authority"; evidenceId: string }
  /** A declared fact about the task. Readable only by applicability expressions. */
  | { kind: "task"; fact: TaskFact }
  /**
   * A quantity the workspace itself accepted in an earlier judgement, read from a committed baseline.
   *
   * This is what lets a pack state a bound the repository chose rather than one the pack author
   * guessed: "no worse than you accepted" instead of "no more than twenty". It is evidence-bound
   * like every other term — the pack names the evidence id, so a pack cannot read state the manifest
   * never declared, and the value is A0 on the same grounds as `count` and `byteSize`.
   *
   * `field` is a closed lookup, not a path expression: the documented fields are the aggregate facts
   * a baseline records. The baseline ceiling on `groupSizeUnder` supplies the per-module variant.
   */
  | { kind: "baseline"; evidenceId: string; field: BaselineField };

/** The quantities a baseline records. Closed: a pack names one of these, never a path. */
export const BASELINE_FIELDS = ["sourceFileCount", "moduleEdgeCount", "declaredFunctionCount"] as const;
export type BaselineField = (typeof BASELINE_FIELDS)[number];


export type ObligationEmptyDomainPolicy = "satisfied" | "unsatisfied";

export type ObligationOffendingMember = {
  id: string;
  missingReferences?: readonly string[];
  reason?: string;
};

export type ObligationRecordFilter = {
  field: string;
  equals?: string | number | boolean;
  notEquals?: string | number | boolean;
  contains?: string;
};

export type ObligationTargetRecordSet = {
  evidenceId: string;
  /** Where the records live in the target document. Absent means the document is itself an array. */
  recordsPath?: string;
  idField?: string;
  backReferenceField?: string;
};
export type ComparisonOperator = "==" | "!=" | "<" | "<=" | ">" | ">=";

/**
 * A predicate over collected facts.
 *
 * Each variant is a bounded operation over data the engine holds before evaluation begins. None can
 * fetch, and none can loop without a bound.
 */
export type ObligationExpression =
  /** Always true. The migration target for `requiredWhen: "always"`. */
  | { kind: "always" }

  /** The fact is present and non-empty. The behaviour `evidence_presence_only` has today. */
  | { kind: "present"; evidenceId: string }

  /**
   * The fact failed to read, optionally for one of a named set of causes.
   *
   * Omitting `causes` matches any failure. Naming them lets a norm say "missing is acceptable here,
   * denied is not" without needing a second obligation.
   */
  | { kind: "failed"; evidenceId: string; causes?: readonly EvidenceFailureCause[] }

  /** Compare two values. Requirement 2 (equality, thresholds) and requirement 9 (counts). */
  | { kind: "compare"; left: ObligationValue; operator: ComparisonOperator; right: ObligationValue }

  /**
   * Every member of a collected set matches a pattern. Requirement 3: collection quantifiers.
   *
   * The pattern is a bounded glob over the member's path, matching the evidence manifest's own glob
   * syntax rather than introducing a second one. A regular expression is deliberately excluded: a
   * hand-written pack could otherwise make matching cost superlinear in the member count.
   */
  | { kind: "every"; evidenceId: string; matches: string; caseInsensitive?: boolean }

  /** No member of a collected set matches a pattern. The negative form of `every`. */
  | { kind: "none"; evidenceId: string; matches: string; caseInsensitive?: boolean }

  /**
   * Every member of one set has a counterpart in another. Requirement 4: cross-evidence joins, and
   * requirement 11: "a durable mutation has a corresponding test".
   *
   * `transform` rewrites a member of `evidenceId` into the counterpart expected in `inEvidenceId`,
   * using the same bounded glob capture the manifest uses. It is a rename rule, not a computation.
   */
  | {
      kind: "everyHasCounterpart";
      evidenceId: string;
      inEvidenceId: string;
      transform: { from: string; to: string };
    }

  /**
   * No module matching `from` depends on a module matching `to`. Requirement 8, direct form.
   *
   * The evidence is a collected module graph: an edge list the collector produced by reading
   * declared imports. `direct` asserts over single edges; `reachable: true` follows paths of any
   * length within the traversal bound, which is what distinguishes a layering rule from a
   * substring search over file contents.
   *
   * Both ends are bounded globs over module paths, matching the manifest's syntax rather than
   * introducing a second one.
   */
  | {
      kind: "noDependency";
      evidenceId: string;
      from: string;
      to: string;
      excludeFrom?: readonly string[];
      excludeTo?: readonly string[];
      reachable?: boolean;
    }

  /**
   * The collected module graph contains no cycle. Requirement 8, cycle form.
   *
   * A cycle makes change cost non-local — the property `docs/product-direction/decisions.md` D1
   * names as the product claim — so the reason names the modules in the cycle rather than only
   * reporting that one exists.
   *
   * `acyclic` evaluates the value-edge subgraph (`D22`): every hop in a reported cycle is a runtime
   * value edge. Cycles broken by at least one `type-only` import satisfy runtime acyclicity, while
   * type-only edges remain in the collected graph for layering, completeness, and export checks.
   */
  | { kind: "acyclic"; evidenceId: string }

  /**
   * Every group of collected `key -> member` lines stays within a declared per-key size ceiling.
   * The delegation-class term: one module declaring more function-like names than the pack allows
   * is responsibility concentrating where delegation or a split belonged.
   *
   * `evidenceId` addresses a collected listing whose lines are `group -> member`; everything before
   * the last " -> " is the group key, everything after is the member. Groups with zero members do
   * not exist in such a listing, so `onEmpty` governs the empty-listing case and must be declared:
   * an empty listing makes this term vacuous unless the pack says otherwise.
   */
  | {
      kind: "groupSizeUnder";
      evidenceId: string;
      /**
       * The largest number of members any single group may declare.
       *
       * Either a positive integer written in the pack, or a reference to a committed baseline. The
       * literal form states one number for every repository; the baseline form states the count each
       * module path was accepted at, with the recorded seed for new paths. A universal literal is a claim the
       * pack author cannot support about somebody else's code, and one the repository can neither
       * reach nor be measured against.
       */
      ceiling: number | { kind: "baseline"; evidenceId: string };
      onEmpty: ObligationEmptyDomainPolicy;
    }

  /**
   * Every record in a collected record set has its declared evidence references present in the run.
   * Requirement 17: the record-evidence join.
   *
   * `evidenceId` addresses the collected record projection.
   * `referencesField` names the field on each record that contains the string or string[] of referenced evidence ids.
   * `idField` optionally names the identifier field on each record (defaults to "id").
   * `onEmpty` declares the verdict when the record set has 0 members: "satisfied" or "unsatisfied".
   */
  | {
      kind: "everyReferenceResolves";
      evidenceId: string;
      referencesField: string;
      /** Where the records live in the document. Absent means the document is itself an array. */
      recordsPath?: string;
      providedField?: string;
      idField?: string;
      /** Which field carries the record's status, when `allowedStatuses` constrains it. */
      statusField?: string;
      filter?: ObligationRecordFilter;
      disallowedReferences?: readonly string[];
      allowedStatuses?: readonly string[];
      targetRecordSet?: ObligationTargetRecordSet;
      /** Evidence that satisfies a record on its own, in place of its declared references. */
      alternateEvidence?: string;
      /** The record field that must be `true` before `alternateEvidence` may satisfy it. */
      alternateWhenField?: string;
      /** Evidence ids to name in the gap when a record is unsatisfied. */
      requestOnMissing?: readonly string[];
      /** Emit a claim binding per record. Requires records carrying the claim-map contract's fields. */
      emitClaimBindings?: boolean;
      onEmpty: ObligationEmptyDomainPolicy;
    }

  | { kind: "all"; operands: readonly ObligationExpression[] }
  | { kind: "any"; operands: readonly ObligationExpression[] }
  | { kind: "not"; operand: ObligationExpression };

export type ObligationExpressionKind = ObligationExpression["kind"];

function fail(message: string): never {
  throw Object.assign(new Error(message), { code: "invalid_obligation_expression" });
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    fail(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function requireAllowedKeys(value: Record<string, unknown>, label: string, allowed: readonly string[]): void {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) fail(`${label} has unknown field: ${key}`);
  }
}

function requireEvidenceId(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) fail(`${label} must be a non-empty evidence id`);
  return value;
}

function requireNonEmptyString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) fail(`${label} must be a non-empty string`);
  return value;
}

function requirePattern(value: unknown, label: string): string {
  const pattern = requireEvidenceId(value, label);
  // Anchoring is implicit and `**` is the only multi-segment wildcard, matching the manifest's glob
  // syntax. Rejecting regular-expression metacharacters keeps a pack from smuggling one in.
  if (/[()[\]{}+^$|\\]/.test(pattern)) {
    fail(`${label} must be a bounded glob, not a regular expression: ${pattern}`);
  }
  return pattern;
}

function validateValue(raw: unknown, label: string): ObligationValue {
  const value = requireRecord(raw, label);
  switch (value.kind) {
    case "literal": {
      requireAllowedKeys(value, label, ["kind", "value"]);
      const literal = value.value;
      if (typeof literal !== "string" && typeof literal !== "number" && typeof literal !== "boolean") {
        fail(`${label}.value must be a string, number, or boolean`);
      }
      if (typeof literal === "number" && !Number.isFinite(literal)) {
        fail(`${label}.value must be a finite number`);
      }
      return { kind: "literal", value: literal };
    }
    case "count":
    case "byteSize":
    case "authority": {
      requireAllowedKeys(value, label, ["kind", "evidenceId"]);
      return {
        kind: value.kind,
        evidenceId: requireEvidenceId(value.evidenceId, `${label}.evidenceId`)
      } as ObligationValue;
    }
    case "baseline": {
      requireAllowedKeys(value, label, ["kind", "evidenceId", "field"]);
      if (!BASELINE_FIELDS.includes(value.field as BaselineField)) {
        fail(`${label}.field must be one of ${BASELINE_FIELDS.join(", ")}`);
      }
      return {
        kind: "baseline",
        evidenceId: requireEvidenceId(value.evidenceId, `${label}.evidenceId`),
        field: value.field as BaselineField
      };
    }
    case "task": {
      requireAllowedKeys(value, label, ["kind", "fact"]);
      if (!TASK_FACTS.includes(value.fact as TaskFact)) {
        fail(`${label}.fact must be one of ${TASK_FACTS.join(", ")}`);
      }
      return { kind: "task", fact: value.fact as TaskFact };
    }
    default:
      return fail(
        `${label}.kind must be literal, count, byteSize, authority, baseline, or task`
      );
  }
}

const COMPARISON_OPERATORS: readonly ComparisonOperator[] = ["==", "!=", "<", "<=", ">", ">="];

function validateOperands(
  raw: unknown,
  label: string,
  depth: number
): readonly ObligationExpression[] {
  if (!Array.isArray(raw)) fail(`${label}.operands must be an array`);
  if (raw.length === 0) fail(`${label}.operands must not be empty`);
  if (raw.length > OBLIGATION_EXPRESSION_MAX_OPERANDS) {
    fail(`${label}.operands must not exceed ${OBLIGATION_EXPRESSION_MAX_OPERANDS} entries`);
  }
  return Object.freeze(
    raw.map((operand, index) => validateObligationExpressionAt(operand, `${label}.operands[${index}]`, depth + 1))
  );
}

function validateObligationExpressionAt(
  raw: unknown,
  label: string,
  depth: number
): ObligationExpression {
  if (depth > OBLIGATION_EXPRESSION_MAX_DEPTH) {
    fail(`${label} exceeds the maximum expression depth of ${OBLIGATION_EXPRESSION_MAX_DEPTH}`);
  }
  const expression = requireRecord(raw, label);

  switch (expression.kind) {
    case "always":
      requireAllowedKeys(expression, label, ["kind"]);
      return { kind: "always" };

    case "present":
      requireAllowedKeys(expression, label, ["kind", "evidenceId"]);
      return { kind: "present", evidenceId: requireEvidenceId(expression.evidenceId, `${label}.evidenceId`) };

    case "failed": {
      requireAllowedKeys(expression, label, ["kind", "evidenceId", "causes"]);
      const evidenceId = requireEvidenceId(expression.evidenceId, `${label}.evidenceId`);
      if (expression.causes === undefined) return { kind: "failed", evidenceId };
      if (!Array.isArray(expression.causes) || expression.causes.length === 0) {
        fail(`${label}.causes must be a non-empty array when present`);
      }
      const causes = expression.causes.map((cause, index) => {
        if (!EVIDENCE_FAILURE_CAUSES.includes(cause as EvidenceFailureCause)) {
          fail(`${label}.causes[${index}] must be one of ${EVIDENCE_FAILURE_CAUSES.join(", ")}`);
        }
        return cause as EvidenceFailureCause;
      });
      return { kind: "failed", evidenceId, causes: Object.freeze(causes) };
    }

    case "compare": {
      requireAllowedKeys(expression, label, ["kind", "left", "operator", "right"]);
      if (!COMPARISON_OPERATORS.includes(expression.operator as ComparisonOperator)) {
        fail(`${label}.operator must be one of ${COMPARISON_OPERATORS.join(", ")}`);
      }
      return {
        kind: "compare",
        left: validateValue(expression.left, `${label}.left`),
        operator: expression.operator as ComparisonOperator,
        right: validateValue(expression.right, `${label}.right`)
      };
    }

    case "every":
    case "none": {
      requireAllowedKeys(expression, label, ["kind", "evidenceId", "matches", "caseInsensitive"]);
      if (expression.caseInsensitive !== undefined && typeof expression.caseInsensitive !== "boolean") {
        fail(`${label}.caseInsensitive must be a boolean`);
      }
      return {
        kind: expression.kind,
        evidenceId: requireEvidenceId(expression.evidenceId, `${label}.evidenceId`),
        matches: requirePattern(expression.matches, `${label}.matches`),
        ...(expression.caseInsensitive === undefined ? {} : { caseInsensitive: expression.caseInsensitive })
      } as ObligationExpression;
    }

    case "everyHasCounterpart": {
      requireAllowedKeys(expression, label, ["kind", "evidenceId", "inEvidenceId", "transform"]);
      const transform = requireRecord(expression.transform, `${label}.transform`);
      requireAllowedKeys(transform, `${label}.transform`, ["from", "to"]);
      return {
        kind: "everyHasCounterpart",
        evidenceId: requireEvidenceId(expression.evidenceId, `${label}.evidenceId`),
        inEvidenceId: requireEvidenceId(expression.inEvidenceId, `${label}.inEvidenceId`),
        transform: {
          from: requirePattern(transform.from, `${label}.transform.from`),
          to: requirePattern(transform.to, `${label}.transform.to`)
        }
      };
    }
    case "acyclic":
      requireAllowedKeys(expression, label, ["kind", "evidenceId"]);
      return { kind: "acyclic", evidenceId: requireEvidenceId(expression.evidenceId, `${label}.evidenceId`) };

    case "groupSizeUnder": {
      requireAllowedKeys(expression, label, ["kind", "evidenceId", "ceiling", "onEmpty"]);
      const ceiling = expression.ceiling;
      let validatedCeiling: number | { kind: "baseline"; evidenceId: string };
      if (typeof ceiling === "number") {
        if (!Number.isInteger(ceiling) || ceiling <= 0) {
          fail(`${label}.ceiling must be a positive integer`);
        }
        validatedCeiling = ceiling;
      } else {
        const reference = requireRecord(ceiling, `${label}.ceiling`);
        requireAllowedKeys(reference, `${label}.ceiling`, ["kind", "evidenceId"]);
        if (reference.kind !== "baseline") {
          fail(`${label}.ceiling must be a positive integer or { kind: "baseline", evidenceId }`);
        }
        validatedCeiling = {
          kind: "baseline",
          evidenceId: requireEvidenceId(reference.evidenceId, `${label}.ceiling.evidenceId`)
        };
      }
      if (expression.onEmpty !== "satisfied" && expression.onEmpty !== "unsatisfied") {
        fail(`${label}.onEmpty must be explicitly declared as "satisfied" or "unsatisfied"`);
      }
      return {
        kind: "groupSizeUnder",
        evidenceId: requireEvidenceId(expression.evidenceId, `${label}.evidenceId`),
        ceiling: validatedCeiling,
        onEmpty: expression.onEmpty
      };
    }
    case "noDependency": {
      requireAllowedKeys(expression, label, ["kind", "evidenceId", "from", "to", "excludeFrom", "excludeTo", "reachable"]);
      if (expression.reachable !== undefined && typeof expression.reachable !== "boolean") {
        fail(`${label}.reachable must be a boolean when present`);
      }
      const parseExcludes = (raw: unknown, field: string): readonly string[] | undefined => {
        if (raw === undefined) return undefined;
        if (!Array.isArray(raw) || raw.length === 0 || raw.length > OBLIGATION_EXPRESSION_MAX_OPERANDS) {
          fail(`${label}.${field} must be a non-empty bounded array`);
        }
        return Object.freeze(raw.map((item, index) => requirePattern(item, `${label}.${field}[${index}]`)));
      };
      const excludeFrom = parseExcludes(expression.excludeFrom, "excludeFrom");
      const excludeTo = parseExcludes(expression.excludeTo, "excludeTo");
      return {
        kind: "noDependency",
        evidenceId: requireEvidenceId(expression.evidenceId, `${label}.evidenceId`),
        from: requirePattern(expression.from, `${label}.from`),
        to: requirePattern(expression.to, `${label}.to`),
        ...(excludeFrom !== undefined ? { excludeFrom } : {}),
        ...(excludeTo !== undefined ? { excludeTo } : {}),
        ...(expression.reachable === true ? { reachable: true } : {})
      };
    }

    case "everyReferenceResolves": {
      requireAllowedKeys(expression, label, [
        "kind",
        "evidenceId",
        "referencesField",
        "recordsPath",
        "providedField",
        "idField",
        "statusField",
        "filter",
        "disallowedReferences",
        "allowedStatuses",
        "targetRecordSet",
        "alternateEvidence",
        "alternateWhenField",
        "requestOnMissing",
        "emitClaimBindings",
        "onEmpty"
      ]);
      const evidenceId = requireEvidenceId(expression.evidenceId, `${label}.evidenceId`);
      const referencesField = requireNonEmptyString(expression.referencesField, `${label}.referencesField`);
      const providedField = expression.providedField !== undefined
        ? requireNonEmptyString(expression.providedField, `${label}.providedField`)
        : undefined;
      const idField = expression.idField !== undefined
        ? requireNonEmptyString(expression.idField, `${label}.idField`)
        : undefined;
      const recordsPath = expression.recordsPath !== undefined
        ? requireNonEmptyString(expression.recordsPath, `${label}.recordsPath`)
        : undefined;
      const statusField = expression.statusField !== undefined
        ? requireNonEmptyString(expression.statusField, `${label}.statusField`)
        : undefined;
      let filter: ObligationRecordFilter | undefined;
      if (expression.filter !== undefined) {
        const rawFilter = requireRecord(expression.filter, `${label}.filter`);
        requireAllowedKeys(rawFilter, `${label}.filter`, ["field", "equals", "notEquals", "contains"]);
        const field = requireNonEmptyString(rawFilter.field, `${label}.filter.field`);
        filter = {
          field,
          ...(rawFilter.equals !== undefined ? { equals: rawFilter.equals as string | number | boolean } : {}),
          ...(rawFilter.notEquals !== undefined ? { notEquals: rawFilter.notEquals as string | number | boolean } : {}),
          ...(rawFilter.contains !== undefined ? { contains: requireNonEmptyString(rawFilter.contains, `${label}.filter.contains`) } : {})
        };
      }
      let disallowedReferences: readonly string[] | undefined;
      if (expression.disallowedReferences !== undefined) {
        if (!Array.isArray(expression.disallowedReferences)) {
          fail(`${label}.disallowedReferences must be an array`);
        }
        disallowedReferences = Object.freeze(
          expression.disallowedReferences.map((r, i) => requireNonEmptyString(r, `${label}.disallowedReferences[${i}]`))
        );
      }
      let allowedStatuses: readonly string[] | undefined;
      if (expression.allowedStatuses !== undefined) {
        if (!Array.isArray(expression.allowedStatuses)) {
          fail(`${label}.allowedStatuses must be an array`);
        }
        allowedStatuses = Object.freeze(
          expression.allowedStatuses.map((s, i) => requireNonEmptyString(s, `${label}.allowedStatuses[${i}]`))
        );
      }
      let targetRecordSet: ObligationTargetRecordSet | undefined;
      if (expression.targetRecordSet !== undefined) {
        const rawTarget = requireRecord(expression.targetRecordSet, `${label}.targetRecordSet`);
        requireAllowedKeys(rawTarget, `${label}.targetRecordSet`, [
          "evidenceId",
          "recordsPath",
          "idField",
          "backReferenceField"
        ]);
        targetRecordSet = {
          evidenceId: requireEvidenceId(rawTarget.evidenceId, `${label}.targetRecordSet.evidenceId`),
          ...(rawTarget.recordsPath !== undefined
            ? { recordsPath: requireNonEmptyString(rawTarget.recordsPath, `${label}.targetRecordSet.recordsPath`) }
            : {}),
          ...(rawTarget.idField !== undefined ? { idField: requireNonEmptyString(rawTarget.idField, `${label}.targetRecordSet.idField`) } : {}),
          ...(rawTarget.backReferenceField !== undefined ? { backReferenceField: requireNonEmptyString(rawTarget.backReferenceField, `${label}.targetRecordSet.backReferenceField`) } : {})
        };
      }
      const alternateEvidence = expression.alternateEvidence !== undefined
        ? requireEvidenceId(expression.alternateEvidence, `${label}.alternateEvidence`)
        : undefined;
      const alternateWhenField = expression.alternateWhenField !== undefined
        ? requireNonEmptyString(expression.alternateWhenField, `${label}.alternateWhenField`)
        : undefined;
      if (alternateWhenField !== undefined && alternateEvidence === undefined) {
        fail(`${label}.alternateWhenField has no meaning without alternateEvidence`);
      }
      let requestOnMissing: readonly string[] | undefined;
      if (expression.requestOnMissing !== undefined) {
        if (!Array.isArray(expression.requestOnMissing)) {
          fail(`${label}.requestOnMissing must be an array`);
        }
        requestOnMissing = Object.freeze(
          expression.requestOnMissing.map((r, i) => requireEvidenceId(r, `${label}.requestOnMissing[${i}]`))
        );
      }
      if (expression.emitClaimBindings !== undefined && typeof expression.emitClaimBindings !== "boolean") {
        fail(`${label}.emitClaimBindings must be a boolean`);
      }
      if (allowedStatuses !== undefined && statusField === undefined) {
        fail(`${label}.allowedStatuses requires statusField, so the engine does not guess which field carries status`);
      }

      if (expression.onEmpty !== "satisfied" && expression.onEmpty !== "unsatisfied") {
        fail(`${label}.onEmpty must be explicitly declared as "satisfied" or "unsatisfied"`);
      }
      return {
        kind: "everyReferenceResolves",
        evidenceId,
        referencesField,
        ...(recordsPath !== undefined ? { recordsPath } : {}),
        ...(providedField !== undefined ? { providedField } : {}),
        ...(idField !== undefined ? { idField } : {}),
        ...(statusField !== undefined ? { statusField } : {}),
        ...(filter !== undefined ? { filter } : {}),
        ...(disallowedReferences !== undefined ? { disallowedReferences } : {}),
        ...(allowedStatuses !== undefined ? { allowedStatuses } : {}),
        ...(targetRecordSet !== undefined ? { targetRecordSet } : {}),
        ...(alternateEvidence !== undefined ? { alternateEvidence } : {}),
        ...(alternateWhenField !== undefined ? { alternateWhenField } : {}),
        ...(requestOnMissing !== undefined ? { requestOnMissing } : {}),
        ...(expression.emitClaimBindings === true ? { emitClaimBindings: true } : {}),
        onEmpty: expression.onEmpty
      };
    }

    case "all":
    case "any": {
      requireAllowedKeys(expression, label, ["kind", "operands"]);
      return {
        kind: expression.kind,
        operands: validateOperands(expression.operands, label, depth)
      } as ObligationExpression;
    }

    case "not": {
      requireAllowedKeys(expression, label, ["kind", "operand"]);
      const operand = validateObligationExpressionAt(expression.operand, `${label}.operand`, depth + 1);
      if (operand.kind === "everyReferenceResolves") {
        fail(`${label}: 'not' over 'everyReferenceResolves' is not permitted; assert the expected condition directly`);
      }
      return {
        kind: "not",
        operand
      };
    }

    default:
      return fail(`${label}.kind is not a supported expression: ${String(expression.kind)}`);
  }
}

export function validateObligationExpression(raw: unknown, label = "expression"): ObligationExpression {
  const expression = validateObligationExpressionAt(raw, label, 0);
  if (obligationExpressionTaskFacts(expression).length > 0) {
    fail(`${label} may not read a task fact: an obligation asserts over evidence, not over the task`);
  }
  return expression;
}

/**
 * Validate an expression that decides whether an obligation applies to a task.
 *
 * The restriction is the point: an applicability expression may read task facts and may not read
 * evidence. Applicability is settled at compile time, before any fact is collected, so an
 * evidence-reading condition would let a run switch a rule *off* by failing to produce the very
 * evidence the rule asserts over — a missing fact would silently narrow the norm instead of failing
 * it. Enforcing that here makes it a property of what can be written rather than a caller's
 * discipline.
 */
export function validateApplicabilityExpression(raw: unknown, label = "requiredWhen"): ObligationExpression {
  const expression = validateObligationExpressionAt(raw, label, 0);
  const evidenceIds = obligationExpressionEvidenceIds(expression);
  if (evidenceIds.length > 0) {
    fail(`${label} may not read evidence, but reads: ${evidenceIds.join(", ")}`);
  }
  return expression;
}

/**
 * Every evidence id an expression reads.
 *
 * The compiler uses this to derive an obligation's required evidence from its expression, so a pack
 * cannot declare one set of evidence and assert over another.
 */
export function obligationExpressionEvidenceIds(expression: ObligationExpression): readonly string[] {
  const ids = new Set<string>();

  const walkValue = (value: ObligationValue): void => {
    if (value.kind !== "literal" && value.kind !== "task") ids.add(value.evidenceId);
  };

  const walk = (node: ObligationExpression): void => {
    switch (node.kind) {
      case "always":
        return;
      case "present":
      case "failed":
      case "every":
      case "none":
      case "noDependency":
      case "acyclic":
      case "groupSizeUnder":
        ids.add(node.evidenceId);
        return;
      case "everyReferenceResolves":
        ids.add(node.evidenceId);
        if (node.targetRecordSet) ids.add(node.targetRecordSet.evidenceId);
        if (node.alternateEvidence) ids.add(node.alternateEvidence);
        return;
      case "everyHasCounterpart":
        ids.add(node.evidenceId);
        ids.add(node.inEvidenceId);
        return;
      case "compare":
        walkValue(node.left);
        walkValue(node.right);
        return;
      case "all":
      case "any":
        for (const operand of node.operands) walk(operand);
        return;
      case "not":
        walk(node.operand);
    }
  };

  walk(expression);
  return Object.freeze([...ids].sort(compareUnicodeCodeUnits));
}

/**
 * Every task fact an expression reads.
 *
 * The mirror of `obligationExpressionEvidenceIds`, and used the same way: to keep the two positions
 * an expression can occupy from borrowing each other's inputs.
 */
export function obligationExpressionTaskFacts(expression: ObligationExpression): readonly TaskFact[] {
  const facts = new Set<TaskFact>();

  const walkValue = (value: ObligationValue): void => {
    if (value.kind === "task") facts.add(value.fact);
  };

  const walk = (node: ObligationExpression): void => {
    if (node.kind === "compare") {
      walkValue(node.left);
      walkValue(node.right);
      return;
    }
    if (node.kind === "all" || node.kind === "any") {
      for (const operand of node.operands) walk(operand);
      return;
    }
    if (node.kind === "not") walk(node.operand);
  };

  walk(expression);
  return Object.freeze([...facts].sort(compareUnicodeCodeUnits));
}

/**
 * The authority an expression asserts over, per evidence id.
 *
 * Only `authority` terms constrain it, and only by comparison. There is no term that *sets*
 * authority: `AGENTS.md` places that with the collector so the party being judged cannot raise the
 * trust level of its own evidence.
 */
export function obligationExpressionRequiresAuthority(
  expression: ObligationExpression
): readonly { evidenceId: string; authority: EvidenceAuthority }[] {
  const required: { evidenceId: string; authority: EvidenceAuthority }[] = [];

  const walk = (node: ObligationExpression): void => {
    if (node.kind === "compare") {
      const authorityTerm = node.left.kind === "authority" ? node.left : node.right.kind === "authority" ? node.right : null;
      const literalTerm = node.left.kind === "literal" ? node.left : node.right.kind === "literal" ? node.right : null;
      if (authorityTerm && literalTerm && typeof literalTerm.value === "string") {
        required.push({
          evidenceId: authorityTerm.evidenceId,
          authority: literalTerm.value as EvidenceAuthority
        });
      }
      return;
    }
    if (node.kind === "all" || node.kind === "any") {
      for (const operand of node.operands) walk(operand);
      return;
    }
    if (node.kind === "not") walk(node.operand);
  };

  walk(expression);
  return Object.freeze(required);
}
