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
