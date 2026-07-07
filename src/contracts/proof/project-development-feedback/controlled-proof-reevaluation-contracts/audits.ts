import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
  PROOF_BOUNDARY_KEYS,
  RAW_CONTENT_CARRIER_KEYS
} from "./constants.js";
import type {
  ControlledProofReevaluationAudit,
  ControlledProofReevaluationPolicy,
  ControlledProofReevaluationResult
} from "./types.js";
import {
  controlledProofReevaluationBoundaryFlags,
  findControlledProofReevaluationRawContentCarrierIds,
  validateControlledProofReevaluationAudit,
  validateControlledProofReevaluationPolicy,
  validateControlledProofReevaluationResult
} from "./validators.js";

function rawInvalidBoundaryFlags(data: unknown): string[] {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return [];
  const boundary = (data as Record<string, unknown>).proofBoundary;
  if (typeof boundary !== "object" || boundary === null || Array.isArray(boundary)) return [];
  return Object.entries(boundary as Record<string, unknown>)
    .filter(([key, value]) => PROOF_BOUNDARY_KEYS.has(key) && value !== false)
    .map(([key]) => key);
}

function invalidBoundaryFlags(boundary: Record<string, false>): string[] {
  return Object.entries(boundary)
    .filter(([, value]) => value !== false)
    .map(([key]) => key);
}

function stripRawContentCarriers(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  if (Array.isArray(value)) return value.map(stripRawContentCarriers);
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !RAW_CONTENT_CARRIER_KEYS.has(key))
      .map(([key, nested]) => [key, stripRawContentCarriers(nested)])
  );
}

export function auditControlledProofReevaluation(
  resultData: unknown,
  policyData?: unknown
): ControlledProofReevaluationAudit {
  const policy: ControlledProofReevaluationPolicy = policyData
    ? validateControlledProofReevaluationPolicy(policyData)
    : {
        contract: "ProjectDevelopmentControlledProofReevaluation",
        version: "0.98",
        policyId: "controlled_proof_reevaluation_policy",
        requiresAdmittedAdmissionSet: true,
        requiresMetadataOnlyProjection: true,
        allowedAuthorities: ["A0", "A1"],
        requiresHashMetadata: true,
        proofBoundary: controlledProofReevaluationBoundaryFlags()
      };
  const rawBoundaryFlagIds = rawInvalidBoundaryFlags(resultData);
  const rawContentCarrierIds = findControlledProofReevaluationRawContentCarrierIds(resultData);
  const safeResultData = typeof resultData === "object" && resultData !== null && !Array.isArray(resultData)
    ? stripRawContentCarriers({ ...resultData, proofBoundary: controlledProofReevaluationBoundaryFlags() })
    : resultData;
  const result: ControlledProofReevaluationResult = validateControlledProofReevaluationResult(safeResultData);
  const invalidBoundaryFlagIds = [...new Set([...rawBoundaryFlagIds, ...invalidBoundaryFlags(result.proofBoundary)])];
  const rejectedProjectedEvidenceInputIds = result.augmentation.projectedEvidenceInputs
    .filter((item) => item.projectionStatus === "rejected")
    .map((item) => item.projectedEvidenceInputId);
  const status = invalidBoundaryFlagIds.length === 0 && rawContentCarrierIds.length === 0 ? "passed" : "failed";

  return validateControlledProofReevaluationAudit({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
    status,
    resultId: result.resultId,
    admissionSetId: result.admissionSetId,
    baselineRunId: result.baselineRunId,
    policyId: policy.policyId,
    augmentationId: result.augmentation.augmentationId,
    projectedEvidenceInputIds: result.augmentation.projectedEvidenceInputs.map((item) => item.projectedEvidenceInputId),
    rejectedProjectedEvidenceInputIds,
    invalidBoundaryFlagIds,
    rawContentCarrierIds,
    notes: result.status === "blocked"
      ? ["Controlled proof re-evaluation was blocked before proof preview recomputation."]
      : ["Controlled proof re-evaluation audit preserves proof truth boundaries."],
    proofBoundary: controlledProofReevaluationBoundaryFlags(),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noArtifactWrite: true
  });
}
