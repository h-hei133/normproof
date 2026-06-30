import { repairActionForProofGap, type RepairOwner, type RepairPriority } from "./repair-actions.js";
import type { ProofGap, ProofGapKind } from "../core/proof-gaps.js";
import type { LedgerEvidenceBinding, LedgerObligation, ProofObligationLedger } from "../core/proof-ledger.js";
import type { Verdict } from "../contracts/base/types.js";

export type RepairPlanItem = {
  id: string;
  obligationId: string;
  obligationTitle: string;
  claimId?: string;
  gapType: ProofGapKind;
  bindingId?: string;
  blocking: boolean;
  priority: RepairPriority;
  owner: RepairOwner;
  nextEvidenceNeeded: string;
  recommendedActions: string[];
  forbiddenShortcuts: string[];
  reason: string;
};

export type RepairPlan = {
  repairPlanVersion: "0.9";
  runId: string;
  createdAt: string;
  sourceLedger: string;
  sourceVerdict: Verdict["status"];
  summary: {
    status: "actions_required" | "no_action_needed";
    itemCount: number;
    highPriorityCount: number;
  };
  items: RepairPlanItem[];
};

export type GenerateRepairPlanOptions = {
  createdAt?: string;
  sourceLedger?: string;
};

function obligationById(ledger: ProofObligationLedger): Map<string, LedgerObligation> {
  return new Map(ledger.obligations.map((obligation) => [obligation.id, obligation]));
}

function bindingMatchesGap(binding: LedgerEvidenceBinding, gap: ProofGap): boolean {
  if (binding.obligationId !== gap.obligationId) return false;
  if (gap.evidenceId !== undefined && binding.evidenceId === gap.evidenceId) return true;
  if (gap.requiredEvidenceId !== undefined && binding.requiredEvidenceKind === gap.requiredEvidenceId) {
    return true;
  }
  if (gap.requiredEvidenceIds !== undefined && gap.requiredEvidenceIds.includes(binding.requiredEvidenceKind)) {
    return true;
  }
  if (gap.requiredEvidenceKind !== undefined && binding.requiredEvidenceKind === gap.requiredEvidenceKind) {
    return true;
  }
  if (gap.declaredCommand !== undefined && binding.declaredCommand === gap.declaredCommand) return true;

  return binding.bindingStatus !== "bound";
}

function bindingForGap(
  ledger: ProofObligationLedger,
  gap: ProofGap
): { binding: LedgerEvidenceBinding; bindingId: string } | undefined {
  const index = ledger.evidenceBindings.findIndex((binding) => bindingMatchesGap(binding, gap));

  if (index === -1) return undefined;

  return {
    binding: ledger.evidenceBindings[index] as LedgerEvidenceBinding,
    bindingId: `binding-${index + 1}`
  };
}

export function generateRepairPlan(
  ledger: ProofObligationLedger,
  options: GenerateRepairPlanOptions = {}
): RepairPlan {
  const obligations = obligationById(ledger);
  const items = ledger.proofGaps.map((gap, index): RepairPlanItem => {
    const obligation = obligations.get(gap.obligationId);
    const bindingMatch = bindingForGap(ledger, gap);
    const action = repairActionForProofGap(gap, {
      obligation,
      binding: bindingMatch?.binding
    });

    return {
      id: `repair-${index + 1}`,
      obligationId: gap.obligationId,
      obligationTitle: obligation?.title ?? gap.obligationId,
      ...(gap.claimId ? { claimId: gap.claimId } : {}),
      gapType: gap.kind,
      ...(bindingMatch ? { bindingId: bindingMatch.bindingId } : {}),
      blocking: obligation?.blocking ?? false,
      priority: action.priority,
      owner: action.owner,
      nextEvidenceNeeded: action.nextEvidenceNeeded,
      recommendedActions: action.recommendedActions,
      forbiddenShortcuts: action.forbiddenShortcuts,
      reason: gap.reason
    };
  });
  const highPriorityCount = items.filter((item) => item.priority === "high").length;

  return {
    repairPlanVersion: "0.9",
    runId: ledger.runId,
    createdAt: options.createdAt ?? new Date().toISOString(),
    sourceLedger: options.sourceLedger ?? "ledger.json",
    sourceVerdict: ledger.derivation.verdictStatus,
    summary: {
      status: items.length === 0 ? "no_action_needed" : "actions_required",
      itemCount: items.length,
      highPriorityCount
    },
    items
  };
}
