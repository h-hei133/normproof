export type CapacityStatus = "healthy" | "warning" | "exceeded";

export type ScopeHints = {
  capacityStatus: CapacityStatus;
  totalGapsCount: number;
  totalObligationsCount: number;
  totalRepairItemsCount: number;
  isTruncated: boolean;
  message: string;
};

export type TokenBudgetHint = {
  estimatedCategory: "low" | "medium" | "high";
  recommendedLimit: number;
  contextSizeRecommendation: string;
};

const FAILED_PROOF_GAP_KINDS: Record<string, boolean> = {
  verification_failed: true,
  unexpected_mutation: true,
  unauthorized_mutation: true,
  contradictory_evidence: true
};

export function evaluateScopeHealth(
  totalObligations: number,
  totalGaps: number,
  totalRepairItems: number,
  limit = 5
): ScopeHints {
  const isTruncated =
    totalObligations > limit ||
    totalGaps > limit ||
    totalRepairItems > limit;

  let capacityStatus: CapacityStatus = "healthy";
  if (isTruncated) {
    capacityStatus = "warning";
  }
  if (totalGaps > limit * 3 || totalObligations > limit * 3) {
    capacityStatus = "exceeded";
  }

  let message = "Capacity usage is within safe limits.";
  if (capacityStatus === "warning") {
    message = "Some items have been truncated to fit safety limits.";
  } else if (capacityStatus === "exceeded") {
    message = "High volume of open obligations/gaps. Immediate repair required.";
  }

  return {
    capacityStatus,
    totalGapsCount: totalGaps,
    totalObligationsCount: totalObligations,
    totalRepairItemsCount: totalRepairItems,
    isTruncated,
    message
  };
}

export function estimateTokenBudget(
  totalGaps: number,
  totalObligations: number
): TokenBudgetHint {
  const weight = totalGaps * 2 + totalObligations;
  let estimatedCategory: "low" | "medium" | "high" = "low";
  let recommendedLimit = 2000;
  let contextSizeRecommendation = "Suitable for low-context analysis.";

  if (weight > 10) {
    estimatedCategory = "high";
    recommendedLimit = 8000;
    contextSizeRecommendation = "Requires full context analysis.";
  } else if (weight > 3) {
    estimatedCategory = "medium";
    recommendedLimit = 4000;
    contextSizeRecommendation = "Suitable for medium-context analysis.";
  }

  return {
    estimatedCategory,
    recommendedLimit,
    contextSizeRecommendation
  };
}

export function truncateItems<T>(
  items: T[],
  limit: number,
  prioritizeFn: (a: T, b: T) => number
): { items: T[]; truncatedCount: number } {
  if (items.length <= limit) {
    return { items, truncatedCount: 0 };
  }
  const sorted = [...items].sort(prioritizeFn);
  return {
    items: sorted.slice(0, limit),
    truncatedCount: items.length - limit
  };
}

export function prioritizeObligations(a: { status: string }, b: { status: string }): number {
  if (a.status === "failed" && b.status !== "failed") return -1;
  if (a.status !== "failed" && b.status === "failed") return 1;
  return 0;
}

export function prioritizeProofGaps(a: { kind: string }, b: { kind: string }): number {
  const aFailed = !!FAILED_PROOF_GAP_KINDS[a.kind];
  const bFailed = !!FAILED_PROOF_GAP_KINDS[b.kind];
  if (aFailed && !bFailed) return -1;
  if (!aFailed && bFailed) return 1;
  return 0;
}

export function prioritizeRepairItems(
  a: { priority: "high" | "medium" | "low" },
  b: { priority: "high" | "medium" | "low" }
): number {
  const ranks = { high: 0, medium: 1, low: 2 };
  return ranks[a.priority] - ranks[b.priority];
}
