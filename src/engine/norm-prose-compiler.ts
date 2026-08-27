import type { NormProfile, NormObligationTemplate } from "../manifest/norm-profile.js";
import type {
  ObligationExpression,
  ObligationValue,
  ComparisonOperator
} from "../contracts/proof/obligation-expression.js";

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
      return `Nothing in ${expr.from} may import anything in ${expr.to}${trans}.`;
    }

    case "acyclic":
      return "No dependency cycles. No module may import, directly or transitively, a module that imports it.";

    case "groupSizeUnder": {
      if (typeof expr.ceiling !== "number" || !Number.isFinite(expr.ceiling) || expr.ceiling <= 0) {
        return fail(obligationId, `groupSizeUnder ceiling must be a positive finite integer, got: ${expr.ceiling}`);
      }
      return `Responsibility ceiling. No single module may declare more than ${expr.ceiling}\n   function-like names — counting named functions, functions or arrows bound to a name, and methods.\n   Split a module that would exceed it rather than letting one module accumulate behaviour.`;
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
