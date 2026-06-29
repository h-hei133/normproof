import type { ArtifactRequirement, ArtifactRequirementSummary } from "./artifact-requirement-contracts.js";
import type { GateRunSummary } from "./gate-contracts.js";
import type { TaskIR } from "./task-ir-contracts.js";
import type { ProofSummary, TraceSource } from "./trace-contracts.js";

export type ReviewStatus =
  | "passed_diagnostics"
  | "failed_diagnostics"
  | "proof_not_proven"
  | "proof_failed"
  | "proof_proven";

/** Focused NormReviewResult contract. Metadata-only. */
export type NormReviewResult = {
  reviewId: string;
  taskId: string;
  normProfileId: string;
  taskIrSummary: TaskIrSummary;
  artifactRequirementSummary: ArtifactRequirementSummary;
  gateSummary: GateSummary;
  proofSummary?: ProofSummary;
  traceEventIds: string[];
  status: ReviewStatus;
  source: TraceSource;
};

export type TaskIrSummary = {
  taskId: string;
  domain: string;
  mode: string;
  riskLevel: string;
  mutationAllowed: boolean;
  normProfileId: string;
};

export type GateSummary = {
  total: number;
  pass: number;
  fail: number;
  warn: number;
  notApplicable: number;
  blockingFail: number;
};

/** Compact input for building NormReviewResult. */
export type NormReviewInput = {
  reviewId: string;
  taskIR: TaskIR;
  artifactRequirements: ArtifactRequirement[];
  gateRun?: GateRunSummary;
  proofSummary?: ProofSummary;
  traceEvents: Array<{ eventId: string }>;
  sourceKind?: string;
  sourceDetail?: string;
};
