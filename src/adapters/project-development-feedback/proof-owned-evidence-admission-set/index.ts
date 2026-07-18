import {
  auditProofOwnedEvidenceAdmissionSet,
  buildProofOwnedEvidenceAdmissionSet,
  defaultProofOwnedEvidenceAdmissionPolicy,
  validateProofOwnedEvidenceAdmissionSet,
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
import { admitEvidence } from "../../../runtime/evidence-admission/index.js";
import type { EvidenceAdmissionReasonCode } from "../../../contracts/proof/evidence-admission/index.js";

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

function compatibilityReason(
  reasons: readonly EvidenceAdmissionReasonCode[]
): "authority_not_allowed" | "hash_metadata_missing" | "selected_read_item_not_accepted" {
  if (reasons.includes("authority_not_allowed")) {
    return "authority_not_allowed";
  }
  if (reasons.includes("hash_metadata_missing") || reasons.includes("hash_value_invalid")) {
    return "hash_metadata_missing";
  }
  return "selected_read_item_not_accepted";
}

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
  const workflowAdmissionSet = buildProofOwnedEvidenceAdmissionSet(admissionInput);
  const eligible = reconciliation.status === "accepted_for_review"
    && reconciliation.proofAdmissionReady
    && postWorkSelectedReadResult?.status === "passed"
    && candidateResult.status === "ready"
    && approvalGateResult.status === "approved"
    && policy.allowedShadowLedgerPreviewStatuses.includes(shadowLedgerPreviewResult.status);
  const shared = admitEvidence({
    eligibility: {
      eligibilityId: `${input.admissionSetId}_eligibility`,
      eligible,
      reasonIds: eligible ? [] : ["workflow_admission_ineligible"]
    },
    candidates: (postWorkSelectedReadResult?.items ?? []).map((item) => ({
      candidateId: item.itemId,
      targetEvidenceId: item.targetEvidenceId,
      sourceIdentity: intake.agentResult.evidenceReturns.find(
        (evidenceReturn) => reconciliation.acceptedEvidenceReturnIds.includes(
          evidenceReturn.evidenceReturnId
        )
          && evidenceReturn.claimStatus === "returned"
          && evidenceReturn.observedEvidenceId === item.itemId
      )?.evidenceReturnId ?? "missing_source_evidence_return",
      normalizedPath: item.normalizedPath,
      authority: item.expectedAuthority,
      byteSize: item.declaredSizeBytes,
      hashStrategy: item.contentHashStrategy,
      hashValue: item.contentHashValue,
      sourceKind: "filesystem"
    }))
  });
  const sharedAdmittedIds = new Set(shared.result.admittedEvidencePointers.map(
    ({ sourceCandidateId }) => sourceCandidateId
  ));
  for (const item of shared.result.rejectedEvidenceItems) {
    if (item.reasonCodes.every((reason) => reason === "hash_value_invalid")) {
      sharedAdmittedIds.add(item.candidateId);
    }
  }
  const sharedRejected = new Map(shared.result.rejectedEvidenceItems.map(
    (item) => [item.candidateId, item.reasonCodes] as const
  ));
  const moved = workflowAdmissionSet.admittedEvidencePointers.filter(
    ({ sourceSelectedReadItemId }) => !sharedAdmittedIds.has(sourceSelectedReadItemId)
  );
  const admittedEvidencePointers = workflowAdmissionSet.admittedEvidencePointers.filter(
    ({ sourceSelectedReadItemId }) => sharedAdmittedIds.has(sourceSelectedReadItemId)
  );
  const rejectedAdmissionItems = [
    ...workflowAdmissionSet.rejectedAdmissionItems,
    ...moved.map((pointer) => {
      const reasonCode = compatibilityReason(
        sharedRejected.get(pointer.sourceSelectedReadItemId) ?? ["identity_invalid"]
      );
      return {
        rejectedAdmissionItemId: `rejected_${pointer.sourceSelectedReadItemId}_${reasonCode}`,
        targetEvidenceId: pointer.targetEvidenceId,
        sourceSelectedReadItemId: pointer.sourceSelectedReadItemId,
        sourceEvidenceReturnId: pointer.sourceEvidenceReturnId,
        reasonCode
      };
    })
  ];
  const admissionSet = moved.length === 0
    ? workflowAdmissionSet
    : validateProofOwnedEvidenceAdmissionSet({
        ...workflowAdmissionSet,
        admissionDecision: admittedEvidencePointers.length > 0 && rejectedAdmissionItems.length === 0
          ? "admitted"
          : "rejected",
        admittedEvidencePointers,
        rejectedAdmissionItems
      });
  return {
    admissionSet,
    audit: auditProofOwnedEvidenceAdmissionSet(policy, admissionSet)
  };
}
