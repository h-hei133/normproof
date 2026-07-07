import type {
  GuardedLoopEntryAudit,
  GuardedLoopEntryResult
} from "../guarded-project-development-loop-entry-contracts/index.js";
import {
  GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION
} from "./constants.js";

export type GuardedCommandEntryOutputMode = "stdout_only" | "object_only";
export type GuardedCommandEntryPacketStatus = "empty" | "repair_required" | "blocked";
export type GuardedCommandEntryAuditStatus = "passed" | "failed";

export type CommandSafetyFlags = {
  publicCommandEntry: true;
  guardedEntryOnly: true;
  commandOutputOnly: true;
  proofEvidence: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  finalizationAllowed: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  shadowBindingIsProofEvidence: false;
};

export type RuntimeBoundaryFlags = {
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type GuardedCommandEntryPolicy = CommandSafetyFlags &
  RuntimeBoundaryFlags & {
    contract: typeof GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME;
    version: typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION;
    policyId: string;
    deterministicJson: true;
    requireSingleObservationFlow: true;
    allowStdout: boolean;
  };

export type GuardedCommandEntryInput = {
  contract: typeof GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION;
  commandRunId: string;
  loopInput: Record<string, unknown>;
  outputMode: GuardedCommandEntryOutputMode;
  createdAt: string;
};

export type GuardedCommandEntryPacket = {
  packetId: string;
  status: GuardedCommandEntryPacketStatus;
  reasonIds: string[];
  itemIds: string[];
  proofEvidence: false;
  rawContentIncluded: false;
};

export type GuardedCommandEntryOutputSummary = {
  summaryId: string;
  commandRunId: string;
  guardedStatus: GuardedLoopEntryResult["status"];
  nextAction: GuardedLoopEntryResult["nextAction"];
  shadowArtifactAvailable: boolean;
  repairReasonIds: string[];
  blockedReasonIds: string[];
  auditFailureIds: string[];
  stageResultIds: Record<string, string>;
  singleObservationFlow: boolean;
  proofSuccessClaimed: false;
};

export type GuardedCommandEntryOutput = CommandSafetyFlags &
  RuntimeBoundaryFlags & {
    contract: typeof GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME;
    version: typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION;
    commandRunId: string;
    createdAt: string;
    outputMode: GuardedCommandEntryOutputMode;
    guardedLoopEntryResult: GuardedLoopEntryResult;
    guardedLoopEntryAudit: GuardedLoopEntryAudit;
    feedbackResult: Record<string, unknown>;
    shadowArtifactName: string | null;
    shadowArtifactText: string | null;
    repairPacket: GuardedCommandEntryPacket;
    blockedPacket: GuardedCommandEntryPacket;
    summary: GuardedCommandEntryOutputSummary;
    safety: CommandSafetyFlags & RuntimeBoundaryFlags;
  };

export type GuardedCommandEntryAudit = CommandSafetyFlags &
  RuntimeBoundaryFlags & {
    auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION;
    status: GuardedCommandEntryAuditStatus;
    commandRunId: string;
    policyId: string;
    outputStatus: GuardedLoopEntryResult["status"] | "unknown";
    invalidBoundaryFlagIds: string[];
    auditFailureIds: string[];
    rawContentCarrierIds: string[];
    notes: string[];
  };

export type GuardedCommandEntryBuildLoopOutput = {
  guardedLoopEntryResult: unknown;
  guardedLoopEntryAudit: unknown;
  feedbackResult: Record<string, unknown>;
  shadowArtifactOutput?: {
    artifactName?: unknown;
    artifactText?: unknown;
  };
};
