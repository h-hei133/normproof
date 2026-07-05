export const PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION = "0.74" as const;
export const WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME = "ProjectDevelopmentWorkspaceObservationDesign" as const;

export type WorkspaceObservationItemKind = "file" | "directory" | "missing" | "unknown";
export type WorkspaceObservationInventoryStatus = "accepted" | "denied" | "missing" | "oversized" | "unknown";
export type WorkspaceObservationDeniedReason =
  | "none"
  | "path_escape"
  | "denied_pattern"
  | "too_many_items"
  | "metadata_too_large"
  | "unsupported_kind";
export type WorkspaceObservationDryRunStatus = "passed" | "partial" | "denied" | "failed";

export type WorkspaceObservationPolicy = {
  contract: typeof WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION;
  policyId: string;
  workspaceRootId: string;
  allowedPathPatterns: string[];
  deniedPathPatterns: string[];
  maxInventoryItems: number;
  maxMetadataBytes: number;
  pathContainmentRequired: true;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type WorkspaceObservationRequest = {
  contract: typeof WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION;
  requestId: string;
  intakeId: string;
  resumeSessionId: string;
  sessionId: string;
  runId: string;
  loopId: string;
  requestedPaths: string[];
  createdAt: string;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type WorkspaceObservationInventoryItem = {
  itemId: string;
  requestedPath: string;
  normalizedPath: string;
  itemKind: WorkspaceObservationItemKind;
  exists: boolean;
  declaredSizeBytes: number;
  hash: string;
  status: WorkspaceObservationInventoryStatus;
  deniedReason: WorkspaceObservationDeniedReason;
  rawContentAllowed: false;
};

export type WorkspaceObservationDryRunResult = {
  contract: typeof WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION;
  resultId: string;
  requestId: string;
  policyId: string;
  status: WorkspaceObservationDryRunStatus;
  acceptedItemIds: string[];
  deniedItemIds: string[];
  missingItemIds: string[];
  oversizedItemIds: string[];
  unknownItemIds: string[];
  inventoryItemIds: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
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
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const REQUEST_KEYS = new Set([
  "contract",
  "version",
  "requestId",
  "intakeId",
  "resumeSessionId",
  "sessionId",
  "runId",
  "loopId",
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
  "hash",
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
  "acceptedItemIds",
  "deniedItemIds",
  "missingItemIds",
  "oversizedItemIds",
  "unknownItemIds",
  "inventoryItemIds",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const VALID_ITEM_KINDS: ReadonlySet<string> = new Set(["file", "directory", "missing", "unknown"]);
const VALID_ITEM_STATUSES: ReadonlySet<string> = new Set(["accepted", "denied", "missing", "oversized", "unknown"]);
const VALID_DENIED_REASONS: ReadonlySet<string> = new Set([
  "none",
  "path_escape",
  "denied_pattern",
  "too_many_items",
  "metadata_too_large",
  "unsupported_kind"
]);
const VALID_DRY_RUN_STATUSES: ReadonlySet<string> = new Set(["passed", "partial", "denied", "failed"]);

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
  return text;
}

function requireOptionalCompactText(value: unknown, name: string, maxLength = 2_000): string {
  const text = requireStr(value, name);
  if (text.length > maxLength) throw new Error(`${name} must be compact`);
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
  const str = requireNonEmptyStr(value, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(str)) throw new Error(`${name} must be an ISO timestamp string with a timezone marker`);
  return str;
}

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION {
  const version = requireNonEmptyStr(value, name);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION;
}

function requireContract(value: unknown, name: string): typeof WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME {
  const contract = requireNonEmptyStr(value, name);
  if (contract !== WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME) throw new Error(`${name} must be ${WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME}`);
  return WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME;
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

function pathAllowedByPolicy(path: string, policy: WorkspaceObservationPolicy): boolean {
  const allowed = policy.allowedPathPatterns.some((pattern) => patternMatches(pattern, path));
  const denied = policy.deniedPathPatterns.some((pattern) => patternMatches(pattern, path));
  return allowed && !denied;
}

export function validateWorkspaceObservationPolicy(data: unknown): WorkspaceObservationPolicy {
  const obj = requireObj(data, "WorkspaceObservationPolicy");
  assertCompactEnvelope(obj, "WorkspaceObservationPolicy");
  rejectUnknown(obj, POLICY_KEYS, "WorkspaceObservationPolicy");
  const policy: WorkspaceObservationPolicy = {
    contract: requireContract(obj.contract, "WorkspaceObservationPolicy.contract"),
    version: requireVersion(obj.version, "WorkspaceObservationPolicy.version"),
    policyId: requireCompactId(obj.policyId, "WorkspaceObservationPolicy.policyId"),
    workspaceRootId: requireCompactId(obj.workspaceRootId, "WorkspaceObservationPolicy.workspaceRootId"),
    allowedPathPatterns: requirePatternArray(obj.allowedPathPatterns, "WorkspaceObservationPolicy.allowedPathPatterns", true),
    deniedPathPatterns: requirePatternArray(obj.deniedPathPatterns, "WorkspaceObservationPolicy.deniedPathPatterns", false),
    maxInventoryItems: requirePositiveInteger(obj.maxInventoryItems, "WorkspaceObservationPolicy.maxInventoryItems"),
    maxMetadataBytes: requirePositiveInteger(obj.maxMetadataBytes, "WorkspaceObservationPolicy.maxMetadataBytes"),
    pathContainmentRequired: requireTrue(obj.pathContainmentRequired, "WorkspaceObservationPolicy.pathContainmentRequired"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "WorkspaceObservationPolicy.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "WorkspaceObservationPolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "WorkspaceObservationPolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "WorkspaceObservationPolicy.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(policy, "WorkspaceObservationPolicy");
  return policy;
}

export function validateWorkspaceObservationRequest(data: unknown): WorkspaceObservationRequest {
  const obj = requireObj(data, "WorkspaceObservationRequest");
  assertCompactEnvelope(obj, "WorkspaceObservationRequest");
  rejectUnknown(obj, REQUEST_KEYS, "WorkspaceObservationRequest");
  const requestedPaths = requireRelativePathArray(obj.requestedPaths, "WorkspaceObservationRequest.requestedPaths");
  if (requestedPaths.length === 0) throw new Error("WorkspaceObservationRequest.requestedPaths must be non-empty");
  const request: WorkspaceObservationRequest = {
    contract: requireContract(obj.contract, "WorkspaceObservationRequest.contract"),
    version: requireVersion(obj.version, "WorkspaceObservationRequest.version"),
    requestId: requireCompactId(obj.requestId, "WorkspaceObservationRequest.requestId"),
    intakeId: requireCompactId(obj.intakeId, "WorkspaceObservationRequest.intakeId"),
    resumeSessionId: requireCompactId(obj.resumeSessionId, "WorkspaceObservationRequest.resumeSessionId"),
    sessionId: requireCompactId(obj.sessionId, "WorkspaceObservationRequest.sessionId"),
    runId: requireCompactId(obj.runId, "WorkspaceObservationRequest.runId"),
    loopId: requireCompactId(obj.loopId, "WorkspaceObservationRequest.loopId"),
    requestedPaths,
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "WorkspaceObservationRequest.createdAt"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "WorkspaceObservationRequest.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "WorkspaceObservationRequest.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "WorkspaceObservationRequest.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(request, "WorkspaceObservationRequest");
  return request;
}

export function validateWorkspaceObservationInventoryItem(data: unknown): WorkspaceObservationInventoryItem {
  const obj = requireObj(data, "WorkspaceObservationInventoryItem");
  assertCompactEnvelope(obj, "WorkspaceObservationInventoryItem");
  rejectUnknown(obj, ITEM_KEYS, "WorkspaceObservationInventoryItem");
  const status = requireEnum<WorkspaceObservationInventoryStatus>(obj.status, VALID_ITEM_STATUSES, "WorkspaceObservationInventoryItem.status");
  const deniedReason = requireEnum<WorkspaceObservationDeniedReason>(
    obj.deniedReason,
    VALID_DENIED_REASONS,
    "WorkspaceObservationInventoryItem.deniedReason"
  );
  const exists = requireBool(obj.exists, "WorkspaceObservationInventoryItem.exists");
  if (status === "accepted" && deniedReason !== "none") throw new Error("WorkspaceObservationInventoryItem.deniedReason must be none when status is accepted");
  if (status === "denied" && deniedReason === "none") throw new Error("WorkspaceObservationInventoryItem.deniedReason must not be none when status is denied");
  if (status === "missing" && exists) throw new Error("WorkspaceObservationInventoryItem.exists must be false when status is missing");
  const item: WorkspaceObservationInventoryItem = {
    itemId: requireCompactId(obj.itemId, "WorkspaceObservationInventoryItem.itemId"),
    requestedPath: requireRelativePath(obj.requestedPath, "WorkspaceObservationInventoryItem.requestedPath"),
    normalizedPath: requireRelativePath(obj.normalizedPath, "WorkspaceObservationInventoryItem.normalizedPath"),
    itemKind: requireEnum<WorkspaceObservationItemKind>(obj.itemKind, VALID_ITEM_KINDS, "WorkspaceObservationInventoryItem.itemKind"),
    exists,
    declaredSizeBytes: requireNonNegativeInteger(obj.declaredSizeBytes, "WorkspaceObservationInventoryItem.declaredSizeBytes"),
    hash: requireOptionalCompactText(obj.hash, "WorkspaceObservationInventoryItem.hash", 1_000),
    status,
    deniedReason,
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "WorkspaceObservationInventoryItem.rawContentAllowed")
  };
  assertCompactEnvelope(item, "WorkspaceObservationInventoryItem");
  return item;
}

export function validateWorkspaceObservationDryRunResult(data: unknown): WorkspaceObservationDryRunResult {
  const obj = requireObj(data, "WorkspaceObservationDryRunResult");
  assertCompactEnvelope(obj, "WorkspaceObservationDryRunResult");
  rejectUnknown(obj, RESULT_KEYS, "WorkspaceObservationDryRunResult");
  const result: WorkspaceObservationDryRunResult = {
    contract: requireContract(obj.contract, "WorkspaceObservationDryRunResult.contract"),
    version: requireVersion(obj.version, "WorkspaceObservationDryRunResult.version"),
    resultId: requireCompactId(obj.resultId, "WorkspaceObservationDryRunResult.resultId"),
    requestId: requireCompactId(obj.requestId, "WorkspaceObservationDryRunResult.requestId"),
    policyId: requireCompactId(obj.policyId, "WorkspaceObservationDryRunResult.policyId"),
    status: requireEnum<WorkspaceObservationDryRunStatus>(obj.status, VALID_DRY_RUN_STATUSES, "WorkspaceObservationDryRunResult.status"),
    acceptedItemIds: requireCompactIdArray(obj.acceptedItemIds, "WorkspaceObservationDryRunResult.acceptedItemIds"),
    deniedItemIds: requireCompactIdArray(obj.deniedItemIds, "WorkspaceObservationDryRunResult.deniedItemIds"),
    missingItemIds: requireCompactIdArray(obj.missingItemIds, "WorkspaceObservationDryRunResult.missingItemIds"),
    oversizedItemIds: requireCompactIdArray(obj.oversizedItemIds, "WorkspaceObservationDryRunResult.oversizedItemIds"),
    unknownItemIds: requireCompactIdArray(obj.unknownItemIds, "WorkspaceObservationDryRunResult.unknownItemIds"),
    inventoryItemIds: requireCompactIdArray(obj.inventoryItemIds, "WorkspaceObservationDryRunResult.inventoryItemIds"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "WorkspaceObservationDryRunResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "WorkspaceObservationDryRunResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "WorkspaceObservationDryRunResult.noRuntimeProofBehavior")
  };
  const bucketedIds = [
    ...result.acceptedItemIds,
    ...result.deniedItemIds,
    ...result.missingItemIds,
    ...result.oversizedItemIds,
    ...result.unknownItemIds
  ];
  rejectDuplicateIds(bucketedIds, "WorkspaceObservationDryRunResult status item ids");
  assertCompactEnvelope(result, "WorkspaceObservationDryRunResult");
  return result;
}

export function parseWorkspaceObservationPolicyText(text: string): WorkspaceObservationPolicy {
  return validateWorkspaceObservationPolicy(parseJsonText(text, "WorkspaceObservationPolicy"));
}

export function parseWorkspaceObservationRequestText(text: string): WorkspaceObservationRequest {
  return validateWorkspaceObservationRequest(parseJsonText(text, "WorkspaceObservationRequest"));
}

export function parseWorkspaceObservationDryRunResultText(text: string): WorkspaceObservationDryRunResult {
  return validateWorkspaceObservationDryRunResult(parseJsonText(text, "WorkspaceObservationDryRunResult"));
}

export function auditWorkspaceObservationDryRun(
  policyData: unknown,
  requestData: unknown,
  inventoryData: unknown
): WorkspaceObservationDryRunResult {
  const policyShape = requireObj(policyData, "WorkspaceObservationPolicy");
  const requestShape = requireObj(requestData, "WorkspaceObservationRequest");
  assertCompactEnvelope(policyShape, "WorkspaceObservationPolicy");
  assertCompactEnvelope(requestShape, "WorkspaceObservationRequest");
  const policyVersion = requireNonEmptyStr(policyShape.version, "WorkspaceObservationPolicy.version");
  const requestVersion = requireNonEmptyStr(requestShape.version, "WorkspaceObservationRequest.version");
  if (policyVersion !== requestVersion) {
    return validateWorkspaceObservationDryRunResult({
      contract: WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
      version: PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
      resultId: `${requireCompactId(requestShape.requestId, "WorkspaceObservationRequest.requestId")}_dry_run`,
      requestId: requireCompactId(requestShape.requestId, "WorkspaceObservationRequest.requestId"),
      policyId: requireCompactId(policyShape.policyId, "WorkspaceObservationPolicy.policyId"),
      status: "failed",
      acceptedItemIds: [],
      deniedItemIds: [],
      missingItemIds: [],
      oversizedItemIds: [],
      unknownItemIds: [],
      inventoryItemIds: [],
      currentBehaviorUnchanged: true,
      proofSurfaceBehaviorUnchanged: true,
      noRuntimeProofBehavior: true
    });
  }
  const policy = validateWorkspaceObservationPolicy(policyData);
  const request = validateWorkspaceObservationRequest(requestData);
  if (!Array.isArray(inventoryData)) throw new Error("WorkspaceObservationInventoryItems must be array");
  const inventoryItems = inventoryData.map((entry, index) => {
    try {
      return validateWorkspaceObservationInventoryItem(entry);
    } catch (error) {
      throw new Error(`WorkspaceObservationInventoryItems[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  const inventoryItemIds = inventoryItems.map((item) => item.itemId);
  const duplicateInventoryIds = new Set(inventoryItemIds.filter((itemId, index) => inventoryItemIds.indexOf(itemId) !== index));
  const requestedPathSet = new Set(request.requestedPaths);
  const inventoryMetadataBytes = JSON.stringify(inventoryItems).length;
  const acceptedItems = inventoryItems.filter((item) => item.status === "accepted");
  const acceptedItemIds = acceptedItems.map((item) => item.itemId);
  const deniedItemIds = inventoryItems.filter((item) => item.status === "denied").map((item) => item.itemId);
  const missingItemIds = inventoryItems.filter((item) => item.status === "missing").map((item) => item.itemId);
  const oversizedItemIds = inventoryItems.filter((item) => item.status === "oversized").map((item) => item.itemId);
  const unknownItemIds = inventoryItems.filter((item) => item.status === "unknown").map((item) => item.itemId);
  const unrequestedPathIds = inventoryItems.filter((item) => !requestedPathSet.has(item.requestedPath)).map((item) => item.itemId);
  const acceptedPolicyViolationIds = acceptedItems
    .filter((item) => !pathAllowedByPolicy(item.normalizedPath, policy))
    .map((item) => item.itemId);
  const deniedMissingReasonIds = inventoryItems
    .filter((item) => item.status === "denied" && item.deniedReason === "none")
    .map((item) => item.itemId);
  const failed = policy.version !== request.version
    || inventoryItems.length > policy.maxInventoryItems
    || inventoryMetadataBytes > policy.maxMetadataBytes
    || duplicateInventoryIds.size > 0
    || unrequestedPathIds.length > 0
    || acceptedPolicyViolationIds.length > 0
    || deniedMissingReasonIds.length > 0;
  let status: WorkspaceObservationDryRunStatus = "partial";
  if (failed) {
    status = "failed";
  } else if (inventoryItems.length > 0 && deniedItemIds.length === inventoryItems.length) {
    status = "denied";
  } else if (acceptedItemIds.length === inventoryItems.length) {
    status = "passed";
  }

  return validateWorkspaceObservationDryRunResult({
    contract: WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
    resultId: `${request.requestId}_dry_run`,
    requestId: request.requestId,
    policyId: policy.policyId,
    status,
    acceptedItemIds: uniqueInOrder(acceptedItemIds),
    deniedItemIds: uniqueInOrder(deniedItemIds),
    missingItemIds: uniqueInOrder(missingItemIds),
    oversizedItemIds: uniqueInOrder(oversizedItemIds),
    unknownItemIds: uniqueInOrder(unknownItemIds),
    inventoryItemIds: uniqueInOrder(inventoryItemIds),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
