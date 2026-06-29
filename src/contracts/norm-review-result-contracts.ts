import type { ProofSummary, TraceSource } from "./trace-contracts.js";
import type { TaskIR } from "./task-ir-contracts.js";
import type { ArtifactRequirement } from "../engine/artifact-requirement-compiler.js";
import type { GateRunSummary } from "./gate-contracts.js";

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
  taskIrSummary: string;
  artifactRequirementSummary: string;
  gateSummary: string;
  proofSummary?: ProofSummary;
  traceEventIds: string[];
  status: ReviewStatus;
  source: TraceSource;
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
