import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
  PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
  auditProofOwnedEvidenceAdmissionSet,
  defaultProofOwnedEvidenceAdmissionPolicy,
  proofOwnedEvidenceAdmissionBoundaryFlags,
  proofOwnedEvidenceAdmissionRuntimeBoundaryFlags,
  validateProofOwnedEvidenceAdmissionInput,
  validateProofOwnedEvidenceAdmissionSet,
  validateProofOwnedEvidenceAdmissionPolicy,
  type ProofOwnedEvidenceAdmissionAudit,
  type ProofOwnedEvidenceAdmissionPolicy,
  type ProofOwnedEvidenceAdmissionSet,
  type RejectedEvidenceAdmissionItem
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-admission-set-contracts/index.js";
import {
  type AgentResultIntake,
  type PostWorkReconciliationResult
} from "../../../contracts/proof/project-development-feedback/agent-result-intake-contracts/index.js";
import {
  type ProofOwnedEvidenceBindingCandidateResult,
  type SelectedEvidenceReaderResultShape
} from "../../../contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";
import {
  type ProofOwnedBindingApprovalGateResult
} from "../../../contracts/proof/project-development-feedback/proof-owned-binding-approval-gate-contracts/index.js";
import {
  type ShadowLedgerBindingResult
} from "../../../contracts/proof/project-development-feedback/shadow-ledger-binding-integration-contracts/index.js";
import { validateEvidenceAdmissionOutputPair } from "../../../contracts/proof/evidence-admission/index.js";
import { admitEvidence } from "../../../runtime/evidence-admission/index.js";
import {
  admittedPointer,
  compareText,
  compatibilityReason,
  rejectedItem,
  sharedAdmissionPolicy,
  sharedHashValue
} from "./translation.js";
import {
  acceptedEvidenceReturnFor,
  compatibilityDecision,
  workflowReason,
  type EligibleItem
} from "./workflow.js";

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
  const validated = validateProofOwnedEvidenceAdmissionInput({
    contract: policy.contract,
    version: policy.version,
    inputId: input.inputId,
    policy,
    reconciliation: input.reconciliation,
    intake: input.intake,
    postWorkSelectedReadResult: input.postWorkSelectedReadResult,
    candidateResult: input.candidateResult,
    approvalGateResult: input.approvalGateResult,
    shadowLedgerPreviewResult: input.shadowLedgerPreviewResult,
    admissionSetId: input.admissionSetId,
    createdAt: input.createdAt
  });
  const {
    reconciliation,
    intake,
    postWorkSelectedReadResult: selectedReadResult,
    candidateResult,
    approvalGateResult,
    shadowLedgerPreviewResult
  } = validated;

  const eligibleItems: EligibleItem[] = [];
  const workflowRejected: RejectedEvidenceAdmissionItem[] = [];
  for (const item of selectedReadResult?.items ?? []) {
    const reason = selectedReadResult === null
      ? "required_observation_missing"
      : workflowReason(
          policy,
          reconciliation,
          intake,
          selectedReadResult,
          candidateResult,
          approvalGateResult,
          shadowLedgerPreviewResult,
          item
        );
    const evidenceReturn = acceptedEvidenceReturnFor(reconciliation, intake, item);
    if (reason || !evidenceReturn) {
      workflowRejected.push(rejectedItem(
        item,
        evidenceReturn?.evidenceReturnId ?? "missing_source_evidence_return",
        reason ?? "source_evidence_return_not_accepted"
      ));
    } else {
      eligibleItems.push({ item, evidenceReturn });
    }
  }

  const sharedOutput = admitEvidence({
    policy: sharedAdmissionPolicy(policy),
    eligibility: {
      eligibilityId: `${input.admissionSetId}_eligibility`,
      eligible: true,
      reasonIds: []
    },
    candidates: eligibleItems.map(({ item, evidenceReturn }) => ({
      candidateId: item.itemId,
      targetEvidenceId: item.targetEvidenceId,
      sourceIdentity: evidenceReturn.evidenceReturnId,
      normalizedPath: item.normalizedPath,
      authority: item.expectedAuthority,
      byteSize: item.declaredSizeBytes,
      hashStrategy: item.contentHashStrategy,
      hashValue: sharedHashValue(policy, item),
      sourceKind: "filesystem"
    }))
  });
  const shared = validateEvidenceAdmissionOutputPair(
    sharedOutput.attempt,
    sharedOutput.result,
    sharedOutput.audit
  );

  const eligibleById = new Map(eligibleItems.map((entry) => [entry.item.itemId, entry] as const));
  const settledIds = new Set<string>();
  const admittedEvidencePointers = shared.audit.status === "passed"
    ? shared.result.admittedEvidencePointers.flatMap((pointer) => {
        const entry = eligibleById.get(pointer.sourceCandidateId);
        if (!entry) return [];
        settledIds.add(pointer.sourceCandidateId);
        return [admittedPointer(entry)];
      })
    : [];
  const sharedRejected = shared.audit.status === "passed"
    ? shared.result.rejectedEvidenceItems.flatMap((item) => {
        const entry = eligibleById.get(item.candidateId);
        if (!entry) return [];
        settledIds.add(item.candidateId);
        return [rejectedItem(
          entry.item,
          entry.evidenceReturn.evidenceReturnId,
          compatibilityReason(item.reasonCodes)
        )];
      })
    : [];
  const unsettledRejected = eligibleItems
    .filter((entry) => !settledIds.has(entry.item.itemId))
    .map((entry) => rejectedItem(
      entry.item,
      entry.evidenceReturn.evidenceReturnId,
      "selected_read_item_not_accepted"
    ));

  admittedEvidencePointers.sort((left, right) =>
    compareText(left.targetEvidenceId, right.targetEvidenceId)
      || compareText(left.sourceSelectedReadItemId, right.sourceSelectedReadItemId)
  );
  const rejectedAdmissionItems = [
    ...workflowRejected,
    ...sharedRejected,
    ...unsettledRejected
  ].sort((left, right) =>
    compareText(left.targetEvidenceId, right.targetEvidenceId)
      || compareText(left.sourceSelectedReadItemId, right.sourceSelectedReadItemId)
      || compareText(left.rejectedAdmissionItemId, right.rejectedAdmissionItemId)
  );

  const admissionSet = validateProofOwnedEvidenceAdmissionSet({
    contract: PROJECT_DEVELOPMENT_PROOF_OWNED_EVIDENCE_ADMISSION_SET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_ADMISSION_SET_VERSION,
    admissionSetId: input.admissionSetId,
    reconciliationId: reconciliation.reconciliationId,
    intakeId: reconciliation.intakeId,
    packetId: reconciliation.packetId,
    agentResultId: reconciliation.agentResultId,
    admissionDecision: compatibilityDecision(
      reconciliation,
      selectedReadResult,
      candidateResult,
      approvalGateResult,
      shadowLedgerPreviewResult,
      admittedEvidencePointers,
      rejectedAdmissionItems
    ),
    admittedEvidencePointers,
    rejectedAdmissionItems,
    admissionReadySource: {
      reconciliationId: reconciliation.reconciliationId,
      proofAdmissionReady: reconciliation.proofAdmissionReady,
      postWorkSelectedReadResultId: selectedReadResult?.resultId ?? null,
      candidateResultId: candidateResult.resultId,
      approvalGateResultId: approvalGateResult.resultId,
      shadowLedgerPreviewResultId: shadowLedgerPreviewResult.resultId
    },
    createdAt: input.createdAt,
    proofBoundary: proofOwnedEvidenceAdmissionBoundaryFlags(),
    ...proofOwnedEvidenceAdmissionRuntimeBoundaryFlags()
  });
  return {
    admissionSet,
    audit: auditProofOwnedEvidenceAdmissionSet(policy, admissionSet)
  };
}
