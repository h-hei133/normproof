import type { NormProfile, NormObligationTemplate } from "../manifest/norm-profile.js";
import { WORKSPACE_CONFIG_PATHS } from "../contracts/base/workspace-config.js";
import type { WriteRule, WriteRuleSet } from "../contracts/hooks/write-rule-contracts.js";
import type { Baseline } from "../contracts/proof/baseline.js";
import type { EvidenceManifest, EvidenceSource } from "../contracts/sidecar/evidence-manifest-contracts.js";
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

function renderValue(obligationId: string, value: ObligationValue, evidence?: ProseEvidence): string {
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
    case "baseline": {
      // Named as the workspace's own accepted state rather than as evidence, because that is what the
      // agent has to act on: the number is not in the pack, so "raise the pack's ceiling" is not a
      // reply this instruction permits.
      const count = evidence?.baselines?.[value.evidenceId]?.values[value.field];
      const source = evidence?.sources.get(value.evidenceId);
      if (count !== undefined) {
        return `${count} (accepted ${BASELINE_FIELD_LABEL[value.field]} in ${source?.kind === "baseline" ? source.path : value.evidenceId})`;
      }
      return `the ${BASELINE_FIELD_LABEL[value.field]} this workspace accepted in ${value.evidenceId}`;
    }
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

type ProseEvidence = {
  sources: ReadonlyMap<string, EvidenceSource>;
  baselines?: Readonly<Record<string, Baseline>>;
};

function renderExpression(obligationId: string, expr: ObligationExpression, evidence?: ProseEvidence): string {
  if (!expr || typeof expr !== "object" || !("kind" in expr)) {
    return fail(obligationId, "malformed or missing expression object");
  }

  switch (expr.kind) {
    case "always":
      return "This rule always applies unconditionally.";

    case "present":
      return evidence ? `Evidence '${expr.evidenceId}' must be present without a read error.`
        : `Evidence '${expr.evidenceId}' must be present and non-empty.`;

    case "failed": {
      if (expr.causes && expr.causes.length > 0) {
        return `Evidence '${expr.evidenceId}' must fail to read due to one of: ${expr.causes.join(", ")}.`;
      }
      return `Evidence '${expr.evidenceId}' must fail to read.`;
    }

    case "compare": {
      const leftStr = renderValue(obligationId, expr.left, evidence);
      const rightStr = renderValue(obligationId, expr.right, evidence);
      const opStr = renderComparison(obligationId, expr.operator);
      return `The ${leftStr} ${opStr} ${rightStr}.`;
    }

    case "every":
      return `Every file in ${expr.evidenceId} must match the pattern '${expr.matches}'${expr.caseInsensitive ? " ignoring case" : ""}.`;

    case "none":
      if (!expr.caseInsensitive && expr.matches === "unresolved: */**" && (evidence
        ? evidence.sources.get(expr.evidenceId)?.kind === "module-graph" : expr.evidenceId === "source_module_graph")) {
        return "Every module import resolves within the declared source graph.";
      }
      return `No file in ${expr.evidenceId} may match the pattern '${expr.matches}'${expr.caseInsensitive ? " ignoring case" : ""}.`;

    case "everyHasCounterpart":
      return `Every member in ${expr.evidenceId} matching '${expr.transform.from}' must have a counterpart in ${expr.inEvidenceId} matching '${expr.transform.to}'.`;

    case "noDependency": {
      const trans = expr.reachable ? ", directly or transitively" : "";
      const exFrom = expr.excludeFrom?.length ? ` (excluding ${expr.excludeFrom.join(", ")})` : "";
      const exTo = expr.excludeTo?.length ? ` (excluding ${expr.excludeTo.join(", ")})` : "";
      return evidence
        ? `Forbid ${expr.reachable ? "direct and transitive" : "direct"} value and type-only dependencies from ${expr.from}${exFrom} to ${expr.to}${exTo}.`
        : `Nothing in ${expr.from}${exFrom} may import anything in ${expr.to}${exTo}${trans}.`;
    }

    case "acyclic":
      return "No dependency cycles in the runtime value graph. Type-only edges are excluded from cycle checks.";

    case "groupSizeUnder": {
      if (evidence && typeof expr.ceiling === "object" && expr.ceiling?.kind === "baseline") {
        const baselineId = expr.ceiling.evidenceId;
        const source = evidence.sources.get(baselineId);
        return `Module limit: ${renderBaselineCeiling(source?.kind === "baseline" ? source.path : baselineId, evidence.baselines?.[baselineId])}. ${renderEmptyDomain(expr.onEmpty)}`;
      }
      if (typeof expr.ceiling === "number") {
        if (!Number.isInteger(expr.ceiling) || expr.ceiling <= 0) {
          return fail(obligationId, `groupSizeUnder ceiling must be a positive finite integer, got: ${expr.ceiling}`);
        }
        if (evidence) {
          return `Each group in ${expr.evidenceId} may contain at most ${expr.ceiling} members. ${renderEmptyDomain(expr.onEmpty)}`;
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
      if (evidence) return renderRecordReferences(expr);
      const target = expr.targetRecordSet ? ` in '${expr.targetRecordSet.evidenceId}'` : "";
      return `Every record in '${expr.evidenceId}' must resolve all references declared in '${expr.referencesField}'${target}.`;
    }

    case "all": {
      if (!Array.isArray(expr.operands) || expr.operands.length === 0) {
        return fail(obligationId, "'all' expression must have at least one operand");
      }
      const first = expr.operands[0];
      const scope = first?.kind === "none" ? evidence?.sources.get(first.evidenceId) : undefined;
      if (scope?.kind === "file-set" && !scope.contains && first?.kind === "none" && expr.operands.every(term =>
        term.kind === "none" && term.caseInsensitive && term.evidenceId === first.evidenceId && /^\*\*\/\*-[a-z0-9]+\*$/.test(term.matches))) {
        const tokens = expr.operands.flatMap(term => term.kind === "none" ? term.matches.slice(4, -1) : []);
        return `Filenames in ${scope.pattern} must omit ${tokens.join(", ")} (case-insensitive).`;
      }
      const renderedOperands = expr.operands.map((op) => renderExpression(obligationId, op, evidence));
      return `All of the following must hold:\n  - ${renderedOperands.join("\n  - ")}`;
    }

    case "any": {
      if (!Array.isArray(expr.operands) || expr.operands.length === 0) {
        return fail(obligationId, "'any' expression must have at least one operand");
      }
      const renderedOperands = expr.operands.map((op) => renderExpression(obligationId, op, evidence));
      return `At least one of the following must hold:\n  - ${renderedOperands.join("\n  - ")}`;
    }

    case "not": {
      if (!expr.operand) {
        return fail(obligationId, "'not' expression must have an operand");
      }
      return `The following condition must NOT hold: ${renderExpression(obligationId, expr.operand, evidence)}`;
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
  return renderTemplate(template);
}

function renderTemplate(template: NormObligationTemplate, evidence?: ProseEvidence): string {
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
    body = renderExpression(id, template.expression, evidence);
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
    const body = renderArchivedFilenameRule(profile, template) ?? renderObligationTemplateToProse(template);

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

function renderArchivedFilenameRule(profile: NormProfile, template: NormObligationTemplate): string | undefined {
  const expression = template.expression;
  const patterns = ["**/*-v*.ts", "**/*-temp*.ts", "**/*-new*.ts", "**/*-old*.ts"];
  // The archived comparison received these exact bytes. Live workspace compilation always renders the declarations.
  if (profile.id === "three-arm-norms-v0" && profile.version === "0" && template.id === "filenames_carry_no_phase_labels"
    && template.severity === "blocking" && template.requiredWhen.kind === "always"
    && expression?.kind === "all" && expression.operands.length === patterns.length
    && expression.operands.every((term, index) => term.kind === "none" && !term.caseInsensitive && term.evidenceId === "source_files"
      && term.matches === patterns[index])) {
    return "Filenames. No filename may carry a version or phase label such as -v2, -new, -old, -temp or -final.";
  }
  return undefined;
}

function renderEmptyDomain(policy: "satisfied" | "unsatisfied"): string {
  return policy === "unsatisfied" ? "The set must be non-empty." : "An empty set satisfies the rule.";
}

function renderBaselineCeiling(path: string, baseline?: Baseline): string {
  const seed = baseline ? `seed ${baseline.moduleFunctionSeed}` : "the recorded seed";
  return `max(${seed}, per-path count in ${path}); seed when unlisted`;
}

function renderRecordReferences(expr: Extract<ObligationExpression, { kind: "everyReferenceResolves" }>): string {
  const set = (id: string, recordsPath?: string) => recordsPath ? `${id} at ${recordsPath}` : id;
  const result = [`For records in ${set(expr.evidenceId, expr.recordsPath)}, identify each by ${expr.idField ?? "id"}.`];
  if (expr.filter) {
    const { field, equals, notEquals, contains } = expr.filter;
    const tests = [];
    if (equals !== undefined) tests.push(`equals ${JSON.stringify(equals)}`);
    if (notEquals !== undefined) tests.push(`differs from ${JSON.stringify(notEquals)}`);
    if (contains !== undefined) tests.push(`is an array containing ${JSON.stringify(contains)}`);
    if (tests.length > 0) result.push(`Consider only records where ${field} ${tests.join(" and ")}.`);
  }
  result.push(renderEmptyDomain(expr.onEmpty));
  if (expr.alternateEvidence) {
    const when = expr.alternateWhenField ? ` when ${expr.alternateWhenField} is true` : "";
    result.push(`Present, readable ${expr.alternateEvidence} satisfies a record on its own${when}.`);
  }
  if (expr.allowedStatuses && expr.statusField) {
    result.push(`For remaining records, a string in ${expr.statusField} must be one of ${JSON.stringify(expr.allowedStatuses)}.`);
  }
  if (expr.targetRecordSet) {
    const target = expr.targetRecordSet;
    const back = target.backReferenceField ? ` and list the source ID in its ${target.backReferenceField} array` : "";
    result.push(`Each remaining record needs a reference in ${expr.referencesField}. Resolve each reference by ${target.idField ?? "id"} in ${set(target.evidenceId, target.recordsPath)}${back}.`);
    if (expr.providedField || expr.disallowedReferences) {
      result.push(`Target matching does not consult ${[expr.providedField,
        expr.disallowedReferences ? `the evidence-only exclusion list ${JSON.stringify(expr.disallowedReferences)}` : undefined].filter(Boolean).join(" or ")}.`);
    }
  } else {
    result.push(`Resolve each reference in ${expr.referencesField} to present, readable evidence.`);
    if (expr.disallowedReferences) {
      result.push(`Ignore ${JSON.stringify(expr.disallowedReferences)} and require at least one remaining reference per record.`);
    }
    if (expr.providedField) result.push(`If ${expr.providedField} is an array, it must list every checked reference.`);
  }
  if (expr.requestOnMissing) result.push(`When specified by the gap, request ${JSON.stringify(expr.requestOnMissing)}.`);
  if (expr.emitClaimBindings) result.push("Emit claim bindings for the matching records.");
  return result.join(" ");
}

function renderScope(pattern?: string, exclude?: readonly string[]): string {
  return `${pattern ? ` in ${pattern}` : ""}${exclude?.length ? ` excluding ${exclude.join(", ")}` : ""}`;
}

function renderResolution(source: Pick<WriteRuleSet, "workspacePackages" | "workspaceSourceCondition" | "tsconfigPath">): string {
  const settings = [
    source.workspaceSourceCondition && `workspace source condition ${source.workspaceSourceCondition}`,
    source.workspacePackages === "root-imports" && "root package #imports",
    source.workspacePackages === true && !source.workspaceSourceCondition && "declared workspace packages and #imports",
    source.tsconfigPath && `TypeScript resolution from ${source.tsconfigPath}`
  ].filter(Boolean);
  return settings.length > 0 ? ` using ${settings.join(" and ")}` : "";
}

function renderWriteRule(rule: WriteRule, baseline?: Baseline): string {
  switch (rule.kind) {
    case "forbiddenImport":
      return `Prevent direct declared imports from ${rule.from} to ${rule.to}, including type-only imports.`;
    case "directoryCeiling":
      return `A new file matching ${rule.pattern} must leave at most ${rule.limit} matching files in its parent directory.`;
    case "pathBoundary": {
      const allow = rule.allow ? `Writes must match one of ${rule.allow.join(", ")}.` : "";
      const deny = rule.deny ? `Never write paths matching ${rule.deny.join(", ")}.` : "";
      return [allow, deny].filter(Boolean).join(" ");
    }
    case "filenameTokens":
      return `New filenames${renderScope(rule.pattern, rule.exclude)} must omit case-insensitive substrings: ${rule.tokens.join(", ")}.`;
    case "moduleFunctionCeiling":
      return `New or edited modules${renderScope(rule.pattern, rule.exclude)} may declare at most ${rule.limit} distinct function-like names.`;
    case "moduleFunctionBaseline":
      return `JS/TS function-name limits${renderScope(rule.pattern, rule.exclude)}. Use ${baseline ? `seed ${baseline.moduleFunctionSeed}` : "the recorded seed"} for new files. Edits: ${renderBaselineCeiling(WORKSPACE_CONFIG_PATHS.baseline, baseline)}.`;
    case "noNewCycle":
      return `Do not add cycle-forming value edges${renderScope(rule.pattern)}. Only all-value paths count.`;
    case "noReachableDependency": {
      const from = rule.from + (rule.excludeFrom?.length ? ` except ${rule.excludeFrom.join(", ")}` : "");
      const to = rule.to + (rule.excludeTo?.length ? ` except ${rule.excludeTo.join(", ")}` : "");
      const guidance = rule.allowed?.length ? ` Suggested layers: ${rule.allowed.join(", ")}.` : "";
      return `Forbid new direct or transitive dependencies from ${from} to ${to}, including type-only.${guidance}`;
    }
    case "breakingExportImpact":
      return `Advisory for public export changes${renderScope(rule.pattern)}: preserve names and value/type compatibility for affected consumers.`;
    case "counterpartAdvisory":
      return `Advisory for new files${renderScope(rule.pattern)}: supply the counterpart obtained by mapping ${rule.transform.from} to ${rule.transform.to}.`;
    default: {
      const unknown: never = rule;
      return fail((unknown as WriteRule).id, "unsupported write rule");
    }
  }
}

export function renderWorkspaceNormsToProse(input: {
  profile: NormProfile;
  writeRules?: WriteRuleSet;
  evidenceManifest?: EvidenceManifest;
  baselines?: Readonly<Record<string, Baseline>>;
  writeBaseline?: Baseline;
  header?: string;
}): string {
  const { profile, writeRules, evidenceManifest, baselines, writeBaseline } = input;
  const evidence: ProseEvidence = {
    sources: new Map(evidenceManifest?.entries.map(entry => [entry.id, entry.source])),
    ...(baselines ? { baselines } : {})
  };
  const lines = [input.header ?? "Follow these workspace rules:", "Completion"];
  const exceptions = new Set<string>();
  const addExceptions = (source: string, baseline: Baseline) => {
    const higher = Object.keys(baseline.moduleFunctionCeilings).sort()
      .filter(module => baseline.moduleFunctionCeilings[module]! > baseline.moduleFunctionSeed)
      .map(module => `${module}=${baseline.moduleFunctionCeilings[module]}`);
    if (higher.length) exceptions.add(`- ${source} counts above seed ${baseline.moduleFunctionSeed}: ${higher.join(", ")}.`);
  };
  for (const [id, source] of evidence.sources) {
    if (source.kind === "module-graph") {
      const exclusions = source.exclude ? ` excluding ${source.exclude.join(", ")}` : "";
      lines.push(`- Graph ${id}: ${source.pattern}${exclusions}${renderResolution(source)}.${source.checkExports ? " Check value and type imports and re-exports." : ""}`);
    } else if (source.kind === "module-functions") {
      lines.push(`- Count distinct named functions, methods, accessors and function-valued variables${renderScope(source.pattern, source.exclude)}.`);
    } else if (source.kind === "baseline" && baselines?.[id]) {
      addExceptions(source.path, baselines[id]);
    }
  }
  for (const template of profile.obligationTemplates) {
    const when = template.requiredWhen.kind === "always" ? "" : ` Applies when: ${renderExpression(template.id, template.requiredWhen, evidence)}`;
    const repair = template.repair ? ` ${template.repair}` : "";
    lines.push(`- [${template.severity}] ${renderTemplate(template, evidence)}${when}${repair}`);
  }
  if (writeRules?.rules.length) {
    lines.push("Proposed writes");
    if (writeRules.graphPattern || writeRules.workspacePackages || writeRules.workspaceSourceCondition || writeRules.tsconfigPath) {
      const matchingGraph = [...evidence.sources].find(([, source]) => source.kind === "module-graph"
        && source.pattern === writeRules.graphPattern && source.workspaceSourceCondition === writeRules.workspaceSourceCondition
        && source.tsconfigPath === writeRules.tsconfigPath && source.workspacePackages === writeRules.workspacePackages);
      if (matchingGraph?.[1].kind === "module-graph") {
        const completion = matchingGraph[1].exclude ?? [];
        const write = writeRules.graphExclude ?? [];
        if (completion.some(pattern => !write.includes(pattern)) || write.some(pattern => !completion.includes(pattern))) {
          fail(matchingGraph[0], "set matching module-graph exclude and writeRules.graphExclude");
        }
      }
      lines.push(matchingGraph ? `- Resolve dependencies in graph ${matchingGraph[0]}.`
        : `- Resolve dependencies${renderScope(writeRules.graphPattern, writeRules.graphExclude)}${renderResolution(writeRules)}.`);
    }
    for (const rule of writeRules.rules) lines.push(`- ${renderWriteRule(rule, writeBaseline)}`);
    if (writeBaseline && writeRules.rules.some(rule => rule.kind === "moduleFunctionBaseline")) {
      addExceptions(WORKSPACE_CONFIG_PATHS.baseline, writeBaseline);
    }
  }
  if (exceptions.size) lines.push("Accepted module counts", ...exceptions);
  return lines.join("\n");
}
