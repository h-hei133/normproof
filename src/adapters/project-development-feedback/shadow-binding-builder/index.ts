import {
  auditProofOwnedShadowBinding,
  buildProofOwnedShadowBindingResult,
  validateProofOwnedShadowBindingAuditResult,
  validateProofOwnedShadowBindingResult,
  type ProofOwnedShadowBindingAuditResult,
  type ProofOwnedShadowBindingPolicy,
  type ProofOwnedShadowBindingResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.js";
import {
  type ProofOwnedEvidenceBindingCandidateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  type ProofOwnedBindingDryRunFeedbackLoopResultShape,
  type ProofOwnedBindingDryRunResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.js";
import {
  type ProofOwnedBindingApprovalGateAuditResult,
  type ProofOwnedBindingApprovalGateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";

export type ProjectDevelopmentShadowBindingBuilderInput = {
  approvalGateResult: ProofOwnedBindingApprovalGateResult;
  approvalGateAudit: ProofOwnedBindingApprovalGateAuditResult;
  dryRunResult: ProofOwnedBindingDryRunResult;
  candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  feedbackLoopResult: ProofOwnedBindingDryRunFeedbackLoopResultShape;
  policy: ProofOwnedShadowBindingPolicy;
  createdAt: string;
};

export type ProjectDevelopmentShadowBindingBuilderOutput = {
  shadowBindingResult: ProofOwnedShadowBindingResult;
  shadowBindingAudit: ProofOwnedShadowBindingAuditResult;
};

export function buildProjectDevelopmentShadowBinding(
  input: ProjectDevelopmentShadowBindingBuilderInput
): ProjectDevelopmentShadowBindingBuilderOutput {
  const shadowBindingResult = validateProofOwnedShadowBindingResult(
    buildProofOwnedShadowBindingResult(
      input.policy,
      input.approvalGateResult,
      input.approvalGateAudit,
      input.dryRunResult,
      input.candidateResult,
      input.feedbackLoopResult,
      input.createdAt
    )
  );
  const shadowBindingAudit = validateProofOwnedShadowBindingAuditResult(
    auditProofOwnedShadowBinding(
      input.policy,
      shadowBindingResult,
      input.approvalGateResult,
      input.approvalGateAudit,
      input.dryRunResult,
      input.candidateResult,
      input.feedbackLoopResult
    )
  );
  return { shadowBindingResult, shadowBindingAudit };
}
