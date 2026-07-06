import type {
  ProofOwnedEvidencePointerHandoffAuditResult,
  ProofOwnedEvidencePointerHandoffResult,
  ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult
} from "../proof-owned-evidence-pointer-handoff-contracts/index.js";
import {
  validateProofOwnedEvidencePointerHandoffAuditResult,
  validateProofOwnedEvidencePointerHandoffResult,
  validateProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult
} from "../proof-owned-evidence-pointer-handoff-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION = "0.80" as const;
export const DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME = "ProjectDevelopmentDeterministicDiffEvidencePolicyContract" as const;

export type DeterministicDiffEvidenceReadinessStatus = "ready" | "partial" | "blocked" | "failed";
export type DeterministicDiffEvidencePolicyAuditStatus = "passed" | "partial" | "blocked" | "failed";
export type DeterministicDiffPathStatus = "allowed" | "denied" | "unknown";
export type DeterministicDiffDescriptorReadinessStatus = "ready_for_policy" | "waiting_for_state" | "blocked_by_policy" | "failed_metadata_check";
export type DeterministicDiffBlockedReason =
  | "none"
  | "missing_changed_files_evidence"
  | "missing_before_state"
  | "missing_after_state"
  | "path_not_allowed"
  | "path_denied"
  | "path_unknown"
  | "handoff_not_ready"
  | "authority_mismatch"
  | "unsupported_pointer_kind"
  | "duplicate_target_evidence_id"
  | "metadata_not_compact";
export type DeterministicDiffExpectedAuthority = "A0" | "A1" | "A2" | "A3" | "A4";
export type DeterministicDiffPointerKind = "diff_pointer" | "workspace_inventory_pointer" | "artifact_pointer";

export type DeterministicDiffEvidencePolicy = {
  contract: typeof DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION;
  policyId: string;
  runId: string;
  sessionId: string;
  loopId: string;
  handoffResultId: string;
  allowedPathPatterns: string[];
  deniedPathPatterns: string[];
  requiredChangedFilesEvidenceId: string;
  requiredBeforeStateEvidenceId: string;
  requiredAfterStateEvidenceId: string;
  maxChangedPathCount: number;
  rawDiffBodyAllowed: false;
  hostSummaryAllowedAsProof: false;
  proofOwnerRequired: true;
  ledgerWriteAllowed: false;
  obligationClosureAllowed: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type DeterministicDiffPointerDescriptor = {
  descriptorId: string;
  sourceHandoffItemId: string;
  targetEvidenceId: string;
  changedFilesEvidenceId: string;
  beforeStateEvidenceId: string;
  afterStateEvidenceId: string;
  pathId: string;
  normalizedPath: string;
  pathStatus: DeterministicDiffPathStatus;
  diffReadinessStatus: DeterministicDiffDescriptorReadinessStatus;
  blockedReason: DeterministicDiffBlockedReason;
  expectedAuthority: DeterministicDiffExpectedAuthority;
  pointerKind: DeterministicDiffPointerKind;
  rawContentAllowed: false;
};

export type DeterministicDiffReadinessResult = {
  contract: typeof DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION;
  readinessResultId: string;
  policyId: string;
  handoffResultId: string;
  status: DeterministicDiffEvidenceReadinessStatus;
  descriptors: DeterministicDiffPointerDescriptor[];
  readyDescriptorIds: string[];
  waitingDescriptorIds: string[];
  blockedDescriptorIds: string[];
  failedDescriptorIds: string[];
  targetEvidenceIds: string[];
  changedFilesEvidenceIds: string[];
  beforeStateEvidenceIds: string[];
  afterStateEvidenceIds: string[];
  canValidateRealDiff: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type DeterministicDiffPolicyAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION;
  status: DeterministicDiffEvidencePolicyAuditStatus;
  readinessResultId: string;
  policyId: string;
  checkedDescriptorIds: string[];
  checkedTargetEvidenceIds: string[];
  missingChangedFilesEvidenceIds: string[];
  missingBeforeStateIds: string[];
  missingAfterStateIds: string[];
  deniedPathIds: string[];
  unknownPathIds: string[];
  authorityMismatchDescriptorIds: string[];
  unsupportedPointerKindDescriptorIds: string[];
  duplicateTargetEvidenceIds: string[];
  invalidBoundaryFlagIds: string[];
  unsafeMetadataIds: string[];
  notes: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const SAFE_RELATIVE_PATH = /^[a-z0-9][a-z0-9_./-]*$/;
const SAFE_PATH_PATTERN = /^[a-z0-9*][a-z0-9_./*-]*$/;
const RAW_CONTENT_CARRIER_KEYS = new Set(["raw", "rawText", "rawContent", "rawOutput", "content", "body", "text", "commandOutput", "finalAnswer", "rawDiff", "diffBody", "rawDiffBody"]);
const FORBIDDEN_SENTINELS = ["RAW_COMMAND_OUTPUT_SENTINEL", "RAW_FINAL_ANSWER_SENTINEL", "RAW_FILE_CONTENT_SENTINEL", "RAW_DIFF_SENTINEL"];

const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "runId",
  "sessionId",
  "loopId",
  "handoffResultId",
  "allowedPathPatterns",
  "deniedPathPatterns",
  "requiredChangedFilesEvidenceId",
  "requiredBeforeStateEvidenceId",
  "requiredAfterStateEvidenceId",
  "maxChangedPathCount",
  "rawDiffBodyAllowed",
  "hostSummaryAllowedAsProof",
  "proofOwnerRequired",
  "ledgerWriteAllowed",
  "obligationClosureAllowed",
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const DESCRIPTOR_KEYS = new Set([
  "descriptorId",
  "sourceHandoffItemId",
  "targetEvidenceId",
  "changedFilesEvidenceId",
  "beforeStateEvidenceId",
  "afterStateEvidenceId",
  "pathId",
  "normalizedPath",
  "pathStatus",
  "diffReadinessStatus",
  "blockedReason",
  "expectedAuthority",
  "pointerKind",
  "rawContentAllowed"
]);
const RESULT_KEYS = new Set([
  "contract",
  "version",
  "readinessResultId",
  "policyId",
  "handoffResultId",
  "status",
  "descriptors",
  "readyDescriptorIds",
  "waitingDescriptorIds",
  "blockedDescriptorIds",
  "failedDescriptorIds",
  "targetEvidenceIds",
  "changedFilesEvidenceIds",
  "beforeStateEvidenceIds",
  "afterStateEvidenceIds",
  "canValidateRealDiff",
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
  "readinessResultId",
  "policyId",
  "checkedDescriptorIds",
  "checkedTargetEvidenceIds",
  "missingChangedFilesEvidenceIds",
  "missingBeforeStateIds",
  "missingAfterStateIds",
  "deniedPathIds",
  "unknownPathIds",
  "authorityMismatchDescriptorIds",
  "unsupportedPointerKindDescriptorIds",
  "duplicateTargetEvidenceIds",
  "invalidBoundaryFlagIds",
  "unsafeMetadataIds",
  "notes",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const VALID_RESULT_STATUSES = new Set<DeterministicDiffEvidenceReadinessStatus>(["ready", "partial", "blocked", "failed"]);
const VALID_AUDIT_STATUSES = new Set<DeterministicDiffEvidencePolicyAuditStatus>(["passed", "partial", "blocked", "failed"]);
const VALID_PATH_STATUSES = new Set<DeterministicDiffPathStatus>(["allowed", "denied", "unknown"]);
const VALID_DESCRIPTOR_STATUSES = new Set<DeterministicDiffDescriptorReadinessStatus>(["ready_for_policy", "waiting_for_state", "blocked_by_policy", "failed_metadata_check"]);
const VALID_BLOCKED_REASONS = new Set<DeterministicDiffBlockedReason>([
  "none",
  "missing_changed_files_evidence",
  "missing_before_state",
  "missing_after_state",
  "path_not_allowed",
  "path_denied",
  "path_unknown",
  "handoff_not_ready",
  "authority_mismatch",
  "unsupported_pointer_kind",
  "duplicate_target_evidence_id",
  "metadata_not_compact"
]);
const VALID_AUTHORITIES = new Set<DeterministicDiffExpectedAuthority>(["A0", "A1", "A2", "A3", "A4"]);
const VALID_POINTER_KINDS = new Set<DeterministicDiffPointerKind>(["diff_pointer", "workspace_inventory_pointer", "artifact_pointer"]);

function messageClaimsForbiddenState(message: string): string | undefined {
  const normalized = message.toLowerCase().replace(/\s+/g, " ").trim();
  if (/\bmetadata\s+is\s+proof evidence\b/.test(normalized) || /\bcounts\s+as\s+proof evidence\b/.test(normalized)) return "proof_evidence_claim";
  if (/\bobligations?\s+(?:are\s+)?closed\b/.test(normalized) || /\bclose obligations?\b/.test(normalized)) return "obligation_closure_claim";
  if (/\breal task completion\b/.test(normalized) || /\bfinalize completion\b/.test(normalized)) return "completion_claim";
  if (/\bmetadata\s+(?:can\s+)?validates?\s+real diff\b/.test(normalized)) return "real_diff_validation_claim";
  if (/\bhost summary\s+(?:is|counts as|accepted as)\s+proof\b/.test(normalized)) return "host_summary_proof_claim";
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

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION {
  const version = requireStr(value, name);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION;
}

function requireContract(value: unknown, name: string): typeof DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME {
  const contract = requireStr(value, name);
  if (contract !== DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME) throw new Error(`${name} must be ${DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME}`);
  return DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME;
}

function requirePathPatternArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  return value.map((entry, index) => {
    const pattern = requireStr(entry, `${name}[${index}]`);
    if (pattern.includes("..") || pattern.startsWith("/") || pattern.includes("//") || !SAFE_PATH_PATTERN.test(pattern)) {
      throw new Error(`${name}[${index}] must be compact relative path pattern`);
    }
    return pattern;
  });
}

function requireNormalizedPath(value: unknown, name: string): string {
  const path = requireStr(value, name);
  if (path.includes("..") || path.startsWith("/") || path.includes("//") || !SAFE_RELATIVE_PATH.test(path)) {
    throw new Error(`${name} must be compact relative path`);
  }
  return path;
}

function requireMaxChangedPathCount(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 1000) throw new Error(`${name} must be bounded positive integer`);
  return value;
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

function isMissingEvidenceId(id: string): boolean {
  return id === "missing" || id === "not_provided" || id.startsWith("missing_");
}

function matchesPathPattern(path: string, pattern: string): boolean {
  if (pattern === "*") return true;
  if (pattern.endsWith("/*")) return path.startsWith(pattern.slice(0, -1));
  return path === pattern;
}

function classifyPath(path: string, policy: DeterministicDiffEvidencePolicy): DeterministicDiffPathStatus {
  if (policy.deniedPathPatterns.some((pattern) => matchesPathPattern(path, pattern))) return "denied";
  if (policy.allowedPathPatterns.length === 0) return "unknown";
  return policy.allowedPathPatterns.some((pattern) => matchesPathPattern(path, pattern)) ? "allowed" : "denied";
}

function validateDescriptorLogic(descriptor: DeterministicDiffPointerDescriptor) {
  if (descriptor.diffReadinessStatus === "ready_for_policy") {
    if (descriptor.blockedReason !== "none") throw new Error("ready_for_policy requires blockedReason none");
    if (!isReadyAuthority(descriptor.expectedAuthority)) throw new Error("ready_for_policy requires A0 or A1 authority");
    if (descriptor.pointerKind !== "diff_pointer") throw new Error("ready_for_policy requires diff_pointer");
    if (descriptor.pathStatus !== "allowed") throw new Error("ready_for_policy requires allowed path");
  }
  if (descriptor.diffReadinessStatus !== "ready_for_policy" && descriptor.blockedReason === "none") {
    throw new Error(`${descriptor.diffReadinessStatus} requires blockedReason`);
  }
  if (
    descriptor.pathStatus === "allowed" &&
    (descriptor.blockedReason === "path_denied" || descriptor.blockedReason === "path_not_allowed" || descriptor.blockedReason === "path_unknown")
  ) {
    throw new Error("allowed path cannot use path blockedReason");
  }
  if (descriptor.pathStatus === "denied" && descriptor.blockedReason !== "path_denied" && descriptor.blockedReason !== "path_not_allowed") {
    throw new Error("denied path requires denied blockedReason");
  }
  if (descriptor.pathStatus === "unknown" && descriptor.diffReadinessStatus === "ready_for_policy") throw new Error("unknown path cannot be ready");
}

export function validateDeterministicDiffEvidencePolicy(data: unknown): DeterministicDiffEvidencePolicy {
  const obj = requireObj(data, "DeterministicDiffEvidencePolicy");
  assertCompactEnvelope(obj, "DeterministicDiffEvidencePolicy");
  rejectUnknown(obj, POLICY_KEYS, "DeterministicDiffEvidencePolicy");
  return {
    contract: requireContract(obj.contract, "DeterministicDiffEvidencePolicy.contract"),
    version: requireVersion(obj.version, "DeterministicDiffEvidencePolicy.version"),
    policyId: requireCompactId(obj.policyId, "DeterministicDiffEvidencePolicy.policyId"),
    runId: requireCompactId(obj.runId, "DeterministicDiffEvidencePolicy.runId"),
    sessionId: requireCompactId(obj.sessionId, "DeterministicDiffEvidencePolicy.sessionId"),
    loopId: requireCompactId(obj.loopId, "DeterministicDiffEvidencePolicy.loopId"),
    handoffResultId: requireCompactId(obj.handoffResultId, "DeterministicDiffEvidencePolicy.handoffResultId"),
    allowedPathPatterns: requirePathPatternArray(obj.allowedPathPatterns, "DeterministicDiffEvidencePolicy.allowedPathPatterns"),
    deniedPathPatterns: requirePathPatternArray(obj.deniedPathPatterns, "DeterministicDiffEvidencePolicy.deniedPathPatterns"),
    requiredChangedFilesEvidenceId: requireCompactId(obj.requiredChangedFilesEvidenceId, "DeterministicDiffEvidencePolicy.requiredChangedFilesEvidenceId"),
    requiredBeforeStateEvidenceId: requireCompactId(obj.requiredBeforeStateEvidenceId, "DeterministicDiffEvidencePolicy.requiredBeforeStateEvidenceId"),
    requiredAfterStateEvidenceId: requireCompactId(obj.requiredAfterStateEvidenceId, "DeterministicDiffEvidencePolicy.requiredAfterStateEvidenceId"),
    maxChangedPathCount: requireMaxChangedPathCount(obj.maxChangedPathCount, "DeterministicDiffEvidencePolicy.maxChangedPathCount"),
    rawDiffBodyAllowed: requireFalse(obj.rawDiffBodyAllowed, "DeterministicDiffEvidencePolicy.rawDiffBodyAllowed"),
    hostSummaryAllowedAsProof: requireFalse(obj.hostSummaryAllowedAsProof, "DeterministicDiffEvidencePolicy.hostSummaryAllowedAsProof"),
    proofOwnerRequired: requireTrue(obj.proofOwnerRequired, "DeterministicDiffEvidencePolicy.proofOwnerRequired"),
    ledgerWriteAllowed: requireFalse(obj.ledgerWriteAllowed, "DeterministicDiffEvidencePolicy.ledgerWriteAllowed"),
    obligationClosureAllowed: requireFalse(obj.obligationClosureAllowed, "DeterministicDiffEvidencePolicy.obligationClosureAllowed"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "DeterministicDiffEvidencePolicy.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "DeterministicDiffEvidencePolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "DeterministicDiffEvidencePolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "DeterministicDiffEvidencePolicy.noRuntimeProofBehavior")
  };
}

export function validateDeterministicDiffPointerDescriptor(data: unknown): DeterministicDiffPointerDescriptor {
  const obj = requireObj(data, "DeterministicDiffPointerDescriptor");
  assertCompactEnvelope(obj, "DeterministicDiffPointerDescriptor");
  rejectUnknown(obj, DESCRIPTOR_KEYS, "DeterministicDiffPointerDescriptor");
  const descriptor: DeterministicDiffPointerDescriptor = {
    descriptorId: requireCompactId(obj.descriptorId, "DeterministicDiffPointerDescriptor.descriptorId"),
    sourceHandoffItemId: requireCompactId(obj.sourceHandoffItemId, "DeterministicDiffPointerDescriptor.sourceHandoffItemId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "DeterministicDiffPointerDescriptor.targetEvidenceId"),
    changedFilesEvidenceId: requireCompactId(obj.changedFilesEvidenceId, "DeterministicDiffPointerDescriptor.changedFilesEvidenceId"),
    beforeStateEvidenceId: requireCompactId(obj.beforeStateEvidenceId, "DeterministicDiffPointerDescriptor.beforeStateEvidenceId"),
    afterStateEvidenceId: requireCompactId(obj.afterStateEvidenceId, "DeterministicDiffPointerDescriptor.afterStateEvidenceId"),
    pathId: requireCompactId(obj.pathId, "DeterministicDiffPointerDescriptor.pathId"),
    normalizedPath: requireNormalizedPath(obj.normalizedPath, "DeterministicDiffPointerDescriptor.normalizedPath"),
    pathStatus: requireEnum<DeterministicDiffPathStatus>(obj.pathStatus, VALID_PATH_STATUSES, "DeterministicDiffPointerDescriptor.pathStatus"),
    diffReadinessStatus: requireEnum<DeterministicDiffDescriptorReadinessStatus>(
      obj.diffReadinessStatus,
      VALID_DESCRIPTOR_STATUSES,
      "DeterministicDiffPointerDescriptor.diffReadinessStatus"
    ),
    blockedReason: requireEnum<DeterministicDiffBlockedReason>(obj.blockedReason, VALID_BLOCKED_REASONS, "DeterministicDiffPointerDescriptor.blockedReason"),
    expectedAuthority: requireEnum<DeterministicDiffExpectedAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, "DeterministicDiffPointerDescriptor.expectedAuthority"),
    pointerKind: requireEnum<DeterministicDiffPointerKind>(obj.pointerKind, VALID_POINTER_KINDS, "DeterministicDiffPointerDescriptor.pointerKind"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "DeterministicDiffPointerDescriptor.rawContentAllowed")
  };
  validateDescriptorLogic(descriptor);
  return descriptor;
}

export function validateDeterministicDiffReadinessResult(data: unknown): DeterministicDiffReadinessResult {
  const obj = requireObj(data, "DeterministicDiffReadinessResult");
  assertCompactEnvelope(obj, "DeterministicDiffReadinessResult");
  rejectUnknown(obj, RESULT_KEYS, "DeterministicDiffReadinessResult");
  const descriptors = Array.isArray(obj.descriptors)
    ? obj.descriptors.map((entry, index) => validateDeterministicDiffPointerDescriptor(entry))
    : (() => {
      throw new Error("DeterministicDiffReadinessResult.descriptors must be array");
    })();
  rejectDuplicateIds(descriptors.map((entry) => entry.descriptorId), "DeterministicDiffReadinessResult.descriptors");
  const result: DeterministicDiffReadinessResult = {
    contract: requireContract(obj.contract, "DeterministicDiffReadinessResult.contract"),
    version: requireVersion(obj.version, "DeterministicDiffReadinessResult.version"),
    readinessResultId: requireCompactId(obj.readinessResultId, "DeterministicDiffReadinessResult.readinessResultId"),
    policyId: requireCompactId(obj.policyId, "DeterministicDiffReadinessResult.policyId"),
    handoffResultId: requireCompactId(obj.handoffResultId, "DeterministicDiffReadinessResult.handoffResultId"),
    status: requireEnum<DeterministicDiffEvidenceReadinessStatus>(obj.status, VALID_RESULT_STATUSES, "DeterministicDiffReadinessResult.status"),
    descriptors,
    readyDescriptorIds: requireCompactIdArray(obj.readyDescriptorIds, "DeterministicDiffReadinessResult.readyDescriptorIds"),
    waitingDescriptorIds: requireCompactIdArray(obj.waitingDescriptorIds, "DeterministicDiffReadinessResult.waitingDescriptorIds"),
    blockedDescriptorIds: requireCompactIdArray(obj.blockedDescriptorIds, "DeterministicDiffReadinessResult.blockedDescriptorIds"),
    failedDescriptorIds: requireCompactIdArray(obj.failedDescriptorIds, "DeterministicDiffReadinessResult.failedDescriptorIds"),
    targetEvidenceIds: requireCompactIdArray(obj.targetEvidenceIds, "DeterministicDiffReadinessResult.targetEvidenceIds"),
    changedFilesEvidenceIds: requireCompactIdArray(obj.changedFilesEvidenceIds, "DeterministicDiffReadinessResult.changedFilesEvidenceIds"),
    beforeStateEvidenceIds: requireCompactIdArray(obj.beforeStateEvidenceIds, "DeterministicDiffReadinessResult.beforeStateEvidenceIds"),
    afterStateEvidenceIds: requireCompactIdArray(obj.afterStateEvidenceIds, "DeterministicDiffReadinessResult.afterStateEvidenceIds"),
    canValidateRealDiff: requireFalse(obj.canValidateRealDiff, "DeterministicDiffReadinessResult.canValidateRealDiff"),
    canBindToProof: requireFalse(obj.canBindToProof, "DeterministicDiffReadinessResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "DeterministicDiffReadinessResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "DeterministicDiffReadinessResult.canCloseObligations"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "DeterministicDiffReadinessResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "DeterministicDiffReadinessResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "DeterministicDiffReadinessResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds([...result.readyDescriptorIds, ...result.waitingDescriptorIds, ...result.blockedDescriptorIds, ...result.failedDescriptorIds], "DeterministicDiffReadinessResult status ids");
  if (!bucketMatches(result.readyDescriptorIds, descriptors.filter((entry) => entry.diffReadinessStatus === "ready_for_policy").map((entry) => entry.descriptorId))) {
    throw new Error("DeterministicDiffReadinessResult.readyDescriptorIds mismatch");
  }
  if (!bucketMatches(result.waitingDescriptorIds, descriptors.filter((entry) => entry.diffReadinessStatus === "waiting_for_state").map((entry) => entry.descriptorId))) {
    throw new Error("DeterministicDiffReadinessResult.waitingDescriptorIds mismatch");
  }
  if (!bucketMatches(result.blockedDescriptorIds, descriptors.filter((entry) => entry.diffReadinessStatus === "blocked_by_policy").map((entry) => entry.descriptorId))) {
    throw new Error("DeterministicDiffReadinessResult.blockedDescriptorIds mismatch");
  }
  if (!bucketMatches(result.failedDescriptorIds, descriptors.filter((entry) => entry.diffReadinessStatus === "failed_metadata_check").map((entry) => entry.descriptorId))) {
    throw new Error("DeterministicDiffReadinessResult.failedDescriptorIds mismatch");
  }
  if (!bucketMatches(result.targetEvidenceIds, descriptors.map((entry) => entry.targetEvidenceId))) throw new Error("DeterministicDiffReadinessResult.targetEvidenceIds mismatch");
  return result;
}

export function validateDeterministicDiffPolicyAuditResult(data: unknown): DeterministicDiffPolicyAuditResult {
  const obj = requireObj(data, "DeterministicDiffPolicyAuditResult");
  assertCompactEnvelope(obj, "DeterministicDiffPolicyAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "DeterministicDiffPolicyAuditResult");
  return {
    auditVersion: requireVersion(obj.auditVersion, "DeterministicDiffPolicyAuditResult.auditVersion"),
    status: requireEnum<DeterministicDiffEvidencePolicyAuditStatus>(obj.status, VALID_AUDIT_STATUSES, "DeterministicDiffPolicyAuditResult.status"),
    readinessResultId: requireCompactId(obj.readinessResultId, "DeterministicDiffPolicyAuditResult.readinessResultId"),
    policyId: requireCompactId(obj.policyId, "DeterministicDiffPolicyAuditResult.policyId"),
    checkedDescriptorIds: requireCompactIdArray(obj.checkedDescriptorIds, "DeterministicDiffPolicyAuditResult.checkedDescriptorIds"),
    checkedTargetEvidenceIds: requireCompactIdArray(obj.checkedTargetEvidenceIds, "DeterministicDiffPolicyAuditResult.checkedTargetEvidenceIds"),
    missingChangedFilesEvidenceIds: requireCompactIdArray(obj.missingChangedFilesEvidenceIds, "DeterministicDiffPolicyAuditResult.missingChangedFilesEvidenceIds"),
    missingBeforeStateIds: requireCompactIdArray(obj.missingBeforeStateIds, "DeterministicDiffPolicyAuditResult.missingBeforeStateIds"),
    missingAfterStateIds: requireCompactIdArray(obj.missingAfterStateIds, "DeterministicDiffPolicyAuditResult.missingAfterStateIds"),
    deniedPathIds: requireCompactIdArray(obj.deniedPathIds, "DeterministicDiffPolicyAuditResult.deniedPathIds"),
    unknownPathIds: requireCompactIdArray(obj.unknownPathIds, "DeterministicDiffPolicyAuditResult.unknownPathIds"),
    authorityMismatchDescriptorIds: requireCompactIdArray(obj.authorityMismatchDescriptorIds, "DeterministicDiffPolicyAuditResult.authorityMismatchDescriptorIds"),
    unsupportedPointerKindDescriptorIds: requireCompactIdArray(
      obj.unsupportedPointerKindDescriptorIds,
      "DeterministicDiffPolicyAuditResult.unsupportedPointerKindDescriptorIds"
    ),
    duplicateTargetEvidenceIds: requireCompactIdArray(obj.duplicateTargetEvidenceIds, "DeterministicDiffPolicyAuditResult.duplicateTargetEvidenceIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "DeterministicDiffPolicyAuditResult.invalidBoundaryFlagIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "DeterministicDiffPolicyAuditResult.unsafeMetadataIds"),
    notes: requireSafeNotes(obj.notes, "DeterministicDiffPolicyAuditResult.notes"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "DeterministicDiffPolicyAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "DeterministicDiffPolicyAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "DeterministicDiffPolicyAuditResult.noRuntimeProofBehavior")
  };
}

export function parseDeterministicDiffEvidencePolicyText(text: string): DeterministicDiffEvidencePolicy {
  return validateDeterministicDiffEvidencePolicy(parseJsonText(text, "DeterministicDiffEvidencePolicy"));
}

export function parseDeterministicDiffPointerDescriptorText(text: string): DeterministicDiffPointerDescriptor {
  return validateDeterministicDiffPointerDescriptor(parseJsonText(text, "DeterministicDiffPointerDescriptor"));
}

export function parseDeterministicDiffReadinessResultText(text: string): DeterministicDiffReadinessResult {
  return validateDeterministicDiffReadinessResult(parseJsonText(text, "DeterministicDiffReadinessResult"));
}

export function parseDeterministicDiffPolicyAuditResultText(text: string): DeterministicDiffPolicyAuditResult {
  return validateDeterministicDiffPolicyAuditResult(parseJsonText(text, "DeterministicDiffPolicyAuditResult"));
}

function deriveDescriptorStatus(descriptors: DeterministicDiffPointerDescriptor[]): DeterministicDiffEvidenceReadinessStatus {
  if (descriptors.some((entry) => entry.diffReadinessStatus === "failed_metadata_check")) return "failed";
  if (descriptors.some((entry) => entry.diffReadinessStatus === "blocked_by_policy")) return "blocked";
  if (descriptors.some((entry) => entry.diffReadinessStatus === "waiting_for_state")) return "partial";
  return "ready";
}

function buildDescriptor(
  policy: DeterministicDiffEvidencePolicy,
  handoff: ProofOwnedEvidencePointerHandoffResult["items"][number],
  handoffAudit: ProofOwnedEvidencePointerHandoffAuditResult,
  upstreamAudit: ProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult,
  duplicateTargets: Set<string>
): DeterministicDiffPointerDescriptor {
  const normalizedPath = handoff.sourceInventoryItemId;
  const pathStatus = classifyPath(normalizedPath, policy);
  let diffReadinessStatus: DeterministicDiffDescriptorReadinessStatus = "ready_for_policy";
  let blockedReason: DeterministicDiffBlockedReason = "none";
  if (handoffAudit.status === "failed" || upstreamAudit.status === "failed" || handoff.handoffStatus === "failed_metadata_check") {
    diffReadinessStatus = "failed_metadata_check";
    blockedReason = duplicateTargets.has(handoff.targetEvidenceId) ? "duplicate_target_evidence_id" : "handoff_not_ready";
  } else if (duplicateTargets.has(handoff.targetEvidenceId)) {
    diffReadinessStatus = "failed_metadata_check";
    blockedReason = "duplicate_target_evidence_id";
  } else if (handoff.handoffStatus === "waiting_for_adapter" || isMissingEvidenceId(policy.requiredChangedFilesEvidenceId)) {
    diffReadinessStatus = "waiting_for_state";
    blockedReason = handoff.handoffStatus === "waiting_for_adapter" ? "handoff_not_ready" : "missing_changed_files_evidence";
  } else if (isMissingEvidenceId(policy.requiredBeforeStateEvidenceId)) {
    diffReadinessStatus = "waiting_for_state";
    blockedReason = "missing_before_state";
  } else if (isMissingEvidenceId(policy.requiredAfterStateEvidenceId)) {
    diffReadinessStatus = "waiting_for_state";
    blockedReason = "missing_after_state";
  } else if (pathStatus === "unknown") {
    diffReadinessStatus = "waiting_for_state";
    blockedReason = "path_unknown";
  } else if (pathStatus === "denied") {
    diffReadinessStatus = "blocked_by_policy";
    blockedReason = policy.deniedPathPatterns.some((pattern) => matchesPathPattern(normalizedPath, pattern)) ? "path_denied" : "path_not_allowed";
  } else if (handoff.handoffStatus === "blocked_by_policy" || handoff.handoffStatus === "blocked_by_authority" || handoffAudit.status === "blocked" || upstreamAudit.status === "blocked") {
    diffReadinessStatus = "blocked_by_policy";
    blockedReason = handoff.handoffStatus === "blocked_by_authority" ? "authority_mismatch" : "handoff_not_ready";
  } else if (!isReadyAuthority(handoff.expectedAuthority)) {
    diffReadinessStatus = "blocked_by_policy";
    blockedReason = "authority_mismatch";
  } else if (handoff.pointerKind !== "diff_pointer") {
    diffReadinessStatus = "blocked_by_policy";
    blockedReason = "unsupported_pointer_kind";
  }
  return validateDeterministicDiffPointerDescriptor({
    descriptorId: `diff_descriptor_${handoff.handoffItemId}`,
    sourceHandoffItemId: handoff.handoffItemId,
    targetEvidenceId: handoff.targetEvidenceId,
    changedFilesEvidenceId: policy.requiredChangedFilesEvidenceId,
    beforeStateEvidenceId: policy.requiredBeforeStateEvidenceId,
    afterStateEvidenceId: policy.requiredAfterStateEvidenceId,
    pathId: handoff.sourceInventoryItemId,
    normalizedPath,
    pathStatus,
    diffReadinessStatus,
    blockedReason,
    expectedAuthority: handoff.expectedAuthority,
    pointerKind: VALID_POINTER_KINDS.has(handoff.pointerKind as DeterministicDiffPointerKind) ? handoff.pointerKind : "artifact_pointer",
    rawContentAllowed: false
  });
}

export function buildDeterministicDiffReadiness(
  policyData: unknown,
  handoffResultData: unknown,
  handoffAuditData: unknown,
  handoffUpstreamAuditData: unknown
): DeterministicDiffReadinessResult {
  const policy = validateDeterministicDiffEvidencePolicy(policyData);
  const handoff = validateProofOwnedEvidencePointerHandoffResult(handoffResultData);
  const handoffAudit = validateProofOwnedEvidencePointerHandoffAuditResult(handoffAuditData);
  const upstreamAudit = validateProofOwnedEvidencePointerHandoffUpstreamConsistencyAuditResult(handoffUpstreamAuditData);
  const duplicateTargets = new Set(duplicateIds(handoff.items.map((entry) => entry.targetEvidenceId)));
  const descriptors = handoff.items.map((entry) => buildDescriptor(policy, entry, handoffAudit, upstreamAudit, duplicateTargets));
  const status = deriveDescriptorStatus(descriptors);
  return validateDeterministicDiffReadinessResult({
    contract: DETERMINISTIC_DIFF_EVIDENCE_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
    readinessResultId: `${policy.policyId}_readiness`,
    policyId: policy.policyId,
    handoffResultId: handoff.handoffResultId,
    status,
    descriptors,
    readyDescriptorIds: descriptors.filter((entry) => entry.diffReadinessStatus === "ready_for_policy").map((entry) => entry.descriptorId),
    waitingDescriptorIds: descriptors.filter((entry) => entry.diffReadinessStatus === "waiting_for_state").map((entry) => entry.descriptorId),
    blockedDescriptorIds: descriptors.filter((entry) => entry.diffReadinessStatus === "blocked_by_policy").map((entry) => entry.descriptorId),
    failedDescriptorIds: descriptors.filter((entry) => entry.diffReadinessStatus === "failed_metadata_check").map((entry) => entry.descriptorId),
    targetEvidenceIds: descriptors.map((entry) => entry.targetEvidenceId),
    changedFilesEvidenceIds: uniqueInOrder(descriptors.map((entry) => entry.changedFilesEvidenceId)),
    beforeStateEvidenceIds: uniqueInOrder(descriptors.map((entry) => entry.beforeStateEvidenceId)),
    afterStateEvidenceIds: uniqueInOrder(descriptors.map((entry) => entry.afterStateEvidenceId)),
    canValidateRealDiff: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function failedPolicyAuditFromUnknown(policyData: unknown, resultData: unknown, invalidBoundaryFlagIds: string[], unsafeMetadataIds: string[]): DeterministicDiffPolicyAuditResult {
  const policyId = (policyData && typeof policyData === "object" && typeof (policyData as Record<string, unknown>).policyId === "string")
    ? (policyData as Record<string, string>).policyId
    : "unknown_policy";
  const resultId = (resultData && typeof resultData === "object" && typeof (resultData as Record<string, unknown>).readinessResultId === "string")
    ? (resultData as Record<string, string>).readinessResultId
    : "unknown_readiness";
  return validateDeterministicDiffPolicyAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
    status: "failed",
    readinessResultId: COMPACT_IDENTIFIER.test(resultId) ? resultId : "unknown_readiness",
    policyId: COMPACT_IDENTIFIER.test(policyId) ? policyId : "unknown_policy",
    checkedDescriptorIds: [],
    checkedTargetEvidenceIds: [],
    missingChangedFilesEvidenceIds: [],
    missingBeforeStateIds: [],
    missingAfterStateIds: [],
    deniedPathIds: [],
    unknownPathIds: [],
    authorityMismatchDescriptorIds: [],
    unsupportedPointerKindDescriptorIds: [],
    duplicateTargetEvidenceIds: [],
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds.length > 0 ? invalidBoundaryFlagIds : ["contract_shape"]),
    unsafeMetadataIds: uniqueInOrder(unsafeMetadataIds.length > 0 ? unsafeMetadataIds : ["contract_shape"]),
    notes: ["diff_policy_shape_invalid"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditDeterministicDiffEvidencePolicy(
  policyData: unknown,
  readinessResultData: unknown,
  handoffResultData: unknown
): DeterministicDiffPolicyAuditResult {
  let policy: DeterministicDiffEvidencePolicy;
  let result: DeterministicDiffReadinessResult;
  let handoff: ProofOwnedEvidencePointerHandoffResult;
  try {
    policy = validateDeterministicDiffEvidencePolicy(policyData);
    result = validateDeterministicDiffReadinessResult(readinessResultData);
    handoff = validateProofOwnedEvidencePointerHandoffResult(handoffResultData);
  } catch (error) {
    return failedPolicyAuditFromUnknown(policyData, readinessResultData, ["contract_shape"], [
      "diff_policy_contract_shape_invalid",
      error instanceof Error ? "shape_error" : "unknown_error"
    ]);
  }

  const handoffIds = new Set(handoff.items.map((entry) => entry.handoffItemId));
  const duplicateTargetEvidenceIds = duplicateIds(result.descriptors.map((entry) => entry.targetEvidenceId));
  const readyDescriptors = result.descriptors.filter((entry) => entry.diffReadinessStatus === "ready_for_policy");
  const missingChangedFilesEvidenceIds = readyDescriptors.filter((entry) => isMissingEvidenceId(entry.changedFilesEvidenceId)).map((entry) => entry.changedFilesEvidenceId);
  const missingBeforeStateIds = readyDescriptors.filter((entry) => isMissingEvidenceId(entry.beforeStateEvidenceId)).map((entry) => entry.beforeStateEvidenceId);
  const missingAfterStateIds = readyDescriptors.filter((entry) => isMissingEvidenceId(entry.afterStateEvidenceId)).map((entry) => entry.afterStateEvidenceId);
  const deniedPathIds = result.descriptors.filter((entry) => entry.pathStatus === "denied" || entry.blockedReason === "path_denied" || entry.blockedReason === "path_not_allowed").map((entry) => entry.pathId);
  const unknownPathIds = result.descriptors.filter((entry) => entry.pathStatus === "unknown" || entry.blockedReason === "path_unknown").map((entry) => entry.pathId);
  const authorityMismatchDescriptorIds = readyDescriptors.filter((entry) => !isReadyAuthority(entry.expectedAuthority)).map((entry) => entry.descriptorId);
  const unsupportedPointerKindDescriptorIds = readyDescriptors.filter((entry) => entry.pointerKind !== "diff_pointer").map((entry) => entry.descriptorId);
  const invalidBoundaryFlagIds = [
    ...(result.canValidateRealDiff !== false ? ["can_validate_real_diff"] : []),
    ...(result.canBindToProof !== false ? ["can_bind_to_proof"] : []),
    ...(result.canWriteLedger !== false ? ["can_write_ledger"] : []),
    ...(result.canCloseObligations !== false ? ["can_close_obligations"] : []),
    ...result.descriptors.filter((entry) => entry.rawContentAllowed !== false).map((entry) => entry.descriptorId),
    ...result.descriptors.filter((entry) => !handoffIds.has(entry.sourceHandoffItemId)).map((entry) => entry.sourceHandoffItemId)
  ];
  const unsafeMetadataIds = uniqueInOrder([
    ...scanUnsafeClaims([policyData, readinessResultData, handoffResultData], "diff_policy"),
    ...(!metadataFlagsUnchanged(policyData) || !metadataFlagsUnchanged(readinessResultData) || !metadataFlagsUnchanged(handoffResultData) ? ["metadata_flags"] : [])
  ]);
  const failed =
    duplicateTargetEvidenceIds.length > 0 ||
    missingChangedFilesEvidenceIds.length > 0 ||
    missingBeforeStateIds.length > 0 ||
    missingAfterStateIds.length > 0 ||
    authorityMismatchDescriptorIds.length > 0 ||
    unsupportedPointerKindDescriptorIds.length > 0 ||
    invalidBoundaryFlagIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    result.status === "failed";
  const blocked = !failed && (result.status === "blocked" || result.descriptors.some((entry) => entry.diffReadinessStatus === "blocked_by_policy"));
  const partial = !failed && !blocked && (result.status === "partial" || result.descriptors.some((entry) => entry.diffReadinessStatus === "waiting_for_state"));
  const status: DeterministicDiffEvidencePolicyAuditStatus = failed ? "failed" : blocked ? "blocked" : partial ? "partial" : "passed";
  return validateDeterministicDiffPolicyAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_DETERMINISTIC_DIFF_EVIDENCE_POLICY_VERSION,
    status,
    readinessResultId: result.readinessResultId,
    policyId: policy.policyId,
    checkedDescriptorIds: result.descriptors.map((entry) => entry.descriptorId),
    checkedTargetEvidenceIds: result.descriptors.map((entry) => entry.targetEvidenceId),
    missingChangedFilesEvidenceIds: uniqueInOrder(missingChangedFilesEvidenceIds),
    missingBeforeStateIds: uniqueInOrder(missingBeforeStateIds),
    missingAfterStateIds: uniqueInOrder(missingAfterStateIds),
    deniedPathIds: uniqueInOrder(deniedPathIds),
    unknownPathIds: uniqueInOrder(unknownPathIds),
    authorityMismatchDescriptorIds: uniqueInOrder(authorityMismatchDescriptorIds),
    unsupportedPointerKindDescriptorIds: uniqueInOrder(unsupportedPointerKindDescriptorIds),
    duplicateTargetEvidenceIds: uniqueInOrder(duplicateTargetEvidenceIds),
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds),
    unsafeMetadataIds,
    notes: [status === "passed" ? "diff_policy_metadata_only" : "diff_policy_metadata_requires_attention"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
