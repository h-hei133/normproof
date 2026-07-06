import type {
  ProjectDevelopmentEvidenceAdapterBridgeAuditResult,
  ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor,
  ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult
} from "../evidence-adapter-bridge-plan-contracts/index.js";
import type {
  HostObservationIntakeConsistencyAuditResult,
  HostObservationIntakeEnvelope,
  HostObservationLinkAuditResult
} from "../host-observation-intake-contracts/index.js";
import type {
  HostResumeResponseConsistencyAuditResult,
  HostResumeResponseEnvelope,
  HostResumeSessionEnvelope
} from "../host-resume-protocol-contracts/index.js";
import type {
  WorkspaceObservationDryRunResult,
  WorkspaceObservationInventoryItem
} from "../workspace-observation-design-contracts/index.js";

export const PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME =
  "project_development_controlled_scaffold_metadata_verifier" as const;
export const PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION = "0.76" as const;

export type ProjectDevelopmentControlledScaffoldMetadataVerifierAuditStatus = "passed" | "partial" | "blocked" | "failed";
export type ProjectDevelopmentControlledScaffoldMetadataVerifierStatus = "verified" | "partial" | "blocked" | "failed";
export type ProjectDevelopmentControlledScaffoldMetadataVerifierIssueKind =
  | "id_mismatch"
  | "missing_link"
  | "unsafe_metadata"
  | "audit_failed"
  | "audit_blocked"
  | "audit_partial"
  | "proof_surface_violation"
  | "unsupported_state";
export type ProjectDevelopmentControlledScaffoldMetadataVerifierIssueSeverity = "info" | "warning" | "blocking";

export type ProjectDevelopmentControlledScaffoldMetadataVerifierInput = {
  contract: typeof PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION;
  verifierInputId: string;
  runId: string;
  sessionId: string;
  loopId: string;
  sourceResultId: string;
  sourcePacketId: string;
  resumeSessionId: string;
  resumeResponseId: string;
  observationIntakeId: string;
  workspaceDryRunResultId: string;
  bridgePlanId: string;
  bridgeAuditStatus: ProjectDevelopmentControlledScaffoldMetadataVerifierAuditStatus;
  pointerDescriptorAuditStatus: ProjectDevelopmentControlledScaffoldMetadataVerifierAuditStatus;
  createdAt: string;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProjectDevelopmentControlledScaffoldMetadataVerifierIssue = {
  issueId: string;
  issueKind: ProjectDevelopmentControlledScaffoldMetadataVerifierIssueKind;
  relatedId: string;
  severity: ProjectDevelopmentControlledScaffoldMetadataVerifierIssueSeverity;
  message: string;
  rawContentAllowed: false;
};

export type ProjectDevelopmentControlledScaffoldMetadataVerifierResult = {
  contract: typeof PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION;
  verifierResultId: string;
  verifierInputId: string;
  status: ProjectDevelopmentControlledScaffoldMetadataVerifierStatus;
  verifiedLinkIds: string[];
  missingLinkIds: string[];
  inconsistentLinkIds: string[];
  unsafeMetadataIds: string[];
  issues: ProjectDevelopmentControlledScaffoldMetadataVerifierIssue[];
  finalCanFinalize: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;

const INPUT_KEYS = new Set([
  "contract",
  "version",
  "verifierInputId",
  "runId",
  "sessionId",
  "loopId",
  "sourceResultId",
  "sourcePacketId",
  "resumeSessionId",
  "resumeResponseId",
  "observationIntakeId",
  "workspaceDryRunResultId",
  "bridgePlanId",
  "bridgeAuditStatus",
  "pointerDescriptorAuditStatus",
  "createdAt",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const ISSUE_KEYS = new Set(["issueId", "issueKind", "relatedId", "severity", "message", "rawContentAllowed"]);
const RESULT_KEYS = new Set([
  "contract",
  "version",
  "verifierResultId",
  "verifierInputId",
  "status",
  "verifiedLinkIds",
  "missingLinkIds",
  "inconsistentLinkIds",
  "unsafeMetadataIds",
  "issues",
  "finalCanFinalize",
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

const VALID_AUDIT_STATUSES: ProjectDevelopmentControlledScaffoldMetadataVerifierAuditStatus[] = [
  "passed",
  "partial",
  "blocked",
  "failed"
];
const VALID_RESULT_STATUSES: ProjectDevelopmentControlledScaffoldMetadataVerifierStatus[] = [
  "verified",
  "partial",
  "blocked",
  "failed"
];
const VALID_ISSUE_KINDS: ProjectDevelopmentControlledScaffoldMetadataVerifierIssueKind[] = [
  "id_mismatch",
  "missing_link",
  "unsafe_metadata",
  "audit_failed",
  "audit_blocked",
  "audit_partial",
  "proof_surface_violation",
  "unsupported_state"
];
const VALID_SEVERITIES: ProjectDevelopmentControlledScaffoldMetadataVerifierIssueSeverity[] = ["info", "warning", "blocking"];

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

function requireContract(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME {
  if (value !== PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME) throw new Error(`${name} has unsupported contract`);
  return PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME;
}

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION) throw new Error(`${name} has unsupported version`);
  return PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION;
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

function messageClaimsForbiddenState(message: string): string | undefined {
  const normalized = message.toLowerCase();
  if (/\bmetadata\s+is\s+proof evidence\b/.test(normalized) || /\bcounts\s+as\s+proof evidence\b/.test(normalized)) return "proof evidence";
  if (/\bobligations?\s+(?:are\s+)?closed\b/.test(normalized) || /\bcloses?\s+(?:the\s+)?obligations?\b/.test(normalized)) {
    return "obligations";
  }
  if (/\breal task complete\b/.test(normalized) || /\breal task completion\b/.test(normalized)) return "real task";
  return undefined;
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

function scanUnsafeMetadata(value: unknown, path = "metadata"): string[] {
  const unsafeIds: string[] = [];
  if (typeof value === "string") {
    if (FORBIDDEN_SENTINELS.some((sentinel) => value.includes(sentinel)) || messageClaimsForbiddenState(value)) unsafeIds.push(path);
    return unsafeIds;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => unsafeIds.push(...scanUnsafeMetadata(item, `${path}_${index}`)));
    return unsafeIds;
  }
  if (typeof value !== "object" || value === null) return unsafeIds;
  for (const [key, child] of Object.entries(value)) {
    if (RAW_CONTENT_CARRIER_KEYS.has(key)) unsafeIds.push(`${path}_${key}`);
    if (key === "rawContentAllowed" && child !== false) unsafeIds.push(`${path}_${key}`);
    unsafeIds.push(...scanUnsafeMetadata(child, `${path}_${key}`));
  }
  return unsafeIds;
}

export function validateProjectDevelopmentControlledScaffoldMetadataVerifierInput(
  data: unknown
): ProjectDevelopmentControlledScaffoldMetadataVerifierInput {
  const obj = requireObj(data, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput");
  assertCompactEnvelope(obj, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput");
  rejectUnknown(obj, INPUT_KEYS, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput");
  return {
    contract: requireContract(obj.contract, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.contract"),
    version: requireVersion(obj.version, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.version"),
    verifierInputId: requireCompactId(obj.verifierInputId, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.verifierInputId"),
    runId: requireCompactId(obj.runId, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.runId"),
    sessionId: requireCompactId(obj.sessionId, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.sessionId"),
    loopId: requireCompactId(obj.loopId, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.loopId"),
    sourceResultId: requireCompactId(obj.sourceResultId, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.sourceResultId"),
    sourcePacketId: requireCompactId(obj.sourcePacketId, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.sourcePacketId"),
    resumeSessionId: requireCompactId(obj.resumeSessionId, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.resumeSessionId"),
    resumeResponseId: requireCompactId(obj.resumeResponseId, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.resumeResponseId"),
    observationIntakeId: requireCompactId(obj.observationIntakeId, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.observationIntakeId"),
    workspaceDryRunResultId: requireCompactId(
      obj.workspaceDryRunResultId,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.workspaceDryRunResultId"
    ),
    bridgePlanId: requireCompactId(obj.bridgePlanId, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.bridgePlanId"),
    bridgeAuditStatus: requireEnum<ProjectDevelopmentControlledScaffoldMetadataVerifierAuditStatus>(
      obj.bridgeAuditStatus,
      VALID_AUDIT_STATUSES,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.bridgeAuditStatus"
    ),
    pointerDescriptorAuditStatus: requireEnum<ProjectDevelopmentControlledScaffoldMetadataVerifierAuditStatus>(
      obj.pointerDescriptorAuditStatus,
      VALID_AUDIT_STATUSES,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.pointerDescriptorAuditStatus"
    ),
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.createdAt"),
    currentBehaviorUnchanged: requireTrue(
      obj.currentBehaviorUnchanged,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.currentBehaviorUnchanged"
    ),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(
      obj.noRuntimeProofBehavior,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierInput.noRuntimeProofBehavior"
    )
  };
}

export function validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue(
  data: unknown
): ProjectDevelopmentControlledScaffoldMetadataVerifierIssue {
  const obj = requireObj(data, "ProjectDevelopmentControlledScaffoldMetadataVerifierIssue");
  assertCompactEnvelope(obj, "ProjectDevelopmentControlledScaffoldMetadataVerifierIssue");
  rejectUnknown(obj, ISSUE_KEYS, "ProjectDevelopmentControlledScaffoldMetadataVerifierIssue");
  const message = requireCompactText(obj.message, "ProjectDevelopmentControlledScaffoldMetadataVerifierIssue.message");
  const forbiddenClaim = messageClaimsForbiddenState(message);
  if (forbiddenClaim) throw new Error(`ProjectDevelopmentControlledScaffoldMetadataVerifierIssue.message must not claim ${forbiddenClaim}`);
  return {
    issueId: requireCompactId(obj.issueId, "ProjectDevelopmentControlledScaffoldMetadataVerifierIssue.issueId"),
    issueKind: requireEnum<ProjectDevelopmentControlledScaffoldMetadataVerifierIssueKind>(
      obj.issueKind,
      VALID_ISSUE_KINDS,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierIssue.issueKind"
    ),
    relatedId: requireCompactId(obj.relatedId, "ProjectDevelopmentControlledScaffoldMetadataVerifierIssue.relatedId"),
    severity: requireEnum<ProjectDevelopmentControlledScaffoldMetadataVerifierIssueSeverity>(
      obj.severity,
      VALID_SEVERITIES,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierIssue.severity"
    ),
    message,
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProjectDevelopmentControlledScaffoldMetadataVerifierIssue.rawContentAllowed")
  };
}

export function validateProjectDevelopmentControlledScaffoldMetadataVerifierResult(
  data: unknown
): ProjectDevelopmentControlledScaffoldMetadataVerifierResult {
  const obj = requireObj(data, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult");
  assertCompactEnvelope(obj, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult");
  rejectUnknown(obj, RESULT_KEYS, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult");
  if (!Array.isArray(obj.issues)) throw new Error("ProjectDevelopmentControlledScaffoldMetadataVerifierResult.issues must be array");
  const issues = obj.issues.map((issue, index) => {
    try {
      return validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue(issue);
    } catch (error) {
      throw new Error(
        `ProjectDevelopmentControlledScaffoldMetadataVerifierResult.issues[${index}] ${error instanceof Error ? error.message : String(error)}`
      );
    }
  });
  rejectDuplicateIds(
    issues.map((issue) => issue.issueId),
    "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.issues"
  );
  return {
    contract: requireContract(obj.contract, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.contract"),
    version: requireVersion(obj.version, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.version"),
    verifierResultId: requireCompactId(obj.verifierResultId, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.verifierResultId"),
    verifierInputId: requireCompactId(obj.verifierInputId, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.verifierInputId"),
    status: requireEnum<ProjectDevelopmentControlledScaffoldMetadataVerifierStatus>(
      obj.status,
      VALID_RESULT_STATUSES,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.status"
    ),
    verifiedLinkIds: requireCompactIdArray(obj.verifiedLinkIds, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.verifiedLinkIds"),
    missingLinkIds: requireCompactIdArray(obj.missingLinkIds, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.missingLinkIds"),
    inconsistentLinkIds: requireCompactIdArray(
      obj.inconsistentLinkIds,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.inconsistentLinkIds"
    ),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.unsafeMetadataIds"),
    issues,
    finalCanFinalize: requireFalse(obj.finalCanFinalize, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.finalCanFinalize"),
    currentBehaviorUnchanged: requireTrue(
      obj.currentBehaviorUnchanged,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.currentBehaviorUnchanged"
    ),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(
      obj.noRuntimeProofBehavior,
      "ProjectDevelopmentControlledScaffoldMetadataVerifierResult.noRuntimeProofBehavior"
    )
  };
}

export function parseProjectDevelopmentControlledScaffoldMetadataVerifierInputText(
  text: string
): ProjectDevelopmentControlledScaffoldMetadataVerifierInput {
  return validateProjectDevelopmentControlledScaffoldMetadataVerifierInput(
    parseJsonText(text, "ProjectDevelopmentControlledScaffoldMetadataVerifierInput")
  );
}

export function parseProjectDevelopmentControlledScaffoldMetadataVerifierResultText(
  text: string
): ProjectDevelopmentControlledScaffoldMetadataVerifierResult {
  return validateProjectDevelopmentControlledScaffoldMetadataVerifierResult(
    parseJsonText(text, "ProjectDevelopmentControlledScaffoldMetadataVerifierResult")
  );
}

type VerifierAccumulator = {
  verifiedLinkIds: string[];
  missingLinkIds: string[];
  inconsistentLinkIds: string[];
  unsafeMetadataIds: string[];
  issues: ProjectDevelopmentControlledScaffoldMetadataVerifierIssue[];
};

function addIssue(
  acc: VerifierAccumulator,
  issueKind: ProjectDevelopmentControlledScaffoldMetadataVerifierIssueKind,
  relatedId: string,
  severity: ProjectDevelopmentControlledScaffoldMetadataVerifierIssueSeverity,
  message: string
): void {
  const issueId = `issue_${issueKind}_${relatedId}`;
  if (acc.issues.some((issue) => issue.issueId === issueId)) return;
  acc.issues.push({
    issueId,
    issueKind,
    relatedId,
    severity,
    message,
    rawContentAllowed: false
  });
}

function checkLink(acc: VerifierAccumulator, linkId: string, expected: string, actuals: string[]): void {
  if (actuals.every((actual) => actual === expected)) {
    acc.verifiedLinkIds.push(linkId);
    return;
  }
  acc.inconsistentLinkIds.push(linkId);
  addIssue(acc, "id_mismatch", linkId, "blocking", "Compact metadata ids are inconsistent.");
}

function addAuditStatusIssue(
  acc: VerifierAccumulator,
  relatedId: string,
  status: string,
  blockedStatus = "blocked"
): void {
  if (status === "failed") {
    addIssue(acc, "audit_failed", relatedId, "blocking", "Compact audit reported failed status.");
  } else if (status === blockedStatus) {
    addIssue(acc, "audit_blocked", relatedId, "blocking", "Compact audit reported blocked status.");
  } else if (status === "partial") {
    addIssue(acc, "audit_partial", relatedId, "warning", "Compact audit reported partial status.");
  }
}

function metadataFlagsUnchanged(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return true;
  const obj = value as Record<string, unknown>;
  if ("currentBehaviorUnchanged" in obj && obj.currentBehaviorUnchanged !== true) return false;
  if ("proofSurfaceBehaviorUnchanged" in obj && obj.proofSurfaceBehaviorUnchanged !== true) return false;
  if ("noRuntimeProofBehavior" in obj && obj.noRuntimeProofBehavior !== true) return false;
  return true;
}

export function verifyProjectDevelopmentControlledScaffoldMetadata(
  inputData: unknown,
  resumeSession: HostResumeSessionEnvelope,
  resumeResponse: HostResumeResponseEnvelope,
  resumeResponseConsistencyAudit: HostResumeResponseConsistencyAuditResult,
  observationIntake: HostObservationIntakeEnvelope,
  observationLinkAudit: HostObservationLinkAuditResult,
  observationIntakeConsistencyAudit: HostObservationIntakeConsistencyAuditResult,
  workspaceDryRunResult: WorkspaceObservationDryRunResult,
  workspaceInventoryItems: WorkspaceObservationInventoryItem[],
  bridgePlan: ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  bridgeAudit: ProjectDevelopmentEvidenceAdapterBridgeAuditResult,
  pointerDescriptors: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor[],
  pointerDescriptorAudit: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult
): ProjectDevelopmentControlledScaffoldMetadataVerifierResult {
  const input = validateProjectDevelopmentControlledScaffoldMetadataVerifierInput(inputData);
  const acc: VerifierAccumulator = {
    verifiedLinkIds: [],
    missingLinkIds: [],
    inconsistentLinkIds: [],
    unsafeMetadataIds: [],
    issues: []
  };

  checkLink(acc, "run_id", input.runId, [resumeSession.runId, resumeResponse.runId, observationIntake.runId]);
  checkLink(acc, "session_id", input.sessionId, [resumeSession.sessionId, resumeResponse.sessionId, observationIntake.sessionId]);
  checkLink(acc, "loop_id", input.loopId, [resumeSession.loopId, resumeResponse.loopId, observationIntake.loopId]);
  checkLink(acc, "source_result", input.sourceResultId, [resumeSession.sourceResultId]);
  checkLink(acc, "source_packet", input.sourcePacketId, [resumeSession.sourcePacketId]);
  checkLink(acc, "resume_session", input.resumeSessionId, [
    resumeSession.resumeSessionId,
    resumeResponse.resumeSessionId,
    resumeResponseConsistencyAudit.resumeSessionId,
    observationIntake.resumeSessionId,
    observationLinkAudit.resumeSessionId,
    observationIntakeConsistencyAudit.resumeSessionId
  ]);
  checkLink(acc, "resume_response", input.resumeResponseId, [
    resumeResponse.responseId,
    resumeResponseConsistencyAudit.responseId,
    observationIntake.responseId
  ]);
  checkLink(acc, "observation_intake", input.observationIntakeId, [
    observationIntake.intakeId,
    observationLinkAudit.intakeId,
    observationIntakeConsistencyAudit.intakeId
  ]);
  checkLink(acc, "workspace_dry_run", input.workspaceDryRunResultId, [workspaceDryRunResult.resultId]);
  checkLink(acc, "bridge_plan", input.bridgePlanId, [bridgePlan.bridgePlanId, bridgeAudit.bridgePlanId]);

  const observationIds = new Set(observationIntake.observations.map((observation) => observation.observationId));
  const inventoryIds = new Set(workspaceInventoryItems.map((item) => item.itemId));
  const dryRunInventoryIds = new Set(workspaceDryRunResult.inventoryItemIds);
  for (const observationId of bridgePlan.sourceObservationIds.filter((id) => !id.startsWith("pending_"))) {
    if (!observationIds.has(observationId)) {
      acc.missingLinkIds.push(observationId);
      addIssue(acc, "missing_link", observationId, "blocking", "Bridge plan observation link is missing.");
    }
  }
  for (const inventoryId of bridgePlan.sourceInventoryItemIds.filter((id) => id !== "pending_inventory")) {
    if (!inventoryIds.has(inventoryId) || !dryRunInventoryIds.has(inventoryId)) {
      acc.missingLinkIds.push(inventoryId);
      addIssue(acc, "missing_link", inventoryId, "blocking", "Bridge plan inventory link is missing.");
    }
  }

  const bridgeItemIds = new Set(bridgePlan.items.map((item) => item.bridgeItemId));
  for (const descriptor of pointerDescriptors) {
    if (!bridgeItemIds.has(descriptor.bridgeItemId)) {
      acc.missingLinkIds.push(descriptor.bridgeItemId);
      addIssue(acc, "missing_link", descriptor.bridgeItemId, "blocking", "Pointer descriptor bridge item link is missing.");
    }
  }
  if (pointerDescriptorAudit.checkedDescriptorIds.length > 0) acc.verifiedLinkIds.push("pointer_descriptors");

  addAuditStatusIssue(acc, "resume_response_audit", resumeResponseConsistencyAudit.status);
  addAuditStatusIssue(acc, "observation_link_audit", observationLinkAudit.status);
  addAuditStatusIssue(acc, "observation_intake_audit", observationIntakeConsistencyAudit.status);
  addAuditStatusIssue(acc, "workspace_dry_run", workspaceDryRunResult.status, "denied");
  addAuditStatusIssue(acc, "bridge_audit", bridgeAudit.status);
  addAuditStatusIssue(acc, "bridge_audit_input", input.bridgeAuditStatus);
  addAuditStatusIssue(acc, "pointer_descriptor_audit", pointerDescriptorAudit.status);
  addAuditStatusIssue(acc, "pointer_descriptor_audit_input", input.pointerDescriptorAuditStatus);

  const metadataObjects = [
    input,
    resumeSession,
    resumeResponse,
    resumeResponseConsistencyAudit,
    observationIntake,
    observationLinkAudit,
    observationIntakeConsistencyAudit,
    workspaceDryRunResult,
    ...workspaceInventoryItems,
    bridgePlan,
    bridgeAudit,
    ...pointerDescriptors,
    pointerDescriptorAudit
  ];
  if (!metadataObjects.every(metadataFlagsUnchanged)) {
    acc.unsafeMetadataIds.push("metadata_flags");
    addIssue(acc, "proof_surface_violation", "metadata_flags", "blocking", "Metadata safety flags are not true.");
  }

  acc.unsafeMetadataIds.push(...metadataObjects.flatMap((value, index) => scanUnsafeMetadata(value, `metadata_${index}`)));
  if (acc.unsafeMetadataIds.length > 0) {
    addIssue(acc, "unsafe_metadata", "unsafe_metadata", "blocking", "Compact metadata contains unsafe content or claims.");
  }

  const failed = acc.inconsistentLinkIds.length > 0 || acc.unsafeMetadataIds.length > 0 || acc.issues.some((issue) => issue.issueKind === "audit_failed");
  const blocked =
    !failed &&
    (acc.missingLinkIds.length > 0 ||
      acc.issues.some((issue) => issue.issueKind === "audit_blocked" || (issue.severity === "blocking" && issue.issueKind !== "audit_partial")));
  const partial = !failed && !blocked && acc.issues.some((issue) => issue.issueKind === "audit_partial");
  const status: ProjectDevelopmentControlledScaffoldMetadataVerifierStatus = failed
    ? "failed"
    : blocked
      ? "blocked"
      : partial
        ? "partial"
        : "verified";

  return validateProjectDevelopmentControlledScaffoldMetadataVerifierResult({
    contract: PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION,
    verifierResultId: `${input.verifierInputId}_result`,
    verifierInputId: input.verifierInputId,
    status,
    verifiedLinkIds: uniqueInOrder(acc.verifiedLinkIds),
    missingLinkIds: uniqueInOrder(acc.missingLinkIds),
    inconsistentLinkIds: uniqueInOrder(acc.inconsistentLinkIds),
    unsafeMetadataIds: uniqueInOrder(acc.unsafeMetadataIds),
    issues: acc.issues,
    finalCanFinalize: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
