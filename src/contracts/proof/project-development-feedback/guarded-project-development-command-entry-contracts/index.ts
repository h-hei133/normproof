import {
  validateGuardedLoopEntryAudit,
  validateGuardedLoopEntryResult,
  type GuardedLoopEntryAudit,
  type GuardedLoopEntryResult
} from "../guarded-project-development-loop-entry-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION = "0.93" as const;
export const GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME = "ProjectDevelopmentGuardedProjectDevelopmentCommandEntry" as const;

export const guardedCommandEntryPolicy = "guardedCommandEntryPolicy" as const;
export const guardedCommandEntryInput = "guardedCommandEntryInput" as const;
export const guardedCommandEntryOutput = "guardedCommandEntryOutput" as const;
export const guardedCommandEntryOutputSummary = "guardedCommandEntryOutputSummary" as const;
export const guardedCommandEntryAudit = "guardedCommandEntryAudit" as const;

export type GuardedCommandEntryOutputMode = "stdout_only" | "object_only";
export type GuardedCommandEntryPacketStatus = "empty" | "repair_required" | "blocked";
export type GuardedCommandEntryAuditStatus = "passed" | "failed";

type CommandSafetyFlags = {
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

type RuntimeBoundaryFlags = {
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

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "evidenceContent"]);

const POLICY_KEYS = new Set([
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

const INPUT_KEYS = new Set(["contract", "version", "commandRunId", "loopInput", "outputMode", "createdAt"]);
const PACKET_KEYS = new Set(["packetId", "status", "reasonIds", "itemIds", "proofEvidence", "rawContentIncluded"]);
const SUMMARY_KEYS = new Set([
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
const OUTPUT_KEYS = new Set([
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
const AUDIT_KEYS = new Set([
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

function safetyFlags(): CommandSafetyFlags & RuntimeBoundaryFlags {
  return {
    publicCommandEntry: true,
    guardedEntryOnly: true,
    commandOutputOnly: true,
    proofEvidence: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function requireObj(data: unknown, name: string): Record<string, unknown> {
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error(`${name} must be object`);
  return data as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, keys: Set<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!keys.has(key)) throw new Error(`${name} has unknown key ${key}`);
  }
}

function requireStr(data: unknown, name: string): string {
  if (typeof data !== "string" || data.length === 0) throw new Error(`${name} must be string`);
  return data;
}

function requireCompactId(data: unknown, name: string): string {
  const value = requireStr(data, name);
  if (!COMPACT_IDENTIFIER.test(value)) throw new Error(`${name} must be compact identifier`);
  return value;
}

function requireIsoTimestamp(data: unknown, name: string): string {
  const value = requireStr(data, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(value) || Number.isNaN(Date.parse(value))) throw new Error(`${name} must be ISO timestamp`);
  return value;
}

function requireVersion(data: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION {
  if (data !== PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION) throw new Error(`${name} must be 0.93`);
  return PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION;
}

function requireContract(data: unknown, name: string): typeof GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME {
  if (data !== GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME) throw new Error(`${name} must match contract`);
  return GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME;
}

function requireTrue(data: unknown, name: string): true {
  if (data !== true) throw new Error(`${name} must be true`);
  return true;
}

function requireFalse(data: unknown, name: string): false {
  if (data !== false) throw new Error(`${name} must be false`);
  return false;
}

function requireBoolean(data: unknown, name: string): boolean {
  if (typeof data !== "boolean") throw new Error(`${name} must be boolean`);
  return data;
}

function requireOutputMode(data: unknown, name: string): GuardedCommandEntryOutputMode {
  if (data === "stdout_only" || data === "object_only") return data;
  throw new Error(`${name} must be supported output mode`);
}

function requireGuardedStatus(data: unknown, name: string): GuardedLoopEntryResult["status"] {
  if (data === "guarded_continue" || data === "guarded_repair" || data === "guarded_blocked" || data === "guarded_failed") return data;
  throw new Error(`${name} must be supported guarded status`);
}

function requireNextAction(data: unknown, name: string): GuardedLoopEntryResult["nextAction"] {
  if (data === "continue" || data === "repair" || data === "stop") return data;
  throw new Error(`${name} must be supported next action`);
}

function requireNullableString(data: unknown, name: string): string | null {
  if (data === null) return null;
  return requireStr(data, name);
}

function requireStringArray(data: unknown, name: string): string[] {
  if (!Array.isArray(data)) throw new Error(`${name} must be array`);
  return data.map((entry, index) => requireCompactId(entry, `${name}[${index}]`));
}

function requireNotes(data: unknown, name: string): string[] {
  if (!Array.isArray(data)) throw new Error(`${name} must be array`);
  return data.map((entry, index) => {
    const value = requireStr(entry, `${name}[${index}]`);
    if (value.length > 200) throw new Error(`${name}[${index}] too long`);
    return value;
  });
}

function requireSafetyFlags(obj: Record<string, unknown>, name: string): CommandSafetyFlags & RuntimeBoundaryFlags {
  return {
    publicCommandEntry: requireTrue(obj.publicCommandEntry, `${name}.publicCommandEntry`),
    guardedEntryOnly: requireTrue(obj.guardedEntryOnly, `${name}.guardedEntryOnly`),
    commandOutputOnly: requireTrue(obj.commandOutputOnly, `${name}.commandOutputOnly`),
    proofEvidence: requireFalse(obj.proofEvidence, `${name}.proofEvidence`),
    canBindToProof: requireFalse(obj.canBindToProof, `${name}.canBindToProof`),
    canWriteLedger: requireFalse(obj.canWriteLedger, `${name}.canWriteLedger`),
    canCloseObligations: requireFalse(obj.canCloseObligations, `${name}.canCloseObligations`),
    finalProofBinding: requireFalse(obj.finalProofBinding, `${name}.finalProofBinding`),
    finalizationAllowed: requireFalse(obj.finalizationAllowed, `${name}.finalizationAllowed`),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, `${name}.rawContentIncluded`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `${name}.rawContentAllowed`),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, `${name}.selectedReadHashIsProof`),
    shadowBindingIsProofEvidence: requireFalse(obj.shadowBindingIsProofEvidence, `${name}.shadowBindingIsProofEvidence`),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, `${name}.currentBehaviorUnchanged`),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, `${name}.proofSurfaceBehaviorUnchanged`),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, `${name}.noRuntimeProofBehavior`)
  };
}

function boundaryFlagsValidRaw(data: unknown): boolean {
  try {
    const obj = requireObj(data, "raw");
    requireSafetyFlags(obj, "raw");
    if ("safety" in obj) requireSafetyFlags(requireObj(obj.safety, "raw.safety"), "raw.safety");
    return true;
  } catch {
    return false;
  }
}

function scanRawContentCarriers(value: unknown, path = ""): string[] {
  if (Array.isArray(value)) return value.flatMap((entry, index) => scanRawContentCarriers(entry, `${path}[${index}]`));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, entry]) => {
    const keyPath = path ? `${path}.${key}` : key;
    const own = RAW_CONTENT_CARRIER_KEYS.has(key) ? [keyPath] : [];
    return [...own, ...scanRawContentCarriers(entry, keyPath)];
  });
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function safeId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
}

function compactLabel(value: string): string {
  const normalized = value.replace(/[^A-Za-z0-9._:-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 120);
  return normalized.length > 0 ? normalized.replace(/[A-Z]/g, (match) => `_${match.toLowerCase()}`).replace(/^_+/, "") : "raw_content";
}

function parseJsonText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(error instanceof Error ? error.message : String(error));
  }
}

function stageResultIds(result: GuardedLoopEntryResult): Record<string, string> {
  return Object.fromEntries(result.stageSummaries.map((stage) => [stage.stageName, stage.stageResultId]));
}

function feedbackString(feedbackResult: Record<string, unknown>, key: string): string {
  const value = feedbackResult[key];
  return typeof value === "string" ? value : "";
}

function singleObservationFlow(result: GuardedLoopEntryResult, feedbackResult: Record<string, unknown>): boolean {
  const stages = stageResultIds(result);
  return (
    feedbackString(feedbackResult, "inventoryResultId") === stages.inventory &&
    feedbackString(feedbackResult, "selectedReadResultId") === stages.selected_evidence_read &&
    feedbackString(feedbackResult, "candidateResultId") === stages.binding_candidate
  );
}

function repairPacket(commandRunId: string, result: GuardedLoopEntryResult): GuardedCommandEntryPacket {
  const reasonIds = result.status === "guarded_repair" ? unique(result.repairItems.map((item) => item.repairReason)) : [];
  return {
    packetId: `${commandRunId}_repair_packet`,
    status: reasonIds.length > 0 ? "repair_required" : "empty",
    reasonIds,
    itemIds: result.status === "guarded_repair" ? result.repairItems.map((item) => item.repairItemId) : [],
    proofEvidence: false,
    rawContentIncluded: false
  };
}

function blockedPacket(commandRunId: string, result: GuardedLoopEntryResult): GuardedCommandEntryPacket {
  const reasonIds = result.status === "guarded_blocked" ? unique(result.blockedReasons.map((item) => item.blockedReason)) : [];
  return {
    packetId: `${commandRunId}_blocked_packet`,
    status: reasonIds.length > 0 ? "blocked" : "empty",
    reasonIds,
    itemIds: result.status === "guarded_blocked" ? result.blockedReasons.map((item) => item.blockedReasonId) : [],
    proofEvidence: false,
    rawContentIncluded: false
  };
}

function auditFailureIds(result: GuardedLoopEntryResult, audit: GuardedLoopEntryAudit): string[] {
  return unique([
    ...result.unsafeMetadataIds,
    ...result.rawContentCarrierIds,
    ...result.artifactSummaryMismatchIds,
    ...audit.statusMismatchIds,
    ...audit.invalidBoundaryFlagIds,
    ...audit.unsafeMetadataIds,
    ...audit.rawContentCarrierIds,
    ...audit.artifactSummaryMismatchIds
  ]);
}

export function validateGuardedCommandEntryPolicy(data: unknown): GuardedCommandEntryPolicy {
  const obj = requireObj(data, "GuardedCommandEntryPolicy");
  rejectUnknown(obj, POLICY_KEYS, "GuardedCommandEntryPolicy");
  return {
    contract: requireContract(obj.contract, "GuardedCommandEntryPolicy.contract"),
    version: requireVersion(obj.version, "GuardedCommandEntryPolicy.version"),
    policyId: requireCompactId(obj.policyId, "GuardedCommandEntryPolicy.policyId"),
    deterministicJson: requireTrue(obj.deterministicJson, "GuardedCommandEntryPolicy.deterministicJson"),
    requireSingleObservationFlow: requireTrue(obj.requireSingleObservationFlow, "GuardedCommandEntryPolicy.requireSingleObservationFlow"),
    allowStdout: requireBoolean(obj.allowStdout, "GuardedCommandEntryPolicy.allowStdout"),
    ...requireSafetyFlags(obj, "GuardedCommandEntryPolicy")
  };
}

export function validateGuardedCommandEntryInput(data: unknown): GuardedCommandEntryInput {
  const obj = requireObj(data, "GuardedCommandEntryInput");
  rejectUnknown(obj, INPUT_KEYS, "GuardedCommandEntryInput");
  const loopInput = requireObj(obj.loopInput, "GuardedCommandEntryInput.loopInput");
  const rawIds = scanRawContentCarriers(loopInput);
  if (rawIds.length > 0) throw new Error(`GuardedCommandEntryInput.loopInput contains raw content carrier ${rawIds[0]}`);
  return {
    contract: requireContract(obj.contract, "GuardedCommandEntryInput.contract"),
    version: requireVersion(obj.version, "GuardedCommandEntryInput.version"),
    commandRunId: requireCompactId(obj.commandRunId, "GuardedCommandEntryInput.commandRunId"),
    loopInput,
    outputMode: requireOutputMode(obj.outputMode, "GuardedCommandEntryInput.outputMode"),
    createdAt: requireIsoTimestamp(obj.createdAt, "GuardedCommandEntryInput.createdAt")
  };
}

function validatePacket(data: unknown, name: string): GuardedCommandEntryPacket {
  const obj = requireObj(data, name);
  rejectUnknown(obj, PACKET_KEYS, name);
  const status = obj.status === "empty" || obj.status === "repair_required" || obj.status === "blocked" ? obj.status : undefined;
  if (!status) throw new Error(`${name}.status must be supported`);
  return {
    packetId: requireCompactId(obj.packetId, `${name}.packetId`),
    status,
    reasonIds: requireStringArray(obj.reasonIds, `${name}.reasonIds`),
    itemIds: requireStringArray(obj.itemIds, `${name}.itemIds`),
    proofEvidence: requireFalse(obj.proofEvidence, `${name}.proofEvidence`),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, `${name}.rawContentIncluded`)
  };
}

export function validateGuardedCommandEntryOutputSummary(data: unknown): GuardedCommandEntryOutputSummary {
  const obj = requireObj(data, "GuardedCommandEntryOutputSummary");
  rejectUnknown(obj, SUMMARY_KEYS, "GuardedCommandEntryOutputSummary");
  const stageResultIdObject = requireObj(obj.stageResultIds, "GuardedCommandEntryOutputSummary.stageResultIds");
  const stageResultIdValues = Object.fromEntries(
    Object.entries(stageResultIdObject).map(([key, value]) => [requireCompactId(key, "GuardedCommandEntryOutputSummary.stageResultIds key"), requireCompactId(value, `stageResultIds.${key}`)])
  );
  return {
    summaryId: requireCompactId(obj.summaryId, "GuardedCommandEntryOutputSummary.summaryId"),
    commandRunId: requireCompactId(obj.commandRunId, "GuardedCommandEntryOutputSummary.commandRunId"),
    guardedStatus: requireGuardedStatus(obj.guardedStatus, "GuardedCommandEntryOutputSummary.guardedStatus"),
    nextAction: requireNextAction(obj.nextAction, "GuardedCommandEntryOutputSummary.nextAction"),
    shadowArtifactAvailable: requireBoolean(obj.shadowArtifactAvailable, "GuardedCommandEntryOutputSummary.shadowArtifactAvailable"),
    repairReasonIds: requireStringArray(obj.repairReasonIds, "GuardedCommandEntryOutputSummary.repairReasonIds"),
    blockedReasonIds: requireStringArray(obj.blockedReasonIds, "GuardedCommandEntryOutputSummary.blockedReasonIds"),
    auditFailureIds: requireStringArray(obj.auditFailureIds, "GuardedCommandEntryOutputSummary.auditFailureIds"),
    stageResultIds: stageResultIdValues,
    singleObservationFlow: requireBoolean(obj.singleObservationFlow, "GuardedCommandEntryOutputSummary.singleObservationFlow"),
    proofSuccessClaimed: requireFalse(obj.proofSuccessClaimed, "GuardedCommandEntryOutputSummary.proofSuccessClaimed")
  };
}

function emptyLoopResult(): GuardedLoopEntryResult {
  return {
    contract: "ProjectDevelopmentGuardedProjectDevelopmentLoopEntry",
    version: "0.92",
    resultId: "guarded_loop_empty",
    policyId: "guarded_loop_policy_empty",
    loopRunId: "loop_empty",
    hostStepId: "host_step_empty",
    hostStepKind: "work_step",
    loopCreatedAt: "2026-07-07T00:00:00.000Z",
    status: "guarded_continue",
    nextAction: "continue",
    stageSummaries: [
      {
        stageName: "inventory",
        stageResultId: "inventory_empty",
        stageStatus: "passed",
        auditStatus: "passed",
        metadataOnly: true,
        proofEvidence: false,
        rawContentIncluded: false,
        canBindToProof: false,
        canWriteLedger: false,
        canCloseObligations: false
      },
      {
        stageName: "selected_evidence_read",
        stageResultId: "selected_empty",
        stageStatus: "passed",
        auditStatus: "passed",
        metadataOnly: true,
        proofEvidence: false,
        rawContentIncluded: false,
        canBindToProof: false,
        canWriteLedger: false,
        canCloseObligations: false
      },
      {
        stageName: "binding_candidate",
        stageResultId: "candidate_empty",
        stageStatus: "ready",
        auditStatus: "passed",
        metadataOnly: true,
        proofEvidence: false,
        rawContentIncluded: false,
        canBindToProof: false,
        canWriteLedger: false,
        canCloseObligations: false
      },
      {
        stageName: "feedback",
        stageResultId: "feedback_empty",
        stageStatus: "continue_allowed",
        auditStatus: "passed",
        metadataOnly: true,
        proofEvidence: false,
        rawContentIncluded: false,
        canBindToProof: false,
        canWriteLedger: false,
        canCloseObligations: false
      },
      {
        stageName: "dry_run",
        stageResultId: "dry_run_empty",
        stageStatus: "accepted",
        auditStatus: "passed",
        metadataOnly: true,
        proofEvidence: false,
        rawContentIncluded: false,
        canBindToProof: false,
        canWriteLedger: false,
        canCloseObligations: false
      },
      {
        stageName: "approval_gate",
        stageResultId: "approval_empty",
        stageStatus: "approved",
        auditStatus: "passed",
        metadataOnly: true,
        proofEvidence: false,
        rawContentIncluded: false,
        canBindToProof: false,
        canWriteLedger: false,
        canCloseObligations: false
      },
      {
        stageName: "shadow_binding",
        stageResultId: "shadow_empty",
        stageStatus: "ready",
        auditStatus: "passed",
        metadataOnly: true,
        proofEvidence: false,
        rawContentIncluded: false,
        canBindToProof: false,
        canWriteLedger: false,
        canCloseObligations: false
      },
      {
        stageName: "shadow_ledger_binding",
        stageResultId: "ledger_empty",
        stageStatus: "partial",
        auditStatus: "passed",
        metadataOnly: true,
        proofEvidence: false,
        rawContentIncluded: false,
        canBindToProof: false,
        canWriteLedger: false,
        canCloseObligations: false
      },
      {
        stageName: "sidecar_shadow_artifact",
        stageResultId: "artifact_empty",
        stageStatus: "valid",
        auditStatus: "passed",
        metadataOnly: true,
        proofEvidence: false,
        rawContentIncluded: false,
        canBindToProof: false,
        canWriteLedger: false,
        canCloseObligations: false
      }
    ],
    repairItems: [],
    blockedReasons: [],
    unsafeMetadataIds: [],
    rawContentCarrierIds: [],
    artifactSummaryMismatchIds: [],
    shadowArtifactAvailable: true,
    guardBoundaries: {
      guardedEntryOnly: true,
      adapterLevelOnly: true,
      publicCommandEntry: false,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      finalProofBinding: false,
      finalizationAllowed: false,
      rawContentIncluded: false,
      rawContentAllowed: false,
      selectedReadHashIsProof: false,
      shadowBindingIsProofEvidence: false
    },
    guardedEntryOnly: true,
    adapterLevelOnly: true,
    publicCommandEntry: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

export function validateGuardedCommandEntryOutput(data: unknown): GuardedCommandEntryOutput {
  const rawIds = scanRawContentCarriers(data);
  if (rawIds.length > 0) throw new Error(`GuardedCommandEntryOutput contains raw content carrier ${rawIds[0]}`);
  const obj = requireObj(data, "GuardedCommandEntryOutput");
  rejectUnknown(obj, OUTPUT_KEYS, "GuardedCommandEntryOutput");
  const feedbackResult = requireObj(obj.feedbackResult, "GuardedCommandEntryOutput.feedbackResult");
  const safety = requireSafetyFlags(requireObj(obj.safety, "GuardedCommandEntryOutput.safety"), "GuardedCommandEntryOutput.safety");
  return {
    contract: requireContract(obj.contract, "GuardedCommandEntryOutput.contract"),
    version: requireVersion(obj.version, "GuardedCommandEntryOutput.version"),
    commandRunId: requireCompactId(obj.commandRunId, "GuardedCommandEntryOutput.commandRunId"),
    createdAt: requireIsoTimestamp(obj.createdAt, "GuardedCommandEntryOutput.createdAt"),
    outputMode: requireOutputMode(obj.outputMode, "GuardedCommandEntryOutput.outputMode"),
    guardedLoopEntryResult: validateGuardedLoopEntryResult(obj.guardedLoopEntryResult),
    guardedLoopEntryAudit: validateGuardedLoopEntryAudit(obj.guardedLoopEntryAudit),
    feedbackResult,
    shadowArtifactName: requireNullableString(obj.shadowArtifactName, "GuardedCommandEntryOutput.shadowArtifactName"),
    shadowArtifactText: requireNullableString(obj.shadowArtifactText, "GuardedCommandEntryOutput.shadowArtifactText"),
    repairPacket: validatePacket(obj.repairPacket, "GuardedCommandEntryOutput.repairPacket"),
    blockedPacket: validatePacket(obj.blockedPacket, "GuardedCommandEntryOutput.blockedPacket"),
    summary: validateGuardedCommandEntryOutputSummary(obj.summary),
    safety,
    ...requireSafetyFlags(obj, "GuardedCommandEntryOutput")
  };
}

export function validateGuardedCommandEntryAudit(data: unknown): GuardedCommandEntryAudit {
  const obj = requireObj(data, "GuardedCommandEntryAudit");
  rejectUnknown(obj, AUDIT_KEYS, "GuardedCommandEntryAudit");
  const status = obj.status === "passed" || obj.status === "failed" ? obj.status : undefined;
  if (!status) throw new Error("GuardedCommandEntryAudit.status must be passed or failed");
  const outputStatus =
    obj.outputStatus === "guarded_continue" || obj.outputStatus === "guarded_repair" || obj.outputStatus === "guarded_blocked" || obj.outputStatus === "guarded_failed"
      ? obj.outputStatus
      : obj.outputStatus === "unknown"
        ? "unknown"
        : undefined;
  if (!outputStatus) throw new Error("GuardedCommandEntryAudit.outputStatus must be supported");
  return {
    auditVersion: requireVersion(obj.auditVersion, "GuardedCommandEntryAudit.auditVersion"),
    status,
    commandRunId: requireCompactId(obj.commandRunId, "GuardedCommandEntryAudit.commandRunId"),
    policyId: requireCompactId(obj.policyId, "GuardedCommandEntryAudit.policyId"),
    outputStatus,
    invalidBoundaryFlagIds: requireStringArray(obj.invalidBoundaryFlagIds, "GuardedCommandEntryAudit.invalidBoundaryFlagIds"),
    auditFailureIds: requireStringArray(obj.auditFailureIds, "GuardedCommandEntryAudit.auditFailureIds"),
    rawContentCarrierIds: requireStringArray(obj.rawContentCarrierIds, "GuardedCommandEntryAudit.rawContentCarrierIds"),
    notes: requireNotes(obj.notes, "GuardedCommandEntryAudit.notes"),
    ...requireSafetyFlags(obj, "GuardedCommandEntryAudit")
  };
}

export function buildGuardedCommandEntryOutput(policyData: unknown, inputData: unknown, loopOutputData: GuardedCommandEntryBuildLoopOutput): GuardedCommandEntryOutput {
  validateGuardedCommandEntryPolicy(policyData);
  const input = validateGuardedCommandEntryInput(inputData);
  const guardedLoopEntryResult = validateGuardedLoopEntryResult(loopOutputData.guardedLoopEntryResult);
  const guardedLoopEntryAudit = validateGuardedLoopEntryAudit(loopOutputData.guardedLoopEntryAudit);
  const feedbackResult = requireObj(loopOutputData.feedbackResult, "GuardedCommandEntryBuildLoopOutput.feedbackResult");
  const shadowArtifactName = typeof loopOutputData.shadowArtifactOutput?.artifactName === "string" ? loopOutputData.shadowArtifactOutput.artifactName : null;
  const shadowArtifactText = typeof loopOutputData.shadowArtifactOutput?.artifactText === "string" ? loopOutputData.shadowArtifactOutput.artifactText : null;
  const repair = repairPacket(input.commandRunId, guardedLoopEntryResult);
  const blocked = blockedPacket(input.commandRunId, guardedLoopEntryResult);
  const failures = auditFailureIds(guardedLoopEntryResult, guardedLoopEntryAudit);
  const summary: GuardedCommandEntryOutputSummary = {
    summaryId: `${input.commandRunId}_summary`,
    commandRunId: input.commandRunId,
    guardedStatus: guardedLoopEntryResult.status,
    nextAction: guardedLoopEntryResult.nextAction,
    shadowArtifactAvailable: shadowArtifactName !== null && shadowArtifactText !== null,
    repairReasonIds: repair.reasonIds,
    blockedReasonIds: blocked.reasonIds,
    auditFailureIds: failures,
    stageResultIds: stageResultIds(guardedLoopEntryResult),
    singleObservationFlow: singleObservationFlow(guardedLoopEntryResult, feedbackResult),
    proofSuccessClaimed: false
  };
  return validateGuardedCommandEntryOutput({
    contract: GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    commandRunId: input.commandRunId,
    createdAt: input.createdAt,
    outputMode: input.outputMode,
    guardedLoopEntryResult,
    guardedLoopEntryAudit,
    feedbackResult,
    shadowArtifactName,
    shadowArtifactText,
    repairPacket: repair,
    blockedPacket: blocked,
    summary,
    safety: safetyFlags(),
    ...safetyFlags()
  });
}

export function auditGuardedCommandEntryOutput(policyData: unknown, outputData: unknown): GuardedCommandEntryAudit {
  const policyId = typeof policyData === "object" && policyData !== null ? safeId((policyData as Record<string, unknown>).policyId, "policy_invalid") : "policy_invalid";
  const rawContentCarrierIds = scanRawContentCarriers(outputData).map(compactLabel);
  const invalidBoundaryFlagIds = boundaryFlagsValidRaw(outputData) ? [] : ["guarded_command_entry_safety"];
  try {
    const policy = validateGuardedCommandEntryPolicy(policyData);
    const output = validateGuardedCommandEntryOutput(outputData);
    const auditFailureIds = unique([
      ...output.summary.auditFailureIds,
      ...(output.summary.singleObservationFlow ? [] : ["single_observation_flow"])
    ]);
    return validateGuardedCommandEntryAudit({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
      status: invalidBoundaryFlagIds.length === 0 && rawContentCarrierIds.length === 0 && auditFailureIds.length === 0 ? "passed" : "failed",
      commandRunId: output.commandRunId,
      policyId: policy.policyId,
      outputStatus: output.guardedLoopEntryResult.status,
      invalidBoundaryFlagIds,
      auditFailureIds,
      rawContentCarrierIds,
      notes: [],
      ...safetyFlags()
    });
  } catch (error) {
    const commandRunId = typeof outputData === "object" && outputData !== null ? safeId((outputData as Record<string, unknown>).commandRunId, "command_run_invalid") : "command_run_invalid";
    return validateGuardedCommandEntryAudit({
      auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
      status: "failed",
      commandRunId,
      policyId,
      outputStatus: "unknown",
      invalidBoundaryFlagIds,
      auditFailureIds: ["output_validation_failed"],
      rawContentCarrierIds,
      notes: [error instanceof Error ? error.message.slice(0, 200) : "output validation failed"],
      ...safetyFlags()
    });
  }
}

export function parseGuardedCommandEntryPolicyText(text: string): GuardedCommandEntryPolicy {
  return validateGuardedCommandEntryPolicy(parseJsonText(text));
}

export function parseGuardedCommandEntryInputText(text: string): GuardedCommandEntryInput {
  return validateGuardedCommandEntryInput(parseJsonText(text));
}

export function parseGuardedCommandEntryOutputText(text: string): GuardedCommandEntryOutput {
  return validateGuardedCommandEntryOutput(parseJsonText(text));
}

export function parseGuardedCommandEntryAuditText(text: string): GuardedCommandEntryAudit {
  return validateGuardedCommandEntryAudit(parseJsonText(text));
}

export function stringifyGuardedCommandEntryOutput(output: unknown): string {
  return `${JSON.stringify(validateGuardedCommandEntryOutput(output), null, 2)}\n`;
}
