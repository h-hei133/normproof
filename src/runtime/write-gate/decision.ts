import type { ProposedWrite, WriteGateDecision, WriteGateFacts } from "../../contracts/hooks/write-gate-contracts.js";
import type { WriteRule, WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";
import { moduleFunctionCeiling, type BaselineReadResult } from "../../contracts/proof/baseline.js";
import { assessWriteGraph, type WriteGraphChange } from "./workspace.js";

/**
 * Decides whether a proposed write may execute, and renders the repair path when it may not.
 *
 * Pure: every fact it needs arrives as an argument. The one rule class that needs a workspace fact —
 * a directory's current file count — receives that count from the adapter rather than reading it, so
 * this module has no filesystem access and its decisions are reproducible from their inputs.
 *
 * The gate denies a write; it never closes an obligation and never produces proof truth. Continuous
 * integration re-judges the workspace independently, so a gate that declines to act cannot turn an
 * open obligation into a closed one.
 */

/** Bounds the denial reason so one violation cannot flood the agent's context. */
export const WRITE_GATE_MAX_REASON_BYTES = 2_000;

export type { WriteGateFacts } from "../../contracts/hooks/write-gate-contracts.js";


function truncateToBytes(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) return text;
  const marker = "\n… truncated.";
  const budget = maxBytes - Buffer.byteLength(marker, "utf8");
  const buffer = Buffer.from(text, "utf8").subarray(0, Math.max(0, budget));
  return `${buffer.toString("utf8").replace(/�+$/, "")}${marker}`;
}

/** A rule that fired, with the specific detail that makes it actionable. */
type Violation = { rule: WriteRule; detail: string };

function matchesPathScope(path: string, pattern?: string, exclude?: readonly string[]): boolean {
  if (pattern !== undefined && !globPatternToRegExp(pattern).test(path)) return false;
  if (exclude !== undefined && exclude.some(item => globPatternToRegExp(item).test(path))) return false;
  return true;
}

function checkRule(rule: WriteRule, facts: WriteGateFacts, baseline?: BaselineReadResult): Violation | "unknown" | null {
  switch (rule.kind) {
    case "forbiddenImport": {
      if (!globPatternToRegExp(rule.from).test(facts.relativePath)) return null;
      const target = globPatternToRegExp(rule.to);
      const offending = facts.declaredImports.filter((specifier) => target.test(specifier));
      return offending.length === 0
        ? null
        : { rule, detail: `imports ${offending.slice(0, 3).join(", ")}` };
    }

    case "directoryCeiling": {
      if (!globPatternToRegExp(rule.pattern).test(facts.relativePath)) return null;
      // Only a new file can push a directory past its ceiling; replacing a file that already counts
      // toward the limit changes nothing, and denying it would block ordinary edits.
      if (!facts.isNewFile) return null;
      const current = facts.directoryCounts[rule.id];
      if (current === undefined) return "unknown";
      return current + 1 <= rule.limit
        ? null
        : { rule, detail: `would be file ${current + 1}, over the declared limit of ${rule.limit}` };
    }

    case "pathBoundary": {
      if (rule.deny?.some((pattern) => globPatternToRegExp(pattern).test(facts.relativePath))) {
        return { rule, detail: "path is inside a denied boundary" };
      }
      if (rule.allow !== undefined && !rule.allow.some((pattern) => globPatternToRegExp(pattern).test(facts.relativePath))) {
        return { rule, detail: "path is outside every allowed boundary" };
      }
      return null;
    }

    case "moduleFunctionCeiling": {
      if (facts.removing) return null;
      if (!matchesPathScope(facts.relativePath, rule.pattern, rule.exclude)) return null;
      // Edits are judged as well as new files: the failure this prevents grows by editing one module,
      // not by adding one.
      const declared = facts.declaredFunctionCount;
      if (declared === undefined) return "unknown";
      return declared <= rule.limit
        ? null
        : { rule, detail: `declares ${declared} function-like names, over the declared limit of ${rule.limit}` };
    }

    case "moduleFunctionBaseline": {
      if (facts.removing || !/\.(?:[cm]?[jt]s|[jt]sx)$/.test(facts.relativePath) ||
          !matchesPathScope(facts.relativePath, rule.pattern, rule.exclude)) return null;
      const names = facts.declaredFunctionNames;
      if (!names || baseline?.status !== "ready") return "unknown";
      const ceiling = facts.isNewFile ? baseline.baseline.moduleFunctionSeed : moduleFunctionCeiling(baseline.baseline, facts.relativePath);
      return names.length <= ceiling ? null : { rule, detail:
        `${facts.relativePath} declares ${names.length} names, ${names.length - ceiling} over its accepted ceiling of ${ceiling}. ` +
        `Review ${names.slice(0, 10).join(", ")} for extraction into the owning module.` };
    }

    case "counterpartAdvisory": {
      const expected = facts.missingCounterparts?.get(rule.id);
      return expected ? { rule, detail: `${facts.relativePath} has no corresponding ${expected}.` } : null;
    }

    case "noNewCycle":
    case "noReachableDependency":
    case "breakingExportImpact":
      return null;

    case "filenameTokens": {
      // Only a new filename is judged. Renaming discipline cannot be applied retroactively to files
      // that already exist, and denying every edit to one would make the rule unfixable.
      if (!facts.isNewFile) return null;
      // A scoped rule judges only its own span, so the gate never denies a write the corresponding
      // obligation would have accepted.
      if (!matchesPathScope(facts.relativePath, rule.pattern, rule.exclude)) return null;
      const filename = (facts.relativePath.split("/").pop() ?? "").toLowerCase();
      const found = rule.tokens.filter((token) => filename.includes(token));
      return found.length === 0 ? null : { rule, detail: `filename contains ${found.join(", ")}` };
    }
  }
}

/**
 * Renders what an agent receives when a write is denied.
 *
 * Names the rule, the path, what specifically tripped it, and the repair the rule declares. A denial
 * that only refuses teaches nothing and produces an agent that retries the same write.
 */
export function renderWriteGateReason(path: string, violations: readonly Violation[]): string {
  const lines = [`NormProof write gate: this write violates a declared rule.`, "", `Path: ${path}`, ""];
  for (const { rule, detail } of violations) {
    lines.push(`- ${rule.id}: ${detail}`);
    lines.push(`  ${rule.message}`);
  }
  lines.push("");
  lines.push("Adjust the write to satisfy the rule. If the rule is wrong, say so and stop rather than working around the gate.");
  return truncateToBytes(lines.join("\n"), WRITE_GATE_MAX_REASON_BYTES);
}

/**
 * Turns a proposed write and a rule set into a gate decision.
 *
 * Allowing is the default for everything that is not a clean, actionable denial. That asymmetry is
 * deliberate and is the same one the completion gate makes: the proof path is fail-closed, and this
 * gate is a fast path whose authority is bounded by an independent re-judgement. A gate that denied
 * on its own uncertainty would stop an agent for a reason unrelated to the norms.
 */
export function decideWriteGate(input: {
  write: ProposedWrite;
  facts: WriteGateFacts;
  rules: WriteRuleSet;
}): WriteGateDecision {
  return decideWriteBatch({ files: [input.facts], rules: input.rules });
}

export function decideWriteBatch(input: {
  files: readonly WriteGateFacts[];
  rules: WriteRuleSet;
  baseline?: BaselineReadResult;
  graph?: WriteGraphChange;
  diagnostics?: readonly string[];
}): WriteGateDecision {
  const violations: Violation[] = [];
  const advisories: Violation[] = [];
  const diagnostics = new Set(input.diagnostics);
  for (const rule of input.rules.rules) {
    if (input.graph) {
      const graph = assessWriteGraph(rule, input.graph);
      if (graph?.uncertain) {
        diagnostics.add(`Some dependency facts for ${rule.id} could not be established.`);
        if (graph.uncertainty) diagnostics.add(graph.uncertainty);
      }
      if (graph?.detail) (rule.kind === "breakingExportImpact" ? advisories : violations).push({ rule, detail: graph.detail });
    }
    for (const file of input.files) {
      const violation = checkRule(rule, file, input.baseline);
      if (violation === "unknown") diagnostics.add(rule.kind === "moduleFunctionBaseline"
        ? "Provide a complete supported source write and an accepted v2 baseline."
        : `Supply complete input for ${rule.id}.`);
      else if (violation) (rule.kind === "counterpartAdvisory" ? advisories : violations).push(violation);
    }
  }
  if (violations.length > 0) {
    const paths = input.files.map(file => file.relativePath).slice(0, 3).join(", ");
    return { decision: "deny", reason: renderWriteGateReason(paths, violations) };
  }
  const advice = advisories.map(({ rule, detail }) => `${rule.id}: ${detail}\n${rule.message}`);
  if (diagnostics.size > 0) {
    const guidance = truncateToBytes(["NormProof write assessment is incomplete.", ...diagnostics, ...advice].join("\n"), WRITE_GATE_MAX_REASON_BYTES);
    return { decision: "allow", reasonCode: "could_not_decide", ...(input.rules.version === "0.2.0" ? { guidance } : {}) };
  }
  if (advice.length > 0) return { decision: "allow_with_advisory", reasonCode: "advisory", reason: truncateToBytes(advice.join("\n"), WRITE_GATE_MAX_REASON_BYTES) };
  return { decision: "allow", reasonCode: "no_violation" };
}
