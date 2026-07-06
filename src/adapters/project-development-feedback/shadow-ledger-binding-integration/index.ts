import {
  auditShadowLedgerBinding,
  buildShadowLedgerBindingResult,
  validateShadowLedgerBindingAuditResult,
  validateShadowLedgerBindingResult,
  type ShadowLedgerBindingAuditResult,
  type ShadowLedgerBindingPolicy,
  type ShadowLedgerBindingResult,
  type ShadowObligationProjection
} from "../../../contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";
import {
  type ProofOwnedShadowBindingAuditResult,
  type ProofOwnedShadowBindingResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-shadow-binding-record-contracts/index.js";
import {
  type ProofOwnedBindingApprovalGateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import {
  type ProofOwnedEvidenceBindingCandidateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  type ProofOwnedBindingDryRunFeedbackLoopResultShape
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-dry-run-contracts/index.js";

export type ProjectDevelopmentShadowLedgerBindingIntegrationInput = {
  shadowBindingResult: ProofOwnedShadowBindingResult;
  shadowBindingAudit: ProofOwnedShadowBindingAuditResult;
  approvalGateResult: ProofOwnedBindingApprovalGateResult;
  candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  feedbackLoopResult: ProofOwnedBindingDryRunFeedbackLoopResultShape;
  obligationProjections: ShadowObligationProjection[];
  policy: ShadowLedgerBindingPolicy;
  createdAt: string;
};

export type ProjectDevelopmentShadowLedgerBindingIntegrationOutput = {
  shadowLedgerBindingResult: ShadowLedgerBindingResult;
  shadowLedgerBindingAudit: ShadowLedgerBindingAuditResult;
};

export function buildProjectDevelopmentShadowLedgerBindingIntegration(
  input: ProjectDevelopmentShadowLedgerBindingIntegrationInput
): ProjectDevelopmentShadowLedgerBindingIntegrationOutput {
  const shadowLedgerBindingResult = validateShadowLedgerBindingResult(
    buildShadowLedgerBindingResult(
      input.policy,
      input.shadowBindingResult,
      input.shadowBindingAudit,
      input.approvalGateResult,
      input.candidateResult,
      input.feedbackLoopResult,
      input.obligationProjections,
      input.createdAt
    )
  );
  const shadowLedgerBindingAudit = validateShadowLedgerBindingAuditResult(
    auditShadowLedgerBinding(
      input.policy,
      shadowLedgerBindingResult,
      input.shadowBindingResult,
      input.shadowBindingAudit,
      input.approvalGateResult,
      input.candidateResult,
      input.feedbackLoopResult,
      input.obligationProjections
    )
  );
  return { shadowLedgerBindingResult, shadowLedgerBindingAudit };
}
