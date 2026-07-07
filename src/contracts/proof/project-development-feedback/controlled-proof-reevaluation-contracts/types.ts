import type { EvidenceAuthority, RunInputs, Verdict } from "../../../base/types.js";
import type { ProofOwnedEvidenceAdmissionSet } from "../proof-owned-evidence-admission-set-contracts/index.js";
import type {
  CONTROLLED_PROJECTED_EVIDENCE_INPUT_STATUSES,
  CONTROLLED_PROOF_REEVALUATION_AUDIT_STATUSES,
  CONTROLLED_PROOF_REEVALUATION_HASH_STRATEGIES,
  CONTROLLED_PROOF_REEVALUATION_STATUSES,
  PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION
} from "./constants.js";

export type ControlledProofReevaluationStatus = typeof CONTROLLED_PROOF_REEVALUATION_STATUSES[number];
export type ControlledProofReevaluationAuditStatus = typeof CONTROLLED_PROOF_REEVALUATION_AUDIT_STATUSES[number];
export type ControlledProjectedEvidenceInputStatus = typeof CONTROLLED_PROJECTED_EVIDENCE_INPUT_STATUSES[number];
export type ControlledProofReevaluationHashStrategy = typeof CONTROLLED_PROOF_REEVALUATION_HASH_STRATEGIES[number];

export type ControlledProofReevaluationProofBoundary = {
  admissionSetIsProof: false;
  canPatchLedger: false;
  canWriteLedger: false;
  canWriteVerdict: false;
  canCloseObligationsByAdapter: false;
  canMutateBaselineRunInputs: false;
  canExecuteAgent: false;
  canExecuteCommand: false;
  canValidateCommandOutput: false;
  canValidateDiff: false;
  canInvokeContinuousIntegration: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  shadowBindingIsProofEvidence: false;
};

export type ControlledProofReevaluationRuntimeBoundary = {
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noArtifactWrite: true;
};

export type ControlledProofReevaluationPolicy = {
  contract: typeof PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION;
  policyId: string;
  requiresAdmittedAdmissionSet: true;
  requiresMetadataOnlyProjection: true;
  allowedAuthorities: Extract<EvidenceAuthority, "A0" | "A1">[];
  requiresHashMetadata: true;
  proofBoundary: ControlledProofReevaluationProofBoundary;
};

export type ControlledProofReevaluationInput = {
  contract: typeof PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION;
  inputId: string;
  policy: ControlledProofReevaluationPolicy;
  admissionSet: ProofOwnedEvidenceAdmissionSet;
  baselineRunInputs: RunInputs;
  resultId: string;
  augmentationId: string;
  createdAt: string;
};

export type ControlledProjectedEvidenceInput = {
  projectedEvidenceInputId: string;
  sourceAdmittedEvidencePointerId: string;
  targetEvidenceId: string;
  normalizedPath: string;
  authority: EvidenceAuthority;
  hashStrategy: ControlledProofReevaluationHashStrategy;
  hashValue: string;
  byteSize: number;
  projectionStatus: ControlledProjectedEvidenceInputStatus;
};

export type ControlledRunInputsAugmentation = {
  contract: typeof PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION;
  augmentationId: string;
  admissionSetId: string;
  baselineRunId: string;
  admittedEvidencePointerIds: string[];
  projectedEvidenceInputs: ControlledProjectedEvidenceInput[];
  mutatesBaselineRunInputs: false;
  writesArtifacts: false;
  closesObligations: false;
  createdAt: string;
};

export type ControlledProofReevaluationDelta = {
  verdictChanged: boolean;
  newlySatisfiedObligationIds: string[];
  stillUnsatisfiedObligationIds: string[];
  newlyBoundEvidenceIds: string[];
  rejectedProjectedEvidenceInputIds: string[];
  notes: string[];
};

export type ControlledProofReevaluationResult = ControlledProofReevaluationRuntimeBoundary & {
  contract: typeof PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION;
  resultId: string;
  admissionSetId: string;
  baselineRunId: string;
  status: ControlledProofReevaluationStatus;
  augmentation: ControlledRunInputsAugmentation;
  baselineVerdictPreview: Verdict | null;
  integratedVerdictPreview: Verdict | null;
  baselineLedgerPreview: unknown | null;
  integratedLedgerPreview: unknown | null;
  delta: ControlledProofReevaluationDelta;
  createdAt: string;
  proofBoundary: ControlledProofReevaluationProofBoundary;
};

export type ControlledProofReevaluationAudit = ControlledProofReevaluationRuntimeBoundary & {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION;
  status: ControlledProofReevaluationAuditStatus;
  resultId: string;
  admissionSetId: string;
  baselineRunId: string;
  policyId: string;
  augmentationId: string;
  projectedEvidenceInputIds: string[];
  rejectedProjectedEvidenceInputIds: string[];
  invalidBoundaryFlagIds: string[];
  rawContentCarrierIds: string[];
  notes: string[];
  proofBoundary: ControlledProofReevaluationProofBoundary;
};
