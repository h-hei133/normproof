import type {
  AgentResultIntake,
  PostWorkReconciliationResult
} from "../agent-result-intake-contracts/index.js";
import type {
  ProofOwnedEvidenceBindingCandidateAuthority,
  ProofOwnedEvidenceBindingCandidateHashStrategy,
  ProofOwnedEvidenceBindingCandidateResult,
  SelectedEvidenceReaderResultShape
} from "../proof-owned-evidence-binding-candidate-contracts/index.js";
import type {
  ProofOwnedBindingApprovalGateResult
} from "../proof-owned-binding-approval-gate-contracts/index.js";
import type {
  ShadowLedgerBindingResult,
  ShadowLedgerBindingResultStatus
} from "../shadow-ledger-binding-integration-contracts/index.js";
import type {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
  PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
  PROOF_OWNED_EVIDENCE_ADMISSION_AUDIT_STATUSES,
  PROOF_OWNED_EVIDENCE_ADMISSION_DECISIONS,
  REJECTED_ADMISSION_REASON_CODES
} from "./constants.js";

export type ProofOwnedEvidenceAdmissionDecision = typeof PROOF_OWNED_EVIDENCE_ADMISSION_DECISIONS[number];
export type ProofOwnedEvidenceAdmissionAuditStatus = typeof PROOF_OWNED_EVIDENCE_ADMISSION_AUDIT_STATUSES[number];
export type RejectedEvidenceAdmissionReasonCode = typeof REJECTED_ADMISSION_REASON_CODES[number];

export type ProofOwnedEvidenceAdmissionProofBoundary = {
  proofEvidence: false;
  agentOutputIsProof: false;
  observedMetadataIsProof: false;
  admissionSetIsProof: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  finalizationAllowed: false;
  canMutateRunInputs: false;
  canRunProofReevaluation: false;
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

export type ProofOwnedEvidenceAdmissionRuntimeBoundary = {
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedEvidenceAdmissionPolicy = ProofOwnedEvidenceAdmissionRuntimeBoundary & {
  contract: typeof PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION;
  policyId: string;
  requiresAcceptedReconciliation: true;
  requiresProofAdmissionReady: true;
  requiresPassedSelectedReadResult: true;
  requiresAcceptedSelectedReadItem: true;
  requiresHashMetadata: true;
  allowedAuthorities: ProofOwnedEvidenceBindingCandidateAuthority[];
  requiresAcceptedSourceEvidenceReturn: true;
  requiresReadyCandidate: true;
  requiresApprovedShadowBindingGate: true;
  allowedShadowLedgerPreviewStatuses: ShadowLedgerBindingResultStatus[];
  proofBoundary: ProofOwnedEvidenceAdmissionProofBoundary;
};

export type ProofOwnedEvidenceAdmissionInput = {
  contract: typeof PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION;
  inputId: string;
  policy: ProofOwnedEvidenceAdmissionPolicy;
  reconciliation: PostWorkReconciliationResult;
  intake: AgentResultIntake;
  postWorkSelectedReadResult: SelectedEvidenceReaderResultShape | null;
  candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  approvalGateResult: ProofOwnedBindingApprovalGateResult;
  shadowLedgerPreviewResult: ShadowLedgerBindingResult;
  admissionSetId: string;
  createdAt: string;
};

export type RunInputsProjectionMetadata = {
  projectionKind: "metadata_only";
  mayConvertLater: true;
  mutatesRunInputs: false;
  writesVerdict: false;
  writesLedger: false;
  closesObligations: false;
  runsProofReevaluation: false;
};

export type AdmittedEvidencePointer = {
  admittedEvidencePointerId: string;
  targetEvidenceId: string;
  sourceSelectedReadItemId: string;
  sourceEvidenceReturnId: string;
  normalizedPath: string;
  authority: ProofOwnedEvidenceBindingCandidateAuthority;
  byteSize: number;
  hashStrategy: ProofOwnedEvidenceBindingCandidateHashStrategy;
  hashValue: string;
  admissionReason: "accepted_observed_selected_read";
  runInputsProjection: RunInputsProjectionMetadata;
};

export type RejectedEvidenceAdmissionItem = {
  rejectedAdmissionItemId: string;
  targetEvidenceId: string;
  sourceSelectedReadItemId: string;
  sourceEvidenceReturnId: string;
  reasonCode: RejectedEvidenceAdmissionReasonCode;
};

export type AdmissionReadySource = {
  reconciliationId: string;
  proofAdmissionReady: boolean;
  postWorkSelectedReadResultId: string | null;
  candidateResultId: string;
  approvalGateResultId: string;
  shadowLedgerPreviewResultId: string;
};

export type ProofOwnedEvidenceAdmissionSet = ProofOwnedEvidenceAdmissionRuntimeBoundary & {
  contract: typeof PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION;
  admissionSetId: string;
  reconciliationId: string;
  intakeId: string;
  packetId: string;
  agentResultId: string;
  admissionDecision: ProofOwnedEvidenceAdmissionDecision;
  admittedEvidencePointers: AdmittedEvidencePointer[];
  rejectedAdmissionItems: RejectedEvidenceAdmissionItem[];
  admissionReadySource: AdmissionReadySource;
  createdAt: string;
  proofBoundary: ProofOwnedEvidenceAdmissionProofBoundary;
};

export type ProofOwnedEvidenceAdmissionAudit = ProofOwnedEvidenceAdmissionRuntimeBoundary & {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION;
  status: ProofOwnedEvidenceAdmissionAuditStatus;
  admissionSetId: string;
  policyId: string;
  reconciliationId: string;
  intakeId: string;
  admittedEvidencePointerIds: string[];
  rejectedAdmissionItemIds: string[];
  invalidBoundaryFlagIds: string[];
  bucketMismatchIds: string[];
  rawContentCarrierIds: string[];
  notes: string[];
  proofBoundary: ProofOwnedEvidenceAdmissionProofBoundary;
};
