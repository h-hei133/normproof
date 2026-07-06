import type {
  HostObservationIntakeEnvelope,
  HostObservationItem,
  HostObservationLinkAuditResult
} from "../host-observation-intake-contracts/index.js";
import type {
  WorkspaceObservationDryRunResult,
  WorkspaceObservationInventoryItem
} from "../workspace-observation-design-contracts/index.js";

export const PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME =
  "project_development_evidence_adapter_bridge_plan" as const;
export const PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION = "0.75" as const;
export const PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION = "0.75" as const;
export const PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION = "0.76" as const;

export type ProjectDevelopmentEvidenceAdapterBridgeObservationLinkAuditStatus =
  | "passed"
  | "partial"
  | "declined"
  | "blocked"
  | "failed";
export type ProjectDevelopmentEvidenceAdapterBridgeWorkspaceDryRunStatus = "passed" | "partial" | "denied" | "failed";
export type ProjectDevelopmentEvidenceAdapterBridgePointerKind =
  | "verification_command_status"
  | "verification_exit_code_status"
  | "artifact_pointer"
  | "diff_pointer"
  | "workspace_inventory_pointer"
  | "human_approval_pointer"
  | "external_status_pointer";
export type ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority = "A0" | "A1" | "A2" | "A3" | "A4";
export type ProjectDevelopmentEvidenceAdapterBridgeReadinessStatus = "ready" | "waiting" | "blocked" | "failed";
export type ProjectDevelopmentEvidenceAdapterBridgeBlockedReason =
  | "none"
  | "missing_observation"
  | "observation_not_present"
  | "workspace_dry_run_not_passed"
  | "inventory_item_not_accepted"
  | "authority_mismatch"
  | "duplicate_evidence_id"
  | "unsupported_pointer_kind"
  | "unlinked_observation"
  | "metadata_not_compact";
export type ProjectDevelopmentEvidenceAdapterBridgeProofBindingPolicy =
  | "pointer_plan_only"
  | "future_sidecar_evidence_required";
export type ProjectDevelopmentEvidenceAdapterBridgePlanStatus = "ready" | "partial" | "blocked" | "failed";
export type ProjectDevelopmentEvidenceAdapterBridgeAuditStatus = "passed" | "partial" | "blocked" | "failed";
export type ProjectDevelopmentEvidenceAdapterBridgePointerRole =
  | "workspace_inventory_item"
  | "artifact_metadata"
  | "external_status_metadata"
  | "human_approval_metadata"
  | "not_applicable";
export type ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditStatus = "passed" | "partial" | "blocked" | "failed";

export type ProjectDevelopmentEvidenceAdapterBridgeInput = {
  contract: typeof PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION;
  bridgeInputId: string;
  resumeSessionId: string;
  intakeId: string;
  workspaceDryRunResultId: string;
  observationLinkAuditStatus: ProjectDevelopmentEvidenceAdapterBridgeObservationLinkAuditStatus;
  workspaceDryRunStatus: ProjectDevelopmentEvidenceAdapterBridgeWorkspaceDryRunStatus;
  requestedEvidenceIds: string[];
  createdAt: string;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProjectDevelopmentEvidenceAdapterBridgeItem = {
  bridgeItemId: string;
  sourceObservationId: string;
  sourceInventoryItemId: string;
  proposedEvidenceId: string;
  evidencePointerKind: ProjectDevelopmentEvidenceAdapterBridgePointerKind;
  expectedAuthority: ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority;
  readinessStatus: ProjectDevelopmentEvidenceAdapterBridgeReadinessStatus;
  blockedReason: ProjectDevelopmentEvidenceAdapterBridgeBlockedReason;
  proofBindingPolicy: ProjectDevelopmentEvidenceAdapterBridgeProofBindingPolicy;
  note: string;
  rawContentAllowed: false;
};

export type ProjectDevelopmentEvidenceAdapterBridgePlanResult = {
  contract: typeof PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION;
  bridgePlanId: string;
  bridgeInputId: string;
  status: ProjectDevelopmentEvidenceAdapterBridgePlanStatus;
  items: ProjectDevelopmentEvidenceAdapterBridgeItem[];
  readyEvidenceIds: string[];
  waitingEvidenceIds: string[];
  blockedEvidenceIds: string[];
  failedEvidenceIds: string[];
  sourceObservationIds: string[];
  sourceInventoryItemIds: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProjectDevelopmentEvidenceAdapterBridgeAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION;
  status: ProjectDevelopmentEvidenceAdapterBridgeAuditStatus;
  bridgePlanId: string;
  checkedBridgeItemIds: string[];
  checkedEvidenceIds: string[];
  duplicateEvidenceIds: string[];
  unlinkedObservationIds: string[];
  unacceptedInventoryItemIds: string[];
  authorityMismatchItemIds: string[];
  invalidProofBindingItemIds: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor = {
  descriptorId: string;
  bridgeItemId: string;
  sourceObservationId: string;
  pointerKind: ProjectDevelopmentEvidenceAdapterBridgePointerKind;
  pointerRole: ProjectDevelopmentEvidenceAdapterBridgePointerRole;
  pointerId: string;
  targetInventoryItemId: string;
  targetArtifactId: string;
  targetExternalStatusId: string;
  targetHumanApprovalId: string;
  rawContentAllowed: false;
};

export type ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION;
  status: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditStatus;
  checkedDescriptorIds: string[];
  missingDescriptorBridgeItemIds: string[];
  mismatchedPointerKindIds: string[];
  invalidPointerRoleIds: string[];
  unlinkedTargetIds: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;

const INPUT_KEYS = new Set([
  "contract",
  "version",
  "bridgeInputId",
  "resumeSessionId",
  "intakeId",
  "workspaceDryRunResultId",
  "observationLinkAuditStatus",
  "workspaceDryRunStatus",
  "requestedEvidenceIds",
  "createdAt",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const ITEM_KEYS = new Set([
  "bridgeItemId",
  "sourceObservationId",
  "sourceInventoryItemId",
  "proposedEvidenceId",
  "evidencePointerKind",
  "expectedAuthority",
  "readinessStatus",
  "blockedReason",
  "proofBindingPolicy",
  "note",
  "rawContentAllowed"
]);
const RESULT_KEYS = new Set([
  "contract",
  "version",
  "bridgePlanId",
  "bridgeInputId",
  "status",
  "items",
  "readyEvidenceIds",
  "waitingEvidenceIds",
  "blockedEvidenceIds",
  "failedEvidenceIds",
  "sourceObservationIds",
  "sourceInventoryItemIds",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "bridgePlanId",
  "checkedBridgeItemIds",
  "checkedEvidenceIds",
  "duplicateEvidenceIds",
  "unlinkedObservationIds",
  "unacceptedInventoryItemIds",
  "authorityMismatchItemIds",
  "invalidProofBindingItemIds",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const POINTER_DESCRIPTOR_KEYS = new Set([
  "descriptorId",
  "bridgeItemId",
  "sourceObservationId",
  "pointerKind",
  "pointerRole",
  "pointerId",
  "targetInventoryItemId",
  "targetArtifactId",
  "targetExternalStatusId",
  "targetHumanApprovalId",
  "rawContentAllowed"
]);
const POINTER_DESCRIPTOR_AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "checkedDescriptorIds",
  "missingDescriptorBridgeItemIds",
  "mismatchedPointerKindIds",
  "invalidPointerRoleIds",
  "unlinkedTargetIds",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const RAW_CONTENT_CARRIER_KEYS: ReadonlySet<string> = new Set([
  "rawContent",
  "rawText",
  "rawBody",
  "commandOutput",
  "diffContent",
  "fileBody",
  "reportBody",
  "finalAnswer",
  "finalAnswerBody",
  "hostFinalAnswer",
  "evidenceContent",
  "outputText",
  "body"
]);

const FORBIDDEN_SENTINELS = [
  [82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76],
  [72, 79, 83, 84, 95, 70, 73, 78, 65, 76, 95, 65, 78, 83, 87, 69, 82, 95, 83, 69, 78, 84, 73, 78, 69, 76],
  [82, 65, 87, 95, 70, 73, 76, 69, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76],
  [82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 82, 79, 87, 83, 95, 83, 69, 78, 84, 73, 78, 69, 76],
  [82, 65, 87, 95, 80, 65, 80, 69, 82, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76]
].map((codePoints) => String.fromCodePoint(...codePoints));

const VALID_OBSERVATION_LINK_AUDIT_STATUSES: ProjectDevelopmentEvidenceAdapterBridgeObservationLinkAuditStatus[] = [
  "passed",
  "partial",
  "declined",
  "blocked",
  "failed"
];
const VALID_WORKSPACE_DRY_RUN_STATUSES: ProjectDevelopmentEvidenceAdapterBridgeWorkspaceDryRunStatus[] = [
  "passed",
  "partial",
  "denied",
  "failed"
];
const VALID_POINTER_KINDS: ProjectDevelopmentEvidenceAdapterBridgePointerKind[] = [
  "verification_command_status",
  "verification_exit_code_status",
  "artifact_pointer",
  "diff_pointer",
  "workspace_inventory_pointer",
  "human_approval_pointer",
  "external_status_pointer"
];
const VALID_AUTHORITIES: ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority[] = ["A0", "A1", "A2", "A3", "A4"];
const VALID_READINESS_STATUSES: ProjectDevelopmentEvidenceAdapterBridgeReadinessStatus[] = ["ready", "waiting", "blocked", "failed"];
const VALID_BLOCKED_REASONS: ProjectDevelopmentEvidenceAdapterBridgeBlockedReason[] = [
  "none",
  "missing_observation",
  "observation_not_present",
  "workspace_dry_run_not_passed",
  "inventory_item_not_accepted",
  "authority_mismatch",
  "duplicate_evidence_id",
  "unsupported_pointer_kind",
  "unlinked_observation",
  "metadata_not_compact"
];
const VALID_PROOF_BINDING_POLICIES: ProjectDevelopmentEvidenceAdapterBridgeProofBindingPolicy[] = [
  "pointer_plan_only",
  "future_sidecar_evidence_required"
];
const VALID_PLAN_STATUSES: ProjectDevelopmentEvidenceAdapterBridgePlanStatus[] = ["ready", "partial", "blocked", "failed"];
const VALID_AUDIT_STATUSES: ProjectDevelopmentEvidenceAdapterBridgeAuditStatus[] = ["passed", "partial", "blocked", "failed"];
const VALID_POINTER_ROLES: ProjectDevelopmentEvidenceAdapterBridgePointerRole[] = [
  "workspace_inventory_item",
  "artifact_metadata",
  "external_status_metadata",
  "human_approval_metadata",
  "not_applicable"
];
const VALID_POINTER_DESCRIPTOR_AUDIT_STATUSES: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditStatus[] = [
  "passed",
  "partial",
  "blocked",
  "failed"
];

function requireObj(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${name} must be object`);
  return value as Record<string, unknown>;
}

function requireStr(value: unknown, name: string): string {
  if (typeof value !== "string") throw new Error(`${name} must be string`);
  return value;
}

function requireNonEmptyStr(value: unknown, name: string): string {
  const text = requireStr(value, name);
  if (text.trim() === "") throw new Error(`${name} must be non-empty string`);
  return text;
}

function requireCompactText(value: unknown, name: string, maxLength = 2_000): string {
  const text = requireNonEmptyStr(value, name);
  if (text.length > maxLength) throw new Error(`${name} must be compact`);
  return text;
}

function requireCompactId(value: unknown, name: string): string {
  const text = requireNonEmptyStr(value, name);
  if (!COMPACT_IDENTIFIER.test(text)) throw new Error(`${name} must be compact identifier`);
  return text;
}

function requireOptionalCompactId(value: unknown, name: string): string {
  const text = requireStr(value, name);
  if (text === "") return text;
  if (!COMPACT_IDENTIFIER.test(text)) throw new Error(`${name} must be compact identifier`);
  return text;
}

function requireCompactIdArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  const ids = value.map((item, index) => requireCompactId(item, `${name}[${index}]`));
  rejectDuplicateIds(ids, name);
  return ids;
}

function requireEnum<T extends string>(value: unknown, allowed: readonly T[], name: string): T {
  const text = requireStr(value, name);
  if (!allowed.includes(text as T)) throw new Error(`${name} must be valid enum value`);
  return text as T;
}

function requireTrue(value: unknown, name: string): true {
  if (value !== true) throw new Error(`${name} must be true`);
  return true;
}

function requireFalse(value: unknown, name: string): false {
  if (value !== false) throw new Error(`${name} must be false`);
  return false;
}

function requireContract(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME {
  if (value !== PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME) throw new Error(`${name} has unsupported contract`);
  return PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME;
}

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION) throw new Error(`${name} has unsupported version`);
  return PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION;
}

function requireAuditVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION) throw new Error(`${name} has unsupported auditVersion`);
  return PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION;
}

function requirePointerDescriptorAuditVersion(
  value: unknown,
  name: string
): typeof PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION) {
    throw new Error(`${name} has unsupported auditVersion`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION;
}

function requireIsoTimestampWithTz(value: unknown, name: string): string {
  const text = requireNonEmptyStr(value, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(text)) throw new Error(`${name} must be ISO timestamp with timezone`);
  return text;
}

function rejectUnknown(obj: Record<string, unknown>, allowed: ReadonlySet<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name} has unknown field ${key}`);
  }
}

function rejectDuplicateIds(ids: string[], name: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${name} contains duplicate id ${id}`);
    seen.add(id);
  }
}

function duplicateIds(ids: string[]): string[] {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const id of ids) {
    if (seen.has(id) && !duplicates.includes(id)) duplicates.push(id);
    seen.add(id);
  }
  return duplicates;
}

function uniqueInOrder(ids: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (id === "" || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

function rejectRawContentCarrierFields(value: unknown, name: string): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => rejectRawContentCarrierFields(item, `${name}[${index}]`));
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, child] of Object.entries(value)) {
    if (RAW_CONTENT_CARRIER_KEYS.has(key)) throw new Error(`${name} contains raw content carrier field ${key}`);
    rejectRawContentCarrierFields(child, `${name}.${key}`);
  }
}

function rejectSentinels(value: unknown, name: string): void {
  if (typeof value === "string") {
    for (const sentinel of FORBIDDEN_SENTINELS) {
      if (value.includes(sentinel)) throw new Error(`${name} contains raw content sentinel`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => rejectSentinels(item, `${name}[${index}]`));
    return;
  }
  if (typeof value === "object" && value !== null) {
    for (const [key, child] of Object.entries(value)) rejectSentinels(child, `${name}.${key}`);
  }
}

function assertCompactEnvelope(value: unknown, name: string): void {
  rejectRawContentCarrierFields(value, name);
  rejectSentinels(value, name);
}

function parseJsonText(text: string, name: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`${name} must be valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function noteClaimsProofEvidence(note: string): boolean {
  const normalized = note.toLowerCase();
  return (
    /\bmetadata\s+is\s+proof evidence\b/.test(normalized) ||
    /\bcounts\s+as\s+proof evidence\b/.test(normalized) ||
    /\bserves\s+as\s+proof evidence\b/.test(normalized) ||
    /\bcloses?\s+(?:the\s+)?obligation\b/.test(normalized) ||
    /\bsatisfies?\s+(?:the\s+)?proof\b/.test(normalized) ||
    /\bproves?\s+completion\b/.test(normalized)
  );
}

function validateBridgeItemShape(data: unknown): ProjectDevelopmentEvidenceAdapterBridgeItem {
  const obj = requireObj(data, "ProjectDevelopmentEvidenceAdapterBridgeItem");
  assertCompactEnvelope(obj, "ProjectDevelopmentEvidenceAdapterBridgeItem");
  rejectUnknown(obj, ITEM_KEYS, "ProjectDevelopmentEvidenceAdapterBridgeItem");
  const item: ProjectDevelopmentEvidenceAdapterBridgeItem = {
    bridgeItemId: requireCompactId(obj.bridgeItemId, "ProjectDevelopmentEvidenceAdapterBridgeItem.bridgeItemId"),
    sourceObservationId: requireCompactId(obj.sourceObservationId, "ProjectDevelopmentEvidenceAdapterBridgeItem.sourceObservationId"),
    sourceInventoryItemId: requireCompactId(obj.sourceInventoryItemId, "ProjectDevelopmentEvidenceAdapterBridgeItem.sourceInventoryItemId"),
    proposedEvidenceId: requireOptionalCompactId(obj.proposedEvidenceId, "ProjectDevelopmentEvidenceAdapterBridgeItem.proposedEvidenceId"),
    evidencePointerKind: requireEnum<ProjectDevelopmentEvidenceAdapterBridgePointerKind>(
      obj.evidencePointerKind,
      VALID_POINTER_KINDS,
      "ProjectDevelopmentEvidenceAdapterBridgeItem.evidencePointerKind"
    ),
    expectedAuthority: requireEnum<ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority>(
      obj.expectedAuthority,
      VALID_AUTHORITIES,
      "ProjectDevelopmentEvidenceAdapterBridgeItem.expectedAuthority"
    ),
    readinessStatus: requireEnum<ProjectDevelopmentEvidenceAdapterBridgeReadinessStatus>(
      obj.readinessStatus,
      VALID_READINESS_STATUSES,
      "ProjectDevelopmentEvidenceAdapterBridgeItem.readinessStatus"
    ),
    blockedReason: requireEnum<ProjectDevelopmentEvidenceAdapterBridgeBlockedReason>(
      obj.blockedReason,
      VALID_BLOCKED_REASONS,
      "ProjectDevelopmentEvidenceAdapterBridgeItem.blockedReason"
    ),
    proofBindingPolicy: requireEnum<ProjectDevelopmentEvidenceAdapterBridgeProofBindingPolicy>(
      obj.proofBindingPolicy,
      VALID_PROOF_BINDING_POLICIES,
      "ProjectDevelopmentEvidenceAdapterBridgeItem.proofBindingPolicy"
    ),
    note: requireCompactText(obj.note, "ProjectDevelopmentEvidenceAdapterBridgeItem.note"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProjectDevelopmentEvidenceAdapterBridgeItem.rawContentAllowed")
  };

  if (item.readinessStatus === "ready" && item.blockedReason !== "none") {
    throw new Error("ProjectDevelopmentEvidenceAdapterBridgeItem.blockedReason must be none for ready items");
  }
  if (item.readinessStatus === "ready" && item.proposedEvidenceId === "") {
    throw new Error("ProjectDevelopmentEvidenceAdapterBridgeItem.proposedEvidenceId is required for ready items");
  }
  if (item.readinessStatus === "ready" && item.proofBindingPolicy !== "future_sidecar_evidence_required") {
    throw new Error("ProjectDevelopmentEvidenceAdapterBridgeItem.proofBindingPolicy must require future sidecar evidence for ready items");
  }
  if ((item.readinessStatus === "blocked" || item.readinessStatus === "failed") && item.blockedReason === "none") {
    throw new Error("ProjectDevelopmentEvidenceAdapterBridgeItem.blockedReason is required for blocked or failed items");
  }
  if (noteClaimsProofEvidence(item.note)) {
    throw new Error("ProjectDevelopmentEvidenceAdapterBridgeItem.note must not claim metadata is proof evidence");
  }
  return item;
}

export function validateProjectDevelopmentEvidenceAdapterBridgePlanInput(data: unknown): ProjectDevelopmentEvidenceAdapterBridgeInput {
  const obj = requireObj(data, "ProjectDevelopmentEvidenceAdapterBridgeInput");
  assertCompactEnvelope(obj, "ProjectDevelopmentEvidenceAdapterBridgeInput");
  rejectUnknown(obj, INPUT_KEYS, "ProjectDevelopmentEvidenceAdapterBridgeInput");
  return {
    contract: requireContract(obj.contract, "ProjectDevelopmentEvidenceAdapterBridgeInput.contract"),
    version: requireVersion(obj.version, "ProjectDevelopmentEvidenceAdapterBridgeInput.version"),
    bridgeInputId: requireCompactId(obj.bridgeInputId, "ProjectDevelopmentEvidenceAdapterBridgeInput.bridgeInputId"),
    resumeSessionId: requireCompactId(obj.resumeSessionId, "ProjectDevelopmentEvidenceAdapterBridgeInput.resumeSessionId"),
    intakeId: requireCompactId(obj.intakeId, "ProjectDevelopmentEvidenceAdapterBridgeInput.intakeId"),
    workspaceDryRunResultId: requireCompactId(
      obj.workspaceDryRunResultId,
      "ProjectDevelopmentEvidenceAdapterBridgeInput.workspaceDryRunResultId"
    ),
    observationLinkAuditStatus: requireEnum<ProjectDevelopmentEvidenceAdapterBridgeObservationLinkAuditStatus>(
      obj.observationLinkAuditStatus,
      VALID_OBSERVATION_LINK_AUDIT_STATUSES,
      "ProjectDevelopmentEvidenceAdapterBridgeInput.observationLinkAuditStatus"
    ),
    workspaceDryRunStatus: requireEnum<ProjectDevelopmentEvidenceAdapterBridgeWorkspaceDryRunStatus>(
      obj.workspaceDryRunStatus,
      VALID_WORKSPACE_DRY_RUN_STATUSES,
      "ProjectDevelopmentEvidenceAdapterBridgeInput.workspaceDryRunStatus"
    ),
    requestedEvidenceIds: requireCompactIdArray(obj.requestedEvidenceIds, "ProjectDevelopmentEvidenceAdapterBridgeInput.requestedEvidenceIds"),
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "ProjectDevelopmentEvidenceAdapterBridgeInput.createdAt"),
    currentBehaviorUnchanged: requireTrue(
      obj.currentBehaviorUnchanged,
      "ProjectDevelopmentEvidenceAdapterBridgeInput.currentBehaviorUnchanged"
    ),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "ProjectDevelopmentEvidenceAdapterBridgeInput.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProjectDevelopmentEvidenceAdapterBridgeInput.noRuntimeProofBehavior")
  };
}

export function validateProjectDevelopmentEvidenceAdapterBridgePlanItem(data: unknown): ProjectDevelopmentEvidenceAdapterBridgeItem {
  return validateBridgeItemShape(data);
}

export function validateProjectDevelopmentEvidenceAdapterBridgePlanResult(data: unknown): ProjectDevelopmentEvidenceAdapterBridgePlanResult {
  const obj = requireObj(data, "ProjectDevelopmentEvidenceAdapterBridgePlanResult");
  assertCompactEnvelope(obj, "ProjectDevelopmentEvidenceAdapterBridgePlanResult");
  rejectUnknown(obj, RESULT_KEYS, "ProjectDevelopmentEvidenceAdapterBridgePlanResult");
  if (!Array.isArray(obj.items)) throw new Error("ProjectDevelopmentEvidenceAdapterBridgePlanResult.items must be array");
  const items = obj.items.map((item, index) => {
    try {
      return validateProjectDevelopmentEvidenceAdapterBridgePlanItem(item);
    } catch (error) {
      throw new Error(
        `ProjectDevelopmentEvidenceAdapterBridgePlanResult.items[${index}] ${error instanceof Error ? error.message : String(error)}`
      );
    }
  });
  rejectDuplicateIds(
    items.map((item) => item.bridgeItemId),
    "ProjectDevelopmentEvidenceAdapterBridgePlanResult.items"
  );
  rejectDuplicateIds(
    items.map((item) => item.proposedEvidenceId).filter((id) => id !== ""),
    "ProjectDevelopmentEvidenceAdapterBridgePlanResult.proposedEvidenceIds"
  );

  return {
    contract: requireContract(obj.contract, "ProjectDevelopmentEvidenceAdapterBridgePlanResult.contract"),
    version: requireVersion(obj.version, "ProjectDevelopmentEvidenceAdapterBridgePlanResult.version"),
    bridgePlanId: requireCompactId(obj.bridgePlanId, "ProjectDevelopmentEvidenceAdapterBridgePlanResult.bridgePlanId"),
    bridgeInputId: requireCompactId(obj.bridgeInputId, "ProjectDevelopmentEvidenceAdapterBridgePlanResult.bridgeInputId"),
    status: requireEnum<ProjectDevelopmentEvidenceAdapterBridgePlanStatus>(
      obj.status,
      VALID_PLAN_STATUSES,
      "ProjectDevelopmentEvidenceAdapterBridgePlanResult.status"
    ),
    items,
    readyEvidenceIds: requireCompactIdArray(obj.readyEvidenceIds, "ProjectDevelopmentEvidenceAdapterBridgePlanResult.readyEvidenceIds"),
    waitingEvidenceIds: requireCompactIdArray(obj.waitingEvidenceIds, "ProjectDevelopmentEvidenceAdapterBridgePlanResult.waitingEvidenceIds"),
    blockedEvidenceIds: requireCompactIdArray(obj.blockedEvidenceIds, "ProjectDevelopmentEvidenceAdapterBridgePlanResult.blockedEvidenceIds"),
    failedEvidenceIds: requireCompactIdArray(obj.failedEvidenceIds, "ProjectDevelopmentEvidenceAdapterBridgePlanResult.failedEvidenceIds"),
    sourceObservationIds: requireCompactIdArray(
      obj.sourceObservationIds,
      "ProjectDevelopmentEvidenceAdapterBridgePlanResult.sourceObservationIds"
    ),
    sourceInventoryItemIds: requireCompactIdArray(
      obj.sourceInventoryItemIds,
      "ProjectDevelopmentEvidenceAdapterBridgePlanResult.sourceInventoryItemIds"
    ),
    currentBehaviorUnchanged: requireTrue(
      obj.currentBehaviorUnchanged,
      "ProjectDevelopmentEvidenceAdapterBridgePlanResult.currentBehaviorUnchanged"
    ),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "ProjectDevelopmentEvidenceAdapterBridgePlanResult.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProjectDevelopmentEvidenceAdapterBridgePlanResult.noRuntimeProofBehavior")
  };
}

export function validateProjectDevelopmentEvidenceAdapterBridgePlanAuditResult(
  data: unknown
): ProjectDevelopmentEvidenceAdapterBridgeAuditResult {
  const obj = requireObj(data, "ProjectDevelopmentEvidenceAdapterBridgeAuditResult");
  assertCompactEnvelope(obj, "ProjectDevelopmentEvidenceAdapterBridgeAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "ProjectDevelopmentEvidenceAdapterBridgeAuditResult");
  return {
    auditVersion: requireAuditVersion(obj.auditVersion, "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.auditVersion"),
    status: requireEnum<ProjectDevelopmentEvidenceAdapterBridgeAuditStatus>(
      obj.status,
      VALID_AUDIT_STATUSES,
      "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.status"
    ),
    bridgePlanId: requireCompactId(obj.bridgePlanId, "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.bridgePlanId"),
    checkedBridgeItemIds: requireCompactIdArray(
      obj.checkedBridgeItemIds,
      "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.checkedBridgeItemIds"
    ),
    checkedEvidenceIds: requireCompactIdArray(obj.checkedEvidenceIds, "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.checkedEvidenceIds"),
    duplicateEvidenceIds: requireCompactIdArray(
      obj.duplicateEvidenceIds,
      "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.duplicateEvidenceIds"
    ),
    unlinkedObservationIds: requireCompactIdArray(
      obj.unlinkedObservationIds,
      "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.unlinkedObservationIds"
    ),
    unacceptedInventoryItemIds: requireCompactIdArray(
      obj.unacceptedInventoryItemIds,
      "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.unacceptedInventoryItemIds"
    ),
    authorityMismatchItemIds: requireCompactIdArray(
      obj.authorityMismatchItemIds,
      "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.authorityMismatchItemIds"
    ),
    invalidProofBindingItemIds: requireCompactIdArray(
      obj.invalidProofBindingItemIds,
      "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.invalidProofBindingItemIds"
    ),
    currentBehaviorUnchanged: requireTrue(
      obj.currentBehaviorUnchanged,
      "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.currentBehaviorUnchanged"
    ),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProjectDevelopmentEvidenceAdapterBridgeAuditResult.noRuntimeProofBehavior")
  };
}

export function validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor(
  data: unknown
): ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor {
  const obj = requireObj(data, "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor");
  assertCompactEnvelope(obj, "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor");
  rejectUnknown(obj, POINTER_DESCRIPTOR_KEYS, "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor");
  return {
    descriptorId: requireCompactId(obj.descriptorId, "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor.descriptorId"),
    bridgeItemId: requireCompactId(obj.bridgeItemId, "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor.bridgeItemId"),
    sourceObservationId: requireCompactId(obj.sourceObservationId, "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor.sourceObservationId"),
    pointerKind: requireEnum<ProjectDevelopmentEvidenceAdapterBridgePointerKind>(
      obj.pointerKind,
      VALID_POINTER_KINDS,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor.pointerKind"
    ),
    pointerRole: requireEnum<ProjectDevelopmentEvidenceAdapterBridgePointerRole>(
      obj.pointerRole,
      VALID_POINTER_ROLES,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor.pointerRole"
    ),
    pointerId: requireCompactId(obj.pointerId, "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor.pointerId"),
    targetInventoryItemId: requireOptionalCompactId(
      obj.targetInventoryItemId,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor.targetInventoryItemId"
    ),
    targetArtifactId: requireOptionalCompactId(
      obj.targetArtifactId,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor.targetArtifactId"
    ),
    targetExternalStatusId: requireOptionalCompactId(
      obj.targetExternalStatusId,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor.targetExternalStatusId"
    ),
    targetHumanApprovalId: requireOptionalCompactId(
      obj.targetHumanApprovalId,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor.targetHumanApprovalId"
    ),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor.rawContentAllowed")
  };
}

export function validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult(
  data: unknown
): ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult {
  const obj = requireObj(data, "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult");
  assertCompactEnvelope(obj, "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult");
  rejectUnknown(obj, POINTER_DESCRIPTOR_AUDIT_KEYS, "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult");
  return {
    auditVersion: requirePointerDescriptorAuditVersion(
      obj.auditVersion,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult.auditVersion"
    ),
    status: requireEnum<ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditStatus>(
      obj.status,
      VALID_POINTER_DESCRIPTOR_AUDIT_STATUSES,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult.status"
    ),
    checkedDescriptorIds: requireCompactIdArray(
      obj.checkedDescriptorIds,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult.checkedDescriptorIds"
    ),
    missingDescriptorBridgeItemIds: requireCompactIdArray(
      obj.missingDescriptorBridgeItemIds,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult.missingDescriptorBridgeItemIds"
    ),
    mismatchedPointerKindIds: requireCompactIdArray(
      obj.mismatchedPointerKindIds,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult.mismatchedPointerKindIds"
    ),
    invalidPointerRoleIds: requireCompactIdArray(
      obj.invalidPointerRoleIds,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult.invalidPointerRoleIds"
    ),
    unlinkedTargetIds: requireCompactIdArray(
      obj.unlinkedTargetIds,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult.unlinkedTargetIds"
    ),
    currentBehaviorUnchanged: requireTrue(
      obj.currentBehaviorUnchanged,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult.currentBehaviorUnchanged"
    ),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(
      obj.noRuntimeProofBehavior,
      "ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult.noRuntimeProofBehavior"
    )
  };
}

export function parseProjectDevelopmentEvidenceAdapterBridgePlanInputText(text: string): ProjectDevelopmentEvidenceAdapterBridgeInput {
  return validateProjectDevelopmentEvidenceAdapterBridgePlanInput(
    parseJsonText(text, "ProjectDevelopmentEvidenceAdapterBridgeInput")
  );
}

export function parseProjectDevelopmentEvidenceAdapterBridgePlanResultText(text: string): ProjectDevelopmentEvidenceAdapterBridgePlanResult {
  return validateProjectDevelopmentEvidenceAdapterBridgePlanResult(
    parseJsonText(text, "ProjectDevelopmentEvidenceAdapterBridgePlanResult")
  );
}

export function parseProjectDevelopmentEvidenceAdapterBridgePlanAuditResultText(
  text: string
): ProjectDevelopmentEvidenceAdapterBridgeAuditResult {
  return validateProjectDevelopmentEvidenceAdapterBridgePlanAuditResult(
    parseJsonText(text, "ProjectDevelopmentEvidenceAdapterBridgeAuditResult")
  );
}

function pointerKindForObservation(observation: HostObservationItem): ProjectDevelopmentEvidenceAdapterBridgePointerKind {
  switch (observation.observationKind) {
    case "verification_command_declared":
      return "verification_command_status";
    case "verification_exit_code_declared":
      return "verification_exit_code_status";
    case "artifact_pointer_declared":
      return "artifact_pointer";
    case "diff_pointer_declared":
      return "diff_pointer";
    case "changed_files_declared":
      return "workspace_inventory_pointer";
    case "human_approval_pointer_declared":
      return "human_approval_pointer";
    case "ci_status_pointer_declared":
      return "external_status_pointer";
  }
}

function authorityCompatible(
  pointerKind: ProjectDevelopmentEvidenceAdapterBridgePointerKind,
  authority: ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority
): boolean {
  if (pointerKind === "human_approval_pointer") return authority === "A2";
  return authority === "A0" || authority === "A1";
}

function buildItem(
  evidenceId: string,
  observation: HostObservationItem | undefined,
  inventoryItem: WorkspaceObservationInventoryItem | undefined,
  status: ProjectDevelopmentEvidenceAdapterBridgeReadinessStatus,
  blockedReason: ProjectDevelopmentEvidenceAdapterBridgeBlockedReason,
  pointerKind: ProjectDevelopmentEvidenceAdapterBridgePointerKind,
  authority: ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority,
  note: string
): ProjectDevelopmentEvidenceAdapterBridgeItem {
  return {
    bridgeItemId: `bridge_item_${evidenceId}`,
    sourceObservationId: observation?.observationId ?? `pending_${evidenceId}`,
    sourceInventoryItemId: inventoryItem?.itemId ?? "pending_inventory",
    proposedEvidenceId: evidenceId,
    evidencePointerKind: pointerKind,
    expectedAuthority: authority,
    readinessStatus: status,
    blockedReason,
    proofBindingPolicy: status === "ready" ? "future_sidecar_evidence_required" : "pointer_plan_only",
    note,
    rawContentAllowed: false
  };
}

function findInventoryItem(
  observation: HostObservationItem | undefined,
  inventoryItems: WorkspaceObservationInventoryItem[]
): WorkspaceObservationInventoryItem | undefined {
  if (!observation) return undefined;
  return inventoryItems.find((item) => item.itemId === observation.pointer);
}

function buildPlanStatus(items: ProjectDevelopmentEvidenceAdapterBridgeItem[]): ProjectDevelopmentEvidenceAdapterBridgePlanStatus {
  if (items.some((item) => item.readinessStatus === "failed")) return "failed";
  if (items.some((item) => item.readinessStatus === "blocked")) return "blocked";
  if (items.every((item) => item.readinessStatus === "ready")) return "ready";
  return "partial";
}

export function buildProjectDevelopmentEvidenceAdapterBridgePlan(
  inputData: unknown,
  intake: HostObservationIntakeEnvelope,
  observationLinkAudit: HostObservationLinkAuditResult,
  workspaceDryRunResult: WorkspaceObservationDryRunResult,
  inventoryItems: WorkspaceObservationInventoryItem[]
): ProjectDevelopmentEvidenceAdapterBridgePlanResult {
  const input = validateProjectDevelopmentEvidenceAdapterBridgePlanInput(inputData);
  const duplicateRequestedEvidenceIds = duplicateIds(input.requestedEvidenceIds);
  const inventoryById = new Map(inventoryItems.map((item) => [item.itemId, item]));
  const items = input.requestedEvidenceIds.map((evidenceId) => {
    const matchingObservations = intake.observations.filter((observation) => observation.declaredEvidenceIds.includes(evidenceId));
    const observation = matchingObservations[0];
    const pointerKind = observation ? pointerKindForObservation(observation) : "verification_command_status";
    const authority = (observation?.authority ?? "A0") as ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority;
    const inventoryItem = findInventoryItem(observation, inventoryItems);

    if (duplicateRequestedEvidenceIds.includes(evidenceId) || matchingObservations.length > 1) {
      return buildItem(evidenceId, observation, inventoryItem, "failed", "duplicate_evidence_id", pointerKind, authority, "Duplicate evidence id.");
    }
    if (input.observationLinkAuditStatus === "failed" || observationLinkAudit.status === "failed") {
      return buildItem(
        evidenceId,
        observation,
        inventoryItem,
        "failed",
        "unlinked_observation",
        pointerKind,
        authority,
        "Observation link audit failed; future evidence pointer cannot be planned from this metadata."
      );
    }
    if (input.workspaceDryRunStatus === "failed" || workspaceDryRunResult.status === "failed") {
      return buildItem(
        evidenceId,
        observation,
        inventoryItem,
        "failed",
        "workspace_dry_run_not_passed",
        pointerKind,
        authority,
        "Workspace dry-run failed; future evidence pointer cannot be planned from this metadata."
      );
    }
    if (!observation || observation.status === "missing") {
      return buildItem(
        evidenceId,
        observation,
        inventoryItem,
        "waiting",
        "missing_observation",
        pointerKind,
        authority,
        "Requested evidence has no present host observation yet."
      );
    }
    if (observation.status === "declined" || observation.status === "blocked") {
      return buildItem(
        evidenceId,
        observation,
        inventoryItem,
        "blocked",
        "observation_not_present",
        pointerKind,
        authority,
        "Host observation is not present."
      );
    }
    if (!observationLinkAudit.observationIds.includes(observation.observationId) || !observationLinkAudit.evidenceIds.includes(evidenceId)) {
      return buildItem(
        evidenceId,
        observation,
        inventoryItem,
        "failed",
        "unlinked_observation",
        pointerKind,
        authority,
        "Observation is not linked by the compact observation link audit."
      );
    }
    if (!inventoryItem || !workspaceDryRunResult.inventoryItemIds.includes(inventoryItem.itemId) || !inventoryById.has(inventoryItem.itemId)) {
      return buildItem(
        evidenceId,
        observation,
        inventoryItem,
        "failed",
        "unlinked_observation",
        pointerKind,
        authority,
        "Observation pointer is not linked to workspace inventory metadata."
      );
    }
    if (input.workspaceDryRunStatus === "denied" || workspaceDryRunResult.status === "denied") {
      return buildItem(
        evidenceId,
        observation,
        inventoryItem,
        "blocked",
        "workspace_dry_run_not_passed",
        pointerKind,
        authority,
        "Workspace dry-run was denied."
      );
    }
    if (inventoryItem.status !== "accepted" || !workspaceDryRunResult.acceptedItemIds.includes(inventoryItem.itemId)) {
      return buildItem(
        evidenceId,
        observation,
        inventoryItem,
        "blocked",
        "inventory_item_not_accepted",
        pointerKind,
        authority,
        "Workspace inventory metadata is not accepted."
      );
    }
    if (!authorityCompatible(pointerKind, authority)) {
      return buildItem(
        evidenceId,
        observation,
        inventoryItem,
        "blocked",
        "authority_mismatch",
        pointerKind,
        authority,
        "Declared authority cannot support this future evidence pointer kind."
      );
    }
    return buildItem(
      evidenceId,
      observation,
      inventoryItem,
      "ready",
      "none",
      pointerKind,
      authority,
      "Pointer plan is ready; future sidecar evidence is still required before proof binding."
    );
  });
  const result: ProjectDevelopmentEvidenceAdapterBridgePlanResult = {
    contract: PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION,
    bridgePlanId: `${input.bridgeInputId}_plan`,
    bridgeInputId: input.bridgeInputId,
    status: buildPlanStatus(items),
    items,
    readyEvidenceIds: items.filter((item) => item.readinessStatus === "ready").map((item) => item.proposedEvidenceId),
    waitingEvidenceIds: items.filter((item) => item.readinessStatus === "waiting").map((item) => item.proposedEvidenceId),
    blockedEvidenceIds: items.filter((item) => item.readinessStatus === "blocked").map((item) => item.proposedEvidenceId),
    failedEvidenceIds: items.filter((item) => item.readinessStatus === "failed").map((item) => item.proposedEvidenceId),
    sourceObservationIds: uniqueInOrder(items.map((item) => item.sourceObservationId)),
    sourceInventoryItemIds: uniqueInOrder(items.map((item) => item.sourceInventoryItemId)),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
  return validateProjectDevelopmentEvidenceAdapterBridgePlanResult(result);
}

export function auditProjectDevelopmentEvidenceAdapterBridgePlan(
  plan: ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  intake: HostObservationIntakeEnvelope,
  workspaceDryRunResult: WorkspaceObservationDryRunResult,
  inventoryItems: WorkspaceObservationInventoryItem[]
): ProjectDevelopmentEvidenceAdapterBridgeAuditResult {
  const items = Array.isArray(plan.items) ? plan.items : [];
  const observationIds = new Set(intake.observations.map((observation) => observation.observationId));
  const inventoryById = new Map(inventoryItems.map((item) => [item.itemId, item]));
  const acceptedInventoryIds = new Set(workspaceDryRunResult.acceptedItemIds);
  const checkedBridgeItemIds = uniqueInOrder(items.map((item) => item.bridgeItemId).filter((id): id is string => typeof id === "string"));
  const checkedEvidenceIds = uniqueInOrder(items.map((item) => item.proposedEvidenceId).filter((id): id is string => typeof id === "string"));
  const duplicateBridgeItemIds = duplicateIds(items.map((item) => item.bridgeItemId).filter((id): id is string => typeof id === "string"));
  const duplicateEvidenceIds = duplicateIds(
    items.map((item) => item.proposedEvidenceId).filter((id): id is string => typeof id === "string" && id !== "")
  );
  const unlinkedObservationIds: string[] = [];
  const unacceptedInventoryItemIds: string[] = [];
  const authorityMismatchItemIds: string[] = [];
  const invalidProofBindingItemIds: string[] = [];
  let compactMetadataIssue = false;
  let failedItemPresent = false;

  try {
    assertCompactEnvelope(plan, "ProjectDevelopmentEvidenceAdapterBridgePlanResult");
  } catch {
    compactMetadataIssue = true;
  }

  for (const item of items) {
    const waitingForObservation = item.readinessStatus === "waiting" && item.blockedReason === "missing_observation";
    if (item.readinessStatus === "failed") failedItemPresent = true;
    if (!waitingForObservation && !observationIds.has(item.sourceObservationId)) {
      unlinkedObservationIds.push(item.sourceObservationId);
    }

    const inventoryItem = inventoryById.get(item.sourceInventoryItemId);
    if (!waitingForObservation && (!inventoryItem || inventoryItem.status !== "accepted" || !acceptedInventoryIds.has(item.sourceInventoryItemId))) {
      unacceptedInventoryItemIds.push(item.sourceInventoryItemId);
    }

    if (!authorityCompatible(item.evidencePointerKind, item.expectedAuthority)) {
      authorityMismatchItemIds.push(item.bridgeItemId);
    }

    if (
      item.rawContentAllowed !== false ||
      (item.readinessStatus === "ready" && item.proofBindingPolicy !== "future_sidecar_evidence_required") ||
      (item.readinessStatus === "ready" && item.blockedReason !== "none") ||
      ((item.readinessStatus === "blocked" || item.readinessStatus === "failed") && item.blockedReason === "none") ||
      noteClaimsProofEvidence(item.note)
    ) {
      invalidProofBindingItemIds.push(item.bridgeItemId);
    }
  }

  const failed =
    duplicateBridgeItemIds.length > 0 ||
    duplicateEvidenceIds.length > 0 ||
    unlinkedObservationIds.length > 0 ||
    unacceptedInventoryItemIds.length > 0 ||
    authorityMismatchItemIds.length > 0 ||
    invalidProofBindingItemIds.length > 0 ||
    compactMetadataIssue ||
    failedItemPresent ||
    plan.currentBehaviorUnchanged !== true ||
    plan.proofSurfaceBehaviorUnchanged !== true ||
    plan.noRuntimeProofBehavior !== true;
  const status: ProjectDevelopmentEvidenceAdapterBridgeAuditStatus = failed
    ? "failed"
    : items.some((item) => item.readinessStatus === "blocked")
      ? "blocked"
      : items.some((item) => item.readinessStatus === "waiting")
        ? "partial"
        : "passed";

  return validateProjectDevelopmentEvidenceAdapterBridgePlanAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION,
    status,
    bridgePlanId: plan.bridgePlanId,
    checkedBridgeItemIds,
    checkedEvidenceIds,
    duplicateEvidenceIds,
    unlinkedObservationIds: uniqueInOrder(unlinkedObservationIds),
    unacceptedInventoryItemIds: uniqueInOrder(unacceptedInventoryItemIds),
    authorityMismatchItemIds: uniqueInOrder(authorityMismatchItemIds),
    invalidProofBindingItemIds: uniqueInOrder(invalidProofBindingItemIds),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function expectedPointerRoleForKind(kind: ProjectDevelopmentEvidenceAdapterBridgePointerKind): ProjectDevelopmentEvidenceAdapterBridgePointerRole {
  switch (kind) {
    case "workspace_inventory_pointer":
      return "workspace_inventory_item";
    case "artifact_pointer":
    case "diff_pointer":
      return "artifact_metadata";
    case "external_status_pointer":
      return "external_status_metadata";
    case "human_approval_pointer":
      return "human_approval_metadata";
    case "verification_command_status":
    case "verification_exit_code_status":
      return "not_applicable";
  }
}

function descriptorMissingRequiredTarget(descriptor: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor): boolean {
  if (descriptor.pointerKind === "workspace_inventory_pointer") return descriptor.targetInventoryItemId === "";
  if (descriptor.pointerKind === "artifact_pointer" || descriptor.pointerKind === "diff_pointer") return descriptor.targetArtifactId === "";
  if (descriptor.pointerKind === "external_status_pointer") return descriptor.targetExternalStatusId === "";
  if (descriptor.pointerKind === "human_approval_pointer") return descriptor.targetHumanApprovalId === "";
  return false;
}

export function auditProjectDevelopmentEvidenceAdapterBridgePointerDescriptors(
  plan: ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  descriptors: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor[],
  workspaceDryRunResult: WorkspaceObservationDryRunResult,
  inventoryItems: WorkspaceObservationInventoryItem[]
): ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult {
  const bridgeItemsById = new Map(plan.items.map((item) => [item.bridgeItemId, item]));
  const descriptorByBridgeItemId = new Map<string, ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor>();
  const checkedDescriptorIds: string[] = [];
  const missingDescriptorBridgeItemIds: string[] = [];
  const mismatchedPointerKindIds: string[] = [];
  const invalidPointerRoleIds: string[] = [];
  const unlinkedTargetIds: string[] = [];
  const inventoryIds = new Set(inventoryItems.map((item) => item.itemId));
  const dryRunInventoryIds = new Set(workspaceDryRunResult.inventoryItemIds);

  for (const descriptorData of descriptors) {
    const descriptorId =
      typeof descriptorData.descriptorId === "string" && COMPACT_IDENTIFIER.test(descriptorData.descriptorId)
        ? descriptorData.descriptorId
        : "invalid_descriptor";
    if (descriptorData.rawContentAllowed !== false) {
      invalidPointerRoleIds.push(descriptorId);
      continue;
    }
    let descriptor: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor;
    try {
      descriptor = validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptor(descriptorData);
    } catch {
      invalidPointerRoleIds.push(descriptorId);
      continue;
    }
    checkedDescriptorIds.push(descriptor.descriptorId);
    descriptorByBridgeItemId.set(descriptor.bridgeItemId, descriptor);
    const bridgeItem = bridgeItemsById.get(descriptor.bridgeItemId);
    if (!bridgeItem) {
      missingDescriptorBridgeItemIds.push(descriptor.bridgeItemId);
      continue;
    }
    if (descriptor.pointerKind !== bridgeItem.evidencePointerKind) {
      mismatchedPointerKindIds.push(descriptor.descriptorId);
    }
    if (descriptor.pointerRole !== expectedPointerRoleForKind(descriptor.pointerKind) || descriptorMissingRequiredTarget(descriptor)) {
      invalidPointerRoleIds.push(descriptor.descriptorId);
    }
    if (
      descriptor.pointerKind === "workspace_inventory_pointer" &&
      descriptor.targetInventoryItemId !== "" &&
      (!inventoryIds.has(descriptor.targetInventoryItemId) || !dryRunInventoryIds.has(descriptor.targetInventoryItemId))
    ) {
      unlinkedTargetIds.push(descriptor.targetInventoryItemId);
    }
  }

  for (const item of plan.items) {
    if (!descriptorByBridgeItemId.has(item.bridgeItemId)) {
      missingDescriptorBridgeItemIds.push(item.bridgeItemId);
    }
  }

  const uniqueMissing = uniqueInOrder(missingDescriptorBridgeItemIds);
  const missingWaitingOnly =
    uniqueMissing.length > 0 &&
    uniqueMissing.every((bridgeItemId) => bridgeItemsById.get(bridgeItemId)?.readinessStatus === "waiting");
  const hasFailure =
    uniqueInOrder(mismatchedPointerKindIds).length > 0 ||
    uniqueInOrder(invalidPointerRoleIds).length > 0 ||
    uniqueInOrder(unlinkedTargetIds).length > 0 ||
    uniqueMissing.some((bridgeItemId) => bridgeItemsById.get(bridgeItemId)?.readinessStatus !== "waiting");
  const status: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditStatus = hasFailure
    ? "failed"
    : missingWaitingOnly
      ? "partial"
      : "passed";

  return validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION,
    status,
    checkedDescriptorIds: uniqueInOrder(checkedDescriptorIds),
    missingDescriptorBridgeItemIds: uniqueMissing,
    mismatchedPointerKindIds: uniqueInOrder(mismatchedPointerKindIds),
    invalidPointerRoleIds: uniqueInOrder(invalidPointerRoleIds),
    unlinkedTargetIds: uniqueInOrder(unlinkedTargetIds),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
