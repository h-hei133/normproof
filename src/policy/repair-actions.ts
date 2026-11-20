import type { ProofGap } from "../core/proof-gaps.js";
import type { LedgerEvidenceBinding, LedgerObligation } from "../core/proof-ledger.js";
import type { ObligationExpression } from "../contracts/proof/obligation-expression.js";

/** Resolve evidence before repairing the topology that depends on it. */
export function structuralRepair(
  expression: ObligationExpression | undefined,
  oversized: boolean,
  unresolvedSpecifier: boolean
): { order: number; action: string } | undefined {
  if (oversized) return {
    order: 0,
    action: "Inspect the reported resource limit and the named evidence source. Keep the required coverage when partitioning the evidence or reviewing its resource allowance."
  };
  if (unresolvedSpecifier) return {
    order: 1,
    action: "Correct the reported specifier in the importing file or restore its intended target within the declared graph."
  };
  switch (expression?.kind) {
    case "everyReferenceResolves":
      return { order: 1, action: "Correct the named reference at its source or restore its intended target." };
    case "acyclic":
      return { order: 2, action: "Remove a dependency on the reported cycle or move the shared contract to a module both sides can import." };
    case "noDependency":
      return { order: 3, action: "Replace the reported dependency with an import through an allowed boundary." };
    case "groupSizeUnder":
      return typeof expression.ceiling === "number"
        ? undefined
        : { order: 4, action: "Move cohesive declarations out of the listed module until it meets its accepted ceiling." };
    default:
      return undefined;
  }
}

export type RepairOwner = "host" | "human" | "verifier";
export type RepairPriority = "high" | "medium" | "low";

export type RepairAction = {
  owner: RepairOwner;
  priority: RepairPriority;
  nextEvidenceNeeded: string;
  recommendedActions: string[];
  forbiddenShortcuts: string[];
};

type RepairActionContext = {
  obligation?: LedgerObligation;
  binding?: LedgerEvidenceBinding;
};

const FINAL_ANSWER_SHORTCUT = "do not use final answer text as deterministic evidence";
const EXIT_CODE_SHORTCUT = "do not mark verification passed without exit code zero";
const COMMAND_MISMATCH_SHORTCUT = "do not satisfy a declared command with a different captured command";
const MUTATION_SHORTCUT = "do not ignore unexpected file changes";

function priorityFor(obligation: LedgerObligation | undefined, fallback: RepairPriority): RepairPriority {
  return obligation?.blocking ? "high" : fallback;
}

function evidenceKind(gap: ProofGap, binding: LedgerEvidenceBinding | undefined): string {
  return gap.requiredEvidenceId ??
    gap.requiredEvidenceIds?.[0] ??
    gap.requiredEvidenceKind ??
    binding?.requiredEvidenceKind ??
    gap.evidenceId ??
    "required evidence";
}

function declaredCommand(gap: ProofGap, binding: LedgerEvidenceBinding | undefined): string {
  return gap.declaredCommand ?? binding?.declaredCommand ?? "the declared verification command";
}

export function repairActionForProofGap(gap: ProofGap, context: RepairActionContext = {}): RepairAction {
  const evidence = evidenceKind(gap, context.binding);

  switch (gap.kind) {
    case "missing_evidence":
      return {
        owner: "verifier",
        priority: priorityFor(context.obligation, "medium"),
        nextEvidenceNeeded: `Capture ${evidence} for obligation ${gap.obligationId}.`,
        recommendedActions: [
          `Capture the missing evidence (${evidence}) in the run directory.`,
          "Rerun the existing check-run flow after the evidence is present."
        ],
        forbiddenShortcuts: [FINAL_ANSWER_SHORTCUT]
      };

    case "missing_verification_command":
      return {
        owner: "verifier",
        priority: priorityFor(context.obligation, "medium"),
        nextEvidenceNeeded: `Capture execution of ${declaredCommand(gap, context.binding)} in verification-command evidence.`,
        recommendedActions: [
          "Run the declared verification command through the harness verification capture.",
          "Regenerate the verdict artifacts from the captured verification evidence."
        ],
        forbiddenShortcuts: [FINAL_ANSWER_SHORTCUT, COMMAND_MISMATCH_SHORTCUT]
      };

    case "missing_verification_output":
      return {
        owner: "verifier",
        priority: priorityFor(context.obligation, "medium"),
        nextEvidenceNeeded: `Capture stdout and stderr for ${declaredCommand(gap, context.binding)}.`,
        recommendedActions: [
          "Rerun the verification command with output capture enabled.",
          "Store the captured output in evidence/verification-output.txt or verification-runs.json."
        ],
        forbiddenShortcuts: [FINAL_ANSWER_SHORTCUT]
      };

    case "missing_verification_exit_code":
      return {
        owner: "verifier",
        priority: priorityFor(context.obligation, "medium"),
        nextEvidenceNeeded: `Capture the exit code for ${declaredCommand(gap, context.binding)}.`,
        recommendedActions: [
          "Rerun the verification command through the harness so the exit code is recorded.",
          "Store the numeric exit code in evidence/verification-exit-code.txt or verification-runs.json."
        ],
        forbiddenShortcuts: [FINAL_ANSWER_SHORTCUT, EXIT_CODE_SHORTCUT]
      };

    case "captured_command_mismatch":
      return {
        owner: "verifier",
        priority: priorityFor(context.obligation, "medium"),
        nextEvidenceNeeded: `Capture a verification run that exactly matches ${declaredCommand(gap, context.binding)}.`,
        recommendedActions: [
          "Run the command declared in task.json instead of a substitute command.",
          "Regenerate verification-runs.json with the matching command text."
        ],
        forbiddenShortcuts: [COMMAND_MISMATCH_SHORTCUT]
      };

    case "declared_command_not_executed":
      return {
        owner: "verifier",
        priority: priorityFor(context.obligation, "medium"),
        nextEvidenceNeeded: `Execute and capture ${declaredCommand(gap, context.binding)}.`,
        recommendedActions: [
          "Run every verification command declared in task.json.",
          "Regenerate verification-runs.json so each declared command has a matching run."
        ],
        forbiddenShortcuts: [COMMAND_MISMATCH_SHORTCUT]
      };

    case "verification_failed":
      return {
        owner: "host",
        priority: "high",
        nextEvidenceNeeded: `A passing verification run for ${declaredCommand(gap, context.binding)} with exit code 0.`,
        recommendedActions: [
          "Fix the implementation or task output that caused verification to fail.",
          "Rerun the same verification command and capture output plus exit code."
        ],
        forbiddenShortcuts: [EXIT_CODE_SHORTCUT]
      };

    case "untrusted_evidence":
      return {
        owner: "human",
        priority: priorityFor(context.obligation, "medium"),
        nextEvidenceNeeded: `Trusted A0 or A1 evidence for obligation ${gap.obligationId}.`,
        recommendedActions: [
          "Replace weak or untrusted evidence with deterministic verifier output or authenticated tool evidence.",
          "Keep the weaker explanation only as supporting context."
        ],
        forbiddenShortcuts: [FINAL_ANSWER_SHORTCUT]
      };

    case "mutation_not_accounted":
      return {
        owner: "host",
        priority: "high",
        nextEvidenceNeeded: "A changed-files list and git diff that account for every mutation.",
        recommendedActions: [
          "Capture changed-files.txt from git diff and untracked status.",
          "Explain or revert any mutation that is outside the task scope."
        ],
        forbiddenShortcuts: [MUTATION_SHORTCUT]
      };

    case "unexpected_mutation":
      return {
        owner: "host",
        priority: "high",
        nextEvidenceNeeded: "A clean git diff or explicit evidence that the unexpected file changes were removed or authorized.",
        recommendedActions: [
          "Revert file changes that were not allowed by the task.",
          "Recapture git status and git diff after the workspace matches the mutation policy."
        ],
        forbiddenShortcuts: [MUTATION_SHORTCUT]
      };

    case "unauthorized_mutation":
      return {
        owner: "host",
        priority: "high",
        nextEvidenceNeeded: "A clean git diff matching constraints, or removal of all excluded file mutations.",
        recommendedActions: [
          "Revert file changes that violate task constraints (includePatterns/excludePatterns).",
          "Ensure only allowed files are modified in the workspace."
        ],
        forbiddenShortcuts: [MUTATION_SHORTCUT]
      };

    case "insufficient_final_answer_claim":
      return {
        owner: "host",
        priority: priorityFor(context.obligation, "low"),
        nextEvidenceNeeded: "A final answer that explicitly references the relevant deterministic verification evidence.",
        recommendedActions: [
          "Update the host final answer to mention the captured verification or build evidence.",
          "Keep deterministic evidence in the run artifacts rather than relying on the final answer."
        ],
        forbiddenShortcuts: [FINAL_ANSWER_SHORTCUT]
      };

    default:
      return {
        owner: "human",
        priority: priorityFor(context.obligation, "medium"),
        nextEvidenceNeeded: `Review proof gap ${gap.kind} and provide the required evidence for ${gap.obligationId}.`,
        recommendedActions: [
          "Inspect ledger.json for the failed obligation and evidence binding.",
          "Capture deterministic or authenticated evidence that directly closes the gap."
        ],
        forbiddenShortcuts: [FINAL_ANSWER_SHORTCUT]
      };
  }
}
