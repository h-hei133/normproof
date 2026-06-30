import type { TaskIR, TaskIRInput, TaskRiskLevel } from "../../contracts/proof/task-ir-contracts.js";
import { compactText, COMPACT_SOURCE_DETAIL_MAX } from "../../contracts/base/compact-text.js";

const HIGH_RISK_DOMAINS: ReadonlySet<string> = new Set([
  "biological-safety",
  "medical-safety",
  "critical-infrastructure"
]);

function deriveRiskLevel(input: TaskIRInput): TaskRiskLevel {
  if (HIGH_RISK_DOMAINS.has(input.domain)) return "high";
  if (input.humanReviewRequired) return "medium";
  return "low";
}

/**
 * Deterministic Task IR builder.
 * No model classifier, no external calls, no filesystem scan, no host tool call,
 * no raw evidence loading, and no change to RunInputs or terminal verdict behavior.
 *
 * Applies compactText guard on metadata fields so long or unsafe task id, domain,
 * mode, norm profile id, source detail, and non-goals cannot carry raw bodies.
 */
export function buildTaskIR(input: TaskIRInput): TaskIR {
  const nonGoals = (input.nonGoals ?? []).map((g) => compactText(g, 200, "non-goal"));
  const sourceDetail = compactText(
    `built for task ${input.taskId}`,
    COMPACT_SOURCE_DETAIL_MAX,
    "source.detail"
  );

  return {
    taskId: compactText(input.taskId, 200, "taskId"),
    domain: compactText(input.domain, 100, "domain"),
    mode: compactText(input.mode, 100, "mode"),
    riskLevel: input.riskLevel ?? deriveRiskLevel(input),
    mutationAllowed: input.mutationAllowed,
    normProfileId: compactText(input.normProfileId, 200, "normProfileId"),
    requiredEvidenceIds: input.requiredEvidenceIds,
    requiredArtifactIds: input.requiredArtifactIds ?? input.requiredEvidenceIds,
    requiredGateIds: input.requiredGateIds ?? [],
    humanReviewRequired: input.humanReviewRequired ?? false,
    nonGoals,
    source: {
      kind: compactText(input.sourceKind ?? "task-ir-builder", COMPACT_SOURCE_DETAIL_MAX, "source.kind"),
      detail: sourceDetail
    }
  };
}
