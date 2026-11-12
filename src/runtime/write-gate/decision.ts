import type { ProposedWrite, WriteGateDecision } from "../../contracts/hooks/write-gate-contracts.js";
import type { WriteRule, WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import { globPatternToRegExp } from "../../utils/glob-pattern.js";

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

export type WriteGateFacts = {
  /** Workspace-relative path of the proposed write, POSIX-separated. */
  relativePath: string;
  /** Module specifiers the proposed content declares, already resolved to workspace-relative paths. */
  declaredImports: readonly string[];
  /**
   * How many files matching a `directoryCeiling` rule's pattern already exist, keyed by rule id.
   *
   * Supplied by the adapter because counting is a workspace read. An absent applicable count on a
   * new file leaves the result unknown; it is not zero or a known non-violation.
   */
  directoryCounts: Readonly<Record<string, number>>;
  /** True when the write creates a file that does not yet exist. */
  isNewFile: boolean;
  /**
   * How many function-like names the proposed content declares, or `undefined` when the host sent no
   * content to count.
   *
   * Absent is not zero, for the same reason an absent directory count is not zero: a tool that edits
   * without reporting full content leaves the gate unable to decide, and a gate that read absence as
   * compliance would pass exactly the writes it cannot see.
   */
  declaredFunctionCount?: number;
};


function truncateToBytes(text: string, maxBytes: number): string {
  if (Buffer.byteLength(text, "utf8") <= maxBytes) return text;
  const marker = "\n… truncated.";
  const budget = maxBytes - Buffer.byteLength(marker, "utf8");
  const buffer = Buffer.from(text, "utf8").subarray(0, Math.max(0, budget));
  return `${buffer.toString("utf8").replace(/�+$/, "")}${marker}`;
}

/** A rule that fired, with the specific detail that makes it actionable. */
type Violation = { rule: WriteRule; detail: string };

function checkRule(rule: WriteRule, facts: WriteGateFacts): Violation | "unknown" | null {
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
      if (rule.pattern !== undefined && !globPatternToRegExp(rule.pattern).test(facts.relativePath)) return null;
      // Edits are judged as well as new files: the failure this prevents grows by editing one module,
      // not by adding one.
      const declared = facts.declaredFunctionCount;
      if (declared === undefined) return "unknown";
      return declared <= rule.limit
        ? null
        : { rule, detail: `declares ${declared} function-like names, over the declared limit of ${rule.limit}` };
    }

    case "filenameTokens": {
      // Only a new filename is judged. Renaming discipline cannot be applied retroactively to files
      // that already exist, and denying every edit to one would make the rule unfixable.
      if (!facts.isNewFile) return null;
      // A scoped rule judges only its own span, so the gate never denies a write the corresponding
      // obligation would have accepted.
      if (rule.pattern !== undefined && !globPatternToRegExp(rule.pattern).test(facts.relativePath)) return null;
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
  const violations: Violation[] = [];
  let unknown = false;
  for (const rule of input.rules.rules) {
    const violation = checkRule(rule, input.facts);
    if (violation === "unknown") unknown = true;
    else if (violation !== null) violations.push(violation);
  }

  return violations.length === 0
    ? { decision: "allow", reasonCode: unknown ? "could_not_decide" : "no_violation" }
    : { decision: "deny", reason: renderWriteGateReason(input.facts.relativePath, violations) };
}
