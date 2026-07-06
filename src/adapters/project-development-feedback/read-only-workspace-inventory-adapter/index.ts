import { lstat, realpath } from "node:fs/promises";
import { isAbsolute, normalize, relative, resolve } from "node:path";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
  validateReadOnlyWorkspaceInventoryAdapterPolicy,
  validateReadOnlyWorkspaceInventoryAdapterRequest,
  validateReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryAdapterPolicy,
  type ReadOnlyWorkspaceInventoryAdapterRequest,
  type ReadOnlyWorkspaceInventoryAdapterResult,
  type ReadOnlyWorkspaceInventoryDeniedReason,
  type ReadOnlyWorkspaceInventoryItem,
  type ReadOnlyWorkspaceInventoryItemKind,
  type ReadOnlyWorkspaceInventoryItemStatus
} from "../../../contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";

export type ReadOnlyWorkspaceInventoryAdapterInput = {
  adapterRunId: string;
  workspaceBasePath: string;
  policy: ReadOnlyWorkspaceInventoryAdapterPolicy;
  request: ReadOnlyWorkspaceInventoryAdapterRequest;
  createdAt: string;
  maxItemBytes?: number;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function requireCompactId(value: unknown, name: string): string {
  if (typeof value !== "string" || !COMPACT_IDENTIFIER.test(value)) {
    throw new Error(`${name} must be a compact identifier`);
  }
  return value;
}

function requireIsoTimestamp(value: unknown, name: string): string {
  if (typeof value !== "string" || !ISO_TIMESTAMP_WITH_TZ.test(value)) {
    throw new Error(`${name} must be an ISO timestamp with timezone marker`);
  }
  return value;
}

function requireWorkspaceBasePath(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error("workspaceBasePath must be a non-empty string");
  }
  return value;
}

function requireOptionalPositiveInteger(value: unknown, name: string): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be an integer greater than zero`);
  }
  return value;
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

function normalizeRequestedPath(path: string): string {
  const normalizedPath = normalize(path).replace(/\\/g, "/");
  return normalizedPath === "." ? "." : normalizedPath.replace(/^\.\//, "");
}

function isContainedPath(basePath: string, candidatePath: string): boolean {
  const offset = relative(basePath, candidatePath);
  return offset === "" || (!offset.startsWith("..") && !isAbsolute(offset));
}

function itemIdForPath(requestedPath: string, index: number): string {
  const slug = requestedPath
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
  return `item_${slug || "workspace"}_${index + 1}`;
}

function makeItem(
  requestedPath: string,
  normalizedPath: string,
  index: number,
  itemKind: ReadOnlyWorkspaceInventoryItemKind,
  exists: boolean,
  declaredSizeBytes: number,
  status: ReadOnlyWorkspaceInventoryItemStatus,
  deniedReason: ReadOnlyWorkspaceInventoryDeniedReason
): ReadOnlyWorkspaceInventoryItem {
  return {
    itemId: itemIdForPath(requestedPath, index),
    requestedPath,
    normalizedPath,
    itemKind,
    exists,
    declaredSizeBytes,
    hashStrategy: "none",
    hashValue: "",
    status,
    deniedReason,
    rawContentAllowed: false
  };
}

function deniedItem(
  requestedPath: string,
  normalizedPath: string,
  index: number,
  deniedReason: ReadOnlyWorkspaceInventoryDeniedReason,
  itemKind: ReadOnlyWorkspaceInventoryItemKind = "unknown",
  exists = false,
  declaredSizeBytes = 0
): ReadOnlyWorkspaceInventoryItem {
  return makeItem(requestedPath, normalizedPath, index, itemKind, exists, declaredSizeBytes, "denied", deniedReason);
}

function metadataEstimate(items: readonly ReadOnlyWorkspaceInventoryItem[]): number {
  return JSON.stringify(items).length;
}

function isNotFound(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: unknown }).code === "ENOENT";
}

async function observePath(
  basePath: string,
  requestedPath: string,
  normalizedPath: string,
  index: number,
  maxItemBytes: number | undefined
): Promise<ReadOnlyWorkspaceInventoryItem> {
  const parts = normalizedPath === "." ? [] : normalizedPath.split("/").filter((part) => part.length > 0);
  let currentPath = basePath;
  let currentStats = await lstat(basePath);

  if (parts.length === 0) {
    return makeItem(requestedPath, normalizedPath, index, "directory", true, currentStats.size, "accepted", "none");
  }

  for (let partIndex = 0; partIndex < parts.length; partIndex += 1) {
    currentPath = resolve(currentPath, parts[partIndex]!);
    try {
      currentStats = await lstat(currentPath);
    } catch (error) {
      if (isNotFound(error)) {
        return makeItem(requestedPath, normalizedPath, index, "unknown", false, 0, "missing", "none");
      }
      throw error;
    }

    if (currentStats.isSymbolicLink()) {
      return deniedItem(requestedPath, normalizedPath, index, "symlink_not_allowed", "symlink", true, currentStats.size);
    }

    if (partIndex < parts.length - 1 && !currentStats.isDirectory()) {
      return deniedItem(requestedPath, normalizedPath, index, "unsupported_kind", "unknown", true, currentStats.size);
    }
  }

  if (currentStats.isFile()) {
    if (maxItemBytes !== undefined && currentStats.size > maxItemBytes) {
      return makeItem(requestedPath, normalizedPath, index, "file", true, currentStats.size, "oversized", "none");
    }
    return makeItem(requestedPath, normalizedPath, index, "file", true, currentStats.size, "accepted", "none");
  }

  if (currentStats.isDirectory()) {
    return makeItem(requestedPath, normalizedPath, index, "directory", true, currentStats.size, "accepted", "none");
  }

  return deniedItem(requestedPath, normalizedPath, index, "unsupported_kind", "unknown", true, currentStats.size);
}

function resultStatus(
  items: readonly ReadOnlyWorkspaceInventoryItem[],
  itemLimitExceeded: boolean,
  metadataLimitExceeded: boolean
): ReadOnlyWorkspaceInventoryAdapterResult["status"] {
  if (itemLimitExceeded || metadataLimitExceeded) return "failed";
  if (items.some((item) => item.status === "denied")) return "blocked";
  if (items.some((item) => item.status === "missing" || item.status === "oversized" || item.status === "unknown")) return "partial";
  return "passed";
}

export async function observeReadOnlyWorkspaceInventory(
  input: ReadOnlyWorkspaceInventoryAdapterInput
): Promise<ReadOnlyWorkspaceInventoryAdapterResult> {
  const adapterRunId = requireCompactId(input.adapterRunId, "adapterRunId");
  requireWorkspaceBasePath(input.workspaceBasePath);
  requireIsoTimestamp(input.createdAt, "createdAt");
  const maxItemBytes = requireOptionalPositiveInteger(input.maxItemBytes, "maxItemBytes");
  const policy = validateReadOnlyWorkspaceInventoryAdapterPolicy(input.policy);
  const request = validateReadOnlyWorkspaceInventoryAdapterRequest(input.request);
  const workspaceBasePath = await realpath(resolve(input.workspaceBasePath));
  const sortedRequestedPaths = [...request.requestedPaths].sort((left, right) => left.localeCompare(right));
  const items: ReadOnlyWorkspaceInventoryItem[] = [];
  let itemLimitExceeded = false;
  let metadataLimitExceeded = false;

  for (let index = 0; index < sortedRequestedPaths.length; index += 1) {
    const requestedPath = sortedRequestedPaths[index]!;
    const normalizedPath = normalizeRequestedPath(requestedPath);

    if (index >= policy.maxInventoryItems) {
      itemLimitExceeded = true;
      items.push(deniedItem(requestedPath, normalizedPath, index, "over_item_limit"));
      continue;
    }

    if (metadataLimitExceeded) {
      items.push(deniedItem(requestedPath, normalizedPath, index, "over_metadata_limit"));
      continue;
    }

    const absolutePath = resolve(workspaceBasePath, normalizedPath);
    let item: ReadOnlyWorkspaceInventoryItem;

    if (!isContainedPath(workspaceBasePath, absolutePath)) {
      item = deniedItem(requestedPath, normalizedPath, index, "path_escape");
    } else if (!pathAllowedByPolicy(normalizedPath, policy)) {
      item = deniedItem(requestedPath, normalizedPath, index, "denied_pattern");
    } else {
      item = await observePath(workspaceBasePath, requestedPath, normalizedPath, index, maxItemBytes);
    }

    if (metadataEstimate([...items, item]) > policy.maxMetadataBytes) {
      metadataLimitExceeded = true;
      items.push(deniedItem(requestedPath, normalizedPath, index, "over_metadata_limit"));
    } else {
      items.push(item);
    }
  }

  const result = {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    resultId: `${adapterRunId}_result`,
    requestId: request.requestId,
    policyId: policy.policyId,
    status: resultStatus(items, itemLimitExceeded, metadataLimitExceeded),
    items,
    acceptedItemIds: items.filter((item) => item.status === "accepted").map((item) => item.itemId),
    deniedItemIds: items.filter((item) => item.status === "denied").map((item) => item.itemId),
    missingItemIds: items.filter((item) => item.status === "missing").map((item) => item.itemId),
    oversizedItemIds: items.filter((item) => item.status === "oversized").map((item) => item.itemId),
    unknownItemIds: items.filter((item) => item.status === "unknown").map((item) => item.itemId),
    metadataByteEstimate: metadataEstimate(items),
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };

  return validateReadOnlyWorkspaceInventoryAdapterResult(result);
}
