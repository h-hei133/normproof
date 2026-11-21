import type { NormProfile, NormObligationTemplate } from "../manifest/norm-profile.js";
import type {
  BaselineField,
  ObligationExpression,
  ObligationValue,
  ComparisonOperator
} from "../contracts/proof/obligation-expression.js";

/**
 * How each baseline field reads as an instruction.
 *
 * A label per field rather than the field's identifier, because the sentence is delivered to an agent:
 * `declaredFunctionCount` names a JSON key, while "largest declared-name count any single module has"
 * names what the reader has to check. The map is closed and total over the field union, so a field
 * added without a label fails to compile rather than rendering an identifier into a prompt.
 */
const BASELINE_FIELD_LABEL: Record<BaselineField, string> = {
  sourceFileCount: "source file count",
  moduleEdgeCount: "module import count",
  declaredFunctionCount: "largest declared-name count any single module has"
};

/**
 * Compiles a NormProfile into deterministic, human/agent-readable markdown prose.
 *
 * This compiler is the single source of truth for converting declarative norm packs and obligations
 * into prompt instructions (such as for arm B in experimental comparisons or for CLAUDE.md / AGENTS.md).
 *
 * Fail-closed contract:
 * An unknown expression kind, unknown severity, or unsupported threshold must throw an Error naming
 * the obligation, rather than silently omitting or guessing clauses.
 */

export class NormProseCompilerError extends Error {
  readonly obligationId: string;

  constructor(obligationId: string, message: string) {
    super(`[NormProseCompiler] Obligation '${obligationId}': ${message}`);
    this.name = "NormProseCompilerError";
    this.obligationId = obligationId;
  }
}

function fail(obligationId: string, message: string): never {
  throw new NormProseCompilerError(obligationId, message);
}

function renderValue(obligationId: string, value: ObligationValue): string {
  switch (value.kind) {
    case "literal": {
      if (typeof value.value === "number" && !Number.isFinite(value.value)) {
        return fail(obligationId, `unsupported non-finite literal number threshold: ${value.value}`);
      }
      return String(value.value);
    }
    case "count":
      return `count of ${value.evidenceId}`;
    case "byteSize":
      return `byte size of ${value.evidenceId}`;
    case "authority":
      return `authority level of ${value.evidenceId}`;
    case "baseline":
      // Named as the workspace's own accepted state rather than as evidence, because that is what the
      // agent has to act on: the number is not in the pack, so "raise the pack's ceiling" is not a
      // reply this instruction permits.
      return `the ${BASELINE_FIELD_LABEL[value.field]} this workspace accepted in ${value.evidenceId}`;
    case "task":
      return `task fact '${value.fact}'`;
    default: {
      const raw = value as unknown;
      const rawKind = raw && typeof raw === "object" && "kind" in raw ? (raw as Record<string, unknown>).kind : undefined;
      return fail(obligationId, `unsupported value kind '${String(rawKind)}'`);
    }
  }
}

function renderComparison(obligationId: string, op: ComparisonOperator): string {
  switch (op) {
    case "==":
      return "must equal";
    case "!=":
      return "must not equal";
    case "<":
      return "must be strictly less than";
    case "<=":
      return "must not exceed";
    case ">":
      return "must be strictly greater than";
    case ">=":
      return "must be at least";
    default:
      return fail(obligationId, `unsupported comparison operator '${op}'`);
  }
}

function renderKnownClosure(obligationId: string, closureId: string, title: string): string {
  switch (closureId) {
    case "evidence_presence_only":
      return `${title}.`;
    case "final_answer_exists":
      return "A final answer must be produced.";
    case "verification_passed":
    case "verification_passed_if_required":
      return "All required verification commands must pass without errors.";
    case "mutation_policy_respected":
      return "Workspace mutation policy must be strictly respected.";
    case "changed_files_accounted":
      return "All changed files must be accounted for in change records.";
    case "verification_command_captured":
      return "Verification commands must be captured in verification evidence.";
    case "final_answer_mentions_verification":
    case "final_answer_mentions_verification_if_required":
      return "The final answer must mention verification results when verification is required.";
    case "no_new_file_mutation_when_mutation_forbidden":
      return "No new files may be created when workspace mutation is forbidden.";
    case "controlled_mutation_evidence_present":
    case "controlled_mutation_evidence_present_when_mutation_allowed":
      return "Controlled mutation evidence must be present when mutation is allowed.";
    case "manifest_verification_executed":
    case "manifest_verification_executed_when_manifest_declares_commands":
      return "Manifest-declared verification commands must be executed.";
    default:
      return fail(obligationId, `unknown closureId '${closureId}'`);
  }
}

function renderExpression(obligationId: string, expr: ObligationExpression): string {
  if (!expr || typeof expr !== "object" || !("kind" in expr)) {
    return fail(obligationId, "malformed or missing expression object");
  }

  switch (expr.kind) {
    case "always":
      return "This rule always applies unconditionally.";

    case "present":
      return `Evidence '${expr.evidenceId}' must be present and non-empty.`;

    case "failed": {
      if (expr.causes && expr.causes.length > 0) {
        return `Evidence '${expr.evidenceId}' must fail to read due to one of: ${expr.causes.join(", ")}.`;
      }
      return `Evidence '${expr.evidenceId}' must fail to read.`;
    }

    case "compare": {
      const leftStr = renderValue(obligationId, expr.left);
      const rightStr = renderValue(obligationId, expr.right);
      const opStr = renderComparison(obligationId, expr.operator);
      return `The ${leftStr} ${opStr} ${rightStr}.`;
    }

    case "every":
      return `Every file in ${expr.evidenceId} must match the pattern '${expr.matches}'.`;

    case "none":
      if (expr.evidenceId === "source_module_graph" && expr.matches === "unresolved: */**") {
        return "Every module import resolves within the declared source graph.";
      }
      return `No file in ${expr.evidenceId} may match the pattern '${expr.matches}'.`;

    case "everyHasCounterpart":
      return `Every member in ${expr.evidenceId} matching '${expr.transform.from}' must have a counterpart in ${expr.inEvidenceId} matching '${expr.transform.to}'.`;

    case "noDependency": {
      const trans = expr.reachable ? ", directly or transitively" : "";
      const exFrom = expr.excludeFrom?.length ? ` (excluding ${expr.excludeFrom.join(", ")})` : "";
      const exTo = expr.excludeTo?.length ? ` (excluding ${expr.excludeTo.join(", ")})` : "";
      return `Nothing in ${expr.from}${exFrom} may import anything in ${expr.to}${exTo}${trans}.`;
    }

    case "acyclic":
      return "No dependency cycles in the runtime value graph. Type-only edges are excluded from cycle checks.";

    case "groupSizeUnder": {
      if (typeof expr.ceiling === "number") {
        if (!Number.isFinite(expr.ceiling) || expr.ceiling <= 0) {
          return fail(obligationId, `groupSizeUnder ceiling must be a positive finite integer, got: ${expr.ceiling}`);
        }
        return `Responsibility ceiling. No single module may declare more than ${expr.ceiling}\n   function-like names — counting named functions, functions or arrows bound to a name, and methods.\n   Split a module that would exceed it rather than letting one module accumulate behaviour.`;
      }
      if (expr.ceiling === null || typeof expr.ceiling !== "object" || expr.ceiling.kind !== "baseline") {
        return fail(obligationId, `groupSizeUnder ceiling must be a positive integer or a baseline reference`);
      }
      // Stated as "do not grow past what you accepted" rather than as a number, because there is no
      // number here to state: the bound lives in the workspace's own baseline. The instruction names
      // the deliberate act that changes it, so an agent asked to exceed it has an honest reply
      // available instead of inventing one.
      return `Responsibility ceiling, set by this workspace. No single module may declare more\n   function-like names — counting named functions, functions or arrows bound to a name, and methods\n   — than the count accepted for that module path. New paths use the explicit seed in the baseline. Do not let a module grow past the\n   accepted size: split it into narrower responsibilities instead. The accepted size is recorded in\n   the workspace's baseline file; changing it is a deliberate, reviewed act, not a side effect of\n   adding code.`;
    }

    case "everyReferenceResolves": {
      const target = expr.targetRecordSet ? ` in '${expr.targetRecordSet.evidenceId}'` : "";
      return `Every record in '${expr.evidenceId}' must resolve all references declared in '${expr.referencesField}'${target}.`;
    }

    case "all": {
      if (!Array.isArray(expr.operands) || expr.operands.length === 0) {
        return fail(obligationId, "'all' expression must have at least one operand");
      }
      const allNonePatterns = expr.operands.every((op) => op && typeof op === "object" && "kind" in op && op.kind === "none");
      if (allNonePatterns && expr.operands.length > 1) {
        return "Filenames. No filename may carry a version or phase label such as -v2, -new, -old, -temp or -final.";
      }
      const renderedOperands = expr.operands.map((op) => renderExpression(obligationId, op));
      return `All of the following must hold:\n  - ${renderedOperands.join("\n  - ")}`;
    }

    case "any": {
      if (!Array.isArray(expr.operands) || expr.operands.length === 0) {
        return fail(obligationId, "'any' expression must have at least one operand");
      }
      const renderedOperands = expr.operands.map((op) => renderExpression(obligationId, op));
      return `At least one of the following must hold:\n  - ${renderedOperands.join("\n  - ")}`;
    }

    case "not": {
      if (!expr.operand) {
        return fail(obligationId, "'not' expression must have an operand");
      }
      return `The following condition must NOT hold: ${renderExpression(obligationId, expr.operand)}`;
    }

    default: {
      const raw = expr as unknown;
      const rawKind = raw && typeof raw === "object" && "kind" in raw ? (raw as Record<string, unknown>).kind : undefined;
      return fail(obligationId, `unsupported expression kind '${String(rawKind)}'`);
    }
  }
}

/**
 * Compiles a single obligation template to a prose statement.
 */
export function renderObligationTemplateToProse(template: NormObligationTemplate): string {
  if (!template || typeof template !== "object") {
    throw new Error("[NormProseCompiler] Invalid obligation template object");
  }

  const id = template.id || "unnamed_obligation";

  if (template.severity !== "blocking" && template.severity !== "advisory") {
    fail(id, `unknown severity '${template.severity}'`);
  }

  if (template.expression && template.closureId) {
    fail(id, "obligation template must not carry both expression and closureId");
  }

  let body: string;
  if (template.expression) {
    body = renderExpression(id, template.expression);
  } else if (template.closureId) {
    body = renderKnownClosure(id, template.closureId, template.title);
  } else {
    fail(id, "obligation template must declare either expression or closureId");
  }

  return body;
}

/**
 * Compiles an entire NormProfile into a formatted markdown prose instruction block.
 */
export function renderNormProfileToProse(
  profile: NormProfile,
  options?: {
    header?: string;
  }
): string {
  if (!profile || !Array.isArray(profile.obligationTemplates)) {
    throw new Error("[NormProseCompiler] Invalid profile object: missing obligationTemplates array");
  }

  const header = options?.header ?? "Follow these architectural rules:";
  const lines: string[] = ["", "", header];

  profile.obligationTemplates.forEach((template, index) => {
    const num = index + 1;
    const body = renderObligationTemplateToProse(template);

    // If body already has formatted multiline indentation, format lines properly
    if (body.includes("\n")) {
      const [firstLine, ...rest] = body.split("\n");
      lines.push(`${num}. ${firstLine}`);
      for (const r of rest) {
        lines.push(r.startsWith("   ") ? r : `   ${r}`);
      }
    } else {
      lines.push(`${num}. ${body}`);
    }
  });

  return lines.join("\n");
}
