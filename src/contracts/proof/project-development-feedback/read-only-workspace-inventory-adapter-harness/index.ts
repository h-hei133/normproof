import type {
  ProjectDevelopmentControlledScaffoldMetadataVerifierResult
} from "../controlled-scaffold-metadata-verifier-contracts/index.js";
import {
  validateProjectDevelopmentControlledScaffoldMetadataVerifierResult
} from "../controlled-scaffold-metadata-verifier-contracts/index.js";
import type {
  ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult
} from "../evidence-adapter-bridge-plan-contracts/index.js";
import {
  validateProjectDevelopmentEvidenceAdapterBridgePlanResult,
  validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult
} from "../evidence-adapter-bridge-plan-contracts/index.js";
import type {
  ReadOnlyWorkspaceInventoryAdapterPolicy,
  ReadOnlyWorkspaceInventoryAdapterRequest,
  ReadOnlyWorkspaceInventoryAdapterResult,
  ReadOnlyWorkspaceInventoryItem,
  ReadOnlyWorkspaceInventorySafetyAuditResult,
  ReadOnlyWorkspaceInventorySafetyAuditStatus
} from "../read-only-workspace-inventory-adapter-contracts/index.js";
import {
  validateReadOnlyWorkspaceInventoryAdapterPolicy,
  validateReadOnlyWorkspaceInventoryAdapterRequest,
  validateReadOnlyWorkspaceInventoryAdapterResult,
  validateReadOnlyWorkspaceInventorySafetyAuditResult
} from "../read-only-workspace-inventory-adapter-contracts/index.js";
import type {
  WorkspaceObservationPolicy,
  WorkspaceObservationRequest
} from "../workspace-observation-design-contracts/index.js";
import {
  validateWorkspaceObservationPolicy,
  validateWorkspaceObservationRequest
} from "../workspace-observation-design-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION = "0.78" as const;
export const READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME =
  "ProjectDevelopmentReadOnlyWorkspaceInventoryAdapterDryRunHarness" as const;

export type ReadOnlyWorkspaceInventoryAdapterHarnessStatus = "ready" | "partial" | "blocked" | "failed";
export type ReadOnlyWorkspaceInventoryAdapterHarnessAuditStatus = "passed" | "partial" | "blocked" | "failed";
export type ReadOnlyWorkspaceInventoryAdapterWorkspaceObservationStatus = "accepted" | "denied" | "missing" | "oversized" | "unknown";
export type ReadOnlyWorkspaceInventoryAdapterWorkspaceDeniedReason =
  | "none"
  | "path_escape"
  | "denied_pattern"
  | "too_many_items"
  | "metadata_too_large"
  | "unsupported_kind";
export type ReadOnlyWorkspaceInventoryAdapterBridgeReadinessHint =
  | "ready_candidate"
  | "waiting_candidate"
  | "blocked_candidate"
  | "failed_candidate";
export type ReadOnlyWorkspaceInventoryAdapterPointerDescriptorTargetHint = "workspace_inventory_item" | "not_applicable";
export type ReadOnlyWorkspaceInventoryAdapterPointerDescriptorAuditStatus =
  | "passed"
  | "partial"
  | "blocked"
  | "failed"
  | "not_provided";
export type ReadOnlyWorkspaceInventoryAdapterMetadataVerifierStatus =
  | "verified"
  | "partial"
  | "blocked"
  | "failed"
  | "not_provided";

export type ReadOnlyWorkspaceInventoryAdapterHarnessInput = {
  contract: typeof READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION;
  harnessInputId: string;
  runId: string;
  sessionId: string;
  loopId: string;
  inventoryPolicyId: string;
  inventoryRequestId: string;
  inventoryResultId: string;
  inventorySafetyAuditStatus: ReadOnlyWorkspaceInventorySafetyAuditStatus;
  workspaceObservationPolicyId: string;
  workspaceObservationRequestId: string;
  bridgeInputId: string;
  bridgePlanId: string;
  verifierInputId: string;
  createdAt: string;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ReadOnlyWorkspaceInventoryAdapterProjectionItem = {
  projectionItemId: string;
  sourceInventoryItemId: string;
  sourceRequestedPath: string;
  sourceNormalizedPath: string;
  workspaceInventoryItemId: string;
  workspaceObservationStatus: ReadOnlyWorkspaceInventoryAdapterWorkspaceObservationStatus;
  workspaceDeniedReason: ReadOnlyWorkspaceInventoryAdapterWorkspaceDeniedReason;
  bridgeReadinessHint: ReadOnlyWorkspaceInventoryAdapterBridgeReadinessHint;
  pointerDescriptorTargetHint: ReadOnlyWorkspaceInventoryAdapterPointerDescriptorTargetHint;
  rawContentAllowed: false;
};

export type ReadOnlyWorkspaceInventoryAdapterHarnessResult = {
  contract: typeof READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION;
  harnessResultId: string;
  harnessInputId: string;
  status: ReadOnlyWorkspaceInventoryAdapterHarnessStatus;
  projectionItems: ReadOnlyWorkspaceInventoryAdapterProjectionItem[];
  workspacePolicyId: string;
  workspaceRequestId: string;
  workspaceDryRunResultId: string;
  bridgePlanId: string;
  pointerDescriptorAuditStatus: ReadOnlyWorkspaceInventoryAdapterPointerDescriptorAuditStatus;
  metadataVerifierStatus: ReadOnlyWorkspaceInventoryAdapterMetadataVerifierStatus;
  projectedWorkspaceItemIds: string[];
  readyCandidateItemIds: string[];
  waitingCandidateItemIds: string[];
  blockedCandidateItemIds: string[];
  failedCandidateItemIds: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION;
  status: ReadOnlyWorkspaceInventoryAdapterHarnessAuditStatus;
  harnessResultId: string;
  harnessInputId: string;
  checkedProjectionItemIds: string[];
  checkedWorkspaceItemIds: string[];
  missingProjectionItemIds: string[];
  unlinkedInventoryItemIds: string[];
  workspaceStatusMismatchIds: string[];
  bridgeReadinessMismatchIds: string[];
  unsafeMetadataIds: string[];
  notes: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

type SoftProjectionItem = {
  projectionItemId: string;
  sourceInventoryItemId: string;
  workspaceInventoryItemId: string;
  workspaceObservationStatus: string;
  bridgeReadinessHint: string;
  shapeErrors: string[];
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const INPUT_KEYS = new Set([
  "contract",
  "version",
  "harnessInputId",
  "runId",
  "sessionId",
  "loopId",
  "inventoryPolicyId",
  "inventoryRequestId",
  "inventoryResultId",
  "inventorySafetyAuditStatus",
  "workspaceObservationPolicyId",
  "workspaceObservationRequestId",
  "bridgeInputId",
  "bridgePlanId",
  "verifierInputId",
  "createdAt",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const PROJECTION_ITEM_KEYS = new Set([
  "projectionItemId",
  "sourceInventoryItemId",
  "sourceRequestedPath",
  "sourceNormalizedPath",
  "workspaceInventoryItemId",
  "workspaceObservationStatus",
  "workspaceDeniedReason",
  "bridgeReadinessHint",
  "pointerDescriptorTargetHint",
  "rawContentAllowed"
]);

const RESULT_KEYS = new Set([
  "contract",
  "version",
  "harnessResultId",
  "harnessInputId",
  "status",
  "projectionItems",
  "workspacePolicyId",
  "workspaceRequestId",
  "workspaceDryRunResultId",
  "bridgePlanId",
  "pointerDescriptorAuditStatus",
  "metadataVerifierStatus",
  "projectedWorkspaceItemIds",
  "readyCandidateItemIds",
  "waitingCandidateItemIds",
  "blockedCandidateItemIds",
  "failedCandidateItemIds",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "harnessResultId",
  "harnessInputId",
  "checkedProjectionItemIds",
  "checkedWorkspaceItemIds",
  "missingProjectionItemIds",
  "unlinkedInventoryItemIds",
  "workspaceStatusMismatchIds",
  "bridgeReadinessMismatchIds",
  "unsafeMetadataIds",
  "notes",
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

function textFromCodes(...codes: number[]): string {
  return String.fromCodePoint(...codes);
}

const FORBIDDEN_SENTINELS: readonly string[] = [
  textFromCodes(82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 82, 79, 87, 83, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 70, 73, 76, 69, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 80, 65, 80, 69, 82, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 83, 79, 85, 82, 67, 69, 95, 83, 78, 73, 80, 80, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 82, 69, 86, 73, 69, 87, 95, 78, 79, 84, 69, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(68, 73, 70, 70, 95, 67, 79, 78, 84, 69, 78, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(100, 105, 102, 102, 32, 45, 45, 103, 105, 116),
  textFromCodes(72, 79, 83, 84, 95, 70, 73, 78, 65, 76, 95, 65, 78, 83, 87, 69, 82, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(72, 111, 115, 116, 32, 102, 105, 110, 97, 108, 32, 97, 110, 115, 119, 101, 114, 32, 98, 111, 100, 121),
  textFromCodes(102, 105, 110, 97, 108, 32, 97, 110, 115, 119, 101, 114, 32, 98, 111, 100, 121)
];

const VALID_SAFETY_AUDIT_STATUSES: ReadonlySet<string> = new Set(["passed", "partial", "blocked", "failed"]);
const VALID_RESULT_STATUSES: ReadonlySet<string> = new Set(["ready", "partial", "blocked", "failed"]);
const VALID_AUDIT_STATUSES: ReadonlySet<string> = new Set(["passed", "partial", "blocked", "failed"]);
const VALID_WORKSPACE_STATUSES: ReadonlySet<string> = new Set(["accepted", "denied", "missing", "oversized", "unknown"]);
const VALID_WORKSPACE_DENIED_REASONS: ReadonlySet<string> = new Set([
  "none",
  "path_escape",
  "denied_pattern",
  "too_many_items",
  "metadata_too_large",
  "unsupported_kind"
]);
const VALID_BRIDGE_READINESS_HINTS: ReadonlySet<string> = new Set([
  "ready_candidate",
  "waiting_candidate",
  "blocked_candidate",
  "failed_candidate"
]);
const VALID_POINTER_DESCRIPTOR_TARGET_HINTS: ReadonlySet<string> = new Set(["workspace_inventory_item", "not_applicable"]);
const VALID_POINTER_DESCRIPTOR_AUDIT_STATUSES: ReadonlySet<string> = new Set(["passed", "partial", "blocked", "failed", "not_provided"]);
const VALID_METADATA_VERIFIER_STATUSES: ReadonlySet<string> = new Set(["verified", "partial", "blocked", "failed", "not_provided"]);

function requireObj(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${name} must be an object`);
  return value as Record<string, unknown>;
}

function rejectRawContentCarrierFields(value: unknown, name: string): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => rejectRawContentCarrierFields(item, `${name}[${index}]`));
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, nested] of Object.entries(value)) {
    if (RAW_CONTENT_CARRIER_KEYS.has(key)) throw new Error(`${name} raw content carrier field: ${key}`);
    rejectRawContentCarrierFields(nested, `${name}.${key}`);
  }
}

function rejectUnknown(obj: Record<string, unknown>, allowed: ReadonlySet<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name} unknown field: ${key}`);
  }
}

function requireStr(value: unknown, name: string): string {
  if (typeof value !== "string") throw new Error(`${name} must be string`);
  return value;
}

function requireNonEmptyStr(value: unknown, name: string): string {
  const text = requireStr(value, name);
  if (text.length === 0) throw new Error(`${name} must be non-empty string`);
  return text;
}

function messageClaimsForbiddenState(message: string): string | undefined {
  const normalized = message.toLowerCase();
  if (/\bmetadata\s+is\s+proof evidence\b/.test(normalized) || /\bcounts\s+as\s+proof evidence\b/.test(normalized)) return "proof evidence";
  if (/\bobligations?\s+(?:are\s+)?closed\b/.test(normalized) || /\bcloses?\s+(?:the\s+)?obligations?\b/.test(normalized)) {
    return "obligations";
  }
  if (/\breal task complete\b/.test(normalized) || /\breal task completion\b/.test(normalized)) return "real task";
  return undefined;
}

function requireCompactText(value: unknown, name: string, maxLength = 2_000): string {
  const text = requireNonEmptyStr(value, name);
  if (text.length > maxLength) throw new Error(`${name} must be compact`);
  const forbidden = messageClaimsForbiddenState(text);
  if (forbidden) throw new Error(`${name} must not claim ${forbidden}`);
  return text;
}

function requireCompactId(value: unknown, name: string): string {
  const id = requireNonEmptyStr(value, name);
  if (!COMPACT_IDENTIFIER.test(id)) throw new Error(`${name} must be a compact identifier`);
  return id;
}

function requireTrue(value: unknown, name: string): true {
  if (value !== true) throw new Error(`${name} must be true`);
  return true;
}

function requireFalse(value: unknown, name: string): false {
  if (value !== false) throw new Error(`${name} must be false`);
  return false;
}

function requireEnum<T extends string>(value: unknown, allowed: ReadonlySet<string>, name: string): T {
  const item = requireNonEmptyStr(value, name);
  if (!allowed.has(item)) throw new Error(`${name} must be one of ${[...allowed].join(", ")}`);
  return item as T;
}

function requireIsoTimestampWithTz(value: unknown, name: string): string {
  const text = requireNonEmptyStr(value, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(text)) throw new Error(`${name} must be an ISO timestamp string with a timezone marker`);
  return text;
}

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION {
  const version = requireNonEmptyStr(value, name);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION;
}

function requireContract(value: unknown, name: string): typeof READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME {
  const contract = requireNonEmptyStr(value, name);
  if (contract !== READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME) {
    throw new Error(`${name} must be ${READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME}`);
  }
  return READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME;
}

function rejectDuplicateIds(ids: string[], name: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${name} duplicate id: ${id}`);
    seen.add(id);
  }
}

function duplicateIds(ids: string[]): string[] {
  const seen = new Set<string>();
  const duplicates: string[] = [];
  for (const id of ids) {
    if (seen.has(id)) duplicates.push(id);
    seen.add(id);
  }
  return uniqueInOrder(duplicates);
}

function uniqueInOrder(items: string[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const item of items) {
    if (!seen.has(item)) {
      seen.add(item);
      output.push(item);
    }
  }
  return output;
}

function rejectSentinels(json: string, name: string): void {
  for (const sentinel of FORBIDDEN_SENTINELS) {
    if (json.includes(sentinel)) throw new Error(`${name} must not contain raw content sentinel`);
  }
}

function assertCompactEnvelope(value: unknown, name: string): void {
  rejectRawContentCarrierFields(value, name);
  const json = JSON.stringify(value);
  if (json.length > 100_000) throw new Error(`${name} must be compact`);
  rejectSentinels(json, name);
}

function parseJsonText(text: string, name: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${name} must be valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function hasParentTraversal(path: string): boolean {
  return path.replace(/\\/g, "/").split("/").includes("..");
}

function hasAbsolutePathMarker(path: string): boolean {
  return path.startsWith("/") || path.startsWith("\\") || /^[A-Za-z]:[\\/]/.test(path);
}

function requireRelativePath(value: unknown, name: string): string {
  const path = requireCompactText(value, name, 1_000);
  if (hasAbsolutePathMarker(path)) throw new Error(`${name} must not be an absolute path`);
  if (hasParentTraversal(path)) throw new Error(`${name} must not contain parent traversal`);
  return path;
}

function requireCompactIdArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  const ids = value.map((item, index) => requireCompactId(item, `${name}[${index}]`));
  rejectDuplicateIds(ids, name);
  return ids;
}

function requireSafeNotes(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  return value.map((item, index) => requireCompactText(item, `${name}[${index}]`, 500));
}

function scanUnsafeClaims(value: unknown, name: string): string[] {
  try {
    assertCompactEnvelope(value, name);
  } catch {
    return [name];
  }
  if (typeof value === "string") return messageClaimsForbiddenState(value) ? [name] : [];
  if (Array.isArray(value)) return value.flatMap((item, index) => scanUnsafeClaims(item, `${name}[${index}]`));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, nested]) => scanUnsafeClaims(nested, `${name}.${key}`));
}

function metadataFlagsUnchanged(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return true;
  const obj = value as Record<string, unknown>;
  if ("currentBehaviorUnchanged" in obj && obj.currentBehaviorUnchanged !== true) return false;
  if ("proofSurfaceBehaviorUnchanged" in obj && obj.proofSurfaceBehaviorUnchanged !== true) return false;
  if ("noRuntimeProofBehavior" in obj && obj.noRuntimeProofBehavior !== true) return false;
  return true;
}

function safeCompactId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
}

function bucketMatches(bucket: string[], expected: string[]): boolean {
  if (bucket.length !== expected.length) return false;
  const bucketSet = new Set(bucket);
  return expected.every((id) => bucketSet.has(id));
}

function pointerDescriptorAuditStatus(
  data?: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult
): ReadOnlyWorkspaceInventoryAdapterPointerDescriptorAuditStatus {
  if (!data) return "not_provided";
  return validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult(data).status;
}

function metadataVerifierStatus(
  data?: ProjectDevelopmentControlledScaffoldMetadataVerifierResult
): ReadOnlyWorkspaceInventoryAdapterMetadataVerifierStatus {
  if (!data) return "not_provided";
  return validateProjectDevelopmentControlledScaffoldMetadataVerifierResult(data).status;
}

function mapWorkspaceDeniedReason(item: ReadOnlyWorkspaceInventoryItem): ReadOnlyWorkspaceInventoryAdapterWorkspaceDeniedReason {
  switch (item.deniedReason) {
    case "path_escape":
    case "absolute_path":
      return "path_escape";
    case "denied_pattern":
      return "denied_pattern";
    case "over_item_limit":
      return "too_many_items";
    case "over_metadata_limit":
      return "metadata_too_large";
    case "symlink_not_allowed":
    case "unsupported_kind":
    case "missing_policy":
    case "missing_request":
    case "unknown":
      return "unsupported_kind";
    case "none":
      return item.status === "accepted" || item.status === "missing" ? "none" : "unsupported_kind";
  }
}

function workspaceStatusForItem(
  item: ReadOnlyWorkspaceInventoryItem,
  safetyAuditStatus: ReadOnlyWorkspaceInventorySafetyAuditStatus
): ReadOnlyWorkspaceInventoryAdapterWorkspaceObservationStatus {
  if (safetyAuditStatus === "failed") return "unknown";
  if (item.deniedReason === "symlink_not_allowed") return "denied";
  if (item.deniedReason === "path_escape" || item.deniedReason === "absolute_path") return "denied";
  if (item.deniedReason === "over_item_limit") return "denied";
  if (item.status === "accepted") return "accepted";
  if (item.status === "denied") return "denied";
  if (item.status === "missing") return "missing";
  if (item.status === "oversized") return "oversized";
  return "unknown";
}

function readinessForItem(
  item: ReadOnlyWorkspaceInventoryItem,
  safetyAuditStatus: ReadOnlyWorkspaceInventorySafetyAuditStatus
): ReadOnlyWorkspaceInventoryAdapterBridgeReadinessHint {
  if (safetyAuditStatus === "failed") return "failed_candidate";
  if (item.status === "accepted") return "ready_candidate";
  if (item.status === "missing" || item.status === "unknown") return "waiting_candidate";
  return "blocked_candidate";
}

function targetHintForReadiness(
  readiness: ReadOnlyWorkspaceInventoryAdapterBridgeReadinessHint
): ReadOnlyWorkspaceInventoryAdapterPointerDescriptorTargetHint {
  return readiness === "ready_candidate" ? "workspace_inventory_item" : "not_applicable";
}

function expectedWorkspaceStatus(item: ReadOnlyWorkspaceInventoryItem): ReadOnlyWorkspaceInventoryAdapterWorkspaceObservationStatus[] {
  if (item.status === "accepted") return ["accepted"];
  if (item.status === "denied") return ["denied"];
  if (item.status === "missing") return ["missing"];
  if (item.status === "oversized") return ["oversized"];
  if (item.deniedReason === "unsupported_kind") return ["unknown", "denied"];
  return ["unknown"];
}

function expectedReadiness(
  item: ReadOnlyWorkspaceInventoryItem,
  safetyAuditStatus: ReadOnlyWorkspaceInventorySafetyAuditStatus
): ReadOnlyWorkspaceInventoryAdapterBridgeReadinessHint {
  return readinessForItem(item, safetyAuditStatus);
}

function softProjectionFromUnknown(entry: unknown, index: number): SoftProjectionItem {
  const shapeErrors: string[] = [];
  let obj: Record<string, unknown> = {};
  try {
    obj = requireObj(entry, `ReadOnlyWorkspaceInventoryAdapterProjectionItem[${index}]`);
    assertCompactEnvelope(obj, `ReadOnlyWorkspaceInventoryAdapterProjectionItem[${index}]`);
    rejectUnknown(obj, PROJECTION_ITEM_KEYS, `ReadOnlyWorkspaceInventoryAdapterProjectionItem[${index}]`);
  } catch (error) {
    shapeErrors.push(error instanceof Error ? error.message : String(error));
  }

  const projectionItemId = safeCompactId(obj.projectionItemId, `invalid_projection_${index}`);
  const sourceInventoryItemId = safeCompactId(obj.sourceInventoryItemId, `invalid_inventory_${index}`);
  const workspaceInventoryItemId = safeCompactId(obj.workspaceInventoryItemId, `invalid_workspace_${index}`);
  const workspaceObservationStatus = typeof obj.workspaceObservationStatus === "string" ? obj.workspaceObservationStatus : "";
  const bridgeReadinessHint = typeof obj.bridgeReadinessHint === "string" ? obj.bridgeReadinessHint : "";
  if (!VALID_WORKSPACE_STATUSES.has(workspaceObservationStatus)) shapeErrors.push("invalid_workspace_status");
  if (!VALID_BRIDGE_READINESS_HINTS.has(bridgeReadinessHint)) shapeErrors.push("invalid_readiness");

  return { projectionItemId, sourceInventoryItemId, workspaceInventoryItemId, workspaceObservationStatus, bridgeReadinessHint, shapeErrors };
}

function failedAuditFromUnknown(
  inputData: unknown,
  resultData: unknown,
  notes: string[],
  missingProjectionItemIds: string[] = [],
  unsafeMetadataIds: string[] = []
): ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult {
  const inputShape = typeof inputData === "object" && inputData !== null && !Array.isArray(inputData)
    ? inputData as Record<string, unknown>
    : {};
  const resultShape = typeof resultData === "object" && resultData !== null && !Array.isArray(resultData)
    ? resultData as Record<string, unknown>
    : {};
  return validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
    status: "failed",
    harnessResultId: safeCompactId(resultShape.harnessResultId, "invalid_harness_result"),
    harnessInputId: safeCompactId(inputShape.harnessInputId, safeCompactId(resultShape.harnessInputId, "invalid_harness_input")),
    checkedProjectionItemIds: [],
    checkedWorkspaceItemIds: [],
    missingProjectionItemIds: uniqueInOrder(missingProjectionItemIds),
    unlinkedInventoryItemIds: [],
    workspaceStatusMismatchIds: [],
    bridgeReadinessMismatchIds: [],
    unsafeMetadataIds: uniqueInOrder(unsafeMetadataIds),
    notes: uniqueInOrder(notes),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function validateReadOnlyWorkspaceInventoryAdapterHarnessInput(data: unknown): ReadOnlyWorkspaceInventoryAdapterHarnessInput {
  const obj = requireObj(data, "ReadOnlyWorkspaceInventoryAdapterHarnessInput");
  assertCompactEnvelope(obj, "ReadOnlyWorkspaceInventoryAdapterHarnessInput");
  rejectUnknown(obj, INPUT_KEYS, "ReadOnlyWorkspaceInventoryAdapterHarnessInput");
  const input: ReadOnlyWorkspaceInventoryAdapterHarnessInput = {
    contract: requireContract(obj.contract, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.contract"),
    version: requireVersion(obj.version, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.version"),
    harnessInputId: requireCompactId(obj.harnessInputId, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.harnessInputId"),
    runId: requireCompactId(obj.runId, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.runId"),
    sessionId: requireCompactId(obj.sessionId, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.sessionId"),
    loopId: requireCompactId(obj.loopId, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.loopId"),
    inventoryPolicyId: requireCompactId(obj.inventoryPolicyId, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.inventoryPolicyId"),
    inventoryRequestId: requireCompactId(obj.inventoryRequestId, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.inventoryRequestId"),
    inventoryResultId: requireCompactId(obj.inventoryResultId, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.inventoryResultId"),
    inventorySafetyAuditStatus: requireEnum<ReadOnlyWorkspaceInventorySafetyAuditStatus>(
      obj.inventorySafetyAuditStatus,
      VALID_SAFETY_AUDIT_STATUSES,
      "ReadOnlyWorkspaceInventoryAdapterHarnessInput.inventorySafetyAuditStatus"
    ),
    workspaceObservationPolicyId: requireCompactId(
      obj.workspaceObservationPolicyId,
      "ReadOnlyWorkspaceInventoryAdapterHarnessInput.workspaceObservationPolicyId"
    ),
    workspaceObservationRequestId: requireCompactId(
      obj.workspaceObservationRequestId,
      "ReadOnlyWorkspaceInventoryAdapterHarnessInput.workspaceObservationRequestId"
    ),
    bridgeInputId: requireCompactId(obj.bridgeInputId, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.bridgeInputId"),
    bridgePlanId: requireCompactId(obj.bridgePlanId, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.bridgePlanId"),
    verifierInputId: requireCompactId(obj.verifierInputId, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.verifierInputId"),
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.createdAt"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "ReadOnlyWorkspaceInventoryAdapterHarnessInput.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ReadOnlyWorkspaceInventoryAdapterHarnessInput.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(input, "ReadOnlyWorkspaceInventoryAdapterHarnessInput");
  return input;
}

export function validateReadOnlyWorkspaceInventoryAdapterProjectionItem(data: unknown): ReadOnlyWorkspaceInventoryAdapterProjectionItem {
  const obj = requireObj(data, "ReadOnlyWorkspaceInventoryAdapterProjectionItem");
  assertCompactEnvelope(obj, "ReadOnlyWorkspaceInventoryAdapterProjectionItem");
  rejectUnknown(obj, PROJECTION_ITEM_KEYS, "ReadOnlyWorkspaceInventoryAdapterProjectionItem");
  const workspaceObservationStatus = requireEnum<ReadOnlyWorkspaceInventoryAdapterWorkspaceObservationStatus>(
    obj.workspaceObservationStatus,
    VALID_WORKSPACE_STATUSES,
    "ReadOnlyWorkspaceInventoryAdapterProjectionItem.workspaceObservationStatus"
  );
  const workspaceDeniedReason = requireEnum<ReadOnlyWorkspaceInventoryAdapterWorkspaceDeniedReason>(
    obj.workspaceDeniedReason,
    VALID_WORKSPACE_DENIED_REASONS,
    "ReadOnlyWorkspaceInventoryAdapterProjectionItem.workspaceDeniedReason"
  );
  const bridgeReadinessHint = requireEnum<ReadOnlyWorkspaceInventoryAdapterBridgeReadinessHint>(
    obj.bridgeReadinessHint,
    VALID_BRIDGE_READINESS_HINTS,
    "ReadOnlyWorkspaceInventoryAdapterProjectionItem.bridgeReadinessHint"
  );
  if (workspaceObservationStatus === "accepted" && workspaceDeniedReason !== "none") {
    throw new Error("ReadOnlyWorkspaceInventoryAdapterProjectionItem.workspaceDeniedReason must be none when status is accepted");
  }
  if (workspaceObservationStatus === "denied" && workspaceDeniedReason === "none") {
    throw new Error("ReadOnlyWorkspaceInventoryAdapterProjectionItem.workspaceDeniedReason must not be none when status is denied");
  }
  if (workspaceObservationStatus === "accepted" && bridgeReadinessHint === "failed_candidate") {
    throw new Error("ReadOnlyWorkspaceInventoryAdapterProjectionItem.failed_candidate must not be paired with accepted");
  }
  const item: ReadOnlyWorkspaceInventoryAdapterProjectionItem = {
    projectionItemId: requireCompactId(obj.projectionItemId, "ReadOnlyWorkspaceInventoryAdapterProjectionItem.projectionItemId"),
    sourceInventoryItemId: requireCompactId(obj.sourceInventoryItemId, "ReadOnlyWorkspaceInventoryAdapterProjectionItem.sourceInventoryItemId"),
    sourceRequestedPath: requireRelativePath(obj.sourceRequestedPath, "ReadOnlyWorkspaceInventoryAdapterProjectionItem.sourceRequestedPath"),
    sourceNormalizedPath: requireRelativePath(obj.sourceNormalizedPath, "ReadOnlyWorkspaceInventoryAdapterProjectionItem.sourceNormalizedPath"),
    workspaceInventoryItemId: requireCompactId(obj.workspaceInventoryItemId, "ReadOnlyWorkspaceInventoryAdapterProjectionItem.workspaceInventoryItemId"),
    workspaceObservationStatus,
    workspaceDeniedReason,
    bridgeReadinessHint,
    pointerDescriptorTargetHint: requireEnum<ReadOnlyWorkspaceInventoryAdapterPointerDescriptorTargetHint>(
      obj.pointerDescriptorTargetHint,
      VALID_POINTER_DESCRIPTOR_TARGET_HINTS,
      "ReadOnlyWorkspaceInventoryAdapterProjectionItem.pointerDescriptorTargetHint"
    ),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ReadOnlyWorkspaceInventoryAdapterProjectionItem.rawContentAllowed")
  };
  assertCompactEnvelope(item, "ReadOnlyWorkspaceInventoryAdapterProjectionItem");
  return item;
}

export function validateReadOnlyWorkspaceInventoryAdapterHarnessResult(data: unknown): ReadOnlyWorkspaceInventoryAdapterHarnessResult {
  const obj = requireObj(data, "ReadOnlyWorkspaceInventoryAdapterHarnessResult");
  assertCompactEnvelope(obj, "ReadOnlyWorkspaceInventoryAdapterHarnessResult");
  rejectUnknown(obj, RESULT_KEYS, "ReadOnlyWorkspaceInventoryAdapterHarnessResult");
  if (!Array.isArray(obj.projectionItems)) throw new Error("ReadOnlyWorkspaceInventoryAdapterHarnessResult.projectionItems must be array");
  const projectionItems = obj.projectionItems.map((entry, index) => {
    try {
      return validateReadOnlyWorkspaceInventoryAdapterProjectionItem(entry);
    } catch (error) {
      throw new Error(`ReadOnlyWorkspaceInventoryAdapterHarnessResult.projectionItems[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  rejectDuplicateIds(projectionItems.map((item) => item.projectionItemId), "ReadOnlyWorkspaceInventoryAdapterHarnessResult.projectionItems");
  const result: ReadOnlyWorkspaceInventoryAdapterHarnessResult = {
    contract: requireContract(obj.contract, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.contract"),
    version: requireVersion(obj.version, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.version"),
    harnessResultId: requireCompactId(obj.harnessResultId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.harnessResultId"),
    harnessInputId: requireCompactId(obj.harnessInputId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.harnessInputId"),
    status: requireEnum<ReadOnlyWorkspaceInventoryAdapterHarnessStatus>(obj.status, VALID_RESULT_STATUSES, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.status"),
    projectionItems,
    workspacePolicyId: requireCompactId(obj.workspacePolicyId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.workspacePolicyId"),
    workspaceRequestId: requireCompactId(obj.workspaceRequestId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.workspaceRequestId"),
    workspaceDryRunResultId: requireCompactId(obj.workspaceDryRunResultId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.workspaceDryRunResultId"),
    bridgePlanId: requireCompactId(obj.bridgePlanId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.bridgePlanId"),
    pointerDescriptorAuditStatus: requireEnum<ReadOnlyWorkspaceInventoryAdapterPointerDescriptorAuditStatus>(
      obj.pointerDescriptorAuditStatus,
      VALID_POINTER_DESCRIPTOR_AUDIT_STATUSES,
      "ReadOnlyWorkspaceInventoryAdapterHarnessResult.pointerDescriptorAuditStatus"
    ),
    metadataVerifierStatus: requireEnum<ReadOnlyWorkspaceInventoryAdapterMetadataVerifierStatus>(
      obj.metadataVerifierStatus,
      VALID_METADATA_VERIFIER_STATUSES,
      "ReadOnlyWorkspaceInventoryAdapterHarnessResult.metadataVerifierStatus"
    ),
    projectedWorkspaceItemIds: requireCompactIdArray(obj.projectedWorkspaceItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.projectedWorkspaceItemIds"),
    readyCandidateItemIds: requireCompactIdArray(obj.readyCandidateItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.readyCandidateItemIds"),
    waitingCandidateItemIds: requireCompactIdArray(obj.waitingCandidateItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.waitingCandidateItemIds"),
    blockedCandidateItemIds: requireCompactIdArray(obj.blockedCandidateItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.blockedCandidateItemIds"),
    failedCandidateItemIds: requireCompactIdArray(obj.failedCandidateItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.failedCandidateItemIds"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds(
    [
      ...result.readyCandidateItemIds,
      ...result.waitingCandidateItemIds,
      ...result.blockedCandidateItemIds,
      ...result.failedCandidateItemIds
    ],
    "ReadOnlyWorkspaceInventoryAdapterHarnessResult candidate item ids"
  );
  assertCompactEnvelope(result, "ReadOnlyWorkspaceInventoryAdapterHarnessResult");
  return result;
}

export function validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult(data: unknown): ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult {
  const obj = requireObj(data, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult");
  assertCompactEnvelope(obj, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult");
  const result: ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult = {
    auditVersion: requireVersion(obj.auditVersion, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.auditVersion"),
    status: requireEnum<ReadOnlyWorkspaceInventoryAdapterHarnessAuditStatus>(
      obj.status,
      VALID_AUDIT_STATUSES,
      "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.status"
    ),
    harnessResultId: requireCompactId(obj.harnessResultId, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.harnessResultId"),
    harnessInputId: requireCompactId(obj.harnessInputId, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.harnessInputId"),
    checkedProjectionItemIds: requireCompactIdArray(obj.checkedProjectionItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.checkedProjectionItemIds"),
    checkedWorkspaceItemIds: requireCompactIdArray(obj.checkedWorkspaceItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.checkedWorkspaceItemIds"),
    missingProjectionItemIds: requireCompactIdArray(obj.missingProjectionItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.missingProjectionItemIds"),
    unlinkedInventoryItemIds: requireCompactIdArray(obj.unlinkedInventoryItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.unlinkedInventoryItemIds"),
    workspaceStatusMismatchIds: requireCompactIdArray(obj.workspaceStatusMismatchIds, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.workspaceStatusMismatchIds"),
    bridgeReadinessMismatchIds: requireCompactIdArray(obj.bridgeReadinessMismatchIds, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.bridgeReadinessMismatchIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.unsafeMetadataIds"),
    notes: requireSafeNotes(obj.notes, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.notes"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(result, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult");
  return result;
}

export function parseReadOnlyWorkspaceInventoryAdapterHarnessInputText(text: string): ReadOnlyWorkspaceInventoryAdapterHarnessInput {
  return validateReadOnlyWorkspaceInventoryAdapterHarnessInput(parseJsonText(text, "ReadOnlyWorkspaceInventoryAdapterHarnessInput"));
}

export function parseReadOnlyWorkspaceInventoryAdapterProjectionItemText(text: string): ReadOnlyWorkspaceInventoryAdapterProjectionItem {
  return validateReadOnlyWorkspaceInventoryAdapterProjectionItem(parseJsonText(text, "ReadOnlyWorkspaceInventoryAdapterProjectionItem"));
}

export function parseReadOnlyWorkspaceInventoryAdapterHarnessResultText(text: string): ReadOnlyWorkspaceInventoryAdapterHarnessResult {
  return validateReadOnlyWorkspaceInventoryAdapterHarnessResult(parseJsonText(text, "ReadOnlyWorkspaceInventoryAdapterHarnessResult"));
}

export function parseReadOnlyWorkspaceInventoryAdapterHarnessAuditResultText(text: string): ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult {
  return validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult(parseJsonText(text, "ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult"));
}

export function buildReadOnlyWorkspaceInventoryAdapterHarnessResult(
  inputData: unknown,
  inventoryPolicyData: unknown,
  inventoryRequestData: unknown,
  inventoryResultData: unknown,
  inventorySafetyAuditData: unknown,
  workspacePolicyData: unknown,
  workspaceRequestData: unknown,
  bridgePlanData?: ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  pointerDescriptorAuditData?: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult,
  metadataVerifierResultData?: ProjectDevelopmentControlledScaffoldMetadataVerifierResult
): ReadOnlyWorkspaceInventoryAdapterHarnessResult {
  const input = validateReadOnlyWorkspaceInventoryAdapterHarnessInput(inputData);
  const inventoryPolicy: ReadOnlyWorkspaceInventoryAdapterPolicy = validateReadOnlyWorkspaceInventoryAdapterPolicy(inventoryPolicyData);
  const inventoryRequest: ReadOnlyWorkspaceInventoryAdapterRequest = validateReadOnlyWorkspaceInventoryAdapterRequest(inventoryRequestData);
  const inventoryResult: ReadOnlyWorkspaceInventoryAdapterResult = validateReadOnlyWorkspaceInventoryAdapterResult(inventoryResultData);
  const safetyAudit: ReadOnlyWorkspaceInventorySafetyAuditResult = validateReadOnlyWorkspaceInventorySafetyAuditResult(inventorySafetyAuditData);
  const workspacePolicy: WorkspaceObservationPolicy = validateWorkspaceObservationPolicy(workspacePolicyData);
  const workspaceRequest: WorkspaceObservationRequest = validateWorkspaceObservationRequest(workspaceRequestData);
  const bridgePlan = bridgePlanData ? validateProjectDevelopmentEvidenceAdapterBridgePlanResult(bridgePlanData) : undefined;
  const projectionItems = inventoryResult.items.map((item) => {
    const bridgeReadinessHint = readinessForItem(item, safetyAudit.status);
    const workspaceObservationStatus = workspaceStatusForItem(item, safetyAudit.status);
    const workspaceDeniedReason = safetyAudit.status === "failed" ? "unsupported_kind" : mapWorkspaceDeniedReason(item);
    return validateReadOnlyWorkspaceInventoryAdapterProjectionItem({
      projectionItemId: `projection_${item.itemId}`,
      sourceInventoryItemId: item.itemId,
      sourceRequestedPath: item.requestedPath,
      sourceNormalizedPath: item.normalizedPath,
      workspaceInventoryItemId: `workspace_${item.itemId}`,
      workspaceObservationStatus,
      workspaceDeniedReason,
      bridgeReadinessHint,
      pointerDescriptorTargetHint: targetHintForReadiness(bridgeReadinessHint),
      rawContentAllowed: false
    });
  });
  const readyCandidateItemIds = projectionItems.filter((item) => item.bridgeReadinessHint === "ready_candidate").map((item) => item.projectionItemId);
  const waitingCandidateItemIds = projectionItems.filter((item) => item.bridgeReadinessHint === "waiting_candidate").map((item) => item.projectionItemId);
  const blockedCandidateItemIds = projectionItems.filter((item) => item.bridgeReadinessHint === "blocked_candidate").map((item) => item.projectionItemId);
  const failedCandidateItemIds = projectionItems.filter((item) => item.bridgeReadinessHint === "failed_candidate").map((item) => item.projectionItemId);
  const idMismatch =
    input.inventoryPolicyId !== inventoryPolicy.policyId ||
    input.inventoryRequestId !== inventoryRequest.requestId ||
    input.inventoryResultId !== inventoryResult.resultId ||
    input.inventorySafetyAuditStatus !== safetyAudit.status ||
    input.workspaceObservationPolicyId !== workspacePolicy.policyId ||
    input.workspaceObservationRequestId !== workspaceRequest.requestId;
  const status: ReadOnlyWorkspaceInventoryAdapterHarnessStatus = idMismatch || safetyAudit.status === "failed" || failedCandidateItemIds.length > 0
    ? "failed"
    : safetyAudit.status === "blocked" || blockedCandidateItemIds.length > 0
      ? "blocked"
      : waitingCandidateItemIds.length > 0 || safetyAudit.status === "partial"
        ? "partial"
        : "ready";

  return validateReadOnlyWorkspaceInventoryAdapterHarnessResult({
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
    harnessResultId: `${input.harnessInputId}_result`,
    harnessInputId: input.harnessInputId,
    status,
    projectionItems,
    workspacePolicyId: workspacePolicy.policyId,
    workspaceRequestId: workspaceRequest.requestId,
    workspaceDryRunResultId: `${workspaceRequest.requestId}_dry_run`,
    bridgePlanId: bridgePlan?.bridgePlanId ?? input.bridgePlanId,
    pointerDescriptorAuditStatus: pointerDescriptorAuditStatus(pointerDescriptorAuditData),
    metadataVerifierStatus: metadataVerifierStatus(metadataVerifierResultData),
    projectedWorkspaceItemIds: projectionItems.map((item) => item.workspaceInventoryItemId),
    readyCandidateItemIds,
    waitingCandidateItemIds,
    blockedCandidateItemIds,
    failedCandidateItemIds,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditReadOnlyWorkspaceInventoryAdapterHarness(
  inputData: unknown,
  inventoryResultData: unknown,
  inventorySafetyAuditData: unknown,
  harnessResultData: unknown
): ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult {
  let input: ReadOnlyWorkspaceInventoryAdapterHarnessInput;
  let inventoryResult: ReadOnlyWorkspaceInventoryAdapterResult;
  let safetyAudit: ReadOnlyWorkspaceInventorySafetyAuditResult;
  let resultShape: Record<string, unknown>;
  let rawProjectionItems: unknown[];
  try {
    input = validateReadOnlyWorkspaceInventoryAdapterHarnessInput(inputData);
    inventoryResult = validateReadOnlyWorkspaceInventoryAdapterResult(inventoryResultData);
    safetyAudit = validateReadOnlyWorkspaceInventorySafetyAuditResult(inventorySafetyAuditData);
    resultShape = requireObj(harnessResultData, "ReadOnlyWorkspaceInventoryAdapterHarnessResult");
    assertCompactEnvelope(resultShape, "ReadOnlyWorkspaceInventoryAdapterHarnessResult");
    rejectUnknown(resultShape, RESULT_KEYS, "ReadOnlyWorkspaceInventoryAdapterHarnessResult");
    requireContract(resultShape.contract, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.contract");
    requireVersion(resultShape.version, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.version");
    requireCompactId(resultShape.harnessResultId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.harnessResultId");
    requireCompactId(resultShape.harnessInputId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.harnessInputId");
    requireEnum<ReadOnlyWorkspaceInventoryAdapterHarnessStatus>(resultShape.status, VALID_RESULT_STATUSES, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.status");
    requireCompactId(resultShape.workspacePolicyId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.workspacePolicyId");
    requireCompactId(resultShape.workspaceRequestId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.workspaceRequestId");
    requireCompactId(resultShape.workspaceDryRunResultId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.workspaceDryRunResultId");
    requireCompactId(resultShape.bridgePlanId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.bridgePlanId");
    requireEnum<ReadOnlyWorkspaceInventoryAdapterPointerDescriptorAuditStatus>(
      resultShape.pointerDescriptorAuditStatus,
      VALID_POINTER_DESCRIPTOR_AUDIT_STATUSES,
      "ReadOnlyWorkspaceInventoryAdapterHarnessResult.pointerDescriptorAuditStatus"
    );
    requireEnum<ReadOnlyWorkspaceInventoryAdapterMetadataVerifierStatus>(
      resultShape.metadataVerifierStatus,
      VALID_METADATA_VERIFIER_STATUSES,
      "ReadOnlyWorkspaceInventoryAdapterHarnessResult.metadataVerifierStatus"
    );
    requireTrue(resultShape.currentBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.currentBehaviorUnchanged");
    requireTrue(resultShape.proofSurfaceBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.proofSurfaceBehaviorUnchanged");
    requireTrue(resultShape.noRuntimeProofBehavior, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.noRuntimeProofBehavior");
    rawProjectionItems = Array.isArray(resultShape.projectionItems) ? resultShape.projectionItems : [];
    if (!Array.isArray(resultShape.projectionItems)) throw new Error("ReadOnlyWorkspaceInventoryAdapterHarnessResult.projectionItems must be array");
  } catch (error) {
    return failedAuditFromUnknown(inputData, harnessResultData, [
      "contract_shape_invalid",
      error instanceof Error ? error.message.replace(/\s+/g, "_").slice(0, 120) : "unknown_error"
    ], [], ["contract_shape"]);
  }

  const softItems = rawProjectionItems.map((entry, index) => softProjectionFromUnknown(entry, index));
  const projectionIds = softItems.map((item) => item.projectionItemId);
  const workspaceIds = softItems.map((item) => item.workspaceInventoryItemId);
  const duplicateProjectionIds = duplicateIds(projectionIds);
  const duplicateWorkspaceIds = duplicateIds(workspaceIds);
  const inventoryItemsById = new Map(inventoryResult.items.map((item) => [item.itemId, item]));
  const unlinkedInventoryItemIds = softItems
    .filter((item) => !inventoryItemsById.has(item.sourceInventoryItemId))
    .map((item) => item.sourceInventoryItemId);
  const workspaceStatusMismatchIds = softItems
    .filter((item) => {
      const sourceItem = inventoryItemsById.get(item.sourceInventoryItemId);
      return sourceItem ? !expectedWorkspaceStatus(sourceItem).includes(item.workspaceObservationStatus as ReadOnlyWorkspaceInventoryAdapterWorkspaceObservationStatus) : false;
    })
    .map((item) => item.projectionItemId);
  const bridgeReadinessMismatchIds = softItems
    .filter((item) => {
      const sourceItem = inventoryItemsById.get(item.sourceInventoryItemId);
      return sourceItem ? item.bridgeReadinessHint !== expectedReadiness(sourceItem, safetyAudit.status) : false;
    })
    .map((item) => item.projectionItemId);
  const shapeErrorIds = softItems.filter((item) => item.shapeErrors.length > 0).map((item) => item.projectionItemId);
  const unsafeMetadataIds = [
    ...scanUnsafeClaims([inputData, inventoryResultData, inventorySafetyAuditData, harnessResultData], "metadata"),
    ...(!metadataFlagsUnchanged(inputData) || !metadataFlagsUnchanged(inventoryResultData) || !metadataFlagsUnchanged(inventorySafetyAuditData) || !metadataFlagsUnchanged(harnessResultData)
      ? ["metadata_flags"]
      : [])
  ];
  const notes: string[] = [];
  const resultStatus = requireEnum<ReadOnlyWorkspaceInventoryAdapterHarnessStatus>(resultShape.status, VALID_RESULT_STATUSES, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.status");
  const harnessResultId = requireCompactId(resultShape.harnessResultId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.harnessResultId");
  const harnessInputId = requireCompactId(resultShape.harnessInputId, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.harnessInputId");
  if (harnessInputId !== input.harnessInputId) notes.push("harness_input_id_mismatch");
  if (input.inventoryResultId !== inventoryResult.resultId || input.inventorySafetyAuditStatus !== safetyAudit.status) notes.push("source_inventory_id_mismatch");

  try {
    const projectedWorkspaceItemIds = requireCompactIdArray(resultShape.projectedWorkspaceItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.projectedWorkspaceItemIds");
    const readyCandidateItemIds = requireCompactIdArray(resultShape.readyCandidateItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.readyCandidateItemIds");
    const waitingCandidateItemIds = requireCompactIdArray(resultShape.waitingCandidateItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.waitingCandidateItemIds");
    const blockedCandidateItemIds = requireCompactIdArray(resultShape.blockedCandidateItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.blockedCandidateItemIds");
    const failedCandidateItemIds = requireCompactIdArray(resultShape.failedCandidateItemIds, "ReadOnlyWorkspaceInventoryAdapterHarnessResult.failedCandidateItemIds");
    rejectDuplicateIds(
      [...readyCandidateItemIds, ...waitingCandidateItemIds, ...blockedCandidateItemIds, ...failedCandidateItemIds],
      "ReadOnlyWorkspaceInventoryAdapterHarnessResult candidate item ids"
    );
    if (!bucketMatches(projectedWorkspaceItemIds, workspaceIds)) notes.push("projected_workspace_item_ids_mismatch");
    if (!bucketMatches(readyCandidateItemIds, softItems.filter((item) => item.bridgeReadinessHint === "ready_candidate").map((item) => item.projectionItemId))) {
      notes.push("ready_candidate_ids_mismatch");
    }
    if (!bucketMatches(waitingCandidateItemIds, softItems.filter((item) => item.bridgeReadinessHint === "waiting_candidate").map((item) => item.projectionItemId))) {
      notes.push("waiting_candidate_ids_mismatch");
    }
    if (!bucketMatches(blockedCandidateItemIds, softItems.filter((item) => item.bridgeReadinessHint === "blocked_candidate").map((item) => item.projectionItemId))) {
      notes.push("blocked_candidate_ids_mismatch");
    }
    if (!bucketMatches(failedCandidateItemIds, softItems.filter((item) => item.bridgeReadinessHint === "failed_candidate").map((item) => item.projectionItemId))) {
      notes.push("failed_candidate_ids_mismatch");
    }
  } catch {
    notes.push("result_bucket_invalid");
  }
  if (safetyAudit.status === "failed" && resultStatus !== "failed") notes.push("safety_status_result_mismatch");
  if (safetyAudit.status === "blocked" && resultStatus !== "blocked" && resultStatus !== "failed") notes.push("safety_status_result_mismatch");

  const missingProjectionItemIds = uniqueInOrder([...duplicateProjectionIds, ...shapeErrorIds]);
  const failed =
    safetyAudit.status === "failed" ||
    missingProjectionItemIds.length > 0 ||
    duplicateWorkspaceIds.length > 0 ||
    unlinkedInventoryItemIds.length > 0 ||
    workspaceStatusMismatchIds.length > 0 ||
    bridgeReadinessMismatchIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    notes.some((note) => note !== "compact_harness_metadata_only");
  const blocked = !failed && (safetyAudit.status === "blocked" || softItems.some((item) => item.bridgeReadinessHint === "blocked_candidate"));
  const partial = !failed && !blocked && (safetyAudit.status === "partial" || softItems.some((item) => item.bridgeReadinessHint === "waiting_candidate"));
  const status: ReadOnlyWorkspaceInventoryAdapterHarnessAuditStatus = failed ? "failed" : blocked ? "blocked" : partial ? "partial" : "passed";

  return validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_HARNESS_VERSION,
    status,
    harnessResultId,
    harnessInputId: input.harnessInputId,
    checkedProjectionItemIds: uniqueInOrder(projectionIds),
    checkedWorkspaceItemIds: uniqueInOrder(workspaceIds),
    missingProjectionItemIds,
    unlinkedInventoryItemIds: uniqueInOrder(unlinkedInventoryItemIds),
    workspaceStatusMismatchIds: uniqueInOrder(workspaceStatusMismatchIds),
    bridgeReadinessMismatchIds: uniqueInOrder(bridgeReadinessMismatchIds),
    unsafeMetadataIds: uniqueInOrder([...unsafeMetadataIds, ...duplicateWorkspaceIds]),
    notes: uniqueInOrder(notes.length > 0 ? notes : ["compact_harness_metadata_only"]),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
