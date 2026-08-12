import type { Verdict, VerdictStatus } from "../contracts/base/types.js";
import type { ProofObligationLedger, LedgerEvidenceBinding } from "./proof-ledger.js";
import type { EnforcementMode } from "../contracts/base/contract-dto.js";
import type { ProofGap, ProofGapKind } from "./proof-gaps.js";
import {
  evaluateScopeHealth,
  estimateTokenBudget,
  truncateItems,
  prioritizeObligations,
  prioritizeProofGaps,
  prioritizeRepairItems,
  type ScopeHints,
  type TokenBudgetHint
} from "../utils/scope-control.js";

export type OpenBlockingObligationSummary = {
  obligationId: string;
  title: string;
  status: "missing" | "failed";
  blocking: boolean;
  topGapTypes: string[];
  neededEvidence: string[];
  repairItemIds: string[];
  /**
   * Why the obligation did not hold, verbatim from the judge.
   *
   * For an expression obligation this names the evidence and the specific condition that failed —
   * "dependency cycle: src/api/b.ts -> src/core/a.ts -> src/api/b.ts" — which is the text an agent
   * can act on. Without it the completion gate could only say "needs evidence" even when the
   * evidence is present and the rule is what failed.
   */
  reason: string;
};

export type RepairItemSummary = {
  id: string;
  obligationId: string;
  gapType: ProofGapKind;
  owner: string;
  priority: "high" | "medium" | "low";
  nextEvidenceNeeded: string;
};

export type OpenObligationsRepairPlanItem = {
  id: string;
  obligationId: string;
  gapType: ProofGapKind;
  owner: string;
  priority: "high" | "medium" | "low";
  nextEvidenceNeeded: string;
};

export type OpenObligationsRepairPlan = {
  items: OpenObligationsRepairPlanItem[];
  createdAt: string;
};

export type OpenObligationsEnforcementResult = {
  mode: EnforcementMode;
  wouldBlock: boolean;
  didBlock: boolean;
  createdAt: string;
};

export type OpenObligationsSummary = {
  summaryVersion: "0.10.1";
  runId: string;
  sourceVerdict: VerdictStatus;
  enforcementMode: EnforcementMode;
  wouldBlock: boolean;
  didBlock: boolean;
  openBlockingObligationCount: number;
  openBlockingObligations: OpenBlockingObligationSummary[];
  topProofGaps: ProofGap[];
  nextEvidenceNeeded: string[];
  repairItemSummaries: RepairItemSummary[];
  artifactPaths: {
    verdict?: string;
    ledger?: string;
    repairPlan?: string;
    enforcement?: string;
    report?: string;
  };
  scopeHints: ScopeHints;
  tokenBudgetHint: TokenBudgetHint;
  createdAt: string;
};

const FALLBACK_NEEDED_EVIDENCE: Record<string, string[]> = {
  final_answer_exists: ["final_answer"],
  mutation_policy_respected: ["git_status", "git_diff", "changed_files", "verification_command", "verification_exit_code"],
  changed_files_accounted: ["changed_files"],
  verification_command_captured: ["verification_command"],
  verification_passed: ["verification_exit_code", "verification_output"],
  verification_passed_if_required: ["verification_exit_code", "verification_output"],
  final_answer_mentions_verification: ["final_answer", "verification_command"],
  final_answer_mentions_verification_if_required: ["final_answer", "verification_command"],
  no_new_file_mutation_when_mutation_forbidden: ["git_status", "git_diff", "git_status_before", "git_status_after", "git_diff_before", "git_diff_after"],
  no_new_file_mutation_when_requested: ["git_status", "git_diff", "git_status_before", "git_status_after", "git_diff_before", "git_diff_after"],
  controlled_mutation_evidence_present_when_mutation_allowed: ["changed_files", "verification_command", "verification_exit_code"],
  manifest_verification_executed_when_manifest_declares_commands: ["verification_command", "verification_exit_code"]
};

const FALLBACK_GAP_TYPES: Record<string, string[]> = {
  final_answer_exists: ["missing_evidence"],
  mutation_policy_respected: ["unexpected_mutation"],
  no_new_file_mutation_when_mutation_forbidden: ["unexpected_mutation"],
  no_new_file_mutation_when_requested: ["unexpected_mutation"],
  verification_passed: ["verification_failed"],
  verification_passed_if_required: ["verification_failed"],
  manifest_verification_executed_when_manifest_declares_commands: ["verification_failed"]
};

function requiredEvidenceIdsFromGap(gap: ProofGap): string[] {
  if (gap.requiredEvidenceIds !== undefined) return gap.requiredEvidenceIds;
  if (gap.requiredEvidenceId !== undefined) return [gap.requiredEvidenceId];
  if (gap.requiredEvidenceKind !== undefined) return [gap.requiredEvidenceKind];
  return [];
}

export function generateOpenObligationsSummary(inputs: {
  verdict: Verdict;
  ledger?: ProofObligationLedger;
  repairPlan?: OpenObligationsRepairPlan;
  enforcement?: OpenObligationsEnforcementResult;
}): OpenObligationsSummary {
  const { verdict, ledger, repairPlan, enforcement } = inputs;

  const runId = verdict.runId;
  const sourceVerdict = verdict.status;

  // Resolve enforcement info with fallback if missing
  const enforcementMode = enforcement?.mode ?? "shadow";
  const wouldBlock = enforcement?.wouldBlock ?? (sourceVerdict !== "proven");
  const didBlock = enforcement?.didBlock ?? (enforcementMode === "blocking" && wouldBlock);

  // Group ledger proof gaps by obligation id
  const gapsByObligation = new Map<string, ProofGap[]>();
  if (ledger?.proofGaps) {
    for (const gap of ledger.proofGaps) {
      const list = gapsByObligation.get(gap.obligationId) ?? [];
      list.push(gap);
      gapsByObligation.set(gap.obligationId, list);
    }
  }

  // Group repair items by obligation id
  const repairItemsByObligation = new Map<string, OpenObligationsRepairPlanItem[]>();
  if (repairPlan?.items) {
    for (const item of repairPlan.items) {
      const list = repairItemsByObligation.get(item.obligationId) ?? [];
      list.push(item);
      repairItemsByObligation.set(item.obligationId, list);
    }
  }

  // Group bindings by obligation id
  const bindingsByObligation = new Map<string, LedgerEvidenceBinding[]>();
  if (ledger?.evidenceBindings) {
    for (const binding of ledger.evidenceBindings) {
      const list = bindingsByObligation.get(binding.obligationId) ?? [];
      list.push(binding);
      bindingsByObligation.set(binding.obligationId, list);
    }
  }

  // Identify all open blocking obligations
  const openObligationsList = verdict.obligations.filter(
    (ob) => ob.blocking && ob.status !== "satisfied"
  );

  const rawOpenObligations: OpenBlockingObligationSummary[] = openObligationsList.map((ob) => {
    const status = ob.status === "failed" ? "failed" : "missing";

    // 1. Gather gap types
    const gaps = gapsByObligation.get(ob.id) ?? [];
    let topGapTypes: string[] = gaps.map((g) => g.kind);
    if (topGapTypes.length === 0) {
      topGapTypes = FALLBACK_GAP_TYPES[ob.id] ?? ["missing_evidence"];
    }

    // 2. Gather needed evidence kinds
    const neededFromGaps = gaps.flatMap(requiredEvidenceIdsFromGap);
    const bindings = bindingsByObligation.get(ob.id) ?? [];
    const neededFromBindings = bindings
      .filter((b) => b.bindingStatus !== "bound")
      .map((b) => b.requiredEvidenceKind);

    let neededEvidence = [...new Set([...neededFromGaps, ...neededFromBindings])];
    if (neededEvidence.length === 0) {
      neededEvidence = FALLBACK_NEEDED_EVIDENCE[ob.id] ?? [];
    }

    // 3. Gather repair item ids
    const repairItems = repairItemsByObligation.get(ob.id) ?? [];
    const repairItemIds = repairItems.map((item) => item.id);

    return {
      obligationId: ob.id,
      title: ob.title,
      status,
      blocking: true,
      topGapTypes: [...new Set(topGapTypes)],
      neededEvidence,
      repairItemIds,
      reason: ob.reason ?? ""
    };
  });

  // Collect raw repair summaries
  const rawRepairSummaries: RepairItemSummary[] = (repairPlan?.items ?? []).map((item) => ({
    id: item.id,
    obligationId: item.obligationId,
    gapType: item.gapType,
    owner: item.owner,
    priority: item.priority,
    nextEvidenceNeeded: item.nextEvidenceNeeded
  }));

  // Collect raw proof gaps
  const rawProofGaps = ledger?.proofGaps ?? [];

  // Truncate according to scope budget
  const truncatedObligationsResult = truncateItems(
    rawOpenObligations,
    5,
    prioritizeObligations
  );

  const truncatedProofGapsResult = truncateItems(
    rawProofGaps,
    5,
    prioritizeProofGaps
  );

  const truncatedRepairItemsResult = truncateItems(
    rawRepairSummaries,
    5,
    prioritizeRepairItems
  );

  // Extract needed evidence across all open obligations
  const allNeededEvidence = [...new Set(rawOpenObligations.flatMap((ob) => ob.neededEvidence))];
  const truncatedNeededEvidence = allNeededEvidence.slice(0, 5);

  // Calculate scope health & budget hints
  const scopeHints = evaluateScopeHealth(
    rawOpenObligations.length,
    rawProofGaps.length,
    rawRepairSummaries.length,
    5
  );

  const tokenBudgetHint = estimateTokenBudget(
    rawProofGaps.length,
    rawOpenObligations.length
  );

  // Determine artifact paths based on what was provided
  const artifactPaths: OpenObligationsSummary["artifactPaths"] = {};
  if (verdict) artifactPaths.verdict = "verdict.json";
  if (ledger) artifactPaths.ledger = "ledger.json";
  if (repairPlan) artifactPaths.repairPlan = "repair-plan.json";
  if (enforcement) artifactPaths.enforcement = "enforcement.json";
  // report is assumed to be written if verdict is written
  artifactPaths.report = "report.md";

  // Determine timestamp
  const createdAt =
    enforcement?.createdAt ??
    repairPlan?.createdAt ??
    ledger?.generatedAt ??
    new Date().toISOString();

  return {
    summaryVersion: "0.10.1",
    runId,
    sourceVerdict,
    enforcementMode,
    wouldBlock,
    didBlock,
    openBlockingObligationCount: rawOpenObligations.length,
    openBlockingObligations: truncatedObligationsResult.items,
    topProofGaps: truncatedProofGapsResult.items,
    nextEvidenceNeeded: truncatedNeededEvidence,
    repairItemSummaries: truncatedRepairItemsResult.items,
    artifactPaths,
    scopeHints,
    tokenBudgetHint,
    createdAt
  };
}
