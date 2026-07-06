export const PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION = "0.77" as const;
export const READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME =
  "ProjectDevelopmentReadOnlyWorkspaceInventoryAdapterContract" as const;

export type ReadOnlyWorkspaceInventoryItemKind = "file" | "directory" | "symlink" | "unknown";
export type ReadOnlyWorkspaceInventoryItemStatus = "accepted" | "denied" | "missing" | "oversized" | "unknown";
export type ReadOnlyWorkspaceInventoryHashStrategy = "none" | "declared_sha256" | "declared_git_blob" | "declared_external";
export type ReadOnlyWorkspaceInventoryDeniedReason =
  | "none"
  | "denied_pattern"
  | "path_escape"
  | "absolute_path"
  | "symlink_not_allowed"
  | "over_item_limit"
  | "over_metadata_limit"
  | "unsupported_kind"
  | "missing_policy"
  | "missing_request"
  | "unknown";
export type ReadOnlyWorkspaceInventoryAdapterStatus = "passed" | "partial" | "blocked" | "failed";
export type ReadOnlyWorkspaceInventorySafetyAuditStatus = "passed" | "partial" | "blocked" | "failed";

export type ReadOnlyWorkspaceInventoryAdapterPolicy = {
  contract: typeof READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION;
  policyId: string;
  workspaceRootId: string;
  allowedPathPatterns: string[];
  deniedPathPatterns: string[];
  maxInventoryItems: number;
  maxMetadataBytes: number;
  pathContainmentRequired: true;
  followSymlinksAllowed: false;
  fileBodyReadingAllowed: false;
  proofArtifactWritingAllowed: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ReadOnlyWorkspaceInventoryAdapterRequest = {
  contract: typeof READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION;
  requestId: string;
  runId: string;
  sessionId: string;
  loopId: string;
  policyId: string;
  workspaceObservationRequestId: string;
  requestedPaths: string[];
  createdAt: string;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ReadOnlyWorkspaceInventoryItem = {
  itemId: string;
  requestedPath: string;
  normalizedPath: string;
  itemKind: ReadOnlyWorkspaceInventoryItemKind;
  exists: boolean;
  declaredSizeBytes: number;
  hashStrategy: ReadOnlyWorkspaceInventoryHashStrategy;
  hashValue: string;
  status: ReadOnlyWorkspaceInventoryItemStatus;
  deniedReason: ReadOnlyWorkspaceInventoryDeniedReason;
  rawContentAllowed: false;
};

export type ReadOnlyWorkspaceInventoryAdapterResult = {
  contract: typeof READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION;
  resultId: string;
  requestId: string;
  policyId: string;
  status: ReadOnlyWorkspaceInventoryAdapterStatus;
  items: ReadOnlyWorkspaceInventoryItem[];
  acceptedItemIds: string[];
  deniedItemIds: string[];
  missingItemIds: string[];
  oversizedItemIds: string[];
  unknownItemIds: string[];
  metadataByteEstimate: number;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ReadOnlyWorkspaceInventorySafetyAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION;
  status: ReadOnlyWorkspaceInventorySafetyAuditStatus;
  resultId: string;
  requestId: string;
  policyId: string;
  checkedItemIds: string[];
  acceptedItemIds: string[];
  deniedItemIds: string[];
  missingItemIds: string[];
  oversizedItemIds: string[];
  unknownItemIds: string[];
  policyViolationItemIds: string[];
  pathEscapeItemIds: string[];
  absolutePathItemIds: string[];
  symlinkItemIds: string[];
  overLimitItemIds: string[];
  notes: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

type SoftItem = {
  itemId: string;
  requestedPath: string;
  normalizedPath: string;
  itemKind: string;
  exists: boolean;
  status: string;
  deniedReason: string;
  shapeErrors: string[];
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "workspaceRootId",
  "allowedPathPatterns",
  "deniedPathPatterns",
  "maxInventoryItems",
  "maxMetadataBytes",
  "pathContainmentRequired",
  "followSymlinksAllowed",
  "fileBodyReadingAllowed",
  "proofArtifactWritingAllowed",
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const REQUEST_KEYS = new Set([
  "contract",
  "version",
  "requestId",
  "runId",
  "sessionId",
  "loopId",
  "policyId",
  "workspaceObservationRequestId",
  "requestedPaths",
  "createdAt",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const ITEM_KEYS = new Set([
  "itemId",
  "requestedPath",
  "normalizedPath",
  "itemKind",
  "exists",
  "declaredSizeBytes",
  "hashStrategy",
  "hashValue",
  "status",
  "deniedReason",
  "rawContentAllowed"
]);

const RESULT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "requestId",
  "policyId",
  "status",
  "items",
  "acceptedItemIds",
  "deniedItemIds",
  "missingItemIds",
  "oversizedItemIds",
  "unknownItemIds",
  "metadataByteEstimate",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "resultId",
  "requestId",
  "policyId",
  "checkedItemIds",
  "acceptedItemIds",
  "deniedItemIds",
  "missingItemIds",
  "oversizedItemIds",
  "unknownItemIds",
  "policyViolationItemIds",
  "pathEscapeItemIds",
  "absolutePathItemIds",
  "symlinkItemIds",
  "overLimitItemIds",
  "notes",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const VALID_ITEM_KINDS: ReadonlySet<string> = new Set(["file", "directory", "symlink", "unknown"]);
const VALID_HASH_STRATEGIES: ReadonlySet<string> = new Set(["none", "declared_sha256", "declared_git_blob", "declared_external"]);
const VALID_ITEM_STATUSES: ReadonlySet<string> = new Set(["accepted", "denied", "missing", "oversized", "unknown"]);
const VALID_DENIED_REASONS: ReadonlySet<string> = new Set([
  "none",
  "denied_pattern",
  "path_escape",
  "absolute_path",
  "symlink_not_allowed",
  "over_item_limit",
  "over_metadata_limit",
  "unsupported_kind",
  "missing_policy",
  "missing_request",
  "unknown"
]);
const VALID_RESULT_STATUSES: ReadonlySet<string> = new Set(["passed", "partial", "blocked", "failed"]);
const VALID_AUDIT_STATUSES: ReadonlySet<string> = new Set(["passed", "partial", "blocked", "failed"]);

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

function requireCompactText(value: unknown, name: string, maxLength = 2_000): string {
  const text = requireNonEmptyStr(value, name);
  if (text.length > maxLength) throw new Error(`${name} must be compact`);
  const forbidden = messageClaimsForbiddenState(text);
  if (forbidden) throw new Error(`${name} must not claim ${forbidden}`);
  return text;
}

function requireOptionalCompactText(value: unknown, name: string, maxLength = 2_000): string {
  const text = requireStr(value, name);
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

function requireBool(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${name} must be boolean`);
  return value;
}

function requirePositiveInteger(value: unknown, name: string): number {
  if (!Number.isInteger(value) || typeof value !== "number" || value < 1) throw new Error(`${name} must be an integer greater than zero`);
  return value;
}

function requireNonNegativeInteger(value: unknown, name: string): number {
  if (!Number.isInteger(value) || typeof value !== "number" || value < 0) throw new Error(`${name} must be a non-negative integer`);
  return value;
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

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION {
  const version = requireNonEmptyStr(value, name);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION;
}

function requireContract(value: unknown, name: string): typeof READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME {
  const contract = requireNonEmptyStr(value, name);
  if (contract !== READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME) {
    throw new Error(`${name} must be ${READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME}`);
  }
  return READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME;
}

function rejectDuplicateIds(ids: string[], name: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${name} duplicate id: ${id}`);
    seen.add(id);
  }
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

function requireRelativePathArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  const paths = value.map((item, index) => requireRelativePath(item, `${name}[${index}]`));
  rejectDuplicateIds(paths, name);
  return paths;
}

function requirePatternArray(value: unknown, name: string, requireNonEmpty: boolean): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  if (requireNonEmpty && value.length === 0) throw new Error(`${name} must be non-empty`);
  const patterns = value.map((item, index) => requireCompactText(item, `${name}[${index}]`, 1_000));
  rejectDuplicateIds(patterns, name);
  return patterns;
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

function pathAllowedByPolicy(path: string, policy: ReadOnlyWorkspaceInventoryAdapterPolicy): boolean {
  const allowed = policy.allowedPathPatterns.some((pattern) => patternMatches(pattern, path));
  const denied = policy.deniedPathPatterns.some((pattern) => patternMatches(pattern, path));
  return allowed && !denied;
}

function pathDeniedByPolicy(path: string, policy: ReadOnlyWorkspaceInventoryAdapterPolicy): boolean {
  return policy.deniedPathPatterns.some((pattern) => patternMatches(pattern, path));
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

function scanUnsafeClaims(value: unknown, name: string): string[] {
  if (typeof value === "string") {
    return messageClaimsForbiddenState(value) ? [name] : [];
  }
  if (Array.isArray(value)) return value.flatMap((item, index) => scanUnsafeClaims(item, `${name}[${index}]`));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, nested]) => scanUnsafeClaims(nested, `${name}.${key}`));
}

function safeCompactId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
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

function bucketMatches(bucket: string[], expected: string[]): boolean {
  if (bucket.length !== expected.length) return false;
  const bucketSet = new Set(bucket);
  return expected.every((id) => bucketSet.has(id));
}

function metadataFlagsUnchanged(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return true;
  const obj = value as Record<string, unknown>;
  if ("currentBehaviorUnchanged" in obj && obj.currentBehaviorUnchanged !== true) return false;
  if ("proofSurfaceBehaviorUnchanged" in obj && obj.proofSurfaceBehaviorUnchanged !== true) return false;
  if ("noRuntimeProofBehavior" in obj && obj.noRuntimeProofBehavior !== true) return false;
  return true;
}

function softItemFromUnknown(entry: unknown, index: number): SoftItem {
  const shapeErrors: string[] = [];
  let obj: Record<string, unknown> = {};
  try {
    obj = requireObj(entry, `ReadOnlyWorkspaceInventoryItem[${index}]`);
    assertCompactEnvelope(obj, `ReadOnlyWorkspaceInventoryItem[${index}]`);
    rejectUnknown(obj, ITEM_KEYS, `ReadOnlyWorkspaceInventoryItem[${index}]`);
  } catch (error) {
    shapeErrors.push(error instanceof Error ? error.message : String(error));
  }

  const itemId = safeCompactId(obj.itemId, `invalid_item_${index}`);
  if (itemId.startsWith("invalid_item_")) shapeErrors.push("invalid_item_id");

  const requestedPath = typeof obj.requestedPath === "string" ? obj.requestedPath : "";
  const normalizedPath = typeof obj.normalizedPath === "string" ? obj.normalizedPath : "";
  const itemKind = typeof obj.itemKind === "string" ? obj.itemKind : "";
  const status = typeof obj.status === "string" ? obj.status : "";
  const deniedReason = typeof obj.deniedReason === "string" ? obj.deniedReason : "";
  const exists = typeof obj.exists === "boolean" ? obj.exists : false;

  if (requestedPath.length === 0 || requestedPath.length > 1_000) shapeErrors.push("invalid_requested_path");
  if (normalizedPath.length === 0 || normalizedPath.length > 1_000) shapeErrors.push("invalid_normalized_path");
  if (!VALID_ITEM_KINDS.has(itemKind)) shapeErrors.push("invalid_item_kind");
  if (!VALID_ITEM_STATUSES.has(status)) shapeErrors.push("invalid_item_status");
  if (!VALID_DENIED_REASONS.has(deniedReason)) shapeErrors.push("invalid_denied_reason");
  if (typeof obj.exists !== "boolean") shapeErrors.push("invalid_exists");
  if (!Number.isInteger(obj.declaredSizeBytes) || typeof obj.declaredSizeBytes !== "number" || obj.declaredSizeBytes < 0) {
    shapeErrors.push("invalid_declared_size");
  }
  if (!VALID_HASH_STRATEGIES.has(typeof obj.hashStrategy === "string" ? obj.hashStrategy : "")) shapeErrors.push("invalid_hash_strategy");
  if (typeof obj.hashValue !== "string" || obj.hashValue.length > 1_000) shapeErrors.push("invalid_hash_value");
  if (obj.hashStrategy === "none" && obj.hashValue !== "") shapeErrors.push("invalid_hash_none");
  if (obj.rawContentAllowed !== false) shapeErrors.push("raw_content_allowed");
  if (status === "accepted" && deniedReason !== "none") shapeErrors.push("accepted_denied_reason");
  if (status === "denied" && deniedReason === "none") shapeErrors.push("denied_missing_reason");
  if (status === "missing" && exists) shapeErrors.push("missing_exists");
  if (itemKind === "symlink" && status === "accepted") shapeErrors.push("accepted_symlink");

  return { itemId, requestedPath, normalizedPath, itemKind, exists, status, deniedReason, shapeErrors };
}

function failedAuditFromUnknown(
  policyData: unknown,
  requestData: unknown,
  resultData: unknown,
  notes: string[],
  checkedItemIds: string[] = [],
  overLimitItemIds: string[] = []
): ReadOnlyWorkspaceInventorySafetyAuditResult {
  const policyShape = typeof policyData === "object" && policyData !== null && !Array.isArray(policyData)
    ? policyData as Record<string, unknown>
    : {};
  const requestShape = typeof requestData === "object" && requestData !== null && !Array.isArray(requestData)
    ? requestData as Record<string, unknown>
    : {};
  const resultShape = typeof resultData === "object" && resultData !== null && !Array.isArray(resultData)
    ? resultData as Record<string, unknown>
    : {};

  return validateReadOnlyWorkspaceInventorySafetyAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    status: "failed",
    resultId: safeCompactId(resultShape.resultId, "invalid_result"),
    requestId: safeCompactId(requestShape.requestId, safeCompactId(resultShape.requestId, "invalid_request")),
    policyId: safeCompactId(policyShape.policyId, safeCompactId(resultShape.policyId, "invalid_policy")),
    checkedItemIds: uniqueInOrder(checkedItemIds),
    acceptedItemIds: [],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    unknownItemIds: [],
    policyViolationItemIds: [],
    pathEscapeItemIds: [],
    absolutePathItemIds: [],
    symlinkItemIds: [],
    overLimitItemIds: uniqueInOrder(overLimitItemIds),
    notes: uniqueInOrder(notes),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function validateReadOnlyWorkspaceInventoryAdapterPolicy(data: unknown): ReadOnlyWorkspaceInventoryAdapterPolicy {
  const obj = requireObj(data, "ReadOnlyWorkspaceInventoryAdapterPolicy");
  assertCompactEnvelope(obj, "ReadOnlyWorkspaceInventoryAdapterPolicy");
  rejectUnknown(obj, POLICY_KEYS, "ReadOnlyWorkspaceInventoryAdapterPolicy");
  const policy: ReadOnlyWorkspaceInventoryAdapterPolicy = {
    contract: requireContract(obj.contract, "ReadOnlyWorkspaceInventoryAdapterPolicy.contract"),
    version: requireVersion(obj.version, "ReadOnlyWorkspaceInventoryAdapterPolicy.version"),
    policyId: requireCompactId(obj.policyId, "ReadOnlyWorkspaceInventoryAdapterPolicy.policyId"),
    workspaceRootId: requireCompactId(obj.workspaceRootId, "ReadOnlyWorkspaceInventoryAdapterPolicy.workspaceRootId"),
    allowedPathPatterns: requirePatternArray(obj.allowedPathPatterns, "ReadOnlyWorkspaceInventoryAdapterPolicy.allowedPathPatterns", true),
    deniedPathPatterns: requirePatternArray(obj.deniedPathPatterns, "ReadOnlyWorkspaceInventoryAdapterPolicy.deniedPathPatterns", false),
    maxInventoryItems: requirePositiveInteger(obj.maxInventoryItems, "ReadOnlyWorkspaceInventoryAdapterPolicy.maxInventoryItems"),
    maxMetadataBytes: requirePositiveInteger(obj.maxMetadataBytes, "ReadOnlyWorkspaceInventoryAdapterPolicy.maxMetadataBytes"),
    pathContainmentRequired: requireTrue(obj.pathContainmentRequired, "ReadOnlyWorkspaceInventoryAdapterPolicy.pathContainmentRequired"),
    followSymlinksAllowed: requireFalse(obj.followSymlinksAllowed, "ReadOnlyWorkspaceInventoryAdapterPolicy.followSymlinksAllowed"),
    fileBodyReadingAllowed: requireFalse(obj.fileBodyReadingAllowed, "ReadOnlyWorkspaceInventoryAdapterPolicy.fileBodyReadingAllowed"),
    proofArtifactWritingAllowed: requireFalse(obj.proofArtifactWritingAllowed, "ReadOnlyWorkspaceInventoryAdapterPolicy.proofArtifactWritingAllowed"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ReadOnlyWorkspaceInventoryAdapterPolicy.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterPolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterPolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ReadOnlyWorkspaceInventoryAdapterPolicy.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(policy, "ReadOnlyWorkspaceInventoryAdapterPolicy");
  return policy;
}

export function validateReadOnlyWorkspaceInventoryAdapterRequest(data: unknown): ReadOnlyWorkspaceInventoryAdapterRequest {
  const obj = requireObj(data, "ReadOnlyWorkspaceInventoryAdapterRequest");
  assertCompactEnvelope(obj, "ReadOnlyWorkspaceInventoryAdapterRequest");
  rejectUnknown(obj, REQUEST_KEYS, "ReadOnlyWorkspaceInventoryAdapterRequest");
  const requestedPaths = requireRelativePathArray(obj.requestedPaths, "ReadOnlyWorkspaceInventoryAdapterRequest.requestedPaths");
  if (requestedPaths.length === 0) throw new Error("ReadOnlyWorkspaceInventoryAdapterRequest.requestedPaths must be non-empty");
  const request: ReadOnlyWorkspaceInventoryAdapterRequest = {
    contract: requireContract(obj.contract, "ReadOnlyWorkspaceInventoryAdapterRequest.contract"),
    version: requireVersion(obj.version, "ReadOnlyWorkspaceInventoryAdapterRequest.version"),
    requestId: requireCompactId(obj.requestId, "ReadOnlyWorkspaceInventoryAdapterRequest.requestId"),
    runId: requireCompactId(obj.runId, "ReadOnlyWorkspaceInventoryAdapterRequest.runId"),
    sessionId: requireCompactId(obj.sessionId, "ReadOnlyWorkspaceInventoryAdapterRequest.sessionId"),
    loopId: requireCompactId(obj.loopId, "ReadOnlyWorkspaceInventoryAdapterRequest.loopId"),
    policyId: requireCompactId(obj.policyId, "ReadOnlyWorkspaceInventoryAdapterRequest.policyId"),
    workspaceObservationRequestId: requireCompactId(
      obj.workspaceObservationRequestId,
      "ReadOnlyWorkspaceInventoryAdapterRequest.workspaceObservationRequestId"
    ),
    requestedPaths,
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "ReadOnlyWorkspaceInventoryAdapterRequest.createdAt"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterRequest.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "ReadOnlyWorkspaceInventoryAdapterRequest.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ReadOnlyWorkspaceInventoryAdapterRequest.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(request, "ReadOnlyWorkspaceInventoryAdapterRequest");
  return request;
}

export function validateReadOnlyWorkspaceInventoryItem(data: unknown): ReadOnlyWorkspaceInventoryItem {
  const obj = requireObj(data, "ReadOnlyWorkspaceInventoryItem");
  assertCompactEnvelope(obj, "ReadOnlyWorkspaceInventoryItem");
  rejectUnknown(obj, ITEM_KEYS, "ReadOnlyWorkspaceInventoryItem");
  const itemKind = requireEnum<ReadOnlyWorkspaceInventoryItemKind>(obj.itemKind, VALID_ITEM_KINDS, "ReadOnlyWorkspaceInventoryItem.itemKind");
  const status = requireEnum<ReadOnlyWorkspaceInventoryItemStatus>(obj.status, VALID_ITEM_STATUSES, "ReadOnlyWorkspaceInventoryItem.status");
  const deniedReason = requireEnum<ReadOnlyWorkspaceInventoryDeniedReason>(
    obj.deniedReason,
    VALID_DENIED_REASONS,
    "ReadOnlyWorkspaceInventoryItem.deniedReason"
  );
  const hashStrategy = requireEnum<ReadOnlyWorkspaceInventoryHashStrategy>(
    obj.hashStrategy,
    VALID_HASH_STRATEGIES,
    "ReadOnlyWorkspaceInventoryItem.hashStrategy"
  );
  const exists = requireBool(obj.exists, "ReadOnlyWorkspaceInventoryItem.exists");
  const hashValue = requireOptionalCompactText(obj.hashValue, "ReadOnlyWorkspaceInventoryItem.hashValue", 1_000);

  if (status === "accepted" && deniedReason !== "none") throw new Error("ReadOnlyWorkspaceInventoryItem.deniedReason must be none when status is accepted");
  if (status === "denied" && deniedReason === "none") {
    throw new Error("ReadOnlyWorkspaceInventoryItem.deniedReason must not be none when status is denied");
  }
  if (status === "missing" && exists) throw new Error("ReadOnlyWorkspaceInventoryItem.exists must be false when status is missing");
  if (itemKind === "symlink" && status === "accepted") throw new Error("ReadOnlyWorkspaceInventoryItem.symlink must not be accepted");
  if (hashStrategy === "none" && hashValue !== "") throw new Error("ReadOnlyWorkspaceInventoryItem.hashValue must be empty when hashStrategy is none");

  const item: ReadOnlyWorkspaceInventoryItem = {
    itemId: requireCompactId(obj.itemId, "ReadOnlyWorkspaceInventoryItem.itemId"),
    requestedPath: requireRelativePath(obj.requestedPath, "ReadOnlyWorkspaceInventoryItem.requestedPath"),
    normalizedPath: requireRelativePath(obj.normalizedPath, "ReadOnlyWorkspaceInventoryItem.normalizedPath"),
    itemKind,
    exists,
    declaredSizeBytes: requireNonNegativeInteger(obj.declaredSizeBytes, "ReadOnlyWorkspaceInventoryItem.declaredSizeBytes"),
    hashStrategy,
    hashValue,
    status,
    deniedReason,
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ReadOnlyWorkspaceInventoryItem.rawContentAllowed")
  };
  assertCompactEnvelope(item, "ReadOnlyWorkspaceInventoryItem");
  return item;
}

export function validateReadOnlyWorkspaceInventoryAdapterResult(data: unknown): ReadOnlyWorkspaceInventoryAdapterResult {
  const obj = requireObj(data, "ReadOnlyWorkspaceInventoryAdapterResult");
  assertCompactEnvelope(obj, "ReadOnlyWorkspaceInventoryAdapterResult");
  rejectUnknown(obj, RESULT_KEYS, "ReadOnlyWorkspaceInventoryAdapterResult");
  if (!Array.isArray(obj.items)) throw new Error("ReadOnlyWorkspaceInventoryAdapterResult.items must be array");
  const items = obj.items.map((entry, index) => {
    try {
      return validateReadOnlyWorkspaceInventoryItem(entry);
    } catch (error) {
      throw new Error(`ReadOnlyWorkspaceInventoryAdapterResult.items[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  const itemIds = items.map((item) => item.itemId);
  rejectDuplicateIds(itemIds, "ReadOnlyWorkspaceInventoryAdapterResult.items");

  const result: ReadOnlyWorkspaceInventoryAdapterResult = {
    contract: requireContract(obj.contract, "ReadOnlyWorkspaceInventoryAdapterResult.contract"),
    version: requireVersion(obj.version, "ReadOnlyWorkspaceInventoryAdapterResult.version"),
    resultId: requireCompactId(obj.resultId, "ReadOnlyWorkspaceInventoryAdapterResult.resultId"),
    requestId: requireCompactId(obj.requestId, "ReadOnlyWorkspaceInventoryAdapterResult.requestId"),
    policyId: requireCompactId(obj.policyId, "ReadOnlyWorkspaceInventoryAdapterResult.policyId"),
    status: requireEnum<ReadOnlyWorkspaceInventoryAdapterStatus>(obj.status, VALID_RESULT_STATUSES, "ReadOnlyWorkspaceInventoryAdapterResult.status"),
    items,
    acceptedItemIds: requireCompactIdArray(obj.acceptedItemIds, "ReadOnlyWorkspaceInventoryAdapterResult.acceptedItemIds"),
    deniedItemIds: requireCompactIdArray(obj.deniedItemIds, "ReadOnlyWorkspaceInventoryAdapterResult.deniedItemIds"),
    missingItemIds: requireCompactIdArray(obj.missingItemIds, "ReadOnlyWorkspaceInventoryAdapterResult.missingItemIds"),
    oversizedItemIds: requireCompactIdArray(obj.oversizedItemIds, "ReadOnlyWorkspaceInventoryAdapterResult.oversizedItemIds"),
    unknownItemIds: requireCompactIdArray(obj.unknownItemIds, "ReadOnlyWorkspaceInventoryAdapterResult.unknownItemIds"),
    metadataByteEstimate: requireNonNegativeInteger(obj.metadataByteEstimate, "ReadOnlyWorkspaceInventoryAdapterResult.metadataByteEstimate"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ReadOnlyWorkspaceInventoryAdapterResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds(
    [
      ...result.acceptedItemIds,
      ...result.deniedItemIds,
      ...result.missingItemIds,
      ...result.oversizedItemIds,
      ...result.unknownItemIds
    ],
    "ReadOnlyWorkspaceInventoryAdapterResult status item ids"
  );
  assertCompactEnvelope(result, "ReadOnlyWorkspaceInventoryAdapterResult");
  return result;
}

export function validateReadOnlyWorkspaceInventorySafetyAuditResult(data: unknown): ReadOnlyWorkspaceInventorySafetyAuditResult {
  const obj = requireObj(data, "ReadOnlyWorkspaceInventorySafetyAuditResult");
  assertCompactEnvelope(obj, "ReadOnlyWorkspaceInventorySafetyAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "ReadOnlyWorkspaceInventorySafetyAuditResult");
  const result: ReadOnlyWorkspaceInventorySafetyAuditResult = {
    auditVersion: requireVersion(obj.auditVersion, "ReadOnlyWorkspaceInventorySafetyAuditResult.auditVersion"),
    status: requireEnum<ReadOnlyWorkspaceInventorySafetyAuditStatus>(obj.status, VALID_AUDIT_STATUSES, "ReadOnlyWorkspaceInventorySafetyAuditResult.status"),
    resultId: requireCompactId(obj.resultId, "ReadOnlyWorkspaceInventorySafetyAuditResult.resultId"),
    requestId: requireCompactId(obj.requestId, "ReadOnlyWorkspaceInventorySafetyAuditResult.requestId"),
    policyId: requireCompactId(obj.policyId, "ReadOnlyWorkspaceInventorySafetyAuditResult.policyId"),
    checkedItemIds: requireCompactIdArray(obj.checkedItemIds, "ReadOnlyWorkspaceInventorySafetyAuditResult.checkedItemIds"),
    acceptedItemIds: requireCompactIdArray(obj.acceptedItemIds, "ReadOnlyWorkspaceInventorySafetyAuditResult.acceptedItemIds"),
    deniedItemIds: requireCompactIdArray(obj.deniedItemIds, "ReadOnlyWorkspaceInventorySafetyAuditResult.deniedItemIds"),
    missingItemIds: requireCompactIdArray(obj.missingItemIds, "ReadOnlyWorkspaceInventorySafetyAuditResult.missingItemIds"),
    oversizedItemIds: requireCompactIdArray(obj.oversizedItemIds, "ReadOnlyWorkspaceInventorySafetyAuditResult.oversizedItemIds"),
    unknownItemIds: requireCompactIdArray(obj.unknownItemIds, "ReadOnlyWorkspaceInventorySafetyAuditResult.unknownItemIds"),
    policyViolationItemIds: requireCompactIdArray(obj.policyViolationItemIds, "ReadOnlyWorkspaceInventorySafetyAuditResult.policyViolationItemIds"),
    pathEscapeItemIds: requireCompactIdArray(obj.pathEscapeItemIds, "ReadOnlyWorkspaceInventorySafetyAuditResult.pathEscapeItemIds"),
    absolutePathItemIds: requireCompactIdArray(obj.absolutePathItemIds, "ReadOnlyWorkspaceInventorySafetyAuditResult.absolutePathItemIds"),
    symlinkItemIds: requireCompactIdArray(obj.symlinkItemIds, "ReadOnlyWorkspaceInventorySafetyAuditResult.symlinkItemIds"),
    overLimitItemIds: requireCompactIdArray(obj.overLimitItemIds, "ReadOnlyWorkspaceInventorySafetyAuditResult.overLimitItemIds"),
    notes: requireSafeNotes(obj.notes, "ReadOnlyWorkspaceInventorySafetyAuditResult.notes"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ReadOnlyWorkspaceInventorySafetyAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ReadOnlyWorkspaceInventorySafetyAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ReadOnlyWorkspaceInventorySafetyAuditResult.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(result, "ReadOnlyWorkspaceInventorySafetyAuditResult");
  return result;
}

export function parseReadOnlyWorkspaceInventoryAdapterPolicyText(text: string): ReadOnlyWorkspaceInventoryAdapterPolicy {
  return validateReadOnlyWorkspaceInventoryAdapterPolicy(parseJsonText(text, "ReadOnlyWorkspaceInventoryAdapterPolicy"));
}

export function parseReadOnlyWorkspaceInventoryAdapterRequestText(text: string): ReadOnlyWorkspaceInventoryAdapterRequest {
  return validateReadOnlyWorkspaceInventoryAdapterRequest(parseJsonText(text, "ReadOnlyWorkspaceInventoryAdapterRequest"));
}

export function parseReadOnlyWorkspaceInventoryAdapterResultText(text: string): ReadOnlyWorkspaceInventoryAdapterResult {
  return validateReadOnlyWorkspaceInventoryAdapterResult(parseJsonText(text, "ReadOnlyWorkspaceInventoryAdapterResult"));
}

export function parseReadOnlyWorkspaceInventorySafetyAuditResultText(text: string): ReadOnlyWorkspaceInventorySafetyAuditResult {
  return validateReadOnlyWorkspaceInventorySafetyAuditResult(parseJsonText(text, "ReadOnlyWorkspaceInventorySafetyAuditResult"));
}

export function auditReadOnlyWorkspaceInventoryAdapterSafety(
  policyData: unknown,
  requestData: unknown,
  resultData: unknown
): ReadOnlyWorkspaceInventorySafetyAuditResult {
  let policy: ReadOnlyWorkspaceInventoryAdapterPolicy;
  let request: ReadOnlyWorkspaceInventoryAdapterRequest;
  let resultShape: Record<string, unknown>;
  let rawItems: unknown[];
  try {
    policy = validateReadOnlyWorkspaceInventoryAdapterPolicy(policyData);
    request = validateReadOnlyWorkspaceInventoryAdapterRequest(requestData);
    resultShape = requireObj(resultData, "ReadOnlyWorkspaceInventoryAdapterResult");
    assertCompactEnvelope(resultShape, "ReadOnlyWorkspaceInventoryAdapterResult");
    rejectUnknown(resultShape, RESULT_KEYS, "ReadOnlyWorkspaceInventoryAdapterResult");
    requireContract(resultShape.contract, "ReadOnlyWorkspaceInventoryAdapterResult.contract");
    requireVersion(resultShape.version, "ReadOnlyWorkspaceInventoryAdapterResult.version");
    requireEnum<ReadOnlyWorkspaceInventoryAdapterStatus>(resultShape.status, VALID_RESULT_STATUSES, "ReadOnlyWorkspaceInventoryAdapterResult.status");
    requireCompactId(resultShape.resultId, "ReadOnlyWorkspaceInventoryAdapterResult.resultId");
    requireCompactId(resultShape.requestId, "ReadOnlyWorkspaceInventoryAdapterResult.requestId");
    requireCompactId(resultShape.policyId, "ReadOnlyWorkspaceInventoryAdapterResult.policyId");
    requireNonNegativeInteger(resultShape.metadataByteEstimate, "ReadOnlyWorkspaceInventoryAdapterResult.metadataByteEstimate");
    requireTrue(resultShape.currentBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterResult.currentBehaviorUnchanged");
    requireTrue(resultShape.proofSurfaceBehaviorUnchanged, "ReadOnlyWorkspaceInventoryAdapterResult.proofSurfaceBehaviorUnchanged");
    requireTrue(resultShape.noRuntimeProofBehavior, "ReadOnlyWorkspaceInventoryAdapterResult.noRuntimeProofBehavior");
    rawItems = Array.isArray(resultShape.items) ? resultShape.items : [];
    if (!Array.isArray(resultShape.items)) throw new Error("ReadOnlyWorkspaceInventoryAdapterResult.items must be array");
  } catch (error) {
    return failedAuditFromUnknown(policyData, requestData, resultData, [
      "contract_shape_invalid",
      error instanceof Error ? error.message.replace(/\s+/g, "_").slice(0, 120) : "unknown_error"
    ]);
  }

  const softItems = rawItems.map((entry, index) => softItemFromUnknown(entry, index));
  const itemIds = softItems.map((item) => item.itemId);
  const duplicateItemIds = duplicateIds(itemIds);
  if (duplicateItemIds.length > 0) {
    return failedAuditFromUnknown(policyData, requestData, resultData, ["duplicate_item_ids"], itemIds, duplicateItemIds);
  }

  const resultId = requireCompactId(resultShape.resultId, "ReadOnlyWorkspaceInventoryAdapterResult.resultId");
  const resultRequestId = requireCompactId(resultShape.requestId, "ReadOnlyWorkspaceInventoryAdapterResult.requestId");
  const resultPolicyId = requireCompactId(resultShape.policyId, "ReadOnlyWorkspaceInventoryAdapterResult.policyId");
  const resultMetadataBytes = requireNonNegativeInteger(resultShape.metadataByteEstimate, "ReadOnlyWorkspaceInventoryAdapterResult.metadataByteEstimate");
  const requestedPathSet = new Set(request.requestedPaths);
  const notes: string[] = [];
  const shapeErrorIds = softItems.filter((item) => item.shapeErrors.length > 0).map((item) => item.itemId);
  const pathEscapeItemIds = softItems
    .filter((item) => hasParentTraversal(item.requestedPath) || hasParentTraversal(item.normalizedPath) || item.deniedReason === "path_escape")
    .map((item) => item.itemId);
  const absolutePathItemIds = softItems
    .filter((item) => hasAbsolutePathMarker(item.requestedPath) || hasAbsolutePathMarker(item.normalizedPath) || item.deniedReason === "absolute_path")
    .map((item) => item.itemId);
  const symlinkItemIds = softItems.filter((item) => item.itemKind === "symlink").map((item) => item.itemId);
  const acceptedItemIds = softItems.filter((item) => item.status === "accepted").map((item) => item.itemId);
  const deniedItemIds = softItems.filter((item) => item.status === "denied").map((item) => item.itemId);
  const missingItemIds = softItems.filter((item) => item.status === "missing").map((item) => item.itemId);
  const oversizedItemIds = softItems.filter((item) => item.status === "oversized").map((item) => item.itemId);
  const unknownItemIds = softItems.filter((item) => item.status === "unknown").map((item) => item.itemId);
  const policyViolationItemIds = softItems
    .filter((item) => {
      if (!requestedPathSet.has(item.requestedPath)) return true;
      if (pathDeniedByPolicy(item.normalizedPath, policy)) return true;
      return item.status === "accepted" && !pathAllowedByPolicy(item.normalizedPath, policy);
    })
    .map((item) => item.itemId);
  const overLimitItemIds = [
    ...(softItems.length > policy.maxInventoryItems ? softItems.slice(policy.maxInventoryItems).map((item) => item.itemId) : []),
    ...(resultMetadataBytes > policy.maxMetadataBytes || JSON.stringify(rawItems).length > policy.maxMetadataBytes ? ["metadata_byte_estimate"] : [])
  ];

  if (resultRequestId !== request.requestId) notes.push("request_id_mismatch");
  if (request.policyId !== policy.policyId || resultPolicyId !== policy.policyId || resultPolicyId !== request.policyId) notes.push("policy_id_mismatch");
  if (!metadataFlagsUnchanged(policy) || !metadataFlagsUnchanged(request) || !metadataFlagsUnchanged(resultShape)) notes.push("metadata_flags_changed");
  if (scanUnsafeClaims([policyData, requestData, resultData], "metadata").length > 0) notes.push("unsafe_metadata_claim");

  try {
    const bucketAccepted = requireCompactIdArray(resultShape.acceptedItemIds, "ReadOnlyWorkspaceInventoryAdapterResult.acceptedItemIds");
    const bucketDenied = requireCompactIdArray(resultShape.deniedItemIds, "ReadOnlyWorkspaceInventoryAdapterResult.deniedItemIds");
    const bucketMissing = requireCompactIdArray(resultShape.missingItemIds, "ReadOnlyWorkspaceInventoryAdapterResult.missingItemIds");
    const bucketOversized = requireCompactIdArray(resultShape.oversizedItemIds, "ReadOnlyWorkspaceInventoryAdapterResult.oversizedItemIds");
    const bucketUnknown = requireCompactIdArray(resultShape.unknownItemIds, "ReadOnlyWorkspaceInventoryAdapterResult.unknownItemIds");
    rejectDuplicateIds(
      [...bucketAccepted, ...bucketDenied, ...bucketMissing, ...bucketOversized, ...bucketUnknown],
      "ReadOnlyWorkspaceInventoryAdapterResult status item ids"
    );
    if (
      !bucketMatches(bucketAccepted, acceptedItemIds) ||
      !bucketMatches(bucketDenied, deniedItemIds) ||
      !bucketMatches(bucketMissing, missingItemIds) ||
      !bucketMatches(bucketOversized, oversizedItemIds) ||
      !bucketMatches(bucketUnknown, unknownItemIds)
    ) {
      notes.push("item_bucket_mismatch");
    }
  } catch (error) {
    notes.push("item_bucket_invalid");
  }

  const failed =
    shapeErrorIds.length > 0 ||
    notes.some((note) => note !== "compact_inventory_metadata_only") ||
    overLimitItemIds.length > 0;
  const blocked =
    !failed &&
    (deniedItemIds.length > 0 ||
      pathEscapeItemIds.length > 0 ||
      absolutePathItemIds.length > 0 ||
      symlinkItemIds.length > 0 ||
      policyViolationItemIds.length > 0);
  const partial = !failed && !blocked && acceptedItemIds.length > 0 && (missingItemIds.length > 0 || oversizedItemIds.length > 0 || unknownItemIds.length > 0);
  const status: ReadOnlyWorkspaceInventorySafetyAuditStatus = failed ? "failed" : blocked ? "blocked" : partial ? "partial" : "passed";

  return validateReadOnlyWorkspaceInventorySafetyAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    status,
    resultId,
    requestId: request.requestId,
    policyId: policy.policyId,
    checkedItemIds: uniqueInOrder(itemIds),
    acceptedItemIds: uniqueInOrder(acceptedItemIds),
    deniedItemIds: uniqueInOrder(deniedItemIds),
    missingItemIds: uniqueInOrder(missingItemIds),
    oversizedItemIds: uniqueInOrder(oversizedItemIds),
    unknownItemIds: uniqueInOrder(unknownItemIds),
    policyViolationItemIds: uniqueInOrder(policyViolationItemIds),
    pathEscapeItemIds: uniqueInOrder(pathEscapeItemIds),
    absolutePathItemIds: uniqueInOrder(absolutePathItemIds),
    symlinkItemIds: uniqueInOrder(symlinkItemIds),
    overLimitItemIds: uniqueInOrder([...overLimitItemIds, ...shapeErrorIds]),
    notes: uniqueInOrder(notes.length > 0 ? notes : ["compact_inventory_metadata_only"]),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
