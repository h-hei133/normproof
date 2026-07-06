import { createHash } from "node:crypto";
import { lstat, readFile, realpath } from "node:fs/promises";
import { isAbsolute, normalize, relative, resolve } from "node:path";
import {
  validateReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryItem
} from "../../../contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION = "0.84" as const;
export const SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME =
  "ProjectDevelopmentSelectedEvidenceReaderAdapter" as const;

export type SelectedEvidenceKind =
  | "source_file"
  | "config_file"
  | "verification_status_file"
  | "changed_files_manifest"
  | "command_status_pointer"
  | "continuous_integration_status_pointer"
  | "artifact_pointer"
  | "unknown";

export type SelectedEvidenceAuthority = "A0" | "A1" | "A2" | "A3" | "A4";
export type SelectedEvidenceReadStatus = "accepted" | "denied" | "missing" | "oversized" | "hash_mismatch" | "unsupported_kind" | "failed";
export type SelectedEvidenceDeniedReason =
  | "none"
  | "inventory_item_not_found"
  | "inventory_item_not_accepted"
  | "path_mismatch"
  | "path_escape"
  | "denied_pattern"
  | "evidence_kind_denied"
  | "evidence_kind_unknown"
  | "directory_read_not_allowed"
  | "bulk_read_not_allowed"
  | "file_too_large"
  | "total_bytes_exceeded"
  | "unsupported_kind"
  | "hash_mismatch"
  | "read_error";

export type SelectedEvidenceContentHashStrategy = "none" | "sha256";
export type SelectedEvidenceItemKind = "file" | "directory" | "symlink" | "unknown";
export type SelectedEvidenceReaderStatus = "passed" | "partial" | "blocked" | "failed";

export type SelectedEvidenceReaderAdapterPolicy = {
  policyId: string;
  allowedEvidenceKinds: SelectedEvidenceKind[];
  deniedEvidenceKinds: SelectedEvidenceKind[];
  allowedPathPatterns: string[];
  deniedPathPatterns: string[];
  maxSelectedEvidenceItems: number;
  maxReadBytesPerItem: number;
  maxTotalReadBytes: number;
  requireInventoryAcceptedItem: true;
  requirePathContainment: true;
  directoryReadAllowed: false;
  bulkReadAllowed: false;
  rawContentReturnAllowed: false;
  proofOwnerRequired: true;
  ledgerWriteAllowed: false;
  obligationClosureAllowed: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type SelectedEvidenceReaderRequest = {
  selectedEvidenceRequestId: string;
  sourceInventoryItemId: string;
  targetEvidenceId: string;
  requestedPath: string;
  evidenceKind: SelectedEvidenceKind;
  expectedAuthority: SelectedEvidenceAuthority;
  maxReadBytes: number;
  expectedHashValue: string;
  createdAt: string;
  rawContentReturnAllowed: false;
  proofOwnerRequired: true;
  ledgerWriteAllowed: false;
  obligationClosureAllowed: false;
  rawContentAllowed: false;
};

export type SelectedEvidenceReaderItem = {
  itemId: string;
  selectedEvidenceRequestId: string;
  sourceInventoryItemId: string;
  targetEvidenceId: string;
  requestedPath: string;
  normalizedPath: string;
  evidenceKind: SelectedEvidenceKind;
  expectedAuthority: SelectedEvidenceAuthority;
  exists: boolean;
  itemKind: SelectedEvidenceItemKind;
  declaredSizeBytes: number;
  readStatus: SelectedEvidenceReadStatus;
  deniedReason: SelectedEvidenceDeniedReason;
  contentHashStrategy: SelectedEvidenceContentHashStrategy;
  contentHashValue: string;
  metadataByteEstimate: number;
  rawContentReturned: false;
  rawContentAllowed: false;
};

export type SelectedEvidenceReaderResult = {
  contract: typeof SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION;
  resultId: string;
  adapterRunId: string;
  policyId: string;
  inventoryResultId: string;
  status: SelectedEvidenceReaderStatus;
  items: SelectedEvidenceReaderItem[];
  acceptedItemIds: string[];
  deniedItemIds: string[];
  missingItemIds: string[];
  oversizedItemIds: string[];
  hashMismatchItemIds: string[];
  unsupportedKindItemIds: string[];
  metadataByteEstimate: number;
  totalReadBytes: number;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type SelectedEvidenceReaderAdapterInput = {
  adapterRunId: string;
  workspaceBasePath: string;
  inventoryResult: ReadOnlyWorkspaceInventoryAdapterResult;
  selectedEvidenceRequests: SelectedEvidenceReaderRequest[];
  policy: SelectedEvidenceReaderAdapterPolicy;
  createdAt: string;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const HEX_TEXT = /^[a-f0-9]*$/;
const VALID_EVIDENCE_KINDS: ReadonlySet<string> = new Set([
  "source_file",
  "config_file",
  "verification_status_file",
  "changed_files_manifest",
  "command_status_pointer",
  "continuous_integration_status_pointer",
  "artifact_pointer",
  "unknown"
]);
const VALID_AUTHORITIES: ReadonlySet<string> = new Set(["A0", "A1", "A2", "A3", "A4"]);
const POLICY_KEYS = new Set([
  "policyId",
  "allowedEvidenceKinds",
  "deniedEvidenceKinds",
  "allowedPathPatterns",
  "deniedPathPatterns",
  "maxSelectedEvidenceItems",
  "maxReadBytesPerItem",
  "maxTotalReadBytes",
  "requireInventoryAcceptedItem",
  "requirePathContainment",
  "directoryReadAllowed",
  "bulkReadAllowed",
  "rawContentReturnAllowed",
  "proofOwnerRequired",
  "ledgerWriteAllowed",
  "obligationClosureAllowed",
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const REQUEST_KEYS = new Set([
  "selectedEvidenceRequestId",
  "sourceInventoryItemId",
  "targetEvidenceId",
  "requestedPath",
  "evidenceKind",
  "expectedAuthority",
  "maxReadBytes",
  "expectedHashValue",
  "createdAt",
  "rawContentReturnAllowed",
  "proofOwnerRequired",
  "ledgerWriteAllowed",
  "obligationClosureAllowed",
  "rawContentAllowed"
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
  "body",
  "snippet",
  "snippets"
]);

function textFromCodes(...codes: number[]): string {
  return String.fromCodePoint(...codes);
}

const FORBIDDEN_SENTINELS: readonly string[] = [
  textFromCodes(82, 65, 87, 95, 70, 73, 76, 69, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(68, 73, 70, 70, 95, 67, 79, 78, 84, 69, 78, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(72, 79, 83, 84, 95, 70, 73, 78, 65, 76, 95, 65, 78, 83, 87, 69, 82, 95, 83, 69, 78, 84, 73, 78, 69, 76)
];

function requireObj(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${name} must be an object`);
  return value as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, allowed: ReadonlySet<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name} unknown field: ${key}`);
  }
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

function assertCompactEnvelope(value: unknown, name: string): void {
  rejectRawContentCarrierFields(value, name);
  const json = JSON.stringify(value);
  if (json.length > 100_000) throw new Error(`${name} must be compact`);
  for (const sentinel of FORBIDDEN_SENTINELS) {
    if (json.includes(sentinel)) throw new Error(`${name} must not contain raw content sentinel`);
  }
}

function requireCompactId(value: unknown, name: string): string {
  if (typeof value !== "string" || !COMPACT_IDENTIFIER.test(value)) throw new Error(`${name} must be a compact identifier`);
  return value;
}

function requireNonEmptyString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0) throw new Error(`${name} must be a non-empty string`);
  return value;
}

function requireTrue(value: unknown, name: string): true {
  if (value !== true) throw new Error(`${name} must be true`);
  return true;
}

function requireFalse(value: unknown, name: string): false {
  if (value !== false) throw new Error(`${name} must be false`);
  return false;
}

function requirePositiveInteger(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) throw new Error(`${name} must be an integer greater than zero`);
  return value;
}

function requireIsoTimestamp(value: unknown, name: string): string {
  if (typeof value !== "string" || !ISO_TIMESTAMP_WITH_TZ.test(value)) throw new Error(`${name} must be an ISO timestamp with timezone marker`);
  return value;
}

function requireEnum<T extends string>(value: unknown, allowed: ReadonlySet<string>, name: string): T {
  const text = requireNonEmptyString(value, name);
  if (!allowed.has(text)) throw new Error(`${name} must be one of ${[...allowed].join(", ")}`);
  return text as T;
}

function rejectDuplicateIds(values: readonly string[], name: string): void {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) throw new Error(`${name} must not contain duplicate values`);
    seen.add(value);
  }
}

function requireKindArray(value: unknown, name: string, requireNonEmpty: boolean): SelectedEvidenceKind[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  if (requireNonEmpty && value.length === 0) throw new Error(`${name} must be non-empty`);
  const kinds = value.map((item, index) => requireEnum<SelectedEvidenceKind>(item, VALID_EVIDENCE_KINDS, `${name}[${index}]`));
  rejectDuplicateIds(kinds, name);
  return kinds;
}

function requireCompactTextArray(value: unknown, name: string, requireNonEmpty: boolean): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  if (requireNonEmpty && value.length === 0) throw new Error(`${name} must be non-empty`);
  const items = value.map((item, index) => {
    const text = requireNonEmptyString(item, `${name}[${index}]`);
    if (text.length > 1_000) throw new Error(`${name}[${index}] must be compact`);
    return text;
  });
  rejectDuplicateIds(items, name);
  return items;
}

function hasParentTraversal(path: string): boolean {
  return path.replace(/\\/g, "/").split("/").includes("..");
}

function hasAbsolutePathMarker(path: string): boolean {
  return path.startsWith("/") || path.startsWith("\\") || /^[A-Za-z]:[\\/]/.test(path);
}

function requireRelativePath(value: unknown, name: string): string {
  const path = requireNonEmptyString(value, name);
  if (path.length > 1_000) throw new Error(`${name} must be compact`);
  if (hasAbsolutePathMarker(path)) throw new Error(`${name} must not be an absolute path`);
  if (hasParentTraversal(path)) throw new Error(`${name} must not contain parent traversal`);
  return path;
}

function requireExpectedHashValue(value: unknown, name: string): string {
  if (typeof value !== "string") throw new Error(`${name} must be string`);
  if (value.length > 128) throw new Error(`${name} must be compact`);
  if (!HEX_TEXT.test(value)) throw new Error(`${name} must be lower-case hex when present`);
  return value;
}

function validatePolicy(data: unknown): SelectedEvidenceReaderAdapterPolicy {
  const obj = requireObj(data, "SelectedEvidenceReaderAdapterPolicy");
  assertCompactEnvelope(obj, "SelectedEvidenceReaderAdapterPolicy");
  rejectUnknown(obj, POLICY_KEYS, "SelectedEvidenceReaderAdapterPolicy");
  const policy: SelectedEvidenceReaderAdapterPolicy = {
    policyId: requireCompactId(obj.policyId, "SelectedEvidenceReaderAdapterPolicy.policyId"),
    allowedEvidenceKinds: requireKindArray(obj.allowedEvidenceKinds, "SelectedEvidenceReaderAdapterPolicy.allowedEvidenceKinds", true),
    deniedEvidenceKinds: requireKindArray(obj.deniedEvidenceKinds, "SelectedEvidenceReaderAdapterPolicy.deniedEvidenceKinds", false),
    allowedPathPatterns: requireCompactTextArray(obj.allowedPathPatterns, "SelectedEvidenceReaderAdapterPolicy.allowedPathPatterns", true),
    deniedPathPatterns: requireCompactTextArray(obj.deniedPathPatterns, "SelectedEvidenceReaderAdapterPolicy.deniedPathPatterns", false),
    maxSelectedEvidenceItems: requirePositiveInteger(obj.maxSelectedEvidenceItems, "SelectedEvidenceReaderAdapterPolicy.maxSelectedEvidenceItems"),
    maxReadBytesPerItem: requirePositiveInteger(obj.maxReadBytesPerItem, "SelectedEvidenceReaderAdapterPolicy.maxReadBytesPerItem"),
    maxTotalReadBytes: requirePositiveInteger(obj.maxTotalReadBytes, "SelectedEvidenceReaderAdapterPolicy.maxTotalReadBytes"),
    requireInventoryAcceptedItem: requireTrue(obj.requireInventoryAcceptedItem, "SelectedEvidenceReaderAdapterPolicy.requireInventoryAcceptedItem"),
    requirePathContainment: requireTrue(obj.requirePathContainment, "SelectedEvidenceReaderAdapterPolicy.requirePathContainment"),
    directoryReadAllowed: requireFalse(obj.directoryReadAllowed, "SelectedEvidenceReaderAdapterPolicy.directoryReadAllowed"),
    bulkReadAllowed: requireFalse(obj.bulkReadAllowed, "SelectedEvidenceReaderAdapterPolicy.bulkReadAllowed"),
    rawContentReturnAllowed: requireFalse(obj.rawContentReturnAllowed, "SelectedEvidenceReaderAdapterPolicy.rawContentReturnAllowed"),
    proofOwnerRequired: requireTrue(obj.proofOwnerRequired, "SelectedEvidenceReaderAdapterPolicy.proofOwnerRequired"),
    ledgerWriteAllowed: requireFalse(obj.ledgerWriteAllowed, "SelectedEvidenceReaderAdapterPolicy.ledgerWriteAllowed"),
    obligationClosureAllowed: requireFalse(obj.obligationClosureAllowed, "SelectedEvidenceReaderAdapterPolicy.obligationClosureAllowed"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "SelectedEvidenceReaderAdapterPolicy.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "SelectedEvidenceReaderAdapterPolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "SelectedEvidenceReaderAdapterPolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "SelectedEvidenceReaderAdapterPolicy.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(policy, "SelectedEvidenceReaderAdapterPolicy");
  return policy;
}

function validateRequest(data: unknown, index: number): SelectedEvidenceReaderRequest {
  const obj = requireObj(data, `SelectedEvidenceReaderRequest[${index}]`);
  assertCompactEnvelope(obj, `SelectedEvidenceReaderRequest[${index}]`);
  rejectUnknown(obj, REQUEST_KEYS, `SelectedEvidenceReaderRequest[${index}]`);
  const request: SelectedEvidenceReaderRequest = {
    selectedEvidenceRequestId: requireCompactId(obj.selectedEvidenceRequestId, `SelectedEvidenceReaderRequest[${index}].selectedEvidenceRequestId`),
    sourceInventoryItemId: requireCompactId(obj.sourceInventoryItemId, `SelectedEvidenceReaderRequest[${index}].sourceInventoryItemId`),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, `SelectedEvidenceReaderRequest[${index}].targetEvidenceId`),
    requestedPath: requireRelativePath(obj.requestedPath, `SelectedEvidenceReaderRequest[${index}].requestedPath`),
    evidenceKind: requireEnum<SelectedEvidenceKind>(obj.evidenceKind, VALID_EVIDENCE_KINDS, `SelectedEvidenceReaderRequest[${index}].evidenceKind`),
    expectedAuthority: requireEnum<SelectedEvidenceAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, `SelectedEvidenceReaderRequest[${index}].expectedAuthority`),
    maxReadBytes: requirePositiveInteger(obj.maxReadBytes, `SelectedEvidenceReaderRequest[${index}].maxReadBytes`),
    expectedHashValue: requireExpectedHashValue(obj.expectedHashValue, `SelectedEvidenceReaderRequest[${index}].expectedHashValue`),
    createdAt: requireIsoTimestamp(obj.createdAt, `SelectedEvidenceReaderRequest[${index}].createdAt`),
    rawContentReturnAllowed: requireFalse(obj.rawContentReturnAllowed, `SelectedEvidenceReaderRequest[${index}].rawContentReturnAllowed`),
    proofOwnerRequired: requireTrue(obj.proofOwnerRequired, `SelectedEvidenceReaderRequest[${index}].proofOwnerRequired`),
    ledgerWriteAllowed: requireFalse(obj.ledgerWriteAllowed, `SelectedEvidenceReaderRequest[${index}].ledgerWriteAllowed`),
    obligationClosureAllowed: requireFalse(obj.obligationClosureAllowed, `SelectedEvidenceReaderRequest[${index}].obligationClosureAllowed`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `SelectedEvidenceReaderRequest[${index}].rawContentAllowed`)
  };
  assertCompactEnvelope(request, `SelectedEvidenceReaderRequest[${index}]`);
  return request;
}

function validateRequests(data: unknown): SelectedEvidenceReaderRequest[] {
  if (!Array.isArray(data)) throw new Error("selectedEvidenceRequests must be array");
  const requests = data.map((item, index) => validateRequest(item, index));
  rejectDuplicateIds(requests.map((request) => request.selectedEvidenceRequestId), "selectedEvidenceRequests.selectedEvidenceRequestId");
  return requests;
}

function requireWorkspaceBasePath(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) throw new Error("workspaceBasePath must be a non-empty string");
  return value;
}

function normalizeRequestedPath(path: string): string {
  const normalizedPath = normalize(path).replace(/\\/g, "/");
  return normalizedPath === "." ? "." : normalizedPath.replace(/^\.\//, "");
}

function isContainedPath(basePath: string, candidatePath: string): boolean {
  const offset = relative(basePath, candidatePath);
  return offset === "" || (!offset.startsWith("..") && !isAbsolute(offset));
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function patternMatches(pattern: string, path: string): boolean {
  const placeholder = "\u0000";
  const normalizedPattern = pattern.replace(/\\/g, "/");
  const normalizedPath = path.replace(/\\/g, "/");
  const regexText = escapeRegex(normalizedPattern.replaceAll("**", placeholder))
    .replaceAll("\\*\\*", placeholder)
    .replaceAll("\\*", "[^/]*")
    .replaceAll(placeholder, ".*");
  return new RegExp(`^${regexText}$`).test(normalizedPath);
}

function pathAllowedByPolicy(path: string, policy: SelectedEvidenceReaderAdapterPolicy): boolean {
  const allowed = policy.allowedPathPatterns.some((pattern) => patternMatches(pattern, path));
  const denied = policy.deniedPathPatterns.some((pattern) => patternMatches(pattern, path));
  return allowed && !denied;
}

function evidenceKindAllowed(request: SelectedEvidenceReaderRequest, policy: SelectedEvidenceReaderAdapterPolicy): boolean {
  return policy.allowedEvidenceKinds.includes(request.evidenceKind) && !policy.deniedEvidenceKinds.includes(request.evidenceKind);
}

function itemIdForRequest(request: SelectedEvidenceReaderRequest): string {
  return `item_${request.selectedEvidenceRequestId}`;
}

function itemKindFromInventory(item: ReadOnlyWorkspaceInventoryItem | undefined): SelectedEvidenceItemKind {
  if (!item) return "unknown";
  if (item.itemKind === "file" || item.itemKind === "directory" || item.itemKind === "symlink") return item.itemKind;
  return "unknown";
}

function metadataEstimate(value: unknown): number {
  return JSON.stringify(value).length;
}

function makeItem(
  request: SelectedEvidenceReaderRequest,
  normalizedPath: string,
  exists: boolean,
  itemKind: SelectedEvidenceItemKind,
  declaredSizeBytes: number,
  readStatus: SelectedEvidenceReadStatus,
  deniedReason: SelectedEvidenceDeniedReason,
  contentHashStrategy: SelectedEvidenceContentHashStrategy = "none",
  contentHashValue = ""
): SelectedEvidenceReaderItem {
  const item = {
    itemId: itemIdForRequest(request),
    selectedEvidenceRequestId: request.selectedEvidenceRequestId,
    sourceInventoryItemId: request.sourceInventoryItemId,
    targetEvidenceId: request.targetEvidenceId,
    requestedPath: request.requestedPath,
    normalizedPath,
    evidenceKind: request.evidenceKind,
    expectedAuthority: request.expectedAuthority,
    exists,
    itemKind,
    declaredSizeBytes,
    readStatus,
    deniedReason,
    contentHashStrategy,
    contentHashValue,
    metadataByteEstimate: 0,
    rawContentReturned: false,
    rawContentAllowed: false
  } satisfies SelectedEvidenceReaderItem;
  return { ...item, metadataByteEstimate: metadataEstimate(item) };
}

function isNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === "ENOENT";
}

function contentHash(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function requestMatchesInventory(request: SelectedEvidenceReaderRequest, inventoryItem: ReadOnlyWorkspaceInventoryItem): boolean {
  return request.requestedPath === inventoryItem.requestedPath || request.requestedPath === inventoryItem.normalizedPath;
}

async function buildReadableItem(
  request: SelectedEvidenceReaderRequest,
  inventoryItem: ReadOnlyWorkspaceInventoryItem,
  normalizedPath: string,
  absolutePath: string,
  policy: SelectedEvidenceReaderAdapterPolicy,
  totalReadBytes: number
): Promise<{ item: SelectedEvidenceReaderItem; readBytes: number; totalLimitExceeded: boolean }> {
  let stats;
  try {
    stats = await lstat(absolutePath);
  } catch (error) {
    if (isNotFound(error)) {
      return { item: makeItem(request, normalizedPath, false, "unknown", 0, "missing", "none"), readBytes: 0, totalLimitExceeded: false };
    }
    return { item: makeItem(request, normalizedPath, false, "unknown", 0, "failed", "read_error"), readBytes: 0, totalLimitExceeded: false };
  }

  if (stats.isSymbolicLink()) {
    return { item: makeItem(request, normalizedPath, true, "symlink", stats.size, "unsupported_kind", "unsupported_kind"), readBytes: 0, totalLimitExceeded: false };
  }
  if (stats.isDirectory()) {
    return { item: makeItem(request, normalizedPath, true, "directory", stats.size, "denied", "directory_read_not_allowed"), readBytes: 0, totalLimitExceeded: false };
  }
  if (!stats.isFile()) {
    return { item: makeItem(request, normalizedPath, true, "unknown", stats.size, "unsupported_kind", "unsupported_kind"), readBytes: 0, totalLimitExceeded: false };
  }

  const maxItemBytes = Math.min(policy.maxReadBytesPerItem, request.maxReadBytes);
  if (stats.size > maxItemBytes || inventoryItem.declaredSizeBytes > maxItemBytes) {
    return { item: makeItem(request, normalizedPath, true, "file", stats.size, "oversized", "file_too_large"), readBytes: 0, totalLimitExceeded: false };
  }
  if (totalReadBytes + stats.size > policy.maxTotalReadBytes) {
    return { item: makeItem(request, normalizedPath, true, "file", stats.size, "denied", "total_bytes_exceeded"), readBytes: 0, totalLimitExceeded: true };
  }

  let bytes: Buffer;
  try {
    bytes = await readFile(absolutePath);
  } catch {
    return { item: makeItem(request, normalizedPath, true, "file", stats.size, "failed", "read_error"), readBytes: 0, totalLimitExceeded: false };
  }
  if (bytes.length > maxItemBytes) {
    return { item: makeItem(request, normalizedPath, true, "file", bytes.length, "oversized", "file_too_large"), readBytes: 0, totalLimitExceeded: false };
  }
  const digest = contentHash(bytes);
  if (request.expectedHashValue.length > 0 && request.expectedHashValue !== digest) {
    return { item: makeItem(request, normalizedPath, true, "file", bytes.length, "hash_mismatch", "hash_mismatch"), readBytes: bytes.length, totalLimitExceeded: false };
  }
  return {
    item: makeItem(request, normalizedPath, true, "file", bytes.length, "accepted", "none", "sha256", digest),
    readBytes: bytes.length,
    totalLimitExceeded: false
  };
}

function resultStatus(
  items: readonly SelectedEvidenceReaderItem[],
  limitFailed: boolean
): SelectedEvidenceReaderStatus {
  if (limitFailed || items.some((item) => item.readStatus === "failed" || item.deniedReason === "total_bytes_exceeded")) return "failed";
  if (items.some((item) => item.readStatus === "denied" || item.readStatus === "unsupported_kind")) return "blocked";
  if (items.some((item) => item.readStatus === "missing" || item.readStatus === "oversized" || item.readStatus === "hash_mismatch")) return "partial";
  return "passed";
}

export async function observeSelectedEvidenceReads(input: SelectedEvidenceReaderAdapterInput): Promise<SelectedEvidenceReaderResult> {
  const adapterRunId = requireCompactId(input.adapterRunId, "adapterRunId");
  requireWorkspaceBasePath(input.workspaceBasePath);
  requireIsoTimestamp(input.createdAt, "createdAt");
  const inventoryResult = validateReadOnlyWorkspaceInventoryAdapterResult(input.inventoryResult);
  const policy = validatePolicy(input.policy);
  const selectedEvidenceRequests = validateRequests(input.selectedEvidenceRequests);
  const inventoryItemsById = new Map(inventoryResult.items.map((item) => [item.itemId, item]));
  const workspaceBasePath = await realpath(resolve(input.workspaceBasePath));
  const items: SelectedEvidenceReaderItem[] = [];
  let totalReadBytes = 0;
  let limitFailed = false;

  for (let index = 0; index < selectedEvidenceRequests.length; index += 1) {
    const request = selectedEvidenceRequests[index]!;
    const normalizedPath = normalizeRequestedPath(request.requestedPath);
    const inventoryItem = inventoryItemsById.get(request.sourceInventoryItemId);

    if (index >= policy.maxSelectedEvidenceItems) {
      limitFailed = true;
      items.push(makeItem(request, normalizedPath, false, "unknown", 0, "denied", "bulk_read_not_allowed"));
      continue;
    }
    if (!inventoryItem) {
      items.push(makeItem(request, normalizedPath, false, "unknown", 0, "denied", "inventory_item_not_found"));
      continue;
    }
    if (!requestMatchesInventory(request, inventoryItem)) {
      items.push(makeItem(request, normalizedPath, inventoryItem.exists, itemKindFromInventory(inventoryItem), inventoryItem.declaredSizeBytes, "denied", "path_mismatch"));
      continue;
    }

    const absolutePath = resolve(workspaceBasePath, normalizedPath);
    if (!isContainedPath(workspaceBasePath, absolutePath)) {
      items.push(makeItem(request, normalizedPath, false, "unknown", 0, "denied", "path_escape"));
      continue;
    }
    if (!pathAllowedByPolicy(normalizedPath, policy)) {
      items.push(makeItem(request, normalizedPath, false, "unknown", 0, "denied", "denied_pattern"));
      continue;
    }
    if (request.evidenceKind === "unknown") {
      items.push(makeItem(request, normalizedPath, inventoryItem.exists, itemKindFromInventory(inventoryItem), inventoryItem.declaredSizeBytes, "unsupported_kind", "evidence_kind_unknown"));
      continue;
    }
    if (!evidenceKindAllowed(request, policy)) {
      items.push(makeItem(request, normalizedPath, inventoryItem.exists, itemKindFromInventory(inventoryItem), inventoryItem.declaredSizeBytes, "denied", "evidence_kind_denied"));
      continue;
    }
    if (inventoryItem.status === "missing") {
      items.push(makeItem(request, normalizedPath, false, "unknown", 0, "missing", "none"));
      continue;
    }
    if (inventoryItem.status !== "accepted") {
      items.push(makeItem(request, normalizedPath, inventoryItem.exists, itemKindFromInventory(inventoryItem), inventoryItem.declaredSizeBytes, "denied", "inventory_item_not_accepted"));
      continue;
    }
    if (inventoryItem.itemKind === "directory") {
      items.push(makeItem(request, normalizedPath, true, "directory", inventoryItem.declaredSizeBytes, "denied", "directory_read_not_allowed"));
      continue;
    }
    if (inventoryItem.itemKind !== "file") {
      items.push(makeItem(request, normalizedPath, inventoryItem.exists, itemKindFromInventory(inventoryItem), inventoryItem.declaredSizeBytes, "unsupported_kind", "unsupported_kind"));
      continue;
    }

    const built = await buildReadableItem(request, inventoryItem, normalizedPath, absolutePath, policy, totalReadBytes);
    items.push(built.item);
    totalReadBytes += built.readBytes;
    if (built.totalLimitExceeded) limitFailed = true;
  }

  const sortedItems = [...items].sort((left, right) => left.selectedEvidenceRequestId.localeCompare(right.selectedEvidenceRequestId));
  const result = {
    contract: SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
    resultId: `${adapterRunId}_result`,
    adapterRunId,
    policyId: policy.policyId,
    inventoryResultId: inventoryResult.resultId,
    status: resultStatus(sortedItems, limitFailed),
    items: sortedItems,
    acceptedItemIds: sortedItems.filter((item) => item.readStatus === "accepted").map((item) => item.itemId),
    deniedItemIds: sortedItems.filter((item) => item.readStatus === "denied").map((item) => item.itemId),
    missingItemIds: sortedItems.filter((item) => item.readStatus === "missing").map((item) => item.itemId),
    oversizedItemIds: sortedItems.filter((item) => item.readStatus === "oversized").map((item) => item.itemId),
    hashMismatchItemIds: sortedItems.filter((item) => item.readStatus === "hash_mismatch").map((item) => item.itemId),
    unsupportedKindItemIds: sortedItems.filter((item) => item.readStatus === "unsupported_kind").map((item) => item.itemId),
    metadataByteEstimate: metadataEstimate(sortedItems),
    totalReadBytes,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  } satisfies SelectedEvidenceReaderResult;
  assertCompactEnvelope(result, "SelectedEvidenceReaderResult");
  return result;
}
