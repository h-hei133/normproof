import type {
  GuardedCommandEntryOutput
} from "../guarded-project-development-command-entry-contracts/index.js";
import {
  RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
  DENIED_PROOF_SIGNALS
} from "./constants.js";

export type RuntimeAdmissionStatus = "continue" | "repair" | "blocked" | "failed";
export type RuntimeAdmissionAuditStatus = "passed" | "failed";
export type RuntimeAdmissionHostAction = "continue_allowed" | "repair_required" | "stop_required" | "failure_review_required";
export type RuntimeAdmissionDeniedProofSignal = typeof DENIED_PROOF_SIGNALS[number];

export type RuntimeAdmissionEnvelopeProofBoundary = {
  proofEvidence: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  finalizationAllowed: false;
  canExecuteCommand: false;
  canValidateCommandOutput: false;
  canValidateDiff: false;
  canInvokeContinuousIntegration: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  shadowBindingIsProofEvidence: false;
};

export type RuntimeAdmissionRuntimeBoundary = {
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type RuntimeAdmissionEnvelopePolicy = RuntimeAdmissionRuntimeBoundary & {
  contract: typeof RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION;
  policyId: string;
  deterministicJson: true;
  requiresGuardedCommandEntryOutput: true;
  agentWorkPacketReady: true;
  proofBoundary: RuntimeAdmissionEnvelopeProofBoundary;
};

export type RuntimeAdmissionEnvelopeInput = {
  contract: typeof RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION;
  envelopeId: string;
  createdAt: string;
  guardedCommandEntryOutput: GuardedCommandEntryOutput;
};

export type RuntimeAdmissionAllowedHostSignals = {
  admissionStatus: RuntimeAdmissionStatus;
  nextAction: GuardedCommandEntryOutput["summary"]["nextAction"];
  repairIds: string[];
  blockedIds: string[];
  stageIds: Record<string, string>;
  shadowArtifactAvailable: boolean;
};

export type RuntimeAdmissionEnvelopeSummary = {
  summaryId: string;
  envelopeId: string;
  commandRunId: string;
  admissionStatus: RuntimeAdmissionStatus;
  nextAction: GuardedCommandEntryOutput["summary"]["nextAction"];
  requiredHostActions: RuntimeAdmissionHostAction[];
  deniedProofSignals: RuntimeAdmissionDeniedProofSignal[];
  repairIdCount: number;
  blockedIdCount: number;
  stageIdCount: number;
  shadowArtifactAvailable: boolean;
  proofEvidence: false;
};

export type RuntimeAdmissionEnvelope = RuntimeAdmissionRuntimeBoundary & {
  contract: typeof RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION;
  envelopeId: string;
  commandRunId: string;
  sourceGuardedStatus: GuardedCommandEntryOutput["summary"]["guardedStatus"];
  admissionStatus: RuntimeAdmissionStatus;
  nextAction: GuardedCommandEntryOutput["summary"]["nextAction"];
  allowedHostSignals: RuntimeAdmissionAllowedHostSignals;
  requiredHostActions: RuntimeAdmissionHostAction[];
  deniedProofSignals: RuntimeAdmissionDeniedProofSignal[];
  repairIds: string[];
  blockedIds: string[];
  stageIds: Record<string, string>;
  shadowArtifactAvailable: boolean;
  proofBoundary: RuntimeAdmissionEnvelopeProofBoundary;
  createdAt: string;
  summary: RuntimeAdmissionEnvelopeSummary;
};

export type RuntimeAdmissionEnvelopeAudit = RuntimeAdmissionRuntimeBoundary & {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION;
  status: RuntimeAdmissionAuditStatus;
  envelopeId: string;
  commandRunId: string;
  policyId: string;
  admissionStatus: RuntimeAdmissionStatus | "unknown";
  invalidBoundaryFlagIds: string[];
  auditFailureIds: string[];
  rawContentCarrierIds: string[];
  notes: string[];
  proofBoundary: RuntimeAdmissionEnvelopeProofBoundary;
};
