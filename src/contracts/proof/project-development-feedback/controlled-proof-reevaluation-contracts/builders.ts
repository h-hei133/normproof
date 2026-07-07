import type { EvidenceAuthority, RunInputs, Verdict } from "../../../base/types.js";
import type { AdmittedEvidencePointer, ProofOwnedEvidenceAdmissionSet } from "../proof-owned-evidence-admission-set-contracts/index.js";
import {
  CONTROLLED_PROOF_REEVALUATION_ALLOWED_AUTHORITIES,
  PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION
} from "./constants.js";
import type {
  ControlledProjectedEvidenceInput,
  ControlledProofReevaluationDelta,
  ControlledProofReevaluationPolicy,
  ControlledRunInputsAugmentation
} from "./types.js";
import {
  controlledProofReevaluationBoundaryFlags,
  validateControlledProofReevaluationDelta,
  validateControlledProofReevaluationPolicy,
  validateControlledRunInputsAugmentation
} from "./validators.js";

export type BuildControlledRunInputsAugmentationInput = {
  augmentationId: string;
  admissionSet: ProofOwnedEvidenceAdmissionSet;
  baselineRunInputs: RunInputs;
  createdAt: string;
};

export type BuildControlledProofReevaluationDeltaInput = {
  baselineVerdictPreview: Verdict | null;
  integratedVerdictPreview: Verdict | null;
  augmentation?: ControlledRunInputsAugmentation;
  notes?: string[];
};

export function defaultControlledProofReevaluationPolicy(overrides: Partial<ControlledProofReevaluationPolicy> = {}): ControlledProofReevaluationPolicy {
  return validateControlledProofReevaluationPolicy({
    contract: PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
    policyId: "controlled_proof_reevaluation_policy",
    requiresAdmittedAdmissionSet: true,
    requiresMetadataOnlyProjection: true,
    allowedAuthorities: [...CONTROLLED_PROOF_REEVALUATION_ALLOWED_AUTHORITIES],
    requiresHashMetadata: true,
    proofBoundary: controlledProofReevaluationBoundaryFlags(),
    ...overrides
  });
}

function compactOrFallback(value: unknown, fallback: string): string {
  return isCompactIdentifier(value) ? value : fallback;
}

function safePathOrFallback(value: unknown, fallback: string): string {
  return isSafeRelativePath(value) ? value : fallback;
}

function isCompactIdentifier(value: unknown): value is string {
  return typeof value === "string" && /^[a-z][a-z0-9_-]*$/.test(value);
}

function isSafeRelativePath(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && !value.startsWith("/") && !value.includes("..") && !value.includes("\\");
}

function stringOrFallback(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function nonNegativeIntegerOrFallback(value: unknown, fallback: number): number {
  return Number.isInteger(value) && (value as number) >= 0 ? value as number : fallback;
}

function authorityOrFallback(value: unknown): EvidenceAuthority {
  return value === "A0" || value === "A1" || value === "A2" || value === "A3" || value === "A4" ? value : "A4";
}

function hashStrategyOrFallback(value: unknown): "none" | "sha256" {
  return value === "sha256" ? "sha256" : "none";
}

function isSafeProjection(pointer: Record<string, unknown>, admissionSet: ProofOwnedEvidenceAdmissionSet): boolean {
  const projection = typeof pointer.runInputsProjection === "object" && pointer.runInputsProjection !== null && !Array.isArray(pointer.runInputsProjection)
    ? pointer.runInputsProjection as Record<string, unknown>
    : {};

  return admissionSet.admissionDecision === "admitted" &&
    isCompactIdentifier(pointer.targetEvidenceId) &&
    isSafeRelativePath(pointer.normalizedPath) &&
    (pointer.authority === "A0" || pointer.authority === "A1") &&
    pointer.hashStrategy === "sha256" &&
    typeof pointer.hashValue === "string" &&
    pointer.hashValue.length > 0 &&
    projection.projectionKind === "metadata_only" &&
    projection.mutatesRunInputs === false &&
    projection.writesVerdict === false &&
    projection.writesLedger === false &&
    projection.closesObligations === false &&
    projection.runsProofReevaluation === false;
}

function projectPointer(pointer: AdmittedEvidencePointer, index: number, admissionSet: ProofOwnedEvidenceAdmissionSet): ControlledProjectedEvidenceInput {
  const rawPointer = pointer as unknown as Record<string, unknown>;
  const sourceId = compactOrFallback(rawPointer.admittedEvidencePointerId, `invalid_pointer_${index + 1}`);
  const projection: ControlledProjectedEvidenceInput = {
    projectedEvidenceInputId: `projected_${sourceId}`,
    sourceAdmittedEvidencePointerId: sourceId,
    targetEvidenceId: compactOrFallback(rawPointer.targetEvidenceId, `rejected_target_${index + 1}`),
    normalizedPath: safePathOrFallback(rawPointer.normalizedPath, `rejected/path-${index + 1}`),
    authority: authorityOrFallback(rawPointer.authority),
    hashStrategy: hashStrategyOrFallback(rawPointer.hashStrategy),
    hashValue: stringOrFallback(rawPointer.hashValue, ""),
    byteSize: nonNegativeIntegerOrFallback(rawPointer.byteSize, 0),
    projectionStatus: isSafeProjection(rawPointer, admissionSet) ? "projected" : "rejected"
  };
  return projection;
}

export function buildControlledRunInputsAugmentation(input: BuildControlledRunInputsAugmentationInput): ControlledRunInputsAugmentation {
  const admissionSet = input.admissionSet;
  const admittedPointers = Array.isArray(admissionSet.admittedEvidencePointers) ? admissionSet.admittedEvidencePointers : [];
  return validateControlledRunInputsAugmentation({
    contract: PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
    augmentationId: input.augmentationId,
    admissionSetId: compactOrFallback(admissionSet.admissionSetId, "admission_set_unknown"),
    baselineRunId: input.baselineRunInputs.runId,
    admittedEvidencePointerIds: admittedPointers.map((pointer, index) => compactOrFallback((pointer as unknown as Record<string, unknown>).admittedEvidencePointerId, `invalid_pointer_${index + 1}`)),
    projectedEvidenceInputs: admittedPointers.map((pointer, index) => projectPointer(pointer, index, admissionSet)),
    mutatesBaselineRunInputs: false,
    writesArtifacts: false,
    closesObligations: false,
    createdAt: input.createdAt
  });
}

function obligationStatusMap(verdict: Verdict): Map<string, Verdict["obligations"][number]["status"]> {
  return new Map(verdict.obligations.map((obligation) => [obligation.id, obligation.status]));
}

function verdictFingerprint(verdict: Verdict | null): string {
  if (!verdict) return "null";
  return JSON.stringify({
    status: verdict.status,
    obligations: verdict.obligations.map((obligation) => ({
      id: obligation.id,
      status: obligation.status,
      evidenceIds: obligation.evidenceIds
    }))
  });
}

export function buildControlledProofReevaluationDelta(input: BuildControlledProofReevaluationDeltaInput): ControlledProofReevaluationDelta {
  const baseline = input.baselineVerdictPreview;
  const integrated = input.integratedVerdictPreview;
  if (!baseline || !integrated) {
    return validateControlledProofReevaluationDelta({
      verdictChanged: false,
      newlySatisfiedObligationIds: [],
      stillUnsatisfiedObligationIds: [],
      newlyBoundEvidenceIds: [],
      rejectedProjectedEvidenceInputIds: input.augmentation?.projectedEvidenceInputs
        .filter((item) => item.projectionStatus === "rejected")
        .map((item) => item.projectedEvidenceInputId) ?? [],
      notes: input.notes ?? ["proof_re_evaluation_not_run"]
    });
  }

  const baselineStatuses = obligationStatusMap(baseline);
  const baselineEvidenceIds = new Set(baseline.evidence.map((evidence) => evidence.id));
  const newlySatisfiedObligationIds = integrated.obligations
    .filter((obligation) => obligation.status === "satisfied" && baselineStatuses.get(obligation.id) !== "satisfied")
    .map((obligation) => obligation.id);
  const stillUnsatisfiedObligationIds = integrated.obligations
    .filter((obligation) => obligation.status !== "satisfied")
    .map((obligation) => obligation.id);
  const newlyBoundEvidenceIds = integrated.evidence
    .filter((evidence) => !baselineEvidenceIds.has(evidence.id))
    .map((evidence) => evidence.id);
  const rejectedProjectedEvidenceInputIds = input.augmentation?.projectedEvidenceInputs
    .filter((item) => item.projectionStatus === "rejected")
    .map((item) => item.projectedEvidenceInputId) ?? [];

  return validateControlledProofReevaluationDelta({
    verdictChanged: verdictFingerprint(baseline) !== verdictFingerprint(integrated),
    newlySatisfiedObligationIds,
    stillUnsatisfiedObligationIds,
    newlyBoundEvidenceIds,
    rejectedProjectedEvidenceInputIds,
    notes: input.notes ?? ["computed_from_proof_results"]
  });
}
