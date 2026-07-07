export const PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION = "0.92" as const;
export const GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME = "ProjectDevelopmentGuardedProjectDevelopmentLoopEntry" as const;

export const guardedLoopEntryPolicy = "guardedLoopEntryPolicy" as const;
export const guardedLoopEntryStageSummary = "guardedLoopEntryStageSummary" as const;
export const guardedLoopEntryRepairItem = "guardedLoopEntryRepairItem" as const;
export const guardedLoopEntryBlockedReason = "guardedLoopEntryBlockedReason" as const;
export const guardedLoopEntryResult = "guardedLoopEntryResult" as const;
export const guardedLoopEntryAudit = "guardedLoopEntryAudit" as const;

const COMPACT_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "evidenceContent"]);

export type GuardedLoopEntryStatus = "guarded_continue" | "guarded_repair" | "guarded_blocked" | "guarded_failed";
export type GuardedLoopEntryNextAction = "continue" | "repair" | "stop";
export type GuardedLoopEntryAuditStatus = "passed" | "failed";
export type GuardedLoopEntryHostStepKind = "work_step" | "repair_step" | "finalization_attempt";
export type GuardedLoopEntryStageName =
  | "inventory"
  | "selected_evidence_read"
  | "binding_candidate"
  | "feedback"
  | "dry_run"
  | "approval_gate"
  | "shadow_binding"
  | "shadow_ledger_binding"
  | "sidecar_shadow_artifact";

export type GuardedLoopEntryRepairReason =
  | "missing_selected_evidence"
  | "oversized_selected_evidence"
  | "missing_selected_read_hash"
  | "repair_feedback"
  | "human_review_required"
  | "stronger_evidence_required";

export type GuardedLoopEntryBlockedReasonCode =
  | "finalization_attempt"
  | "candidate_blocked"
  | "dry_run_rejected"
  | "approval_rejected"
  | "shadow_binding_blocked"
  | "shadow_ledger_blocked"
  | "proof_binding_unavailable"
  | "ledger_writing_unavailable";

type GuardedBoundaryFlags = {
  guardedEntryOnly: true;
  adapterLevelOnly: true;
  publicCommandEntry: false;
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

export type GuardedLoopEntryPolicy = GuardedBoundaryFlags &
  RuntimeBoundaryFlags & {
    contract: typeof GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME;
    version: typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION;
    policyId: string;
    requireFeedbackContinueAllowed: true;
    requireReadyCandidate: true;
    requireAcceptedDryRun: true;
    requireApprovedApprovalGate: true;
    requireReadyShadowBinding: true;
    allowPartialShadowLedger: true;
    requireValidSidecarArtifact: true;
  };

export type GuardedLoopEntryStageSummary = {
  stageName: GuardedLoopEntryStageName;
  stageResultId: string;
  stageStatus: string;
  auditStatus: string;
  metadataOnly: true;
  proofEvidence: false;
  rawContentIncluded: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
};

export type GuardedLoopEntryRepairItem = {
  repairItemId: string;
  stageName: GuardedLoopEntryStageName;
  repairReason: GuardedLoopEntryRepairReason;
  targetId: string;
};

export type GuardedLoopEntryBlockedReason = {
  blockedReasonId: string;
  stageName: GuardedLoopEntryStageName;
  blockedReason: GuardedLoopEntryBlockedReasonCode;
  targetId: string;
};

export type GuardedLoopEntryResult = GuardedBoundaryFlags &
  RuntimeBoundaryFlags & {
    contract: typeof GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME;
    version: typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION;
    resultId: string;
    policyId: string;
    loopRunId: string;
    hostStepId: string;
    hostStepKind: GuardedLoopEntryHostStepKind;
    loopCreatedAt: string;
    status: GuardedLoopEntryStatus;
    nextAction: GuardedLoopEntryNextAction;
    stageSummaries: GuardedLoopEntryStageSummary[];
    repairItems: GuardedLoopEntryRepairItem[];
    blockedReasons: GuardedLoopEntryBlockedReason[];
    unsafeMetadataIds: string[];
    rawContentCarrierIds: string[];
    artifactSummaryMismatchIds: string[];
    shadowArtifactAvailable: boolean;
    guardBoundaries: GuardedBoundaryFlags;
  };

export type GuardedLoopEntryAudit = GuardedBoundaryFlags &
  RuntimeBoundaryFlags & {
    auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION;
    status: GuardedLoopEntryAuditStatus;
    resultId: string;
    policyId: string;
    checkedStageNames: GuardedLoopEntryStageName[];
    statusMismatchIds: string[];
    invalidBoundaryFlagIds: string[];
    unsafeMetadataIds: string[];
    rawContentCarrierIds: string[];
    artifactSummaryMismatchIds: string[];
    notes: string[];
  };

export type GuardedLoopEntryBuildInput = {
  resultId: string;
  loopRunId: string;
  hostStepId: string;
  hostStepKind: GuardedLoopEntryHostStepKind;
  loopCreatedAt: string;
  stageSummaries: GuardedLoopEntryStageSummary[];
  repairItems?: GuardedLoopEntryRepairItem[];
  blockedReasons?: GuardedLoopEntryBlockedReason[];
  unsafeMetadataIds?: string[];
  rawContentCarrierIds?: string[];
  artifactSummaryMismatchIds?: string[];
};

const STAGE_NAMES: GuardedLoopEntryStageName[] = [
  "inventory",
  "selected_evidence_read",
  "binding_candidate",
  "feedback",
  "dry_run",
  "approval_gate",
  "shadow_binding",
  "shadow_ledger_binding",
  "sidecar_shadow_artifact"
];

const STAGE_NAME_SET = new Set<string>(STAGE_NAMES);
const HOST_STEP_KINDS = new Set<string>(["work_step", "repair_step", "finalization_attempt"]);
const STATUSES = new Set<string>(["guarded_continue", "guarded_repair", "guarded_blocked", "guarded_failed"]);
const NEXT_ACTIONS = new Set<string>(["continue", "repair", "stop"]);
const REPAIR_REASONS = new Set<string>([
  "missing_selected_evidence",
  "oversized_selected_evidence",
  "missing_selected_read_hash",
  "repair_feedback",
  "human_review_required",
  "stronger_evidence_required"
]);
const BLOCKED_REASONS = new Set<string>([
  "finalization_attempt",
  "candidate_blocked",
  "dry_run_rejected",
  "approval_rejected",
  "shadow_binding_blocked",
  "shadow_ledger_blocked",
  "proof_binding_unavailable",
  "ledger_writing_unavailable"
]);

const BOUNDARY_KEYS = new Set([
  "guardedEntryOnly",
  "adapterLevelOnly",
  "publicCommandEntry",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "finalizationAllowed",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence"
]);

const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "requireFeedbackContinueAllowed",
  "requireReadyCandidate",
  "requireAcceptedDryRun",
  "requireApprovedApprovalGate",
  "requireReadyShadowBinding",
  "allowPartialShadowLedger",
  "requireValidSidecarArtifact",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior",
  ...BOUNDARY_KEYS
]);

const STAGE_KEYS = new Set(["stageName", "stageResultId", "stageStatus", "auditStatus", "metadataOnly", "proofEvidence", "rawContentIncluded", "canBindToProof", "canWriteLedger", "canCloseObligations"]);
const REPAIR_KEYS = new Set(["repairItemId", "stageName", "repairReason", "targetId"]);
const BLOCKED_KEYS = new Set(["blockedReasonId", "stageName", "blockedReason", "targetId"]);

const RESULT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "policyId",
  "loopRunId",
  "hostStepId",
  "hostStepKind",
  "loopCreatedAt",
  "status",
  "nextAction",
  "stageSummaries",
  "repairItems",
  "blockedReasons",
  "unsafeMetadataIds",
  "rawContentCarrierIds",
  "artifactSummaryMismatchIds",
  "shadowArtifactAvailable",
  "guardBoundaries",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior",
  ...BOUNDARY_KEYS
]);

const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "resultId",
  "policyId",
  "checkedStageNames",
  "statusMismatchIds",
  "invalidBoundaryFlagIds",
  "unsafeMetadataIds",
  "rawContentCarrierIds",
  "artifactSummaryMismatchIds",
  "notes",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior",
  ...BOUNDARY_KEYS
]);

function boundaryFlags(): GuardedBoundaryFlags & RuntimeBoundaryFlags {
  return {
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

function guardOnlyFlags(): GuardedBoundaryFlags {
  const flags = boundaryFlags();
  return {
    guardedEntryOnly: flags.guardedEntryOnly,
    adapterLevelOnly: flags.adapterLevelOnly,
    publicCommandEntry: flags.publicCommandEntry,
    canBindToProof: flags.canBindToProof,
    canWriteLedger: flags.canWriteLedger,
    canCloseObligations: flags.canCloseObligations,
    finalProofBinding: flags.finalProofBinding,
    finalizationAllowed: flags.finalizationAllowed,
    rawContentIncluded: flags.rawContentIncluded,
    rawContentAllowed: flags.rawContentAllowed,
    selectedReadHashIsProof: flags.selectedReadHashIsProof,
    shadowBindingIsProofEvidence: flags.shadowBindingIsProofEvidence
  };
}

function requireObj(data: unknown, name: string): Record<string, unknown> {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`${name} must be object`);
  return data as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, allowed: Set<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name}.${key} is not allowed`);
  }
}

function requireStr(data: unknown, name: string): string {
  if (typeof data !== "string") throw new Error(`${name} must be string`);
  return data;
}

function requireCompactId(data: unknown, name: string): string {
  const value = requireStr(data, name);
  if (!COMPACT_IDENTIFIER.test(value)) throw new Error(`${name} must be compact id`);
  return value;
}

function requireCompactIdArray(data: unknown, name: string): string[] {
  if (!Array.isArray(data)) throw new Error(`${name} must be array`);
  return data.map((entry, index) => requireCompactId(entry, `${name}[${index}]`));
}

function requireIsoTimestamp(data: unknown, name: string): string {
  const value = requireStr(data, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(value) || Number.isNaN(Date.parse(value))) throw new Error(`${name} must be ISO timestamp`);
  return value;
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

function requireContract(data: unknown, name: string): typeof GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME {
  if (data !== GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME) throw new Error(`${name} must be ${GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME}`);
  return GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME;
}

function requireVersion(data: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION {
  if (data !== PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION;
}

function requireStageName(data: unknown, name: string): GuardedLoopEntryStageName {
  const value = requireStr(data, name);
  if (!STAGE_NAME_SET.has(value)) throw new Error(`${name} must be guarded stage name`);
  return value as GuardedLoopEntryStageName;
}

function requireHostStepKind(data: unknown, name: string): GuardedLoopEntryHostStepKind {
  const value = requireStr(data, name);
  if (!HOST_STEP_KINDS.has(value)) throw new Error(`${name} must be guarded host step kind`);
  return value as GuardedLoopEntryHostStepKind;
}

function requireStatus(data: unknown, name: string): GuardedLoopEntryStatus {
  const value = requireStr(data, name);
  if (!STATUSES.has(value)) throw new Error(`${name} must be guarded status`);
  return value as GuardedLoopEntryStatus;
}

function requireNextAction(data: unknown, name: string): GuardedLoopEntryNextAction {
  const value = requireStr(data, name);
  if (!NEXT_ACTIONS.has(value)) throw new Error(`${name} must be guarded next action`);
  return value as GuardedLoopEntryNextAction;
}

function requireRepairReason(data: unknown, name: string): GuardedLoopEntryRepairReason {
  const value = requireStr(data, name);
  if (!REPAIR_REASONS.has(value)) throw new Error(`${name} must be guarded repair reason`);
  return value as GuardedLoopEntryRepairReason;
}

function requireBlockedReason(data: unknown, name: string): GuardedLoopEntryBlockedReasonCode {
  const value = requireStr(data, name);
  if (!BLOCKED_REASONS.has(value)) throw new Error(`${name} must be guarded blocked reason`);
  return value as GuardedLoopEntryBlockedReasonCode;
}

function requireBoundaryFlags(obj: Record<string, unknown>, name: string): GuardedBoundaryFlags & RuntimeBoundaryFlags {
  return {
    guardedEntryOnly: requireTrue(obj.guardedEntryOnly, `${name}.guardedEntryOnly`),
    adapterLevelOnly: requireTrue(obj.adapterLevelOnly, `${name}.adapterLevelOnly`),
    publicCommandEntry: requireFalse(obj.publicCommandEntry, `${name}.publicCommandEntry`),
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

function requireGuardOnlyFlags(data: unknown, name: string): GuardedBoundaryFlags {
  const obj = requireObj(data, name);
  rejectUnknown(obj, BOUNDARY_KEYS, name);
  return {
    guardedEntryOnly: requireTrue(obj.guardedEntryOnly, `${name}.guardedEntryOnly`),
    adapterLevelOnly: requireTrue(obj.adapterLevelOnly, `${name}.adapterLevelOnly`),
    publicCommandEntry: requireFalse(obj.publicCommandEntry, `${name}.publicCommandEntry`),
    canBindToProof: requireFalse(obj.canBindToProof, `${name}.canBindToProof`),
    canWriteLedger: requireFalse(obj.canWriteLedger, `${name}.canWriteLedger`),
    canCloseObligations: requireFalse(obj.canCloseObligations, `${name}.canCloseObligations`),
    finalProofBinding: requireFalse(obj.finalProofBinding, `${name}.finalProofBinding`),
    finalizationAllowed: requireFalse(obj.finalizationAllowed, `${name}.finalizationAllowed`),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, `${name}.rawContentIncluded`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `${name}.rawContentAllowed`),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, `${name}.selectedReadHashIsProof`),
    shadowBindingIsProofEvidence: requireFalse(obj.shadowBindingIsProofEvidence, `${name}.shadowBindingIsProofEvidence`)
  };
}

function requireNotes(data: unknown, name: string): string[] {
  if (!Array.isArray(data)) throw new Error(`${name} must be array`);
  return data.map((entry, index) => requireCompactId(entry, `${name}[${index}]`));
}

function uniqueInOrder(values: string[]): string[] {
  return [...new Set(values)];
}

function sanitizeNote(value: unknown): string {
  const text = value instanceof Error ? value.message : String(value);
  return text.replace(/[^A-Za-z0-9._:-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 120) || "guarded_loop_entry_error";
}

function parseJsonText(text: string, name: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${name} must be valid JSON`);
  }
}

function scanRawContentCarriers(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some((entry) => scanRawContentCarriers(entry));
  return Object.entries(value as Record<string, unknown>).some(([key, entry]) => RAW_CONTENT_CARRIER_KEYS.has(key) || scanRawContentCarriers(entry));
}

function boundaryFlagsValid(data: unknown): boolean {
  try {
    requireGuardOnlyFlags(data, "guardBoundaries");
    return true;
  } catch {
    return false;
  }
}

function stageByName(stages: GuardedLoopEntryStageSummary[]): Map<GuardedLoopEntryStageName, GuardedLoopEntryStageSummary> {
  return new Map(stages.map((entry) => [entry.stageName, entry]));
}

function stageStatus(stages: Map<GuardedLoopEntryStageName, GuardedLoopEntryStageSummary>, stageName: GuardedLoopEntryStageName): string {
  return stages.get(stageName)?.stageStatus ?? "missing";
}

function auditStatus(stages: Map<GuardedLoopEntryStageName, GuardedLoopEntryStageSummary>, stageName: GuardedLoopEntryStageName): string {
  return stages.get(stageName)?.auditStatus ?? "missing";
}

function statusFor(input: {
  hostStepKind: GuardedLoopEntryHostStepKind;
  stageSummaries: GuardedLoopEntryStageSummary[];
  repairItems: GuardedLoopEntryRepairItem[];
  blockedReasons: GuardedLoopEntryBlockedReason[];
  unsafeMetadataIds: string[];
  rawContentCarrierIds: string[];
  artifactSummaryMismatchIds: string[];
}): GuardedLoopEntryStatus {
  if (input.unsafeMetadataIds.length > 0 || input.rawContentCarrierIds.length > 0 || input.artifactSummaryMismatchIds.length > 0) return "guarded_failed";
  const stages = stageByName(input.stageSummaries);
  if (STAGE_NAMES.some((stageName) => !stages.has(stageName))) return "guarded_failed";
  if (input.stageSummaries.some((entry) => entry.auditStatus === "failed" || entry.stageStatus === "failed")) return "guarded_failed";
  if (stageStatus(stages, "sidecar_shadow_artifact") !== "valid") return "guarded_failed";
  if (input.repairItems.length > 0) return "guarded_repair";
  if (input.hostStepKind === "finalization_attempt") return "guarded_blocked";
  if (input.blockedReasons.length > 0) return "guarded_blocked";
  if (stageStatus(stages, "binding_candidate") === "blocked") return "guarded_blocked";
  if (stageStatus(stages, "dry_run") === "rejected") return "guarded_blocked";
  if (stageStatus(stages, "approval_gate") === "rejected") return "guarded_blocked";
  if (stageStatus(stages, "shadow_binding") === "blocked") return "guarded_blocked";
  if (["blocked", "rejected"].includes(stageStatus(stages, "shadow_ledger_binding"))) return "guarded_blocked";
  if (stageStatus(stages, "feedback") === "repair_required") return "guarded_repair";
  if (stageStatus(stages, "selected_evidence_read") === "partial") return "guarded_repair";
  if (stageStatus(stages, "inventory") !== "passed") return "guarded_blocked";
  if (stageStatus(stages, "selected_evidence_read") !== "passed") return "guarded_blocked";
  if (stageStatus(stages, "binding_candidate") !== "ready") return "guarded_blocked";
  if (stageStatus(stages, "feedback") !== "continue_allowed") return "guarded_blocked";
  if (stageStatus(stages, "dry_run") !== "accepted") return "guarded_blocked";
  if (stageStatus(stages, "approval_gate") !== "approved") return "guarded_blocked";
  if (stageStatus(stages, "shadow_binding") !== "ready") return "guarded_blocked";
  if (!["ready", "partial"].includes(stageStatus(stages, "shadow_ledger_binding"))) return "guarded_blocked";
  if (STAGE_NAMES.some((stageName) => auditStatus(stages, stageName) !== "passed")) return "guarded_blocked";
  return "guarded_continue";
}

function nextActionForStatus(status: GuardedLoopEntryStatus): GuardedLoopEntryNextAction {
  if (status === "guarded_continue") return "continue";
  if (status === "guarded_repair") return "repair";
  return "stop";
}

function validateStageArray(data: unknown): GuardedLoopEntryStageSummary[] {
  if (!Array.isArray(data)) throw new Error("GuardedLoopEntryResult.stageSummaries must be array");
  const stages = data.map((entry, index) => validateGuardedLoopEntryStageSummary(entry, `GuardedLoopEntryResult.stageSummaries[${index}]`));
  const seen = new Set<GuardedLoopEntryStageName>();
  for (const stage of stages) {
    if (seen.has(stage.stageName)) throw new Error(`GuardedLoopEntryResult.stageSummaries duplicate ${stage.stageName}`);
    seen.add(stage.stageName);
  }
  return stages;
}

function validateRepairItems(data: unknown): GuardedLoopEntryRepairItem[] {
  if (!Array.isArray(data)) throw new Error("GuardedLoopEntryResult.repairItems must be array");
  return data.map((entry, index) => validateGuardedLoopEntryRepairItem(entry, `GuardedLoopEntryResult.repairItems[${index}]`));
}

function validateBlockedReasons(data: unknown): GuardedLoopEntryBlockedReason[] {
  if (!Array.isArray(data)) throw new Error("GuardedLoopEntryResult.blockedReasons must be array");
  return data.map((entry, index) => validateGuardedLoopEntryBlockedReason(entry, `GuardedLoopEntryResult.blockedReasons[${index}]`));
}

export function validateGuardedLoopEntryPolicy(data: unknown): GuardedLoopEntryPolicy {
  const obj = requireObj(data, "GuardedLoopEntryPolicy");
  rejectUnknown(obj, POLICY_KEYS, "GuardedLoopEntryPolicy");
  return {
    contract: requireContract(obj.contract, "GuardedLoopEntryPolicy.contract"),
    version: requireVersion(obj.version, "GuardedLoopEntryPolicy.version"),
    policyId: requireCompactId(obj.policyId, "GuardedLoopEntryPolicy.policyId"),
    requireFeedbackContinueAllowed: requireTrue(obj.requireFeedbackContinueAllowed, "GuardedLoopEntryPolicy.requireFeedbackContinueAllowed"),
    requireReadyCandidate: requireTrue(obj.requireReadyCandidate, "GuardedLoopEntryPolicy.requireReadyCandidate"),
    requireAcceptedDryRun: requireTrue(obj.requireAcceptedDryRun, "GuardedLoopEntryPolicy.requireAcceptedDryRun"),
    requireApprovedApprovalGate: requireTrue(obj.requireApprovedApprovalGate, "GuardedLoopEntryPolicy.requireApprovedApprovalGate"),
    requireReadyShadowBinding: requireTrue(obj.requireReadyShadowBinding, "GuardedLoopEntryPolicy.requireReadyShadowBinding"),
    allowPartialShadowLedger: requireTrue(obj.allowPartialShadowLedger, "GuardedLoopEntryPolicy.allowPartialShadowLedger"),
    requireValidSidecarArtifact: requireTrue(obj.requireValidSidecarArtifact, "GuardedLoopEntryPolicy.requireValidSidecarArtifact"),
    ...requireBoundaryFlags(obj, "GuardedLoopEntryPolicy")
  };
}

export function validateGuardedLoopEntryStageSummary(data: unknown, name = "GuardedLoopEntryStageSummary"): GuardedLoopEntryStageSummary {
  const obj = requireObj(data, name);
  rejectUnknown(obj, STAGE_KEYS, name);
  return {
    stageName: requireStageName(obj.stageName, `${name}.stageName`),
    stageResultId: requireCompactId(obj.stageResultId, `${name}.stageResultId`),
    stageStatus: requireCompactId(obj.stageStatus, `${name}.stageStatus`),
    auditStatus: requireCompactId(obj.auditStatus, `${name}.auditStatus`),
    metadataOnly: requireTrue(obj.metadataOnly, `${name}.metadataOnly`),
    proofEvidence: requireFalse(obj.proofEvidence, `${name}.proofEvidence`),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, `${name}.rawContentIncluded`),
    canBindToProof: requireFalse(obj.canBindToProof, `${name}.canBindToProof`),
    canWriteLedger: requireFalse(obj.canWriteLedger, `${name}.canWriteLedger`),
    canCloseObligations: requireFalse(obj.canCloseObligations, `${name}.canCloseObligations`)
  };
}

export function validateGuardedLoopEntryRepairItem(data: unknown, name = "GuardedLoopEntryRepairItem"): GuardedLoopEntryRepairItem {
  const obj = requireObj(data, name);
  rejectUnknown(obj, REPAIR_KEYS, name);
  return {
    repairItemId: requireCompactId(obj.repairItemId, `${name}.repairItemId`),
    stageName: requireStageName(obj.stageName, `${name}.stageName`),
    repairReason: requireRepairReason(obj.repairReason, `${name}.repairReason`),
    targetId: requireCompactId(obj.targetId, `${name}.targetId`)
  };
}

export function validateGuardedLoopEntryBlockedReason(data: unknown, name = "GuardedLoopEntryBlockedReason"): GuardedLoopEntryBlockedReason {
  const obj = requireObj(data, name);
  rejectUnknown(obj, BLOCKED_KEYS, name);
  return {
    blockedReasonId: requireCompactId(obj.blockedReasonId, `${name}.blockedReasonId`),
    stageName: requireStageName(obj.stageName, `${name}.stageName`),
    blockedReason: requireBlockedReason(obj.blockedReason, `${name}.blockedReason`),
    targetId: requireCompactId(obj.targetId, `${name}.targetId`)
  };
}

export function validateGuardedLoopEntryResult(data: unknown): GuardedLoopEntryResult {
  const obj = requireObj(data, "GuardedLoopEntryResult");
  rejectUnknown(obj, RESULT_KEYS, "GuardedLoopEntryResult");
  const stageSummaries = validateStageArray(obj.stageSummaries);
  const repairItems = validateRepairItems(obj.repairItems);
  const blockedReasons = validateBlockedReasons(obj.blockedReasons);
  const unsafeMetadataIds = requireCompactIdArray(obj.unsafeMetadataIds, "GuardedLoopEntryResult.unsafeMetadataIds");
  const rawContentCarrierIds = requireCompactIdArray(obj.rawContentCarrierIds, "GuardedLoopEntryResult.rawContentCarrierIds");
  const artifactSummaryMismatchIds = requireCompactIdArray(obj.artifactSummaryMismatchIds, "GuardedLoopEntryResult.artifactSummaryMismatchIds");
  const result: GuardedLoopEntryResult = {
    contract: requireContract(obj.contract, "GuardedLoopEntryResult.contract"),
    version: requireVersion(obj.version, "GuardedLoopEntryResult.version"),
    resultId: requireCompactId(obj.resultId, "GuardedLoopEntryResult.resultId"),
    policyId: requireCompactId(obj.policyId, "GuardedLoopEntryResult.policyId"),
    loopRunId: requireCompactId(obj.loopRunId, "GuardedLoopEntryResult.loopRunId"),
    hostStepId: requireCompactId(obj.hostStepId, "GuardedLoopEntryResult.hostStepId"),
    hostStepKind: requireHostStepKind(obj.hostStepKind, "GuardedLoopEntryResult.hostStepKind"),
    loopCreatedAt: requireIsoTimestamp(obj.loopCreatedAt, "GuardedLoopEntryResult.loopCreatedAt"),
    status: requireStatus(obj.status, "GuardedLoopEntryResult.status"),
    nextAction: requireNextAction(obj.nextAction, "GuardedLoopEntryResult.nextAction"),
    stageSummaries,
    repairItems,
    blockedReasons,
    unsafeMetadataIds,
    rawContentCarrierIds,
    artifactSummaryMismatchIds,
    shadowArtifactAvailable: requireBoolean(obj.shadowArtifactAvailable, "GuardedLoopEntryResult.shadowArtifactAvailable"),
    guardBoundaries: requireGuardOnlyFlags(obj.guardBoundaries, "GuardedLoopEntryResult.guardBoundaries"),
    ...requireBoundaryFlags(obj, "GuardedLoopEntryResult")
  };
  const expectedStatus = statusFor(result);
  const expectedNextAction = nextActionForStatus(expectedStatus);
  if (result.status !== expectedStatus) throw new Error(`GuardedLoopEntryResult.status must be ${expectedStatus}`);
  if (result.nextAction !== expectedNextAction) throw new Error(`GuardedLoopEntryResult.nextAction must be ${expectedNextAction}`);
  if (result.shadowArtifactAvailable !== (stageStatus(stageByName(stageSummaries), "sidecar_shadow_artifact") === "valid")) {
    throw new Error("GuardedLoopEntryResult.shadowArtifactAvailable mismatch");
  }
  return result;
}

export function validateGuardedLoopEntryAudit(data: unknown): GuardedLoopEntryAudit {
  const obj = requireObj(data, "GuardedLoopEntryAudit");
  rejectUnknown(obj, AUDIT_KEYS, "GuardedLoopEntryAudit");
  return {
    auditVersion: requireVersion(obj.auditVersion, "GuardedLoopEntryAudit.auditVersion"),
    status: requireStr(obj.status, "GuardedLoopEntryAudit.status") === "passed" ? "passed" : requireStr(obj.status, "GuardedLoopEntryAudit.status") === "failed" ? "failed" : (() => {
      throw new Error("GuardedLoopEntryAudit.status must be passed or failed");
    })(),
    resultId: requireCompactId(obj.resultId, "GuardedLoopEntryAudit.resultId"),
    policyId: requireCompactId(obj.policyId, "GuardedLoopEntryAudit.policyId"),
    checkedStageNames: requireStageNameArray(obj.checkedStageNames, "GuardedLoopEntryAudit.checkedStageNames"),
    statusMismatchIds: requireCompactIdArray(obj.statusMismatchIds, "GuardedLoopEntryAudit.statusMismatchIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "GuardedLoopEntryAudit.invalidBoundaryFlagIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "GuardedLoopEntryAudit.unsafeMetadataIds"),
    rawContentCarrierIds: requireCompactIdArray(obj.rawContentCarrierIds, "GuardedLoopEntryAudit.rawContentCarrierIds"),
    artifactSummaryMismatchIds: requireCompactIdArray(obj.artifactSummaryMismatchIds, "GuardedLoopEntryAudit.artifactSummaryMismatchIds"),
    notes: requireNotes(obj.notes, "GuardedLoopEntryAudit.notes"),
    ...requireBoundaryFlags(obj, "GuardedLoopEntryAudit")
  };
}

function requireStageNameArray(data: unknown, name: string): GuardedLoopEntryStageName[] {
  if (!Array.isArray(data)) throw new Error(`${name} must be array`);
  return data.map((entry, index) => requireStageName(entry, `${name}[${index}]`));
}

function validateBuildInput(data: unknown): GuardedLoopEntryBuildInput {
  const obj = requireObj(data, "GuardedLoopEntryBuildInput");
  return {
    resultId: requireCompactId(obj.resultId, "GuardedLoopEntryBuildInput.resultId"),
    loopRunId: requireCompactId(obj.loopRunId, "GuardedLoopEntryBuildInput.loopRunId"),
    hostStepId: requireCompactId(obj.hostStepId, "GuardedLoopEntryBuildInput.hostStepId"),
    hostStepKind: requireHostStepKind(obj.hostStepKind, "GuardedLoopEntryBuildInput.hostStepKind"),
    loopCreatedAt: requireIsoTimestamp(obj.loopCreatedAt, "GuardedLoopEntryBuildInput.loopCreatedAt"),
    stageSummaries: validateStageArray(obj.stageSummaries),
    repairItems: obj.repairItems === undefined ? [] : validateRepairItems(obj.repairItems),
    blockedReasons: obj.blockedReasons === undefined ? [] : validateBlockedReasons(obj.blockedReasons),
    unsafeMetadataIds: obj.unsafeMetadataIds === undefined ? [] : requireCompactIdArray(obj.unsafeMetadataIds, "GuardedLoopEntryBuildInput.unsafeMetadataIds"),
    rawContentCarrierIds: obj.rawContentCarrierIds === undefined ? [] : requireCompactIdArray(obj.rawContentCarrierIds, "GuardedLoopEntryBuildInput.rawContentCarrierIds"),
    artifactSummaryMismatchIds:
      obj.artifactSummaryMismatchIds === undefined ? [] : requireCompactIdArray(obj.artifactSummaryMismatchIds, "GuardedLoopEntryBuildInput.artifactSummaryMismatchIds")
  };
}

export function buildGuardedLoopEntryResult(policyData: unknown, inputData: unknown): GuardedLoopEntryResult {
  const policy = validateGuardedLoopEntryPolicy(policyData);
  const input = validateBuildInput(inputData);
  const normalizedInput = {
    ...input,
    repairItems: input.repairItems ?? [],
    blockedReasons: input.blockedReasons ?? [],
    unsafeMetadataIds: input.unsafeMetadataIds ?? [],
    rawContentCarrierIds: input.rawContentCarrierIds ?? [],
    artifactSummaryMismatchIds: input.artifactSummaryMismatchIds ?? []
  };
  const status = statusFor(normalizedInput);
  return validateGuardedLoopEntryResult({
    contract: GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
    resultId: input.resultId,
    policyId: policy.policyId,
    loopRunId: input.loopRunId,
    hostStepId: input.hostStepId,
    hostStepKind: input.hostStepKind,
    loopCreatedAt: input.loopCreatedAt,
    status,
    nextAction: nextActionForStatus(status),
    stageSummaries: input.stageSummaries,
    repairItems: normalizedInput.repairItems,
    blockedReasons: normalizedInput.blockedReasons,
    unsafeMetadataIds: normalizedInput.unsafeMetadataIds,
    rawContentCarrierIds: normalizedInput.rawContentCarrierIds,
    artifactSummaryMismatchIds: normalizedInput.artifactSummaryMismatchIds,
    shadowArtifactAvailable: stageStatus(stageByName(input.stageSummaries), "sidecar_shadow_artifact") === "valid",
    guardBoundaries: guardOnlyFlags(),
    ...boundaryFlags()
  });
}

function failedAudit(policyData: unknown, resultData: unknown, notes: string[]): GuardedLoopEntryAudit {
  const policyId = typeof policyData === "object" && policyData !== null ? safeId((policyData as Record<string, unknown>).policyId, "policy_invalid") : "policy_invalid";
  const resultId = typeof resultData === "object" && resultData !== null ? safeId((resultData as Record<string, unknown>).resultId, "result_invalid") : "result_invalid";
  return validateGuardedLoopEntryAudit({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
    status: "failed",
    resultId,
    policyId,
    checkedStageNames: [],
    statusMismatchIds: [],
    invalidBoundaryFlagIds: boundaryFlagsValid((resultData as Record<string, unknown> | undefined)?.guardBoundaries) ? [] : ["guarded_loop_entry_boundaries"],
    unsafeMetadataIds: safeCompactArray((resultData as Record<string, unknown> | undefined)?.unsafeMetadataIds),
    rawContentCarrierIds: safeCompactArray((resultData as Record<string, unknown> | undefined)?.rawContentCarrierIds),
    artifactSummaryMismatchIds: safeCompactArray((resultData as Record<string, unknown> | undefined)?.artifactSummaryMismatchIds),
    notes: uniqueInOrder(notes.map(sanitizeNote)),
    ...boundaryFlags()
  });
}

function safeId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
}

function safeCompactArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string" && COMPACT_IDENTIFIER.test(entry));
}

export function auditGuardedLoopEntryResult(policyData: unknown, resultData: unknown): GuardedLoopEntryAudit {
  let policy: GuardedLoopEntryPolicy;
  const notes: string[] = [];
  try {
    policy = validateGuardedLoopEntryPolicy(policyData);
  } catch (error) {
    return failedAudit(policyData, resultData, [sanitizeNote(error)]);
  }

  const rawCarrierDetected = scanRawContentCarriers(resultData);
  let resultShape: Record<string, unknown>;
  try {
    resultShape = requireObj(resultData, "GuardedLoopEntryResult");
  } catch (error) {
    return failedAudit(policyData, resultData, [sanitizeNote(error)]);
  }

  const invalidBoundaryFlagIds: string[] = [];
  if (!boundaryFlagsValid(resultShape.guardBoundaries)) invalidBoundaryFlagIds.push("guarded_loop_entry_boundaries");
  for (const key of BOUNDARY_KEYS) {
    const expected = (guardOnlyFlags() as unknown as Record<string, unknown>)[key];
    if (resultShape[key] !== expected) invalidBoundaryFlagIds.push("guarded_loop_entry_boundaries");
  }

  let checkedStageNames: GuardedLoopEntryStageName[] = [];
  let statusMismatchIds: string[] = [];
  let result: GuardedLoopEntryResult | undefined;
  try {
    result = validateGuardedLoopEntryResult(resultData);
    checkedStageNames = result.stageSummaries.map((entry) => entry.stageName);
  } catch (error) {
    notes.push(sanitizeNote(error));
    if (String(error).includes("status")) statusMismatchIds.push("guarded_status_mismatch");
    if (String(error).includes("nextAction")) statusMismatchIds.push("guarded_next_action_mismatch");
    try {
      checkedStageNames = validateStageArray(resultShape.stageSummaries).map((entry) => entry.stageName);
    } catch {
      checkedStageNames = [];
    }
  }

  const unsafeMetadataIds = safeCompactArray(resultShape.unsafeMetadataIds);
  const rawContentCarrierIds = uniqueInOrder([...safeCompactArray(resultShape.rawContentCarrierIds), ...(rawCarrierDetected ? ["guarded_loop_entry_metadata"] : [])]);
  const artifactSummaryMismatchIds = safeCompactArray(resultShape.artifactSummaryMismatchIds);
  const failed =
    invalidBoundaryFlagIds.length > 0 ||
    statusMismatchIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    rawContentCarrierIds.length > 0 ||
    artifactSummaryMismatchIds.length > 0 ||
    result === undefined;

  return validateGuardedLoopEntryAudit({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
    status: failed ? "failed" : "passed",
    resultId: safeId(resultShape.resultId, "result_invalid"),
    policyId: policy.policyId,
    checkedStageNames,
    statusMismatchIds: uniqueInOrder(statusMismatchIds),
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds),
    unsafeMetadataIds,
    rawContentCarrierIds,
    artifactSummaryMismatchIds,
    notes: notes.length > 0 ? uniqueInOrder(notes) : ["guarded_loop_entry_metadata_only"],
    ...boundaryFlags()
  });
}

export function parseGuardedLoopEntryPolicyText(text: string): GuardedLoopEntryPolicy {
  return validateGuardedLoopEntryPolicy(parseJsonText(text, "GuardedLoopEntryPolicy"));
}

export function parseGuardedLoopEntryStageSummaryText(text: string): GuardedLoopEntryStageSummary {
  return validateGuardedLoopEntryStageSummary(parseJsonText(text, "GuardedLoopEntryStageSummary"));
}

export function parseGuardedLoopEntryRepairItemText(text: string): GuardedLoopEntryRepairItem {
  return validateGuardedLoopEntryRepairItem(parseJsonText(text, "GuardedLoopEntryRepairItem"));
}

export function parseGuardedLoopEntryBlockedReasonText(text: string): GuardedLoopEntryBlockedReason {
  return validateGuardedLoopEntryBlockedReason(parseJsonText(text, "GuardedLoopEntryBlockedReason"));
}

export function parseGuardedLoopEntryResultText(text: string): GuardedLoopEntryResult {
  return validateGuardedLoopEntryResult(parseJsonText(text, "GuardedLoopEntryResult"));
}

export function parseGuardedLoopEntryAuditText(text: string): GuardedLoopEntryAudit {
  return validateGuardedLoopEntryAudit(parseJsonText(text, "GuardedLoopEntryAudit"));
}
