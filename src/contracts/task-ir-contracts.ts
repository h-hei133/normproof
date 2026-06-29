import type { EvidenceAuthority, VerdictStatus } from "./types.js";

/**
 * Task IR — a compact, structured representation of the task.
 * It decouples user intent from execution mechanics.
 * Must not contain raw task body, raw evidence body, command output,
 * report body, host final answer body, or adapter-local state.
 */
export type TaskIR = {
  taskId: string;
  domain: string;
  mode: string;
  riskLevel: TaskRiskLevel;
  mutationAllowed: boolean;
  normProfileId: string;
  requiredEvidenceIds: string[];
  requiredArtifactIds: string[];
  requiredGateIds: string[];
  humanReviewRequired: boolean;
  nonGoals: string[];
  source: TaskIRSource;
};

export type TaskRiskLevel = "low" | "medium" | "high" | "critical";

/** Compact source metadata for Task IR. Must not carry raw body text. */
export type TaskIRSource = {
  kind: string;
  detail?: string;
};

/** Compact inputs for building a Task IR deterministically. */
export type TaskIRInput = {
  taskId: string;
  domain: string;
  mode: string;
  mutationAllowed: boolean;
  normProfileId: string;
  requiredEvidenceIds: string[];
  requiredArtifactIds?: string[];
  requiredGateIds?: string[];
  humanReviewRequired?: boolean;
  nonGoals?: string[];
  riskLevel?: TaskRiskLevel;
  sourceKind?: string;
};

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
 */
export function buildTaskIR(input: TaskIRInput): TaskIR {
  return {
    taskId: input.taskId,
    domain: input.domain,
    mode: input.mode,
    riskLevel: input.riskLevel ?? deriveRiskLevel(input),
    mutationAllowed: input.mutationAllowed,
    normProfileId: input.normProfileId,
    requiredEvidenceIds: input.requiredEvidenceIds,
    requiredArtifactIds: input.requiredArtifactIds ?? input.requiredEvidenceIds,
    requiredGateIds: input.requiredGateIds ?? [],
    humanReviewRequired: input.humanReviewRequired ?? false,
    nonGoals: input.nonGoals ?? [],
    source: {
      kind: input.sourceKind ?? "task-ir-builder",
      detail: `built for task ${input.taskId}`
    }
  };
}
