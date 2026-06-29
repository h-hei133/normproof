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

const VALID_STATUSES: ReadonlySet<string> = new Set([
  "passed_diagnostics",
  "failed_diagnostics",
  "proof_not_proven",
  "proof_failed",
  "proof_proven"
]);

export function validateNormReviewResult(data: unknown): NormReviewResult {
  if (typeof data !== "object" || data === null) {
    throw new Error("NormReviewResult must be an object");
  }
  const obj = data as Record<string, unknown>;

  for (const key of ["reviewId", "taskId", "normProfileId", "taskIrSummary",
    "artifactRequirementSummary", "gateSummary", "traceEventIds", "status", "source"]) {
    if (!(key in obj)) throw new Error(`NormReviewResult missing required field: ${key}`);
  }

  if (typeof obj.reviewId !== "string" || obj.reviewId.length === 0) throw new Error("NormReviewResult.reviewId must be non-empty string");
  if (typeof obj.taskId !== "string" || obj.taskId.length === 0) throw new Error("NormReviewResult.taskId must be non-empty string");
  if (typeof obj.normProfileId !== "string" || obj.normProfileId.length === 0) throw new Error("NormReviewResult.normProfileId must be non-empty string");
  if (typeof obj.status !== "string" || !VALID_STATUSES.has(obj.status)) throw new Error(`NormReviewResult.status must be one of ${[...VALID_STATUSES].join(", ")}`);

  if (!Array.isArray(obj.traceEventIds)) throw new Error("NormReviewResult.traceEventIds must be array");
  for (const id of obj.traceEventIds) {
    if (typeof id !== "string") throw new Error("NormReviewResult.traceEventIds items must be strings");
  }

  if (typeof obj.taskIrSummary !== "object" || obj.taskIrSummary === null) throw new Error("NormReviewResult.taskIrSummary must be object");
  if (typeof obj.artifactRequirementSummary !== "object" || obj.artifactRequirementSummary === null) throw new Error("NormReviewResult.artifactRequirementSummary must be object");
  if (typeof obj.gateSummary !== "object" || obj.gateSummary === null) throw new Error("NormReviewResult.gateSummary must be object");
  if (typeof obj.source !== "object" || obj.source === null) throw new Error("NormReviewResult.source must be object");

  // Reject unknown top-level fields
  const allowed = new Set(["reviewId", "taskId", "normProfileId", "taskIrSummary",
    "artifactRequirementSummary", "gateSummary", "proofSummary", "traceEventIds", "status", "source"]);
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`NormReviewResult unknown field: ${key}`);
  }

  // Metadata-only: no raw evidence bodies, command output, or large bodies
  const json = JSON.stringify(obj);
  if (json.length > 100_000) throw new Error("NormReviewResult must be compact (<100KB)");
  if (json.includes("RAW_DATASET_SENTINEL")) throw new Error("NormReviewResult must not contain raw evidence body");
  if (json.includes("Host final answer body")) throw new Error("NormReviewResult must not contain host final answer body");

  return obj as unknown as NormReviewResult;
}
