import {
  auditProofOwnedEvidenceAdmissionSet,
  buildProofOwnedEvidenceAdmissionSet,
  defaultProofOwnedEvidenceAdmissionPolicy,
  validateProofOwnedEvidenceAdmissionPolicy,
  type ProofOwnedEvidenceAdmissionAudit,
  type ProofOwnedEvidenceAdmissionPolicy,
  type ProofOwnedEvidenceAdmissionSet
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.js";
import {
  validateAgentResultIntake,
  validatePostWorkReconciliationResult,
  type AgentResultIntake,
  type PostWorkReconciliationResult
} from "../../../contracts/proof/project-development-feedback/agent-result-intake-contracts/index.js";
import {
  validateProofOwnedEvidenceBindingCandidateResult,
  validateSelectedEvidenceReaderResultShape,
  type ProofOwnedEvidenceBindingCandidateResult,
  type SelectedEvidenceReaderResultShape
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  validateProofOwnedBindingApprovalGateResult,
  type ProofOwnedBindingApprovalGateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import {
  validateShadowLedgerBindingResult,
  type ShadowLedgerBindingResult
} from "../../../contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";

export type ProjectDevelopmentProofOwnedEvidenceAdmissionSetInput = {
  reconciliation: PostWorkReconciliationResult;
  intake: AgentResultIntake;
  postWorkSelectedReadResult: SelectedEvidenceReaderResultShape | null;
  candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  approvalGateResult: ProofOwnedBindingApprovalGateResult;
  shadowLedgerPreviewResult: ShadowLedgerBindingResult;
  policy?: ProofOwnedEvidenceAdmissionPolicy;
  inputId: string;
  admissionSetId: string;
  createdAt: string;
};

export type ProjectDevelopmentProofOwnedEvidenceAdmissionSetOutput = {
  admissionSet: ProofOwnedEvidenceAdmissionSet;
  audit: ProofOwnedEvidenceAdmissionAudit;
};

export function buildProjectDevelopmentProofOwnedEvidenceAdmissionSet(
  input: ProjectDevelopmentProofOwnedEvidenceAdmissionSetInput
): ProjectDevelopmentProofOwnedEvidenceAdmissionSetOutput {
  const policy = input.policy
    ? validateProofOwnedEvidenceAdmissionPolicy(input.policy)
    : defaultProofOwnedEvidenceAdmissionPolicy();
  const reconciliation = validatePostWorkReconciliationResult(input.reconciliation);
  const intake = validateAgentResultIntake(input.intake);
  const postWorkSelectedReadResult = input.postWorkSelectedReadResult === null
    ? null
    : validateSelectedEvidenceReaderResultShape(input.postWorkSelectedReadResult);
  const candidateResult = validateProofOwnedEvidenceBindingCandidateResult(input.candidateResult);
  const approvalGateResult = validateProofOwnedBindingApprovalGateResult(input.approvalGateResult);
  const shadowLedgerPreviewResult = validateShadowLedgerBindingResult(input.shadowLedgerPreviewResult);
  const admissionInput = {
    contract: policy.contract,
    version: policy.version,
    inputId: input.inputId,
    policy,
    reconciliation,
    intake,
    postWorkSelectedReadResult,
    candidateResult,
    approvalGateResult,
    shadowLedgerPreviewResult,
    admissionSetId: input.admissionSetId,
    createdAt: input.createdAt
  };
  const admissionSet = buildProofOwnedEvidenceAdmissionSet(admissionInput);
  return {
    admissionSet,
    audit: auditProofOwnedEvidenceAdmissionSet(policy, admissionSet)
  };
}
