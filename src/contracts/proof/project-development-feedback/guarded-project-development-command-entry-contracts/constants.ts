import type {
  GuardedCommandEntryOutputMode
} from "./types.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION = "0.93" as const;
export const GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME = "ProjectDevelopmentGuardedProjectDevelopmentCommandEntry" as const;

export const guardedCommandEntryPolicy = "guardedCommandEntryPolicy" as const;
export const guardedCommandEntryInput = "guardedCommandEntryInput" as const;
export const guardedCommandEntryOutput = "guardedCommandEntryOutput" as const;
export const guardedCommandEntryOutputSummary = "guardedCommandEntryOutputSummary" as const;
export const guardedCommandEntryAudit = "guardedCommandEntryAudit" as const;
export const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
export const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
export const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "evidenceContent"]);

export const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "deterministicJson",
  "requireSingleObservationFlow",
  "allowStdout",
  "publicCommandEntry",
  "guardedEntryOnly",
  "commandOutputOnly",
  "proofEvidence",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "finalizationAllowed",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

export const INPUT_KEYS = new Set(["contract", "version", "commandRunId", "loopInput", "outputMode", "createdAt"]);
export const PACKET_KEYS = new Set(["packetId", "status", "reasonIds", "itemIds", "proofEvidence", "rawContentIncluded"]);
export const SUMMARY_KEYS = new Set([
  "summaryId",
  "commandRunId",
  "guardedStatus",
  "nextAction",
  "shadowArtifactAvailable",
  "repairReasonIds",
  "blockedReasonIds",
  "auditFailureIds",
  "stageResultIds",
  "singleObservationFlow",
  "proofSuccessClaimed"
]);
export const OUTPUT_KEYS = new Set([
  "contract",
  "version",
  "commandRunId",
  "createdAt",
  "outputMode",
  "guardedLoopEntryResult",
  "guardedLoopEntryAudit",
  "feedbackResult",
  "shadowArtifactName",
  "shadowArtifactText",
  "repairPacket",
  "blockedPacket",
  "summary",
  "safety",
  ...POLICY_KEYS
]);
export const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "commandRunId",
  "policyId",
  "outputStatus",
  "invalidBoundaryFlagIds",
  "auditFailureIds",
  "rawContentCarrierIds",
  "notes",
  ...POLICY_KEYS
]);
