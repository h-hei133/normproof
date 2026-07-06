import type {
  ProjectDevelopmentControlledScaffoldMetadataVerifierResult,
  ProjectDevelopmentControlledScaffoldMetadataVerifierStatus
} from "../controlled-scaffold-metadata-verifier-contracts/index.js";
import { validateProjectDevelopmentControlledScaffoldMetadataVerifierResult } from "../controlled-scaffold-metadata-verifier-contracts/index.js";
import type {
  ProjectDevelopmentEvidenceAdapterBridgeAuditResult,
  ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority,
  ProjectDevelopmentEvidenceAdapterBridgeItem,
  ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult,
  ProjectDevelopmentEvidenceAdapterBridgePointerKind
} from "../evidence-adapter-bridge-plan-contracts/index.js";
import {
  validateProjectDevelopmentEvidenceAdapterBridgePlanAuditResult,
  validateProjectDevelopmentEvidenceAdapterBridgePlanResult,
  validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult
} from "../evidence-adapter-bridge-plan-contracts/index.js";
import type {
  ReadOnlyWorkspaceInventorySafetyAuditResult,
  ReadOnlyWorkspaceInventorySafetyAuditStatus
} from "../read-only-workspace-inventory-adapter-contracts/index.js";
import { validateReadOnlyWorkspaceInventorySafetyAuditResult } from "../read-only-workspace-inventory-adapter-contracts/index.js";
import type {
  ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult,
  ReadOnlyWorkspaceInventoryAdapterHarnessResult,
  ReadOnlyWorkspaceInventoryAdapterHarnessStatus
} from "../read-only-workspace-inventory-adapter-harness/index.js";
import {
  validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult,
  validateReadOnlyWorkspaceInventoryAdapterHarnessResult
} from "../read-only-workspace-inventory-adapter-harness/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION = "0.79" as const;
export const PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_UPSTREAM_CONSISTENCY_AUDIT_VERSION = "0.80" as const;
export const PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME =
  "ProjectDevelopmentProofOwnedEvidencePointerHandoffContract" as const;

export type ProofOwnedEvidencePointerHandoffStatus = "ready" | "partial" | "blocked" | "failed";
export type ProofOwnedEvidencePointerHandoffAuditStatus = "passed" | "partial" | "blocked" | "failed";
export type ProofOwnedEvidencePointerHandoffItemStatus =
  | "ready_for_proof_owner"
  | "waiting_for_adapter"
  | "blocked_by_policy"
  | "blocked_by_authority"
  | "failed_metadata_check";
export type ProofOwnedEvidencePointerHandoffBlockedReason =
  | "none"
  | "harness_not_ready"
  | "safety_audit_not_passed"
  | "bridge_audit_not_passed"
  | "pointer_descriptor_not_passed"
  | "metadata_verifier_not_verified"
  | "projection_not_ready"
  | "unsupported_pointer_kind"
  | "authority_mismatch"
  | "duplicate_target_evidence_id"
  | "unlinked_projection"
  | "unlinked_bridge_item"
  | "metadata_not_compact";

export type ProofOwnedEvidencePointerHandoffRequest = {
  contract: typeof PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION;
  handoffRequestId: string;
  runId: string;
  sessionId: string;
  loopId: string;
  inventoryHarnessResultId: string;
  inventoryHarnessStatus: ReadOnlyWorkspaceInventoryAdapterHarnessStatus;
  inventorySafetyAuditStatus: ReadOnlyWorkspaceInventorySafetyAuditStatus;
  bridgePlanId: string;
  bridgeAuditStatus: "passed" | "partial" | "blocked" | "failed";
  pointerDescriptorAuditStatus: "passed" | "partial" | "blocked" | "failed" | "not_provided";
  metadataVerifierResultId: string;
  metadataVerifierStatus: ProjectDevelopmentControlledScaffoldMetadataVerifierStatus | "not_provided";
  workspaceDryRunResultId: string;
  createdAt: string;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedEvidencePointerHandoffItem = {
  handoffItemId: string;
  sourceBridgeItemId: string;
  sourceProjectionItemId: string;
  sourceInventoryItemId: string;
  sourceWorkspaceItemId: string;
  proposedEvidenceId: string;
  targetEvidenceId: string;
  expectedAuthority: ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority;
  pointerKind: ProjectDevelopmentEvidenceAdapterBridgePointerKind;
  handoffStatus: ProofOwnedEvidencePointerHandoffItemStatus;
  blockedReason: ProofOwnedEvidencePointerHandoffBlockedReason;
  proofOwnerRequired: true;
  ledgerWriteAllowed: false;
  obligationClosureAllowed: false;
  rawContentAllowed: false;
};

export type ProofOwnedEvidencePointerHandoffResult = {
  contract: typeof PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION;
  handoffResultId: string;
  handoffRequestId: string;
  status: ProofOwnedEvidencePointerHandoffStatus;
  items: ProofOwnedEvidencePointerHandoffItem[];
  readyItemIds: string[];
  waitingItemIds: string[];
  blockedItemIds: string[];
  failedItemIds: string[];
  targetEvidenceIds: string[];
  sourceProjectionItemIds: string[];
  sourceBridgeItemIds: string[];
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedEvidencePointerHandoffAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION;
  status: ProofOwnedEvidencePointerHandoffAuditStatus;
  handoffResultId: string;
  handoffRequestId: string;
  checkedHandoffItemIds: string[];
  checkedTargetEvidenceIds: string[];
  duplicateTargetEvidenceIds: string[];
  unlinkedProjectionItemIds: string[];
  unlinkedBridgeItemIds: string[];
  authorityMismatchItemIds: string[];
  invalidProofOwnerItemIds: string[];
  unsafeMetadataIds: string[];
  notes: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditStatus = "passed" | "partial" | "blocked" | "failed";

export type ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_UPSTREAM_CONSISTENCY_AUDIT_VERSION;
  status: ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditStatus;
  handoffRequestId: string;
  handoffResultId: string;
  inventoryHarnessResultId: string;
  bridgePlanId: string;
  checkedHandoffItemIds: string[];
  checkedProjectionItemIds: string[];
  checkedBridgeItemIds: string[];
  requestMismatchIds: string[];
  statusMismatchIds: string[];
  unlinkedProjectionItemIds: string[];
  unlinkedBridgeItemIds: string[];
  unsafeBoundaryFlagIds: string[];
  unsafeMetadataIds: string[];
  notes: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;

const REQUEST_KEYS = new Set([
  "contract",
  "version",
  "handoffRequestId",
  "runId",
  "sessionId",
  "loopId",
  "inventoryHarnessResultId",
  "inventoryHarnessStatus",
  "inventorySafetyAuditStatus",
  "bridgePlanId",
  "bridgeAuditStatus",
  "pointerDescriptorAuditStatus",
  "metadataVerifierResultId",
  "metadataVerifierStatus",
  "workspaceDryRunResultId",
  "createdAt",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const ITEM_KEYS = new Set([
  "handoffItemId",
  "sourceBridgeItemId",
  "sourceProjectionItemId",
  "sourceInventoryItemId",
  "sourceWorkspaceItemId",
  "proposedEvidenceId",
  "targetEvidenceId",
  "expectedAuthority",
  "pointerKind",
  "handoffStatus",
  "blockedReason",
  "proofOwnerRequired",
  "ledgerWriteAllowed",
  "obligationClosureAllowed",
  "rawContentAllowed"
]);
const RESULT_KEYS = new Set([
  "contract",
  "version",
  "handoffResultId",
  "handoffRequestId",
  "status",
  "items",
  "readyItemIds",
  "waitingItemIds",
  "blockedItemIds",
  "failedItemIds",
  "targetEvidenceIds",
  "sourceProjectionItemIds",
  "sourceBridgeItemIds",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "handoffResultId",
  "handoffRequestId",
  "checkedHandoffItemIds",
  "checkedTargetEvidenceIds",
  "duplicateTargetEvidenceIds",
  "unlinkedProjectionItemIds",
  "unlinkedBridgeItemIds",
  "authorityMismatchItemIds",
  "invalidProofOwnerItemIds",
  "unsafeMetadataIds",
  "notes",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const UPSTREAM_AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "handoffRequestId",
  "handoffResultId",
  "inventoryHarnessResultId",
  "bridgePlanId",
  "checkedHandoffItemIds",
  "checkedProjectionItemIds",
  "checkedBridgeItemIds",
  "requestMismatchIds",
  "statusMismatchIds",
  "unlinkedProjectionItemIds",
  "unlinkedBridgeItemIds",
  "unsafeBoundaryFlagIds",
  "unsafeMetadataIds",
  "notes",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const VALID_RESULT_STATUSES = new Set<ProofOwnedEvidencePointerHandoffStatus>(["ready", "partial", "blocked", "failed"]);
const VALID_AUDIT_STATUSES = new Set<ProofOwnedEvidencePointerHandoffAuditStatus>(["passed", "partial", "blocked", "failed"]);
const VALID_UPSTREAM_AUDIT_STATUSES = new Set<ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditStatus>(["passed", "partial", "blocked", "failed"]);
const VALID_ITEM_STATUSES = new Set<ProofOwnedEvidencePointerHandoffItemStatus>([
  "ready_for_proof_owner",
  "waiting_for_adapter",
  "blocked_by_policy",
  "blocked_by_authority",
  "failed_metadata_check"
]);
const VALID_BLOCKED_REASONS = new Set<ProofOwnedEvidencePointerHandoffBlockedReason>([
  "none",
  "harness_not_ready",
  "safety_audit_not_passed",
  "bridge_audit_not_passed",
  "pointer_descriptor_not_passed",
  "metadata_verifier_not_verified",
  "projection_not_ready",
  "unsupported_pointer_kind",
  "authority_mismatch",
  "duplicate_target_evidence_id",
  "unlinked_projection",
  "unlinked_bridge_item",
  "metadata_not_compact"
]);
const VALID_AUTHORITIES = new Set<ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority>(["A0", "A1", "A2", "A3", "A4"]);
const VALID_POINTER_KINDS = new Set<ProjectDevelopmentEvidenceAdapterBridgePointerKind>([
  "verification_command_status",
  "verification_exit_code_status",
  "artifact_pointer",
  "diff_pointer",
  "workspace_inventory_pointer",
  "human_approval_pointer",
  "external_status_pointer"
]);
const VALID_HARNESS_STATUSES = new Set<ReadOnlyWorkspaceInventoryAdapterHarnessStatus>(["ready", "partial", "blocked", "failed"]);
const VALID_INVENTORY_AUDIT_STATUSES = new Set<ReadOnlyWorkspaceInventorySafetyAuditStatus>(["passed", "partial", "blocked", "failed"]);
const VALID_BRIDGE_AUDIT_STATUSES = new Set(["passed", "partial", "blocked", "failed"]);
const VALID_POINTER_DESCRIPTOR_AUDIT_STATUSES = new Set(["passed", "partial", "blocked", "failed", "not_provided"]);
const VALID_METADATA_VERIFIER_STATUSES = new Set(["verified", "partial", "blocked", "failed", "not_provided"]);

const RAW_CONTENT_CARRIER_KEYS = new Set([
  "raw",
  "rawText",
  "rawContent",
  "rawOutput",
  "content",
  "body",
  "text",
  "commandOutput",
  "finalAnswer",
  "verdictJson",
  "ledgerJson",
  "contextBundleJson"
]);
const FORBIDDEN_SENTINELS = [
  "RAW_COMMAND_OUTPUT_SENTINEL",
  "RAW_FINAL_ANSWER_SENTINEL",
  "RAW_FILE_CONTENT_SENTINEL",
  "RAW_DIFF_SENTINEL"
];

type SoftHandoffItem = {
  handoffItemId: string;
  sourceBridgeItemId: string;
  sourceProjectionItemId: string;
  proposedEvidenceId: string;
  targetEvidenceId: string;
  expectedAuthority: string;
  pointerKind: string;
  handoffStatus: string;
  blockedReason: string;
  proofOwnerRequired: unknown;
  ledgerWriteAllowed: unknown;
  obligationClosureAllowed: unknown;
  rawContentAllowed: unknown;
  shapeErrors: string[];
};

function messageClaimsForbiddenState(message: string): string | undefined {
  const normalized = message.toLowerCase().replace(/\s+/g, " ").trim();
  if (/\bmetadata\s+is\s+proof evidence\b/.test(normalized) || /\bcounts\s+as\s+proof evidence\b/.test(normalized)) return "proof_evidence_claim";
  if (/\bobligations?\s+(?:are\s+)?closed\b/.test(normalized) || /\bclose obligations?\b/.test(normalized)) return "obligation_closure_claim";
  if (/\breal task completion\b/.test(normalized) || /\bfinalize completion\b/.test(normalized)) return "completion_claim";
  if (/\bmetadata\s+can\s+write ledger\b/.test(normalized)) return "ledger_write_claim";
  return undefined;
}

function requireObj(value: unknown, name: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${name} must be object`);
  return value as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, allowed: Set<string>, name: string) {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name}.${key} is not allowed`);
  }
}

function rejectRawContentCarrierFields(value: unknown, name: string) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectRawContentCarrierFields(entry, `${name}[${index}]`));
    return;
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (RAW_CONTENT_CARRIER_KEYS.has(key)) throw new Error(`${name}.${key} raw content carrier is not allowed`);
    if (entry && typeof entry === "object") rejectRawContentCarrierFields(entry, `${name}.${key}`);
  }
}

function rejectSentinels(value: unknown, name: string) {
  if (typeof value === "string") {
    for (const sentinel of FORBIDDEN_SENTINELS) {
      if (value.includes(sentinel)) throw new Error(`${name} contains raw content sentinel`);
    }
    const claim = messageClaimsForbiddenState(value);
    if (claim) throw new Error(`${name} contains ${claim}`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectSentinels(entry, `${name}[${index}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) rejectSentinels(entry, `${name}.${key}`);
  }
}

function assertCompactEnvelope(value: unknown, name: string) {
  rejectRawContentCarrierFields(value, name);
  rejectSentinels(value, name);
}

function requireStr(value: unknown, name: string): string {
  if (typeof value !== "string") throw new Error(`${name} must be string`);
  return value;
}

function requireCompactId(value: unknown, name: string): string {
  const id = requireStr(value, name);
  if (!COMPACT_IDENTIFIER.test(id)) throw new Error(`${name} must be compact identifier`);
  return id;
}

function safeCompactId(value: unknown, fallback: string, errors: string[], name: string): string {
  if (typeof value !== "string" || !COMPACT_IDENTIFIER.test(value)) {
    errors.push(`${name}_invalid`);
    return fallback;
  }
  return value;
}

function requireCompactIdArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  return value.map((entry, index) => requireCompactId(entry, `${name}[${index}]`));
}

function requireSafeNotes(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  return value.map((entry, index) => {
    const note = requireStr(entry, `${name}[${index}]`).trim();
    if (note.length === 0 || note.length > 160) throw new Error(`${name}[${index}] must be compact note`);
    const claim = messageClaimsForbiddenState(note);
    if (claim) throw new Error(`${name}[${index}] contains ${claim}`);
    for (const sentinel of FORBIDDEN_SENTINELS) {
      if (note.includes(sentinel)) throw new Error(`${name}[${index}] contains raw content sentinel`);
    }
    return note;
  });
}

function requireEnum<T extends string>(value: unknown, allowed: Set<T> | Set<string>, name: string): T {
  const text = requireStr(value, name);
  if (!(allowed as Set<string>).has(text)) throw new Error(`${name} has invalid value`);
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

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION {
  const version = requireStr(value, name);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION;
}

function requireUpstreamAuditVersion(
  value: unknown,
  name: string
): typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_UPSTREAM_CONSISTENCY_AUDIT_VERSION {
  const version = requireStr(value, name);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_UPSTREAM_CONSISTENCY_AUDIT_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_UPSTREAM_CONSISTENCY_AUDIT_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_UPSTREAM_CONSISTENCY_AUDIT_VERSION;
}

function requireContract(value: unknown, name: string): typeof PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME {
  const contract = requireStr(value, name);
  if (contract !== PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME) throw new Error(`${name} must be ${PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME}`);
  return PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME;
}

function requireIsoTimestampWithTz(value: unknown, name: string): string {
  const text = requireStr(value, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(text)) throw new Error(`${name} must be ISO timestamp`);
  return text;
}

function rejectDuplicateIds(ids: string[], name: string) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${name} contains duplicate id ${id}`);
    seen.add(id);
  }
}

function duplicateIds(ids: string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  return [...duplicates];
}

function uniqueInOrder(ids: string[]): string[] {
  return [...new Set(ids)];
}

function bucketMatches(actual: string[], expected: string[]) {
  const sort = (values: string[]) => [...values].sort();
  const left = sort(actual);
  const right = sort(expected);
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function metadataFlagsUnchanged(value: unknown): boolean {
  if (!value || typeof value !== "object") return true;
  const obj = value as Record<string, unknown>;
  return obj.currentBehaviorUnchanged !== false && obj.proofSurfaceBehaviorUnchanged !== false && obj.noRuntimeProofBehavior !== false;
}

function scanUnsafeClaims(value: unknown, prefix: string): string[] {
  if (typeof value === "string") {
    const claim = messageClaimsForbiddenState(value);
    return claim ? [`${prefix}_${claim}`] : [];
  }
  if (Array.isArray(value)) return value.flatMap((entry, index) => scanUnsafeClaims(entry, `${prefix}_${index}`));
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, entry]) => {
      if (RAW_CONTENT_CARRIER_KEYS.has(key)) return [`${prefix}_${key}_raw_content`];
      return scanUnsafeClaims(entry, `${prefix}_${key}`);
    });
  }
  return [];
}

function parseJsonText(text: string, name: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${name} must be valid JSON`);
  }
}

function isReadyAuthority(authority: string): boolean {
  return authority === "A0" || authority === "A1";
}

function validateItemLogic(item: ProofOwnedEvidencePointerHandoffItem) {
  if (item.handoffStatus === "ready_for_proof_owner") {
    if (item.blockedReason !== "none") throw new Error("ready_for_proof_owner requires blockedReason none");
    if (item.targetEvidenceId.length === 0) throw new Error("ready_for_proof_owner requires targetEvidenceId");
    if (!isReadyAuthority(item.expectedAuthority)) throw new Error("ready_for_proof_owner requires A0 or A1 authority");
  }
  if ((item.handoffStatus === "waiting_for_adapter" || item.handoffStatus === "blocked_by_policy" || item.handoffStatus === "failed_metadata_check") && item.blockedReason === "none") {
    throw new Error(`${item.handoffStatus} requires blockedReason`);
  }
  if (item.handoffStatus === "blocked_by_authority" && item.blockedReason !== "authority_mismatch") {
    throw new Error("blocked_by_authority requires authority_mismatch");
  }
}

export function validateProofOwnedEvidencePointerHandoffRequest(data: unknown): ProofOwnedEvidencePointerHandoffRequest {
  const obj = requireObj(data, "ProofOwnedEvidencePointerHandoffRequest");
  assertCompactEnvelope(obj, "ProofOwnedEvidencePointerHandoffRequest");
  rejectUnknown(obj, REQUEST_KEYS, "ProofOwnedEvidencePointerHandoffRequest");
  return {
    contract: requireContract(obj.contract, "ProofOwnedEvidencePointerHandoffRequest.contract"),
    version: requireVersion(obj.version, "ProofOwnedEvidencePointerHandoffRequest.version"),
    handoffRequestId: requireCompactId(obj.handoffRequestId, "ProofOwnedEvidencePointerHandoffRequest.handoffRequestId"),
    runId: requireCompactId(obj.runId, "ProofOwnedEvidencePointerHandoffRequest.runId"),
    sessionId: requireCompactId(obj.sessionId, "ProofOwnedEvidencePointerHandoffRequest.sessionId"),
    loopId: requireCompactId(obj.loopId, "ProofOwnedEvidencePointerHandoffRequest.loopId"),
    inventoryHarnessResultId: requireCompactId(obj.inventoryHarnessResultId, "ProofOwnedEvidencePointerHandoffRequest.inventoryHarnessResultId"),
    inventoryHarnessStatus: requireEnum<ReadOnlyWorkspaceInventoryAdapterHarnessStatus>(
      obj.inventoryHarnessStatus,
      VALID_HARNESS_STATUSES,
      "ProofOwnedEvidencePointerHandoffRequest.inventoryHarnessStatus"
    ),
    inventorySafetyAuditStatus: requireEnum<ReadOnlyWorkspaceInventorySafetyAuditStatus>(
      obj.inventorySafetyAuditStatus,
      VALID_INVENTORY_AUDIT_STATUSES,
      "ProofOwnedEvidencePointerHandoffRequest.inventorySafetyAuditStatus"
    ),
    bridgePlanId: requireCompactId(obj.bridgePlanId, "ProofOwnedEvidencePointerHandoffRequest.bridgePlanId"),
    bridgeAuditStatus: requireEnum<"passed" | "partial" | "blocked" | "failed">(
      obj.bridgeAuditStatus,
      VALID_BRIDGE_AUDIT_STATUSES,
      "ProofOwnedEvidencePointerHandoffRequest.bridgeAuditStatus"
    ),
    pointerDescriptorAuditStatus: requireEnum<"passed" | "partial" | "blocked" | "failed" | "not_provided">(
      obj.pointerDescriptorAuditStatus,
      VALID_POINTER_DESCRIPTOR_AUDIT_STATUSES,
      "ProofOwnedEvidencePointerHandoffRequest.pointerDescriptorAuditStatus"
    ),
    metadataVerifierResultId: requireCompactId(obj.metadataVerifierResultId, "ProofOwnedEvidencePointerHandoffRequest.metadataVerifierResultId"),
    metadataVerifierStatus: requireEnum<ProjectDevelopmentControlledScaffoldMetadataVerifierStatus | "not_provided">(
      obj.metadataVerifierStatus,
      VALID_METADATA_VERIFIER_STATUSES,
      "ProofOwnedEvidencePointerHandoffRequest.metadataVerifierStatus"
    ),
    workspaceDryRunResultId: requireCompactId(obj.workspaceDryRunResultId, "ProofOwnedEvidencePointerHandoffRequest.workspaceDryRunResultId"),
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "ProofOwnedEvidencePointerHandoffRequest.createdAt"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedEvidencePointerHandoffRequest.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidencePointerHandoffRequest.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedEvidencePointerHandoffRequest.noRuntimeProofBehavior")
  };
}

export function validateProofOwnedEvidencePointerHandoffItem(data: unknown): ProofOwnedEvidencePointerHandoffItem {
  const obj = requireObj(data, "ProofOwnedEvidencePointerHandoffItem");
  assertCompactEnvelope(obj, "ProofOwnedEvidencePointerHandoffItem");
  rejectUnknown(obj, ITEM_KEYS, "ProofOwnedEvidencePointerHandoffItem");
  const item: ProofOwnedEvidencePointerHandoffItem = {
    handoffItemId: requireCompactId(obj.handoffItemId, "ProofOwnedEvidencePointerHandoffItem.handoffItemId"),
    sourceBridgeItemId: requireCompactId(obj.sourceBridgeItemId, "ProofOwnedEvidencePointerHandoffItem.sourceBridgeItemId"),
    sourceProjectionItemId: requireCompactId(obj.sourceProjectionItemId, "ProofOwnedEvidencePointerHandoffItem.sourceProjectionItemId"),
    sourceInventoryItemId: requireCompactId(obj.sourceInventoryItemId, "ProofOwnedEvidencePointerHandoffItem.sourceInventoryItemId"),
    sourceWorkspaceItemId: requireCompactId(obj.sourceWorkspaceItemId, "ProofOwnedEvidencePointerHandoffItem.sourceWorkspaceItemId"),
    proposedEvidenceId: requireCompactId(obj.proposedEvidenceId, "ProofOwnedEvidencePointerHandoffItem.proposedEvidenceId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "ProofOwnedEvidencePointerHandoffItem.targetEvidenceId"),
    expectedAuthority: requireEnum<ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority>(
      obj.expectedAuthority,
      VALID_AUTHORITIES,
      "ProofOwnedEvidencePointerHandoffItem.expectedAuthority"
    ),
    pointerKind: requireEnum<ProjectDevelopmentEvidenceAdapterBridgePointerKind>(obj.pointerKind, VALID_POINTER_KINDS, "ProofOwnedEvidencePointerHandoffItem.pointerKind"),
    handoffStatus: requireEnum<ProofOwnedEvidencePointerHandoffItemStatus>(obj.handoffStatus, VALID_ITEM_STATUSES, "ProofOwnedEvidencePointerHandoffItem.handoffStatus"),
    blockedReason: requireEnum<ProofOwnedEvidencePointerHandoffBlockedReason>(obj.blockedReason, VALID_BLOCKED_REASONS, "ProofOwnedEvidencePointerHandoffItem.blockedReason"),
    proofOwnerRequired: requireTrue(obj.proofOwnerRequired, "ProofOwnedEvidencePointerHandoffItem.proofOwnerRequired"),
    ledgerWriteAllowed: requireFalse(obj.ledgerWriteAllowed, "ProofOwnedEvidencePointerHandoffItem.ledgerWriteAllowed"),
    obligationClosureAllowed: requireFalse(obj.obligationClosureAllowed, "ProofOwnedEvidencePointerHandoffItem.obligationClosureAllowed"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedEvidencePointerHandoffItem.rawContentAllowed")
  };
  validateItemLogic(item);
  return item;
}

export function validateProofOwnedEvidencePointerHandoffResult(data: unknown): ProofOwnedEvidencePointerHandoffResult {
  const obj = requireObj(data, "ProofOwnedEvidencePointerHandoffResult");
  assertCompactEnvelope(obj, "ProofOwnedEvidencePointerHandoffResult");
  rejectUnknown(obj, RESULT_KEYS, "ProofOwnedEvidencePointerHandoffResult");
  const items = Array.isArray(obj.items)
    ? obj.items.map((entry, index) => validateProofOwnedEvidencePointerHandoffItem(entry))
    : (() => {
      throw new Error("ProofOwnedEvidencePointerHandoffResult.items must be array");
    })();
  rejectDuplicateIds(items.map((entry) => entry.handoffItemId), "ProofOwnedEvidencePointerHandoffResult.items");
  const result: ProofOwnedEvidencePointerHandoffResult = {
    contract: requireContract(obj.contract, "ProofOwnedEvidencePointerHandoffResult.contract"),
    version: requireVersion(obj.version, "ProofOwnedEvidencePointerHandoffResult.version"),
    handoffResultId: requireCompactId(obj.handoffResultId, "ProofOwnedEvidencePointerHandoffResult.handoffResultId"),
    handoffRequestId: requireCompactId(obj.handoffRequestId, "ProofOwnedEvidencePointerHandoffResult.handoffRequestId"),
    status: requireEnum<ProofOwnedEvidencePointerHandoffStatus>(obj.status, VALID_RESULT_STATUSES, "ProofOwnedEvidencePointerHandoffResult.status"),
    items,
    readyItemIds: requireCompactIdArray(obj.readyItemIds, "ProofOwnedEvidencePointerHandoffResult.readyItemIds"),
    waitingItemIds: requireCompactIdArray(obj.waitingItemIds, "ProofOwnedEvidencePointerHandoffResult.waitingItemIds"),
    blockedItemIds: requireCompactIdArray(obj.blockedItemIds, "ProofOwnedEvidencePointerHandoffResult.blockedItemIds"),
    failedItemIds: requireCompactIdArray(obj.failedItemIds, "ProofOwnedEvidencePointerHandoffResult.failedItemIds"),
    targetEvidenceIds: requireCompactIdArray(obj.targetEvidenceIds, "ProofOwnedEvidencePointerHandoffResult.targetEvidenceIds"),
    sourceProjectionItemIds: requireCompactIdArray(obj.sourceProjectionItemIds, "ProofOwnedEvidencePointerHandoffResult.sourceProjectionItemIds"),
    sourceBridgeItemIds: requireCompactIdArray(obj.sourceBridgeItemIds, "ProofOwnedEvidencePointerHandoffResult.sourceBridgeItemIds"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedEvidencePointerHandoffResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedEvidencePointerHandoffResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedEvidencePointerHandoffResult.canCloseObligations"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedEvidencePointerHandoffResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidencePointerHandoffResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedEvidencePointerHandoffResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds([...result.readyItemIds, ...result.waitingItemIds, ...result.blockedItemIds, ...result.failedItemIds], "ProofOwnedEvidencePointerHandoffResult status ids");
  if (!bucketMatches(result.readyItemIds, items.filter((entry) => entry.handoffStatus === "ready_for_proof_owner").map((entry) => entry.handoffItemId))) {
    throw new Error("ProofOwnedEvidencePointerHandoffResult.readyItemIds mismatch");
  }
  if (!bucketMatches(result.waitingItemIds, items.filter((entry) => entry.handoffStatus === "waiting_for_adapter").map((entry) => entry.handoffItemId))) {
    throw new Error("ProofOwnedEvidencePointerHandoffResult.waitingItemIds mismatch");
  }
  if (!bucketMatches(result.blockedItemIds, items.filter((entry) => entry.handoffStatus === "blocked_by_policy" || entry.handoffStatus === "blocked_by_authority").map((entry) => entry.handoffItemId))) {
    throw new Error("ProofOwnedEvidencePointerHandoffResult.blockedItemIds mismatch");
  }
  if (!bucketMatches(result.failedItemIds, items.filter((entry) => entry.handoffStatus === "failed_metadata_check").map((entry) => entry.handoffItemId))) {
    throw new Error("ProofOwnedEvidencePointerHandoffResult.failedItemIds mismatch");
  }
  if (!bucketMatches(result.targetEvidenceIds, items.map((entry) => entry.targetEvidenceId))) throw new Error("ProofOwnedEvidencePointerHandoffResult.targetEvidenceIds mismatch");
  if (!bucketMatches(result.sourceProjectionItemIds, items.map((entry) => entry.sourceProjectionItemId))) {
    throw new Error("ProofOwnedEvidencePointerHandoffResult.sourceProjectionItemIds mismatch");
  }
  if (!bucketMatches(result.sourceBridgeItemIds, items.map((entry) => entry.sourceBridgeItemId))) throw new Error("ProofOwnedEvidencePointerHandoffResult.sourceBridgeItemIds mismatch");
  return result;
}

export function validateProofOwnedEvidencePointerHandoffAuditResult(data: unknown): ProofOwnedEvidencePointerHandoffAuditResult {
  const obj = requireObj(data, "ProofOwnedEvidencePointerHandoffAuditResult");
  assertCompactEnvelope(obj, "ProofOwnedEvidencePointerHandoffAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "ProofOwnedEvidencePointerHandoffAuditResult");
  return {
    auditVersion: requireVersion(obj.auditVersion, "ProofOwnedEvidencePointerHandoffAuditResult.auditVersion"),
    status: requireEnum<ProofOwnedEvidencePointerHandoffAuditStatus>(obj.status, VALID_AUDIT_STATUSES, "ProofOwnedEvidencePointerHandoffAuditResult.status"),
    handoffResultId: requireCompactId(obj.handoffResultId, "ProofOwnedEvidencePointerHandoffAuditResult.handoffResultId"),
    handoffRequestId: requireCompactId(obj.handoffRequestId, "ProofOwnedEvidencePointerHandoffAuditResult.handoffRequestId"),
    checkedHandoffItemIds: requireCompactIdArray(obj.checkedHandoffItemIds, "ProofOwnedEvidencePointerHandoffAuditResult.checkedHandoffItemIds"),
    checkedTargetEvidenceIds: requireCompactIdArray(obj.checkedTargetEvidenceIds, "ProofOwnedEvidencePointerHandoffAuditResult.checkedTargetEvidenceIds"),
    duplicateTargetEvidenceIds: requireCompactIdArray(obj.duplicateTargetEvidenceIds, "ProofOwnedEvidencePointerHandoffAuditResult.duplicateTargetEvidenceIds"),
    unlinkedProjectionItemIds: requireCompactIdArray(obj.unlinkedProjectionItemIds, "ProofOwnedEvidencePointerHandoffAuditResult.unlinkedProjectionItemIds"),
    unlinkedBridgeItemIds: requireCompactIdArray(obj.unlinkedBridgeItemIds, "ProofOwnedEvidencePointerHandoffAuditResult.unlinkedBridgeItemIds"),
    authorityMismatchItemIds: requireCompactIdArray(obj.authorityMismatchItemIds, "ProofOwnedEvidencePointerHandoffAuditResult.authorityMismatchItemIds"),
    invalidProofOwnerItemIds: requireCompactIdArray(obj.invalidProofOwnerItemIds, "ProofOwnedEvidencePointerHandoffAuditResult.invalidProofOwnerItemIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "ProofOwnedEvidencePointerHandoffAuditResult.unsafeMetadataIds"),
    notes: requireSafeNotes(obj.notes, "ProofOwnedEvidencePointerHandoffAuditResult.notes"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedEvidencePointerHandoffAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidencePointerHandoffAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedEvidencePointerHandoffAuditResult.noRuntimeProofBehavior")
  };
}

export function validateProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult(data: unknown): ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult {
  const obj = requireObj(data, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult");
  assertCompactEnvelope(obj, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult");
  rejectUnknown(obj, UPSTREAM_AUDIT_KEYS, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult");
  return {
    auditVersion: requireUpstreamAuditVersion(obj.auditVersion, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.auditVersion"),
    status: requireEnum<ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditStatus>(
      obj.status,
      VALID_UPSTREAM_AUDIT_STATUSES,
      "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.status"
    ),
    handoffRequestId: requireCompactId(obj.handoffRequestId, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.handoffRequestId"),
    handoffResultId: requireCompactId(obj.handoffResultId, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.handoffResultId"),
    inventoryHarnessResultId: requireCompactId(
      obj.inventoryHarnessResultId,
      "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.inventoryHarnessResultId"
    ),
    bridgePlanId: requireCompactId(obj.bridgePlanId, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.bridgePlanId"),
    checkedHandoffItemIds: requireCompactIdArray(
      obj.checkedHandoffItemIds,
      "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.checkedHandoffItemIds"
    ),
    checkedProjectionItemIds: requireCompactIdArray(
      obj.checkedProjectionItemIds,
      "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.checkedProjectionItemIds"
    ),
    checkedBridgeItemIds: requireCompactIdArray(
      obj.checkedBridgeItemIds,
      "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.checkedBridgeItemIds"
    ),
    requestMismatchIds: requireCompactIdArray(obj.requestMismatchIds, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.requestMismatchIds"),
    statusMismatchIds: requireCompactIdArray(obj.statusMismatchIds, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.statusMismatchIds"),
    unlinkedProjectionItemIds: requireCompactIdArray(
      obj.unlinkedProjectionItemIds,
      "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.unlinkedProjectionItemIds"
    ),
    unlinkedBridgeItemIds: requireCompactIdArray(obj.unlinkedBridgeItemIds, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.unlinkedBridgeItemIds"),
    unsafeBoundaryFlagIds: requireCompactIdArray(
      obj.unsafeBoundaryFlagIds,
      "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.unsafeBoundaryFlagIds"
    ),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.unsafeMetadataIds"),
    notes: requireSafeNotes(obj.notes, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.notes"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult.noRuntimeProofBehavior")
  };
}

export function parseProofOwnedEvidencePointerHandoffRequestText(text: string): ProofOwnedEvidencePointerHandoffRequest {
  return validateProofOwnedEvidencePointerHandoffRequest(parseJsonText(text, "ProofOwnedEvidencePointerHandoffRequest"));
}

export function parseProofOwnedEvidencePointerHandoffItemText(text: string): ProofOwnedEvidencePointerHandoffItem {
  return validateProofOwnedEvidencePointerHandoffItem(parseJsonText(text, "ProofOwnedEvidencePointerHandoffItem"));
}

export function parseProofOwnedEvidencePointerHandoffResultText(text: string): ProofOwnedEvidencePointerHandoffResult {
  return validateProofOwnedEvidencePointerHandoffResult(parseJsonText(text, "ProofOwnedEvidencePointerHandoffResult"));
}

export function parseProofOwnedEvidencePointerHandoffAuditResultText(text: string): ProofOwnedEvidencePointerHandoffAuditResult {
  return validateProofOwnedEvidencePointerHandoffAuditResult(parseJsonText(text, "ProofOwnedEvidencePointerHandoffAuditResult"));
}

export function parseProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResultText(text: string): ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult {
  return validateProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult(
    parseJsonText(text, "ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult")
  );
}

function requestMismatch(
  request: ProofOwnedEvidencePointerHandoffRequest,
  harness: ReadOnlyWorkspaceInventoryAdapterHarnessResult,
  safety: ReadOnlyWorkspaceInventorySafetyAuditResult,
  bridgePlan: ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  bridgeAudit: ProjectDevelopmentEvidenceAdapterBridgeAuditResult,
  pointerAudit: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult,
  verifier: ProjectDevelopmentControlledScaffoldMetadataVerifierResult
): ProofOwnedEvidencePointerHandoffBlockedReason | undefined {
  if (request.inventoryHarnessResultId !== harness.harnessResultId || request.inventoryHarnessStatus !== harness.status) return "harness_not_ready";
  if (request.inventorySafetyAuditStatus !== safety.status) return "safety_audit_not_passed";
  if (request.bridgePlanId !== bridgePlan.bridgePlanId || request.bridgeAuditStatus !== bridgeAudit.status) return "bridge_audit_not_passed";
  if (request.pointerDescriptorAuditStatus !== pointerAudit.status) return "pointer_descriptor_not_passed";
  if (request.metadataVerifierResultId !== verifier.verifierResultId || request.metadataVerifierStatus !== verifier.status) return "metadata_verifier_not_verified";
  if (request.workspaceDryRunResultId !== harness.workspaceDryRunResultId) return "harness_not_ready";
  return undefined;
}

function failedReason(
  request: ProofOwnedEvidencePointerHandoffRequest,
  harness: ReadOnlyWorkspaceInventoryAdapterHarnessResult,
  harnessAudit: ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult,
  safety: ReadOnlyWorkspaceInventorySafetyAuditResult,
  bridgePlan: ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  bridgeAudit: ProjectDevelopmentEvidenceAdapterBridgeAuditResult,
  pointerAudit: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult,
  verifier: ProjectDevelopmentControlledScaffoldMetadataVerifierResult
): ProofOwnedEvidencePointerHandoffBlockedReason | undefined {
  const mismatch = requestMismatch(request, harness, safety, bridgePlan, bridgeAudit, pointerAudit, verifier);
  if (mismatch) return mismatch;
  if (harness.status === "failed" || harnessAudit.status === "failed") return "harness_not_ready";
  if (safety.status === "failed") return "safety_audit_not_passed";
  if (bridgeAudit.status === "failed") return "bridge_audit_not_passed";
  if (pointerAudit.status === "failed") return "pointer_descriptor_not_passed";
  if (verifier.status === "failed") return "metadata_verifier_not_verified";
  if (harnessAudit.missingProjectionItemIds.length > 0 || harnessAudit.unlinkedInventoryItemIds.length > 0 || harnessAudit.workspaceStatusMismatchIds.length > 0) return "unlinked_projection";
  if (bridgeAudit.duplicateEvidenceIds.length > 0 || bridgeAudit.unlinkedObservationIds.length > 0 || bridgeAudit.invalidProofBindingItemIds.length > 0) return "unlinked_bridge_item";
  if (pointerAudit.missingDescriptorBridgeItemIds.length > 0 || pointerAudit.mismatchedPointerKindIds.length > 0 || pointerAudit.invalidPointerRoleIds.length > 0) {
    return "pointer_descriptor_not_passed";
  }
  if (verifier.missingLinkIds.length > 0 || verifier.inconsistentLinkIds.length > 0 || verifier.unsafeMetadataIds.length > 0) return "metadata_verifier_not_verified";
  return undefined;
}

function blockedReason(
  request: ProofOwnedEvidencePointerHandoffRequest,
  harness: ReadOnlyWorkspaceInventoryAdapterHarnessResult,
  harnessAudit: ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult,
  safety: ReadOnlyWorkspaceInventorySafetyAuditResult,
  bridgeAudit: ProjectDevelopmentEvidenceAdapterBridgeAuditResult,
  pointerAudit: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult,
  verifier: ProjectDevelopmentControlledScaffoldMetadataVerifierResult
): ProofOwnedEvidencePointerHandoffBlockedReason | undefined {
  if (request.inventoryHarnessStatus === "blocked" || harness.status === "blocked" || harnessAudit.status === "blocked") return "harness_not_ready";
  if (safety.status === "blocked") return "safety_audit_not_passed";
  if (bridgeAudit.status === "blocked") return "bridge_audit_not_passed";
  if (pointerAudit.status === "blocked") return "pointer_descriptor_not_passed";
  if (verifier.status === "blocked") return "metadata_verifier_not_verified";
  return undefined;
}

function buildItem(
  bridgeItem: ProjectDevelopmentEvidenceAdapterBridgeItem,
  projection: ReadOnlyWorkspaceInventoryAdapterHarnessResult["projectionItems"][number] | undefined,
  duplicateTargets: Set<string>,
  request: ProofOwnedEvidencePointerHandoffRequest,
  harness: ReadOnlyWorkspaceInventoryAdapterHarnessResult,
  harnessAudit: ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult,
  safety: ReadOnlyWorkspaceInventorySafetyAuditResult,
  bridgePlan: ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  bridgeAudit: ProjectDevelopmentEvidenceAdapterBridgeAuditResult,
  pointerAudit: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult,
  verifier: ProjectDevelopmentControlledScaffoldMetadataVerifierResult
): ProofOwnedEvidencePointerHandoffItem {
  const sourceProjectionItemId = projection?.projectionItemId ?? `missing_projection_${bridgeItem.sourceInventoryItemId}`;
  const sourceWorkspaceItemId = projection?.workspaceInventoryItemId ?? `missing_workspace_${bridgeItem.sourceInventoryItemId}`;
  let handoffStatus: ProofOwnedEvidencePointerHandoffItemStatus = "ready_for_proof_owner";
  let reason: ProofOwnedEvidencePointerHandoffBlockedReason = "none";
  const globalFailed = failedReason(request, harness, harnessAudit, safety, bridgePlan, bridgeAudit, pointerAudit, verifier);
  const globalBlocked = blockedReason(request, harness, harnessAudit, safety, bridgeAudit, pointerAudit, verifier);
  if (!projection) {
    handoffStatus = "failed_metadata_check";
    reason = "unlinked_projection";
  } else if (!bridgeAudit.checkedBridgeItemIds.includes(bridgeItem.bridgeItemId)) {
    handoffStatus = "failed_metadata_check";
    reason = "unlinked_bridge_item";
  } else if (duplicateTargets.has(bridgeItem.proposedEvidenceId)) {
    handoffStatus = "failed_metadata_check";
    reason = "duplicate_target_evidence_id";
  } else if (globalFailed) {
    handoffStatus = "failed_metadata_check";
    reason = globalFailed;
  } else if (globalBlocked || bridgeItem.readinessStatus === "blocked") {
    handoffStatus = "blocked_by_policy";
    reason = globalBlocked ?? "harness_not_ready";
  } else if (projection.bridgeReadinessHint === "waiting_candidate" || bridgeItem.readinessStatus === "waiting") {
    handoffStatus = "waiting_for_adapter";
    reason = "projection_not_ready";
  } else if (projection.bridgeReadinessHint !== "ready_candidate") {
    handoffStatus = "blocked_by_policy";
    reason = "projection_not_ready";
  } else if (!VALID_POINTER_KINDS.has(bridgeItem.evidencePointerKind)) {
    handoffStatus = "blocked_by_policy";
    reason = "unsupported_pointer_kind";
  } else if (!isReadyAuthority(bridgeItem.expectedAuthority)) {
    handoffStatus = "blocked_by_authority";
    reason = "authority_mismatch";
  }

  return validateProofOwnedEvidencePointerHandoffItem({
    handoffItemId: `handoff_item_${bridgeItem.bridgeItemId}`,
    sourceBridgeItemId: bridgeItem.bridgeItemId,
    sourceProjectionItemId,
    sourceInventoryItemId: bridgeItem.sourceInventoryItemId,
    sourceWorkspaceItemId,
    proposedEvidenceId: bridgeItem.proposedEvidenceId,
    targetEvidenceId: bridgeItem.proposedEvidenceId,
    expectedAuthority: bridgeItem.expectedAuthority,
    pointerKind: bridgeItem.evidencePointerKind,
    handoffStatus,
    blockedReason: reason,
    proofOwnerRequired: true,
    ledgerWriteAllowed: false,
    obligationClosureAllowed: false,
    rawContentAllowed: false
  });
}

function softBridgeItemFromUnknown(entry: unknown, index: number): ProjectDevelopmentEvidenceAdapterBridgeItem {
  const obj = entry && typeof entry === "object" && !Array.isArray(entry) ? entry as Record<string, unknown> : {};
  const errors: string[] = [];
  const bridgeItemId = safeCompactId(obj.bridgeItemId, `bridge_item_invalid_${index}`, errors, "bridgeItemId");
  const sourceObservationId = safeCompactId(obj.sourceObservationId, `observation_invalid_${index}`, errors, "sourceObservationId");
  const sourceInventoryItemId = safeCompactId(obj.sourceInventoryItemId, `inventory_invalid_${index}`, errors, "sourceInventoryItemId");
  const proposedEvidenceId = safeCompactId(obj.proposedEvidenceId, `evidence_invalid_${index}`, errors, "proposedEvidenceId");
  const evidencePointerKind: ProjectDevelopmentEvidenceAdapterBridgePointerKind = typeof obj.evidencePointerKind === "string" && (VALID_POINTER_KINDS as Set<string>).has(obj.evidencePointerKind)
    ? obj.evidencePointerKind as ProjectDevelopmentEvidenceAdapterBridgePointerKind
    : "workspace_inventory_pointer";
  const expectedAuthority: ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority = typeof obj.expectedAuthority === "string" && (VALID_AUTHORITIES as Set<string>).has(obj.expectedAuthority)
    ? obj.expectedAuthority as ProjectDevelopmentEvidenceAdapterBridgeExpectedAuthority
    : "A4";
  const readinessStatus = typeof obj.readinessStatus === "string" && ["ready", "waiting", "blocked", "failed"].includes(obj.readinessStatus)
    ? obj.readinessStatus as ProjectDevelopmentEvidenceAdapterBridgeItem["readinessStatus"]
    : "failed";
  const blockedReason = typeof obj.blockedReason === "string" && obj.blockedReason !== "none"
    ? obj.blockedReason as ProjectDevelopmentEvidenceAdapterBridgeItem["blockedReason"]
    : errors.length > 0 ? "metadata_not_compact" : "duplicate_evidence_id";
  return {
    bridgeItemId,
    sourceObservationId,
    sourceInventoryItemId,
    proposedEvidenceId,
    evidencePointerKind,
    expectedAuthority,
    readinessStatus,
    blockedReason,
    proofBindingPolicy: "future_sidecar_evidence_required",
    note: "compact_bridge_metadata_fault",
    rawContentAllowed: false
  };
}

function softBridgePlanFromUnknown(data: unknown, request: ProofOwnedEvidencePointerHandoffRequest): ProjectDevelopmentEvidenceAdapterBridgePlanResult {
  const obj = requireObj(data, "ProjectDevelopmentEvidenceAdapterBridgePlanResult");
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items = rawItems.map((entry, index) => softBridgeItemFromUnknown(entry, index));
  return {
    contract: "project_development_evidence_adapter_bridge_plan",
    version: "0.75",
    bridgePlanId: typeof obj.bridgePlanId === "string" && COMPACT_IDENTIFIER.test(obj.bridgePlanId) ? obj.bridgePlanId : request.bridgePlanId,
    bridgeInputId: typeof obj.bridgeInputId === "string" && COMPACT_IDENTIFIER.test(obj.bridgeInputId) ? obj.bridgeInputId : "bridge_input_invalid",
    status: "failed",
    items,
    readyEvidenceIds: [],
    waitingEvidenceIds: [],
    blockedEvidenceIds: [],
    failedEvidenceIds: uniqueInOrder(items.map((entry) => entry.proposedEvidenceId)),
    sourceObservationIds: uniqueInOrder(items.map((entry) => entry.sourceObservationId)),
    sourceInventoryItemIds: uniqueInOrder(items.map((entry) => entry.sourceInventoryItemId)),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function deriveStatus(items: ProofOwnedEvidencePointerHandoffItem[]): ProofOwnedEvidencePointerHandoffStatus {
  if (items.some((entry) => entry.handoffStatus === "failed_metadata_check")) return "failed";
  if (items.some((entry) => entry.handoffStatus === "blocked_by_policy" || entry.handoffStatus === "blocked_by_authority")) return "blocked";
  if (items.some((entry) => entry.handoffStatus === "waiting_for_adapter")) return "partial";
  return "ready";
}

export function buildProofOwnedEvidencePointerHandoff(
  requestData: unknown,
  harnessResultData: unknown,
  harnessAuditData: unknown,
  inventorySafetyAuditData: unknown,
  bridgePlanData: unknown,
  bridgeAuditData: unknown,
  pointerDescriptorAuditData: unknown,
  metadataVerifierResultData: unknown
): ProofOwnedEvidencePointerHandoffResult {
  const request = validateProofOwnedEvidencePointerHandoffRequest(requestData);
  const harness = validateReadOnlyWorkspaceInventoryAdapterHarnessResult(harnessResultData);
  const harnessAudit = validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult(harnessAuditData);
  const safety = validateReadOnlyWorkspaceInventorySafetyAuditResult(inventorySafetyAuditData);
  let bridgePlan: ProjectDevelopmentEvidenceAdapterBridgePlanResult;
  try {
    bridgePlan = validateProjectDevelopmentEvidenceAdapterBridgePlanResult(bridgePlanData);
  } catch {
    bridgePlan = softBridgePlanFromUnknown(bridgePlanData, request);
  }
  const bridgeAudit = validateProjectDevelopmentEvidenceAdapterBridgePlanAuditResult(bridgeAuditData);
  const pointerAudit = validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult(pointerDescriptorAuditData);
  const verifier = validateProjectDevelopmentControlledScaffoldMetadataVerifierResult(metadataVerifierResultData);
  const projectionsByInventoryId = new Map(harness.projectionItems.map((entry) => [entry.sourceInventoryItemId, entry]));
  const duplicateTargets = new Set(duplicateIds(bridgePlan.items.map((entry) => entry.proposedEvidenceId)));
  const items = bridgePlan.items.map((bridgeItem) =>
    buildItem(bridgeItem, projectionsByInventoryId.get(bridgeItem.sourceInventoryItemId), duplicateTargets, request, harness, harnessAudit, safety, bridgePlan, bridgeAudit, pointerAudit, verifier)
  );
  const status = deriveStatus(items);
  return validateProofOwnedEvidencePointerHandoffResult({
    contract: PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
    handoffResultId: `${request.handoffRequestId}_result`,
    handoffRequestId: request.handoffRequestId,
    status,
    items,
    readyItemIds: items.filter((entry) => entry.handoffStatus === "ready_for_proof_owner").map((entry) => entry.handoffItemId),
    waitingItemIds: items.filter((entry) => entry.handoffStatus === "waiting_for_adapter").map((entry) => entry.handoffItemId),
    blockedItemIds: items.filter((entry) => entry.handoffStatus === "blocked_by_policy" || entry.handoffStatus === "blocked_by_authority").map((entry) => entry.handoffItemId),
    failedItemIds: items.filter((entry) => entry.handoffStatus === "failed_metadata_check").map((entry) => entry.handoffItemId),
    targetEvidenceIds: items.map((entry) => entry.targetEvidenceId),
    sourceProjectionItemIds: items.map((entry) => entry.sourceProjectionItemId),
    sourceBridgeItemIds: items.map((entry) => entry.sourceBridgeItemId),
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function softHandoffItem(entry: unknown, index: number): SoftHandoffItem {
  const errors: string[] = [];
  const obj = entry && typeof entry === "object" && !Array.isArray(entry) ? entry as Record<string, unknown> : {};
  const handoffItemId = safeCompactId(obj.handoffItemId, `handoff_item_invalid_${index}`, errors, "handoffItemId");
  const sourceBridgeItemId = safeCompactId(obj.sourceBridgeItemId, `bridge_item_invalid_${index}`, errors, "sourceBridgeItemId");
  const sourceProjectionItemId = safeCompactId(obj.sourceProjectionItemId, `projection_item_invalid_${index}`, errors, "sourceProjectionItemId");
  const proposedEvidenceId = safeCompactId(obj.proposedEvidenceId, `proposed_evidence_invalid_${index}`, errors, "proposedEvidenceId");
  const targetEvidenceId = safeCompactId(obj.targetEvidenceId, `target_evidence_invalid_${index}`, errors, "targetEvidenceId");
  const expectedAuthority = typeof obj.expectedAuthority === "string" ? obj.expectedAuthority : "invalid_authority";
  const pointerKind = typeof obj.pointerKind === "string" ? obj.pointerKind : "invalid_pointer";
  const handoffStatus = typeof obj.handoffStatus === "string" ? obj.handoffStatus : "invalid_status";
  const blockedReason = typeof obj.blockedReason === "string" ? obj.blockedReason : "invalid_reason";
  return {
    handoffItemId,
    sourceBridgeItemId,
    sourceProjectionItemId,
    proposedEvidenceId,
    targetEvidenceId,
    expectedAuthority,
    pointerKind,
    handoffStatus,
    blockedReason,
    proofOwnerRequired: obj.proofOwnerRequired,
    ledgerWriteAllowed: obj.ledgerWriteAllowed,
    obligationClosureAllowed: obj.obligationClosureAllowed,
    rawContentAllowed: obj.rawContentAllowed,
    shapeErrors: errors
  };
}

function failedAuditFromUnknown(requestData: unknown, resultData: unknown, unsafeMetadataIds: string[]): ProofOwnedEvidencePointerHandoffAuditResult {
  const requestId = (requestData && typeof requestData === "object" && typeof (requestData as Record<string, unknown>).handoffRequestId === "string")
    ? (requestData as Record<string, string>).handoffRequestId
    : "unknown_handoff_request";
  const resultId = (resultData && typeof resultData === "object" && typeof (resultData as Record<string, unknown>).handoffResultId === "string")
    ? (resultData as Record<string, string>).handoffResultId
    : "unknown_handoff_result";
  return validateProofOwnedEvidencePointerHandoffAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
    status: "failed",
    handoffResultId: COMPACT_IDENTIFIER.test(resultId) ? resultId : "unknown_handoff_result",
    handoffRequestId: COMPACT_IDENTIFIER.test(requestId) ? requestId : "unknown_handoff_request",
    checkedHandoffItemIds: [],
    checkedTargetEvidenceIds: [],
    duplicateTargetEvidenceIds: [],
    unlinkedProjectionItemIds: [],
    unlinkedBridgeItemIds: [],
    authorityMismatchItemIds: [],
    invalidProofOwnerItemIds: ["contract_shape"],
    unsafeMetadataIds: uniqueInOrder(unsafeMetadataIds.length > 0 ? unsafeMetadataIds : ["contract_shape"]),
    notes: ["handoff_contract_shape_invalid"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditProofOwnedEvidencePointerHandoff(
  requestData: unknown,
  handoffResultData: unknown,
  harnessResultData: unknown,
  bridgePlanData: unknown
): ProofOwnedEvidencePointerHandoffAuditResult {
  let request: ProofOwnedEvidencePointerHandoffRequest;
  let harness: ReadOnlyWorkspaceInventoryAdapterHarnessResult;
  let bridgePlan: ProjectDevelopmentEvidenceAdapterBridgePlanResult;
  let resultShape: Record<string, unknown>;
  let rawItems: unknown[];
  try {
    request = validateProofOwnedEvidencePointerHandoffRequest(requestData);
    harness = validateReadOnlyWorkspaceInventoryAdapterHarnessResult(harnessResultData);
    bridgePlan = validateProjectDevelopmentEvidenceAdapterBridgePlanResult(bridgePlanData);
    resultShape = requireObj(handoffResultData, "ProofOwnedEvidencePointerHandoffResult");
    assertCompactEnvelope(resultShape, "ProofOwnedEvidencePointerHandoffResult");
    rejectUnknown(resultShape, RESULT_KEYS, "ProofOwnedEvidencePointerHandoffResult");
    requireContract(resultShape.contract, "ProofOwnedEvidencePointerHandoffResult.contract");
    requireVersion(resultShape.version, "ProofOwnedEvidencePointerHandoffResult.version");
    requireCompactId(resultShape.handoffResultId, "ProofOwnedEvidencePointerHandoffResult.handoffResultId");
    requireCompactId(resultShape.handoffRequestId, "ProofOwnedEvidencePointerHandoffResult.handoffRequestId");
    requireEnum<ProofOwnedEvidencePointerHandoffStatus>(resultShape.status, VALID_RESULT_STATUSES, "ProofOwnedEvidencePointerHandoffResult.status");
    requireTrue(resultShape.currentBehaviorUnchanged, "ProofOwnedEvidencePointerHandoffResult.currentBehaviorUnchanged");
    requireTrue(resultShape.proofSurfaceBehaviorUnchanged, "ProofOwnedEvidencePointerHandoffResult.proofSurfaceBehaviorUnchanged");
    requireTrue(resultShape.noRuntimeProofBehavior, "ProofOwnedEvidencePointerHandoffResult.noRuntimeProofBehavior");
    rawItems = Array.isArray(resultShape.items) ? resultShape.items : [];
    if (!Array.isArray(resultShape.items)) throw new Error("ProofOwnedEvidencePointerHandoffResult.items must be array");
  } catch (error) {
    return failedAuditFromUnknown(requestData, handoffResultData, [
      "contract_shape_invalid",
      error instanceof Error ? error.message.replace(/\s+/g, "_").slice(0, 120) : "unknown_error"
    ]);
  }

  const softItems = rawItems.map((entry, index) => softHandoffItem(entry, index));
  const projectionIds = new Set(harness.projectionItems.map((entry) => entry.projectionItemId));
  const bridgeItemsById = new Map(bridgePlan.items.map((entry) => [entry.bridgeItemId, entry]));
  const handoffItemIds = softItems.map((entry) => entry.handoffItemId);
  const targetEvidenceIds = softItems.map((entry) => entry.targetEvidenceId);
  const duplicateHandoffItemIds = duplicateIds(handoffItemIds);
  const duplicateTargetEvidenceIds = duplicateIds(targetEvidenceIds);
  const unlinkedProjectionItemIds = softItems.filter((entry) => !projectionIds.has(entry.sourceProjectionItemId)).map((entry) => entry.sourceProjectionItemId);
  const unlinkedBridgeItemIds = softItems.filter((entry) => !bridgeItemsById.has(entry.sourceBridgeItemId)).map((entry) => entry.sourceBridgeItemId);
  const authorityMismatchItemIds = softItems
    .filter((entry) => {
      const bridgeItem = bridgeItemsById.get(entry.sourceBridgeItemId);
      return (
        (entry.handoffStatus === "ready_for_proof_owner" && !isReadyAuthority(entry.expectedAuthority)) ||
        entry.handoffStatus === "blocked_by_authority" ||
        (bridgeItem ? bridgeItem.expectedAuthority !== entry.expectedAuthority : false)
      );
    })
    .map((entry) => entry.handoffItemId);
  const invalidProofOwnerItemIds = softItems
    .filter((entry) => entry.proofOwnerRequired !== true || entry.ledgerWriteAllowed !== false || entry.obligationClosureAllowed !== false || entry.rawContentAllowed !== false)
    .map((entry) => entry.handoffItemId);
  if (resultShape.canBindToProof !== false || resultShape.canWriteLedger !== false || resultShape.canCloseObligations !== false) invalidProofOwnerItemIds.push("result_boundary_flags");
  const unsafeMetadataIds = [
    ...scanUnsafeClaims([requestData, handoffResultData, harnessResultData, bridgePlanData], "handoff_metadata"),
    ...(!metadataFlagsUnchanged(requestData) || !metadataFlagsUnchanged(handoffResultData) || !metadataFlagsUnchanged(harnessResultData) || !metadataFlagsUnchanged(bridgePlanData)
      ? ["metadata_flags"]
      : [])
  ];
  const shapeErrorIds = softItems.filter((entry) => entry.shapeErrors.length > 0).map((entry) => entry.handoffItemId);
  const handoffResultId = requireCompactId(resultShape.handoffResultId, "ProofOwnedEvidencePointerHandoffResult.handoffResultId");
  const handoffRequestId = requireCompactId(resultShape.handoffRequestId, "ProofOwnedEvidencePointerHandoffResult.handoffRequestId");
  const notes: string[] = [];
  if (handoffRequestId !== request.handoffRequestId) notes.push("handoff_request_id_mismatch");
  try {
    const readyItemIds = requireCompactIdArray(resultShape.readyItemIds, "ProofOwnedEvidencePointerHandoffResult.readyItemIds");
    const waitingItemIds = requireCompactIdArray(resultShape.waitingItemIds, "ProofOwnedEvidencePointerHandoffResult.waitingItemIds");
    const blockedItemIds = requireCompactIdArray(resultShape.blockedItemIds, "ProofOwnedEvidencePointerHandoffResult.blockedItemIds");
    const failedItemIds = requireCompactIdArray(resultShape.failedItemIds, "ProofOwnedEvidencePointerHandoffResult.failedItemIds");
    const resultTargetEvidenceIds = requireCompactIdArray(resultShape.targetEvidenceIds, "ProofOwnedEvidencePointerHandoffResult.targetEvidenceIds");
    const resultProjectionItemIds = requireCompactIdArray(resultShape.sourceProjectionItemIds, "ProofOwnedEvidencePointerHandoffResult.sourceProjectionItemIds");
    const resultBridgeItemIds = requireCompactIdArray(resultShape.sourceBridgeItemIds, "ProofOwnedEvidencePointerHandoffResult.sourceBridgeItemIds");
    rejectDuplicateIds([...readyItemIds, ...waitingItemIds, ...blockedItemIds, ...failedItemIds], "ProofOwnedEvidencePointerHandoffResult status ids");
    if (!bucketMatches(readyItemIds, softItems.filter((entry) => entry.handoffStatus === "ready_for_proof_owner").map((entry) => entry.handoffItemId))) notes.push("ready_item_ids_mismatch");
    if (!bucketMatches(waitingItemIds, softItems.filter((entry) => entry.handoffStatus === "waiting_for_adapter").map((entry) => entry.handoffItemId))) notes.push("waiting_item_ids_mismatch");
    if (!bucketMatches(blockedItemIds, softItems.filter((entry) => entry.handoffStatus === "blocked_by_policy" || entry.handoffStatus === "blocked_by_authority").map((entry) => entry.handoffItemId))) {
      notes.push("blocked_item_ids_mismatch");
    }
    if (!bucketMatches(failedItemIds, softItems.filter((entry) => entry.handoffStatus === "failed_metadata_check").map((entry) => entry.handoffItemId))) notes.push("failed_item_ids_mismatch");
    if (!bucketMatches(resultTargetEvidenceIds, targetEvidenceIds)) notes.push("target_evidence_ids_mismatch");
    if (!bucketMatches(resultProjectionItemIds, softItems.map((entry) => entry.sourceProjectionItemId))) notes.push("source_projection_item_ids_mismatch");
    if (!bucketMatches(resultBridgeItemIds, softItems.map((entry) => entry.sourceBridgeItemId))) notes.push("source_bridge_item_ids_mismatch");
  } catch {
    notes.push("handoff_result_bucket_invalid");
  }

  const failed =
    duplicateHandoffItemIds.length > 0 ||
    duplicateTargetEvidenceIds.length > 0 ||
    unlinkedProjectionItemIds.length > 0 ||
    unlinkedBridgeItemIds.length > 0 ||
    authorityMismatchItemIds.length > 0 ||
    invalidProofOwnerItemIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    shapeErrorIds.length > 0 ||
    notes.length > 0;
  const blocked = !failed && softItems.some((entry) => entry.handoffStatus === "blocked_by_policy" || entry.handoffStatus === "blocked_by_authority");
  const partial = !failed && !blocked && softItems.some((entry) => entry.handoffStatus === "waiting_for_adapter");
  const status: ProofOwnedEvidencePointerHandoffAuditStatus = failed ? "failed" : blocked ? "blocked" : partial ? "partial" : "passed";

  return validateProofOwnedEvidencePointerHandoffAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_VERSION,
    status,
    handoffResultId,
    handoffRequestId: request.handoffRequestId,
    checkedHandoffItemIds: uniqueInOrder(handoffItemIds),
    checkedTargetEvidenceIds: uniqueInOrder(targetEvidenceIds),
    duplicateTargetEvidenceIds: uniqueInOrder(duplicateTargetEvidenceIds),
    unlinkedProjectionItemIds: uniqueInOrder(unlinkedProjectionItemIds),
    unlinkedBridgeItemIds: uniqueInOrder(unlinkedBridgeItemIds),
    authorityMismatchItemIds: uniqueInOrder(authorityMismatchItemIds),
    invalidProofOwnerItemIds: uniqueInOrder(invalidProofOwnerItemIds),
    unsafeMetadataIds: uniqueInOrder([...unsafeMetadataIds, ...duplicateHandoffItemIds, ...shapeErrorIds]),
    notes: uniqueInOrder(notes.length > 0 ? notes : ["compact_handoff_metadata_only"]),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function failedUpstreamAuditFromUnknown(requestData: unknown, resultData: unknown, unsafeMetadataIds: string[]): ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult {
  const requestId = (requestData && typeof requestData === "object" && typeof (requestData as Record<string, unknown>).handoffRequestId === "string")
    ? (requestData as Record<string, string>).handoffRequestId
    : "unknown_handoff_request";
  const resultId = (resultData && typeof resultData === "object" && typeof (resultData as Record<string, unknown>).handoffResultId === "string")
    ? (resultData as Record<string, string>).handoffResultId
    : "unknown_handoff_result";
  return validateProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_UPSTREAM_CONSISTENCY_AUDIT_VERSION,
    status: "failed",
    handoffRequestId: COMPACT_IDENTIFIER.test(requestId) ? requestId : "unknown_handoff_request",
    handoffResultId: COMPACT_IDENTIFIER.test(resultId) ? resultId : "unknown_handoff_result",
    inventoryHarnessResultId: "unknown_harness_result",
    bridgePlanId: "unknown_bridge_plan",
    checkedHandoffItemIds: [],
    checkedProjectionItemIds: [],
    checkedBridgeItemIds: [],
    requestMismatchIds: [],
    statusMismatchIds: [],
    unlinkedProjectionItemIds: [],
    unlinkedBridgeItemIds: [],
    unsafeBoundaryFlagIds: ["contract_shape"],
    unsafeMetadataIds: uniqueInOrder(unsafeMetadataIds.length > 0 ? unsafeMetadataIds : ["contract_shape"]),
    notes: ["upstream_consistency_shape_invalid"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditProofOwnedEvidencePointerHandoffUpstreamConsistency(
  requestData: unknown,
  handoffResultData: unknown,
  harnessResultData: unknown,
  harnessAuditData: unknown,
  inventorySafetyAuditData: unknown,
  bridgePlanData: unknown,
  bridgeAuditData: unknown,
  pointerDescriptorAuditData: unknown,
  metadataVerifierResultData: unknown
): ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult {
  let request: ProofOwnedEvidencePointerHandoffRequest;
  let handoffResult: ProofOwnedEvidencePointerHandoffResult;
  let harness: ReadOnlyWorkspaceInventoryAdapterHarnessResult;
  let harnessAudit: ReadOnlyWorkspaceInventoryAdapterHarnessAuditResult;
  let safety: ReadOnlyWorkspaceInventorySafetyAuditResult;
  let bridgePlan: ProjectDevelopmentEvidenceAdapterBridgePlanResult;
  let bridgeAudit: ProjectDevelopmentEvidenceAdapterBridgeAuditResult;
  let pointerAudit: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult;
  let verifier: ProjectDevelopmentControlledScaffoldMetadataVerifierResult;
  try {
    request = validateProofOwnedEvidencePointerHandoffRequest(requestData);
    handoffResult = validateProofOwnedEvidencePointerHandoffResult(handoffResultData);
    harness = validateReadOnlyWorkspaceInventoryAdapterHarnessResult(harnessResultData);
    harnessAudit = validateReadOnlyWorkspaceInventoryAdapterHarnessAuditResult(harnessAuditData);
    safety = validateReadOnlyWorkspaceInventorySafetyAuditResult(inventorySafetyAuditData);
    bridgePlan = validateProjectDevelopmentEvidenceAdapterBridgePlanResult(bridgePlanData);
    bridgeAudit = validateProjectDevelopmentEvidenceAdapterBridgePlanAuditResult(bridgeAuditData);
    pointerAudit = validateProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult(pointerDescriptorAuditData);
    verifier = validateProjectDevelopmentControlledScaffoldMetadataVerifierResult(metadataVerifierResultData);
  } catch (error) {
    return failedUpstreamAuditFromUnknown(requestData, handoffResultData, [
      "upstream_contract_shape_invalid",
      error instanceof Error ? "shape_error" : "unknown_error"
    ]);
  }

  const readyItems = handoffResult.items.filter((entry) => entry.handoffStatus === "ready_for_proof_owner");
  const projectionIds = new Set(harness.projectionItems.map((entry) => entry.projectionItemId));
  const bridgeItemIds = new Set(bridgePlan.items.map((entry) => entry.bridgeItemId));
  const requestMismatchIds = [
    ...(request.inventoryHarnessResultId !== harness.harnessResultId ? ["inventory_harness_result_id"] : []),
    ...(request.bridgePlanId !== bridgePlan.bridgePlanId ? ["bridge_plan_id"] : []),
    ...(request.metadataVerifierResultId !== verifier.verifierResultId ? ["metadata_verifier_result_id"] : []),
    ...(request.workspaceDryRunResultId !== harness.workspaceDryRunResultId ? ["workspace_dry_run_result_id"] : []),
    ...(handoffResult.handoffRequestId !== request.handoffRequestId ? ["handoff_request_id"] : [])
  ];
  const statusMismatchIds = [
    ...(request.inventoryHarnessStatus !== harness.status ? ["inventory_harness_status"] : []),
    ...(request.inventorySafetyAuditStatus !== safety.status ? ["inventory_safety_audit_status"] : []),
    ...(request.bridgeAuditStatus !== bridgeAudit.status ? ["bridge_audit_status"] : []),
    ...(request.pointerDescriptorAuditStatus !== pointerAudit.status ? ["pointer_descriptor_audit_status"] : []),
    ...(request.metadataVerifierStatus !== verifier.status ? ["metadata_verifier_status"] : []),
    ...(readyItems.length > 0 && harnessAudit.status !== "passed" ? ["harness_audit_ready_status"] : []),
    ...(readyItems.length > 0 && safety.status !== "passed" ? ["safety_audit_ready_status"] : []),
    ...(readyItems.length > 0 && bridgeAudit.status !== "passed" ? ["bridge_audit_ready_status"] : []),
    ...(readyItems.length > 0 && pointerAudit.status !== "passed" ? ["pointer_descriptor_ready_status"] : []),
    ...(readyItems.length > 0 && verifier.status !== "verified" ? ["metadata_verifier_ready_status"] : [])
  ];
  const unlinkedProjectionItemIds = uniqueInOrder([
    ...handoffResult.items.filter((entry) => !projectionIds.has(entry.sourceProjectionItemId)).map((entry) => entry.sourceProjectionItemId),
    ...readyItems.filter((entry) => harnessAudit.missingProjectionItemIds.includes(entry.sourceProjectionItemId)).map((entry) => entry.sourceProjectionItemId)
  ]);
  const unlinkedBridgeItemIds = uniqueInOrder(handoffResult.items.filter((entry) => !bridgeItemIds.has(entry.sourceBridgeItemId)).map((entry) => entry.sourceBridgeItemId));
  const unsafeBoundaryFlagIds = uniqueInOrder([
    ...(handoffResult.canBindToProof !== false ? ["result_can_bind_to_proof"] : []),
    ...(handoffResult.canWriteLedger !== false ? ["result_can_write_ledger"] : []),
    ...(handoffResult.canCloseObligations !== false ? ["result_can_close_obligations"] : []),
    ...handoffResult.items
      .filter((entry) => entry.proofOwnerRequired !== true || entry.ledgerWriteAllowed !== false || entry.obligationClosureAllowed !== false || entry.rawContentAllowed !== false)
      .map((entry) => entry.handoffItemId)
  ]);
  const duplicateReadyEvidenceIds = readyItems.filter((entry) => bridgeAudit.duplicateEvidenceIds.includes(entry.targetEvidenceId)).map((entry) => entry.targetEvidenceId);
  const unsafeMetadataIds = uniqueInOrder([
    ...scanUnsafeClaims(
      [requestData, handoffResultData, harnessResultData, harnessAuditData, inventorySafetyAuditData, bridgePlanData, bridgeAuditData, pointerDescriptorAuditData, metadataVerifierResultData],
      "handoff_upstream"
    ),
    ...(!metadataFlagsUnchanged(requestData) ||
    !metadataFlagsUnchanged(handoffResultData) ||
    !metadataFlagsUnchanged(harnessResultData) ||
    !metadataFlagsUnchanged(harnessAuditData) ||
    !metadataFlagsUnchanged(inventorySafetyAuditData) ||
    !metadataFlagsUnchanged(bridgePlanData) ||
    !metadataFlagsUnchanged(bridgeAuditData) ||
    !metadataFlagsUnchanged(pointerDescriptorAuditData) ||
    !metadataFlagsUnchanged(metadataVerifierResultData)
      ? ["metadata_flags"]
      : []),
    ...duplicateReadyEvidenceIds.map((entry) => `duplicate_${entry}`)
  ]);
  const upstreamFailed = [harness.status, harnessAudit.status, safety.status, bridgeAudit.status, pointerAudit.status, verifier.status].includes("failed") || handoffResult.status === "failed";
  const upstreamBlocked = [harness.status, harnessAudit.status, safety.status, bridgeAudit.status, pointerAudit.status, verifier.status].includes("blocked") || handoffResult.status === "blocked";
  const failed =
    upstreamFailed ||
    requestMismatchIds.length > 0 ||
    statusMismatchIds.length > 0 ||
    unlinkedProjectionItemIds.length > 0 ||
    unlinkedBridgeItemIds.length > 0 ||
    unsafeBoundaryFlagIds.length > 0 ||
    unsafeMetadataIds.length > 0;
  const onlyWaitingItems = handoffResult.items.length > 0 && handoffResult.items.every((entry) => entry.handoffStatus === "waiting_for_adapter");
  const status: ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditStatus = failed
    ? "failed"
    : upstreamBlocked
      ? "blocked"
      : onlyWaitingItems || [harness.status, harnessAudit.status, safety.status, bridgeAudit.status, pointerAudit.status, verifier.status].includes("partial") || handoffResult.status === "partial"
        ? "partial"
        : "passed";

  return validateProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_EVIDENCE_POINTER_HANDOFF_UPSTREAM_CONSISTENCY_AUDIT_VERSION,
    status,
    handoffRequestId: request.handoffRequestId,
    handoffResultId: handoffResult.handoffResultId,
    inventoryHarnessResultId: harness.harnessResultId,
    bridgePlanId: bridgePlan.bridgePlanId,
    checkedHandoffItemIds: handoffResult.items.map((entry) => entry.handoffItemId),
    checkedProjectionItemIds: handoffResult.items.map((entry) => entry.sourceProjectionItemId),
    checkedBridgeItemIds: handoffResult.items.map((entry) => entry.sourceBridgeItemId),
    requestMismatchIds: uniqueInOrder(requestMismatchIds),
    statusMismatchIds: uniqueInOrder(statusMismatchIds),
    unlinkedProjectionItemIds,
    unlinkedBridgeItemIds,
    unsafeBoundaryFlagIds,
    unsafeMetadataIds,
    notes: [status === "passed" ? "upstream_metadata_consistent" : "upstream_metadata_requires_attention"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
