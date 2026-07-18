import type {
  EvidenceAdmissionAudit,
  EvidenceAdmissionAttempt,
  EvidenceAdmissionResult
} from "../../proof/evidence-admission/index.js";
import type { WorkspaceRevision } from "../common.js";

export type SupervisorAdmissionEligibility = {
  eligibilityId: string;
  runId: string;
  manifestHash: string;
  normContextIdentity: string;
  profileSelector: string;
  profileSourceIdentity: string;
  profileSourceFingerprint: string;
  completionClaimRecordId: string | null;
  completionCandidateIdentity: string | null;
  finalCheckpointId: string | null;
  finalWorkspaceRevision: WorkspaceRevision | null;
  finalGateId: string | null;
  finalGateDecisionId: string | null;
  finalObservationId: string | null;
  finalObservationEligibility: "eligible" | "ineligible" | null;
  requiredVerificationRecordIds: string[];
  sourceStateFingerprint: string;
  eligible: boolean;
  reasonIds: string[];
  proofEvidence: false;
  proofTruth: false;
};

export type SupervisorAdmissionBinding = {
  runId: string;
  manifestHash: string;
  normContextIdentity: string;
  profileSourceFingerprint: string;
  completionClaimRecordId: string | null;
  completionCandidateIdentity: string | null;
  finalCheckpointId: string | null;
  finalGateId: string | null;
  finalGateDecisionId: string | null;
  finalObservationId: string | null;
  requiredVerificationRecordIds: string[];
  sourceStateFingerprint: string;
  attemptId: string;
  resultId: string;
  auditId: string;
  proofEvidence: false;
  proofTruth: false;
};

export type SupervisorAdmissionRecord = {
  recordId: string;
  eligibility: SupervisorAdmissionEligibility;
  attempt: EvidenceAdmissionAttempt;
  result: EvidenceAdmissionResult;
  audit: EvidenceAdmissionAudit;
  binding: SupervisorAdmissionBinding;
  proofEvidence: false;
  proofTruth: false;
  canMutateRunInputs: false;
  canEvaluateProof: false;
  canCloseObligations: false;
  canWriteVerdict: false;
  canWriteLedger: false;
  canPublishArtifacts: false;
  canEnforcePolicy: false;
};
