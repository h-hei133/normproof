export const TASK_WORKSPACE_CONTRACT_NAME = "normproof.task-workspace";
export const TASK_WORKSPACE_CONTRACT_VERSION = "0";

export type TaskWorkspaceRootPolicy = "relative";
export type TaskWorkspaceArtifactKind =
  | "evidence"
  | "verdict"
  | "ledger"
  | "enforcement"
  | "open_obligations_summary"
  | "report"
  | "trace"
  | "context_bundle"
  | "norm_review_result"
  | "feedback_to_norm_proposal"
  | "sidecar_result";
export type TaskWorkspaceArtifactStatus = "present" | "missing" | "invalid" | "failed";

export type TaskWorkspaceArtifactIndexEntry = {
  artifactId: string;
  kind: TaskWorkspaceArtifactKind;
  relativePath: string;
  required: boolean;
  present: boolean;
  status: TaskWorkspaceArtifactStatus;
  reason: string;
};

export type TaskWorkspaceMetadata = {
  source: string;
  profileId: string;
};

export type TaskWorkspaceV0 = {
  contract: typeof TASK_WORKSPACE_CONTRACT_NAME;
  version: typeof TASK_WORKSPACE_CONTRACT_VERSION;
  workspaceId: string;
  rootPolicy: TaskWorkspaceRootPolicy;
  allowedPrefixes: string[];
  deniedPrefixes: string[];
  artifactIndex: TaskWorkspaceArtifactIndexEntry[];
  metadata: TaskWorkspaceMetadata;
};

const TOP_KEYS = new Set(["contract", "version", "workspaceId", "rootPolicy", "allowedPrefixes", "deniedPrefixes", "artifactIndex", "metadata"]);
const ARTIFACT_KEYS = new Set(["artifactId", "kind", "relativePath", "required", "present", "status", "reason"]);
const METADATA_KEYS = new Set(["source", "profileId"]);
const VALID_ROOT_POLICIES: ReadonlySet<string> = new Set(["relative"]);
const VALID_KINDS: ReadonlySet<string> = new Set([
  "evidence",
  "verdict",
  "ledger",
  "enforcement",
  "open_obligations_summary",
  "report",
  "trace",
  "context_bundle",
  "norm_review_result",
  "feedback_to_norm_proposal",
  "sidecar_result"
]);
const VALID_STATUSES: ReadonlySet<string> = new Set(["present", "missing", "invalid", "failed"]);

function textFromCodes(...codes: number[]): string {
  return String.fromCodePoint(...codes);
}

const FORBIDDEN_SENTINELS: readonly string[] = [
  textFromCodes(82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 80, 65, 80, 69, 82, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 83, 79, 85, 82, 67, 69, 95, 83, 78, 73, 80, 80, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 82, 69, 86, 73, 69, 87, 95, 78, 79, 84, 69, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(68, 73, 70, 70, 95, 67, 79, 78, 84, 69, 78, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(100, 105, 102, 102, 32, 45, 45, 103, 105, 116)
];

function rejectUnknown(obj: Record<string, unknown>, allowed: ReadonlySet<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name} unknown field: ${key}`);
  }
}

function requireObj(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${name} must be an object`);
  }
  return value as Record<string, unknown>;
}

function requireStr(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} must be non-empty string`);
  }
  return value;
}

function requireBool(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${name} must be a boolean`);
  return value;
}

function requireStringArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  return value.map((item, index) => requireStr(item, `${name}[${index}]`));
}

function rejectSentinels(json: string): void {
  for (const sentinel of FORBIDDEN_SENTINELS) {
    if (json.includes(sentinel)) throw new Error("TaskWorkspace must not contain raw content sentinel");
  }
}

function hasParentTraversal(path: string): boolean {
  return path.split("/").some((part) => part === "..");
}

function validateRelativePath(path: string, allowedPrefixes: string[], deniedPrefixes: string[]): void {
  if (path.startsWith("/") || /^[A-Za-z]:[\\/]/.test(path)) throw new Error("TaskWorkspace artifact relativePath must not be an absolute path");
  if (hasParentTraversal(path)) throw new Error("TaskWorkspace artifact relativePath must not contain parent traversal");
  if (deniedPrefixes.some((prefix) => path.startsWith(prefix))) throw new Error("TaskWorkspace artifact relativePath uses denied prefix");
  if (allowedPrefixes.length > 0 && !allowedPrefixes.some((prefix) => path.startsWith(prefix))) {
    throw new Error("TaskWorkspace artifact relativePath must use an allowed prefix");
  }
}

function validateArtifact(value: unknown, index: number, allowedPrefixes: string[], deniedPrefixes: string[]): TaskWorkspaceArtifactIndexEntry {
  const obj = requireObj(value, `TaskWorkspace.artifactIndex[${index}]`);
  rejectUnknown(obj, ARTIFACT_KEYS, `TaskWorkspace.artifactIndex[${index}]`);
  const kind = requireStr(obj.kind, `TaskWorkspace.artifactIndex[${index}].kind`);
  if (!VALID_KINDS.has(kind)) throw new Error(`TaskWorkspace.artifactIndex[${index}].kind must be one of ${[...VALID_KINDS].join(", ")}`);
  const status = requireStr(obj.status, `TaskWorkspace.artifactIndex[${index}].status`);
  if (!VALID_STATUSES.has(status)) throw new Error(`TaskWorkspace.artifactIndex[${index}].status must be one of ${[...VALID_STATUSES].join(", ")}`);
  const relativePath = requireStr(obj.relativePath, `TaskWorkspace.artifactIndex[${index}].relativePath`);
  validateRelativePath(relativePath, allowedPrefixes, deniedPrefixes);
  return {
    artifactId: requireStr(obj.artifactId, `TaskWorkspace.artifactIndex[${index}].artifactId`),
    kind: kind as TaskWorkspaceArtifactKind,
    relativePath,
    required: requireBool(obj.required, `TaskWorkspace.artifactIndex[${index}].required`),
    present: requireBool(obj.present, `TaskWorkspace.artifactIndex[${index}].present`),
    status: status as TaskWorkspaceArtifactStatus,
    reason: requireStr(obj.reason, `TaskWorkspace.artifactIndex[${index}].reason`)
  };
}

export function validateTaskWorkspace(data: unknown): TaskWorkspaceV0 {
  const obj = requireObj(data, "TaskWorkspace");
  rejectUnknown(obj, TOP_KEYS, "TaskWorkspace");
  const contract = requireStr(obj.contract, "TaskWorkspace.contract");
  if (contract !== TASK_WORKSPACE_CONTRACT_NAME) throw new Error(`TaskWorkspace.contract must be ${TASK_WORKSPACE_CONTRACT_NAME}`);
  const version = requireStr(obj.version, "TaskWorkspace.version");
  if (version !== TASK_WORKSPACE_CONTRACT_VERSION) throw new Error(`TaskWorkspace.version must be ${TASK_WORKSPACE_CONTRACT_VERSION}`);
  const rootPolicy = requireStr(obj.rootPolicy, "TaskWorkspace.rootPolicy");
  if (!VALID_ROOT_POLICIES.has(rootPolicy)) throw new Error(`TaskWorkspace.rootPolicy must be one of ${[...VALID_ROOT_POLICIES].join(", ")}`);
  const allowedPrefixes = requireStringArray(obj.allowedPrefixes, "TaskWorkspace.allowedPrefixes");
  const deniedPrefixes = requireStringArray(obj.deniedPrefixes, "TaskWorkspace.deniedPrefixes");

  if (!Array.isArray(obj.artifactIndex)) throw new Error("TaskWorkspace.artifactIndex must be array");
  const artifactIndex = obj.artifactIndex.map((entry, index) => validateArtifact(entry, index, allowedPrefixes, deniedPrefixes));
  const seenArtifactIds = new Set<string>();
  for (const entry of artifactIndex) {
    if (seenArtifactIds.has(entry.artifactId)) throw new Error(`TaskWorkspace duplicate artifact id: ${entry.artifactId}`);
    seenArtifactIds.add(entry.artifactId);
  }

  const metadataObj = requireObj(obj.metadata, "TaskWorkspace.metadata");
  rejectUnknown(metadataObj, METADATA_KEYS, "TaskWorkspace.metadata");

  const workspace: TaskWorkspaceV0 = {
    contract: TASK_WORKSPACE_CONTRACT_NAME,
    version: TASK_WORKSPACE_CONTRACT_VERSION,
    workspaceId: requireStr(obj.workspaceId, "TaskWorkspace.workspaceId"),
    rootPolicy: rootPolicy as TaskWorkspaceRootPolicy,
    allowedPrefixes,
    deniedPrefixes,
    artifactIndex,
    metadata: {
      source: requireStr(metadataObj.source, "TaskWorkspace.metadata.source"),
      profileId: requireStr(metadataObj.profileId, "TaskWorkspace.metadata.profileId")
    }
  };

  const json = JSON.stringify(workspace);
  if (json.length > 100_000) throw new Error("TaskWorkspace must be compact");
  rejectSentinels(json);
  return workspace;
}
