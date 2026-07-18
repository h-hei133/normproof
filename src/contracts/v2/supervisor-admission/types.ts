import type {
  EvidenceAdmissionAudit,
  EvidenceAdmissionAttempt,
  EvidenceAdmissionResult
} from "../../proof/evidence-admission/index.js";
import type { EvidenceAuthority } from "../../base/types.js";
import type { WorkspaceRevision } from "../common.js";

export type SupervisorAdmissionEvidenceTargetPlan = {
  requiredEvidenceTargets: Array<{
    evidenceId: string;
    requiredAuthority: EvidenceAuthority;
  }>;
  obligationRequirements: Array<{
    obligationId: string;
    requiredEvidenceIds: string[];
    requiredAuthority: EvidenceAuthority;
  }>;
  requiredFinalCommandIds: string[];
  commandMappings: Array<{ commandId: string; argv: string[] }>;
  fingerprint: string;
};

export type SupervisorAdmissionSource = {
  sourceId: string;
  runId: string;
  manifestHash: string;
  normContextIdentity: string;
  profileSelector: string;
  profileSourceIdentity: string;
  profileSourceFingerprint: string;
  profileSourceConfirmed: boolean;
  activeRunBinding: {
    runId: string;
    manifestHash: string;
    normContextIdentity: string;
    profileSelector: string;
    profileSourceFingerprint: string;
    profileSourceIdentity: string;
    allowedCommandIds: string[];
    requiredFinalCommandIds: string[];
  };
  completionClaim: {
    recordId: string;
    candidateIdentity: string;
    runId: string;
    loopId: string;
    committedSequence: number;
    roundStorageId: string;
    roundNumber: number;
    gateId: string;
    gateDecisionId: string;
    checkpointId: string;
  } | null;
  completionCandidate: {
    runId: string;
    loopId: string;
    committedSequence: number;
    roundStorageId: string;
    roundNumber: number;
    gateId: string;
    gateDecisionId: string;
    checkpointId: string;
  } | null;
  finalCheckpoint: {
    runId: string;
    checkpointId: string;
    kind: "before" | "turn_end" | "verification" | "repair" | "final";
    workspaceRevision: WorkspaceRevision;
    taskManifestHash: string;
  } | null;
  finalGate: {
    gateId: string;
    decisionId: string;
    checkpointId: string;
    status: "continue_allowed" | "repair_required" | "blocked" | "failed";
    selectedVerificationRecordIds: string[];
  } | null;
  finalObservation: {
    observationId: string;
    runId: string;
    manifestHash: string;
    normContextIdentity: string;
    completionClaimRecordId: string;
    candidateIdentity: string;
    finalCheckpointId: string;
    finalWorkspaceRevision: WorkspaceRevision;
    finalGateId: string;
    finalVerificationRecordIds: string[];
    eligibility: "eligible" | "ineligible";
  } | null;
  evidenceTargetPlan: SupervisorAdmissionEvidenceTargetPlan;
  finalVerificationRecords: Array<{
    recordId: string;
    commandId: string;
    checkpointId: string;
    checkpointWorkspaceRevision: WorkspaceRevision;
    postExecutionWorkspaceRevision: WorkspaceRevision;
    exitCode: number;
    stdoutPointer: string;
    stderrPointer: string;
    commandPointer?: string;
    exitCodePointer?: string;
    stdoutHash: string | null;
    stderrHash: string | null;
    commandHash?: string;
    exitCodeHash?: string;
    stdoutByteSize: number | null;
    stderrByteSize: number | null;
    commandByteSize?: number;
    exitCodeByteSize?: number;
    stale: boolean;
  }>;
  confirmedWorkspaceRevision: WorkspaceRevision;
  durableSourceFingerprint: string;
  sourceStateFingerprint: string;
};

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
  sourceId: string;
  evidenceTargetPlanFingerprint: string;
  confirmedWorkspaceRevision: WorkspaceRevision;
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
  sourceId: string;
  evidenceTargetPlanFingerprint: string;
  confirmedWorkspaceRevision: WorkspaceRevision;
  sourceStateFingerprint: string;
  attemptId: string;
  resultId: string;
  auditId: string;
  proofEvidence: false;
  proofTruth: false;
};

export type SupervisorAdmissionRecord = {
  recordId: string;
  source: SupervisorAdmissionSource;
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
