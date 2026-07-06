import type {
  DeterministicDiffPolicyAuditResult,
  DeterministicDiffReadinessResult
} from "../deterministic-diff-evidence-policy-contracts/index.js";
import {
  validateDeterministicDiffPolicyAuditResult,
  validateDeterministicDiffReadinessResult
} from "../deterministic-diff-evidence-policy-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION = "0.81" as const;
export const VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME = "ProjectDevelopmentVerificationCommandObservationPolicyContract" as const;

export type VerificationCommandObservationReadinessStatus = "ready" | "partial" | "blocked" | "failed";
export type VerificationCommandObservationPolicyAuditStatus = "passed" | "partial" | "blocked" | "failed";
export type VerificationCommandClass = "typecheck" | "test" | "benchmark" | "lint" | "build" | "review" | "unknown";
export type VerificationCommandObservationStatus = "declared" | "observed" | "missing" | "denied" | "unknown";
export type VerificationCommandDescriptorReadinessStatus = "ready_for_policy" | "waiting_for_evidence" | "blocked_by_policy" | "failed_metadata_check";
export type VerificationCommandBlockedReason =
  | "none"
  | "missing_declared_command"
  | "missing_command_text_evidence"
  | "missing_exit_code_evidence"
  | "missing_status_evidence"
  | "missing_output_pointer"
  | "command_class_denied"
  | "command_class_unknown"
  | "diff_policy_not_ready"
  | "authority_mismatch"
  | "unsupported_pointer_kind"
  | "duplicate_output_pointer_id"
  | "metadata_not_compact";
export type VerificationCommandExpectedAuthority = "A0" | "A1" | "A2" | "A3" | "A4";
export type VerificationCommandPointerKind = "verification_command_status" | "verification_exit_code_status" | "artifact_pointer" | "external_status_pointer";

export type VerificationCommandObservationPolicy = {
  contract: typeof VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION;
  policyId: string;
  runId: string;
  sessionId: string;
  loopId: string;
  diffReadinessResultId: string;
  allowedCommandClasses: VerificationCommandClass[];
  deniedCommandClasses: VerificationCommandClass[];
  requiredDeclaredCommandId: string;
  requiredCommandTextEvidenceId: string;
  requiredExitCodeEvidenceId: string;
  requiredStatusEvidenceId: string;
  requiredOutputPointerId: string;
  maxObservedCommandCount: number;
  rawCommandOutputAllowed: false;
  hostSummaryAllowedAsProof: false;
  proofOwnerRequired: true;
  commandExecutionAllowed: false;
  ledgerWriteAllowed: false;
  obligationClosureAllowed: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type VerificationCommandObservationDescriptor = {
  descriptorId: string;
  sourceDiffDescriptorId: string;
  sourceHandoffItemId: string;
  declaredCommandId: string;
  commandTextEvidenceId: string;
  exitCodeEvidenceId: string;
  statusEvidenceId: string;
  outputPointerId: string;
  commandClass: VerificationCommandClass;
  commandObservationStatus: VerificationCommandObservationStatus;
  commandReadinessStatus: VerificationCommandDescriptorReadinessStatus;
  blockedReason: VerificationCommandBlockedReason;
  expectedAuthority: VerificationCommandExpectedAuthority;
  pointerKind: VerificationCommandPointerKind;
  rawContentAllowed: false;
};

export type VerificationCommandReadinessResult = {
  contract: typeof VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION;
  readinessResultId: string;
  policyId: string;
  diffReadinessResultId: string;
  status: VerificationCommandObservationReadinessStatus;
  descriptors: VerificationCommandObservationDescriptor[];
  readyDescriptorIds: string[];
  waitingDescriptorIds: string[];
  blockedDescriptorIds: string[];
  failedDescriptorIds: string[];
  declaredCommandIds: string[];
  commandTextEvidenceIds: string[];
  exitCodeEvidenceIds: string[];
  statusEvidenceIds: string[];
  outputPointerIds: string[];
  canExecuteCommand: false;
  canValidateCommandOutput: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type VerificationCommandPolicyAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION;
  status: VerificationCommandObservationPolicyAuditStatus;
  readinessResultId: string;
  policyId: string;
  checkedDescriptorIds: string[];
  checkedOutputPointerIds: string[];
  missingDeclaredCommandIds: string[];
  missingCommandTextEvidenceIds: string[];
  missingExitCodeEvidenceIds: string[];
  missingStatusEvidenceIds: string[];
  missingOutputPointerIds: string[];
  deniedCommandClassIds: string[];
  unknownCommandClassIds: string[];
  authorityMismatchDescriptorIds: string[];
  unsupportedPointerKindDescriptorIds: string[];
  duplicateOutputPointerIds: string[];
  invalidBoundaryFlagIds: string[];
  unsafeMetadataIds: string[];
  notes: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const RAW_CONTENT_CARRIER_KEYS = new Set([
  "raw",
  "rawText",
  "rawContent",
  "rawOutput",
  "content",
  "body",
  "text",
  "commandOutput",
  "rawCommandOutput",
  "stdout",
  "stderr",
  "finalAnswer"
]);
const FORBIDDEN_SENTINELS = ["RAW_COMMAND_OUTPUT_SENTINEL", "RAW_FINAL_ANSWER_SENTINEL", "RAW_FILE_CONTENT_SENTINEL", "RAW_DIFF_SENTINEL"];

const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "runId",
  "sessionId",
  "loopId",
  "diffReadinessResultId",
  "allowedCommandClasses",
  "deniedCommandClasses",
  "requiredDeclaredCommandId",
  "requiredCommandTextEvidenceId",
  "requiredExitCodeEvidenceId",
  "requiredStatusEvidenceId",
  "requiredOutputPointerId",
  "maxObservedCommandCount",
  "rawCommandOutputAllowed",
  "hostSummaryAllowedAsProof",
  "proofOwnerRequired",
  "commandExecutionAllowed",
  "ledgerWriteAllowed",
  "obligationClosureAllowed",
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const DESCRIPTOR_KEYS = new Set([
  "descriptorId",
  "sourceDiffDescriptorId",
  "sourceHandoffItemId",
  "declaredCommandId",
  "commandTextEvidenceId",
  "exitCodeEvidenceId",
  "statusEvidenceId",
  "outputPointerId",
  "commandClass",
  "commandObservationStatus",
  "commandReadinessStatus",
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
  "diffReadinessResultId",
  "status",
  "descriptors",
  "readyDescriptorIds",
  "waitingDescriptorIds",
  "blockedDescriptorIds",
  "failedDescriptorIds",
  "declaredCommandIds",
  "commandTextEvidenceIds",
  "exitCodeEvidenceIds",
  "statusEvidenceIds",
  "outputPointerIds",
  "canExecuteCommand",
  "canValidateCommandOutput",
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
  "checkedOutputPointerIds",
  "missingDeclaredCommandIds",
  "missingCommandTextEvidenceIds",
  "missingExitCodeEvidenceIds",
  "missingStatusEvidenceIds",
  "missingOutputPointerIds",
  "deniedCommandClassIds",
  "unknownCommandClassIds",
  "authorityMismatchDescriptorIds",
  "unsupportedPointerKindDescriptorIds",
  "duplicateOutputPointerIds",
  "invalidBoundaryFlagIds",
  "unsafeMetadataIds",
  "notes",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const VALID_RESULT_STATUSES = new Set<VerificationCommandObservationReadinessStatus>(["ready", "partial", "blocked", "failed"]);
const VALID_AUDIT_STATUSES = new Set<VerificationCommandObservationPolicyAuditStatus>(["passed", "partial", "blocked", "failed"]);
const VALID_COMMAND_CLASSES = new Set<VerificationCommandClass>(["typecheck", "test", "benchmark", "lint", "build", "review", "unknown"]);
const VALID_OBSERVATION_STATUSES = new Set<VerificationCommandObservationStatus>(["declared", "observed", "missing", "denied", "unknown"]);
const VALID_DESCRIPTOR_STATUSES = new Set<VerificationCommandDescriptorReadinessStatus>(["ready_for_policy", "waiting_for_evidence", "blocked_by_policy", "failed_metadata_check"]);
const VALID_BLOCKED_REASONS = new Set<VerificationCommandBlockedReason>([
  "none",
  "missing_declared_command",
  "missing_command_text_evidence",
  "missing_exit_code_evidence",
  "missing_status_evidence",
  "missing_output_pointer",
  "command_class_denied",
  "command_class_unknown",
  "diff_policy_not_ready",
  "authority_mismatch",
  "unsupported_pointer_kind",
  "duplicate_output_pointer_id",
  "metadata_not_compact"
]);
const VALID_AUTHORITIES = new Set<VerificationCommandExpectedAuthority>(["A0", "A1", "A2", "A3", "A4"]);
const VALID_POINTER_KINDS = new Set<VerificationCommandPointerKind>(["verification_command_status", "verification_exit_code_status", "artifact_pointer", "external_status_pointer"]);
const READY_POINTER_KINDS = new Set<VerificationCommandPointerKind>(["verification_command_status", "verification_exit_code_status"]);
const MISSING_REASONS = new Set<VerificationCommandBlockedReason>([
  "missing_declared_command",
  "missing_command_text_evidence",
  "missing_exit_code_evidence",
  "missing_status_evidence",
  "missing_output_pointer"
]);

function messageClaimsForbiddenState(message: string): string | undefined {
  const normalized = message.toLowerCase().replace(/\s+/g, " ").trim();
  if (/\bmetadata\s+is\s+proof evidence\b/.test(normalized) || /\bcounts\s+as\s+proof evidence\b/.test(normalized)) return "proof_evidence_claim";
  if (/\bobligations?\s+(?:are\s+)?closed\b/.test(normalized) || /\bclose obligations?\b/.test(normalized)) return "obligation_closure_claim";
  if (/\breal task completion\b/.test(normalized) || /\bfinalize completion\b/.test(normalized)) return "completion_claim";
  if (/\bmetadata\s+(?:can\s+)?executes?\s+commands?\b/.test(normalized)) return "command_execution_claim";
  if (/\bmetadata\s+(?:can\s+)?validates?\s+command output\b/.test(normalized)) return "command_output_validation_claim";
  if (/\bcommand output\s+(?:is|counts as)\s+proof\b/.test(normalized)) return "command_output_proof_claim";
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

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION {
  const version = requireStr(value, name);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION;
}

function requireContract(value: unknown, name: string): typeof VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME {
  const contract = requireStr(value, name);
  if (contract !== VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME) throw new Error(`${name} must be ${VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME}`);
  return VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME;
}

function requireCommandClassArray(value: unknown, name: string): VerificationCommandClass[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  const classes = value.map((entry, index) => requireEnum<VerificationCommandClass>(entry, VALID_COMMAND_CLASSES, `${name}[${index}]`));
  rejectDuplicateIds(classes, name);
  return classes;
}

function requireMaxObservedCommandCount(value: unknown, name: string): number {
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

function selectCommandClass(policy: VerificationCommandObservationPolicy): VerificationCommandClass {
  return policy.allowedCommandClasses.find((entry) => entry !== "unknown") ?? "unknown";
}

function classifyCommandClass(policy: VerificationCommandObservationPolicy): VerificationCommandObservationStatus {
  const commandClass = selectCommandClass(policy);
  if (commandClass === "unknown") return "unknown";
  if (policy.deniedCommandClasses.includes(commandClass)) return "denied";
  return "declared";
}

function selectPointerKind(policy: VerificationCommandObservationPolicy): VerificationCommandPointerKind {
  return policy.requiredExitCodeEvidenceId.includes("exit_code") ? "verification_exit_code_status" : "verification_command_status";
}

function validateDescriptorLogic(descriptor: VerificationCommandObservationDescriptor) {
  if (descriptor.commandReadinessStatus === "ready_for_policy") {
    if (descriptor.blockedReason !== "none") throw new Error("ready_for_policy requires blockedReason none");
    if (!isReadyAuthority(descriptor.expectedAuthority)) throw new Error("ready_for_policy requires A0 or A1 authority");
    if (!READY_POINTER_KINDS.has(descriptor.pointerKind)) throw new Error("ready_for_policy requires verification command pointer kind");
    if (descriptor.commandObservationStatus !== "declared" && descriptor.commandObservationStatus !== "observed") {
      throw new Error("ready_for_policy requires declared or observed command metadata");
    }
    if (
      isMissingEvidenceId(descriptor.declaredCommandId) ||
      isMissingEvidenceId(descriptor.commandTextEvidenceId) ||
      isMissingEvidenceId(descriptor.exitCodeEvidenceId) ||
      isMissingEvidenceId(descriptor.statusEvidenceId) ||
      isMissingEvidenceId(descriptor.outputPointerId)
    ) {
      throw new Error("ready_for_policy requires command evidence ids");
    }
  }
  if (descriptor.commandReadinessStatus !== "ready_for_policy" && descriptor.blockedReason === "none") {
    throw new Error(`${descriptor.commandReadinessStatus} requires blockedReason`);
  }
  if (descriptor.commandObservationStatus === "denied") {
    if (descriptor.commandReadinessStatus !== "blocked_by_policy" || descriptor.blockedReason !== "command_class_denied") {
      throw new Error("denied command class requires blocked policy status");
    }
  }
  if (descriptor.commandObservationStatus === "missing") {
    if (descriptor.commandReadinessStatus !== "waiting_for_evidence" || !MISSING_REASONS.has(descriptor.blockedReason)) {
      throw new Error("missing command observation requires waiting evidence status");
    }
  }
  if (descriptor.commandObservationStatus === "unknown" && descriptor.commandReadinessStatus === "ready_for_policy") {
    throw new Error("unknown command class cannot be ready");
  }
}

export function validateVerificationCommandObservationPolicy(data: unknown): VerificationCommandObservationPolicy {
  const obj = requireObj(data, "VerificationCommandObservationPolicy");
  assertCompactEnvelope(obj, "VerificationCommandObservationPolicy");
  rejectUnknown(obj, POLICY_KEYS, "VerificationCommandObservationPolicy");
  return {
    contract: requireContract(obj.contract, "VerificationCommandObservationPolicy.contract"),
    version: requireVersion(obj.version, "VerificationCommandObservationPolicy.version"),
    policyId: requireCompactId(obj.policyId, "VerificationCommandObservationPolicy.policyId"),
    runId: requireCompactId(obj.runId, "VerificationCommandObservationPolicy.runId"),
    sessionId: requireCompactId(obj.sessionId, "VerificationCommandObservationPolicy.sessionId"),
    loopId: requireCompactId(obj.loopId, "VerificationCommandObservationPolicy.loopId"),
    diffReadinessResultId: requireCompactId(obj.diffReadinessResultId, "VerificationCommandObservationPolicy.diffReadinessResultId"),
    allowedCommandClasses: requireCommandClassArray(obj.allowedCommandClasses, "VerificationCommandObservationPolicy.allowedCommandClasses"),
    deniedCommandClasses: requireCommandClassArray(obj.deniedCommandClasses, "VerificationCommandObservationPolicy.deniedCommandClasses"),
    requiredDeclaredCommandId: requireCompactId(obj.requiredDeclaredCommandId, "VerificationCommandObservationPolicy.requiredDeclaredCommandId"),
    requiredCommandTextEvidenceId: requireCompactId(obj.requiredCommandTextEvidenceId, "VerificationCommandObservationPolicy.requiredCommandTextEvidenceId"),
    requiredExitCodeEvidenceId: requireCompactId(obj.requiredExitCodeEvidenceId, "VerificationCommandObservationPolicy.requiredExitCodeEvidenceId"),
    requiredStatusEvidenceId: requireCompactId(obj.requiredStatusEvidenceId, "VerificationCommandObservationPolicy.requiredStatusEvidenceId"),
    requiredOutputPointerId: requireCompactId(obj.requiredOutputPointerId, "VerificationCommandObservationPolicy.requiredOutputPointerId"),
    maxObservedCommandCount: requireMaxObservedCommandCount(obj.maxObservedCommandCount, "VerificationCommandObservationPolicy.maxObservedCommandCount"),
    rawCommandOutputAllowed: requireFalse(obj.rawCommandOutputAllowed, "VerificationCommandObservationPolicy.rawCommandOutputAllowed"),
    hostSummaryAllowedAsProof: requireFalse(obj.hostSummaryAllowedAsProof, "VerificationCommandObservationPolicy.hostSummaryAllowedAsProof"),
    proofOwnerRequired: requireTrue(obj.proofOwnerRequired, "VerificationCommandObservationPolicy.proofOwnerRequired"),
    commandExecutionAllowed: requireFalse(obj.commandExecutionAllowed, "VerificationCommandObservationPolicy.commandExecutionAllowed"),
    ledgerWriteAllowed: requireFalse(obj.ledgerWriteAllowed, "VerificationCommandObservationPolicy.ledgerWriteAllowed"),
    obligationClosureAllowed: requireFalse(obj.obligationClosureAllowed, "VerificationCommandObservationPolicy.obligationClosureAllowed"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "VerificationCommandObservationPolicy.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "VerificationCommandObservationPolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "VerificationCommandObservationPolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "VerificationCommandObservationPolicy.noRuntimeProofBehavior")
  };
}

export function validateVerificationCommandObservationDescriptor(data: unknown): VerificationCommandObservationDescriptor {
  const obj = requireObj(data, "VerificationCommandObservationDescriptor");
  assertCompactEnvelope(obj, "VerificationCommandObservationDescriptor");
  rejectUnknown(obj, DESCRIPTOR_KEYS, "VerificationCommandObservationDescriptor");
  const descriptor: VerificationCommandObservationDescriptor = {
    descriptorId: requireCompactId(obj.descriptorId, "VerificationCommandObservationDescriptor.descriptorId"),
    sourceDiffDescriptorId: requireCompactId(obj.sourceDiffDescriptorId, "VerificationCommandObservationDescriptor.sourceDiffDescriptorId"),
    sourceHandoffItemId: requireCompactId(obj.sourceHandoffItemId, "VerificationCommandObservationDescriptor.sourceHandoffItemId"),
    declaredCommandId: requireCompactId(obj.declaredCommandId, "VerificationCommandObservationDescriptor.declaredCommandId"),
    commandTextEvidenceId: requireCompactId(obj.commandTextEvidenceId, "VerificationCommandObservationDescriptor.commandTextEvidenceId"),
    exitCodeEvidenceId: requireCompactId(obj.exitCodeEvidenceId, "VerificationCommandObservationDescriptor.exitCodeEvidenceId"),
    statusEvidenceId: requireCompactId(obj.statusEvidenceId, "VerificationCommandObservationDescriptor.statusEvidenceId"),
    outputPointerId: requireCompactId(obj.outputPointerId, "VerificationCommandObservationDescriptor.outputPointerId"),
    commandClass: requireEnum<VerificationCommandClass>(obj.commandClass, VALID_COMMAND_CLASSES, "VerificationCommandObservationDescriptor.commandClass"),
    commandObservationStatus: requireEnum<VerificationCommandObservationStatus>(
      obj.commandObservationStatus,
      VALID_OBSERVATION_STATUSES,
      "VerificationCommandObservationDescriptor.commandObservationStatus"
    ),
    commandReadinessStatus: requireEnum<VerificationCommandDescriptorReadinessStatus>(
      obj.commandReadinessStatus,
      VALID_DESCRIPTOR_STATUSES,
      "VerificationCommandObservationDescriptor.commandReadinessStatus"
    ),
    blockedReason: requireEnum<VerificationCommandBlockedReason>(obj.blockedReason, VALID_BLOCKED_REASONS, "VerificationCommandObservationDescriptor.blockedReason"),
    expectedAuthority: requireEnum<VerificationCommandExpectedAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, "VerificationCommandObservationDescriptor.expectedAuthority"),
    pointerKind: requireEnum<VerificationCommandPointerKind>(obj.pointerKind, VALID_POINTER_KINDS, "VerificationCommandObservationDescriptor.pointerKind"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "VerificationCommandObservationDescriptor.rawContentAllowed")
  };
  validateDescriptorLogic(descriptor);
  return descriptor;
}

export function validateVerificationCommandReadinessResult(data: unknown): VerificationCommandReadinessResult {
  const obj = requireObj(data, "VerificationCommandReadinessResult");
  assertCompactEnvelope(obj, "VerificationCommandReadinessResult");
  rejectUnknown(obj, RESULT_KEYS, "VerificationCommandReadinessResult");
  const descriptors = Array.isArray(obj.descriptors)
    ? obj.descriptors.map((entry) => validateVerificationCommandObservationDescriptor(entry))
    : (() => {
      throw new Error("VerificationCommandReadinessResult.descriptors must be array");
    })();
  rejectDuplicateIds(descriptors.map((entry) => entry.descriptorId), "VerificationCommandReadinessResult.descriptors");
  const result: VerificationCommandReadinessResult = {
    contract: requireContract(obj.contract, "VerificationCommandReadinessResult.contract"),
    version: requireVersion(obj.version, "VerificationCommandReadinessResult.version"),
    readinessResultId: requireCompactId(obj.readinessResultId, "VerificationCommandReadinessResult.readinessResultId"),
    policyId: requireCompactId(obj.policyId, "VerificationCommandReadinessResult.policyId"),
    diffReadinessResultId: requireCompactId(obj.diffReadinessResultId, "VerificationCommandReadinessResult.diffReadinessResultId"),
    status: requireEnum<VerificationCommandObservationReadinessStatus>(obj.status, VALID_RESULT_STATUSES, "VerificationCommandReadinessResult.status"),
    descriptors,
    readyDescriptorIds: requireCompactIdArray(obj.readyDescriptorIds, "VerificationCommandReadinessResult.readyDescriptorIds"),
    waitingDescriptorIds: requireCompactIdArray(obj.waitingDescriptorIds, "VerificationCommandReadinessResult.waitingDescriptorIds"),
    blockedDescriptorIds: requireCompactIdArray(obj.blockedDescriptorIds, "VerificationCommandReadinessResult.blockedDescriptorIds"),
    failedDescriptorIds: requireCompactIdArray(obj.failedDescriptorIds, "VerificationCommandReadinessResult.failedDescriptorIds"),
    declaredCommandIds: requireCompactIdArray(obj.declaredCommandIds, "VerificationCommandReadinessResult.declaredCommandIds"),
    commandTextEvidenceIds: requireCompactIdArray(obj.commandTextEvidenceIds, "VerificationCommandReadinessResult.commandTextEvidenceIds"),
    exitCodeEvidenceIds: requireCompactIdArray(obj.exitCodeEvidenceIds, "VerificationCommandReadinessResult.exitCodeEvidenceIds"),
    statusEvidenceIds: requireCompactIdArray(obj.statusEvidenceIds, "VerificationCommandReadinessResult.statusEvidenceIds"),
    outputPointerIds: requireCompactIdArray(obj.outputPointerIds, "VerificationCommandReadinessResult.outputPointerIds"),
    canExecuteCommand: requireFalse(obj.canExecuteCommand, "VerificationCommandReadinessResult.canExecuteCommand"),
    canValidateCommandOutput: requireFalse(obj.canValidateCommandOutput, "VerificationCommandReadinessResult.canValidateCommandOutput"),
    canBindToProof: requireFalse(obj.canBindToProof, "VerificationCommandReadinessResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "VerificationCommandReadinessResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "VerificationCommandReadinessResult.canCloseObligations"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "VerificationCommandReadinessResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "VerificationCommandReadinessResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "VerificationCommandReadinessResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds([...result.readyDescriptorIds, ...result.waitingDescriptorIds, ...result.blockedDescriptorIds, ...result.failedDescriptorIds], "VerificationCommandReadinessResult status ids");
  if (!bucketMatches(result.readyDescriptorIds, descriptors.filter((entry) => entry.commandReadinessStatus === "ready_for_policy").map((entry) => entry.descriptorId))) {
    throw new Error("VerificationCommandReadinessResult.readyDescriptorIds mismatch");
  }
  if (!bucketMatches(result.waitingDescriptorIds, descriptors.filter((entry) => entry.commandReadinessStatus === "waiting_for_evidence").map((entry) => entry.descriptorId))) {
    throw new Error("VerificationCommandReadinessResult.waitingDescriptorIds mismatch");
  }
  if (!bucketMatches(result.blockedDescriptorIds, descriptors.filter((entry) => entry.commandReadinessStatus === "blocked_by_policy").map((entry) => entry.descriptorId))) {
    throw new Error("VerificationCommandReadinessResult.blockedDescriptorIds mismatch");
  }
  if (!bucketMatches(result.failedDescriptorIds, descriptors.filter((entry) => entry.commandReadinessStatus === "failed_metadata_check").map((entry) => entry.descriptorId))) {
    throw new Error("VerificationCommandReadinessResult.failedDescriptorIds mismatch");
  }
  if (!bucketMatches(result.declaredCommandIds, descriptors.map((entry) => entry.declaredCommandId))) throw new Error("VerificationCommandReadinessResult.declaredCommandIds mismatch");
  if (!bucketMatches(result.commandTextEvidenceIds, descriptors.map((entry) => entry.commandTextEvidenceId))) {
    throw new Error("VerificationCommandReadinessResult.commandTextEvidenceIds mismatch");
  }
  if (!bucketMatches(result.exitCodeEvidenceIds, descriptors.map((entry) => entry.exitCodeEvidenceId))) {
    throw new Error("VerificationCommandReadinessResult.exitCodeEvidenceIds mismatch");
  }
  if (!bucketMatches(result.statusEvidenceIds, descriptors.map((entry) => entry.statusEvidenceId))) throw new Error("VerificationCommandReadinessResult.statusEvidenceIds mismatch");
  if (!bucketMatches(result.outputPointerIds, descriptors.map((entry) => entry.outputPointerId))) throw new Error("VerificationCommandReadinessResult.outputPointerIds mismatch");
  return result;
}

export function validateVerificationCommandPolicyAuditResult(data: unknown): VerificationCommandPolicyAuditResult {
  const obj = requireObj(data, "VerificationCommandPolicyAuditResult");
  assertCompactEnvelope(obj, "VerificationCommandPolicyAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "VerificationCommandPolicyAuditResult");
  return {
    auditVersion: requireVersion(obj.auditVersion, "VerificationCommandPolicyAuditResult.auditVersion"),
    status: requireEnum<VerificationCommandObservationPolicyAuditStatus>(obj.status, VALID_AUDIT_STATUSES, "VerificationCommandPolicyAuditResult.status"),
    readinessResultId: requireCompactId(obj.readinessResultId, "VerificationCommandPolicyAuditResult.readinessResultId"),
    policyId: requireCompactId(obj.policyId, "VerificationCommandPolicyAuditResult.policyId"),
    checkedDescriptorIds: requireCompactIdArray(obj.checkedDescriptorIds, "VerificationCommandPolicyAuditResult.checkedDescriptorIds"),
    checkedOutputPointerIds: requireCompactIdArray(obj.checkedOutputPointerIds, "VerificationCommandPolicyAuditResult.checkedOutputPointerIds"),
    missingDeclaredCommandIds: requireCompactIdArray(obj.missingDeclaredCommandIds, "VerificationCommandPolicyAuditResult.missingDeclaredCommandIds"),
    missingCommandTextEvidenceIds: requireCompactIdArray(obj.missingCommandTextEvidenceIds, "VerificationCommandPolicyAuditResult.missingCommandTextEvidenceIds"),
    missingExitCodeEvidenceIds: requireCompactIdArray(obj.missingExitCodeEvidenceIds, "VerificationCommandPolicyAuditResult.missingExitCodeEvidenceIds"),
    missingStatusEvidenceIds: requireCompactIdArray(obj.missingStatusEvidenceIds, "VerificationCommandPolicyAuditResult.missingStatusEvidenceIds"),
    missingOutputPointerIds: requireCompactIdArray(obj.missingOutputPointerIds, "VerificationCommandPolicyAuditResult.missingOutputPointerIds"),
    deniedCommandClassIds: requireCompactIdArray(obj.deniedCommandClassIds, "VerificationCommandPolicyAuditResult.deniedCommandClassIds"),
    unknownCommandClassIds: requireCompactIdArray(obj.unknownCommandClassIds, "VerificationCommandPolicyAuditResult.unknownCommandClassIds"),
    authorityMismatchDescriptorIds: requireCompactIdArray(obj.authorityMismatchDescriptorIds, "VerificationCommandPolicyAuditResult.authorityMismatchDescriptorIds"),
    unsupportedPointerKindDescriptorIds: requireCompactIdArray(obj.unsupportedPointerKindDescriptorIds, "VerificationCommandPolicyAuditResult.unsupportedPointerKindDescriptorIds"),
    duplicateOutputPointerIds: requireCompactIdArray(obj.duplicateOutputPointerIds, "VerificationCommandPolicyAuditResult.duplicateOutputPointerIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "VerificationCommandPolicyAuditResult.invalidBoundaryFlagIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "VerificationCommandPolicyAuditResult.unsafeMetadataIds"),
    notes: requireSafeNotes(obj.notes, "VerificationCommandPolicyAuditResult.notes"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "VerificationCommandPolicyAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "VerificationCommandPolicyAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "VerificationCommandPolicyAuditResult.noRuntimeProofBehavior")
  };
}

export function parseVerificationCommandObservationPolicyText(text: string): VerificationCommandObservationPolicy {
  return validateVerificationCommandObservationPolicy(parseJsonText(text, "VerificationCommandObservationPolicy"));
}

export function parseVerificationCommandObservationDescriptorText(text: string): VerificationCommandObservationDescriptor {
  return validateVerificationCommandObservationDescriptor(parseJsonText(text, "VerificationCommandObservationDescriptor"));
}

export function parseVerificationCommandReadinessResultText(text: string): VerificationCommandReadinessResult {
  return validateVerificationCommandReadinessResult(parseJsonText(text, "VerificationCommandReadinessResult"));
}

export function parseVerificationCommandPolicyAuditResultText(text: string): VerificationCommandPolicyAuditResult {
  return validateVerificationCommandPolicyAuditResult(parseJsonText(text, "VerificationCommandPolicyAuditResult"));
}

function deriveDescriptorStatus(descriptors: VerificationCommandObservationDescriptor[]): VerificationCommandObservationReadinessStatus {
  if (descriptors.some((entry) => entry.commandReadinessStatus === "failed_metadata_check")) return "failed";
  if (descriptors.some((entry) => entry.commandReadinessStatus === "blocked_by_policy")) return "blocked";
  if (descriptors.some((entry) => entry.commandReadinessStatus === "waiting_for_evidence")) return "partial";
  return "ready";
}

function missingReason(policy: VerificationCommandObservationPolicy): VerificationCommandBlockedReason | undefined {
  if (isMissingEvidenceId(policy.requiredDeclaredCommandId)) return "missing_declared_command";
  if (isMissingEvidenceId(policy.requiredCommandTextEvidenceId)) return "missing_command_text_evidence";
  if (isMissingEvidenceId(policy.requiredExitCodeEvidenceId)) return "missing_exit_code_evidence";
  if (isMissingEvidenceId(policy.requiredStatusEvidenceId)) return "missing_status_evidence";
  if (isMissingEvidenceId(policy.requiredOutputPointerId)) return "missing_output_pointer";
  return undefined;
}

function buildDescriptor(
  policy: VerificationCommandObservationPolicy,
  diffDescriptor: DeterministicDiffReadinessResult["descriptors"][number],
  diffAudit: DeterministicDiffPolicyAuditResult,
  duplicateOutputPointers: Set<string>
): VerificationCommandObservationDescriptor {
  const commandClass = selectCommandClass(policy);
  const classified = classifyCommandClass(policy);
  const pointerKind = selectPointerKind(policy);
  const missing = missingReason(policy);
  let commandObservationStatus: VerificationCommandObservationStatus = missing ? "missing" : classified === "declared" ? "observed" : classified;
  let commandReadinessStatus: VerificationCommandDescriptorReadinessStatus = "ready_for_policy";
  let blockedReason: VerificationCommandBlockedReason = "none";
  if (diffAudit.status === "failed" || diffDescriptor.diffReadinessStatus === "failed_metadata_check") {
    commandReadinessStatus = "failed_metadata_check";
    blockedReason = duplicateOutputPointers.has(policy.requiredOutputPointerId) ? "duplicate_output_pointer_id" : "diff_policy_not_ready";
  } else if (duplicateOutputPointers.has(policy.requiredOutputPointerId)) {
    commandReadinessStatus = "failed_metadata_check";
    blockedReason = "duplicate_output_pointer_id";
  } else if (diffDescriptor.diffReadinessStatus === "waiting_for_state" || diffAudit.status === "partial") {
    commandReadinessStatus = "waiting_for_evidence";
    blockedReason = "diff_policy_not_ready";
    commandObservationStatus = "declared";
  } else if (diffDescriptor.diffReadinessStatus === "blocked_by_policy" || diffAudit.status === "blocked") {
    commandReadinessStatus = "blocked_by_policy";
    blockedReason = "diff_policy_not_ready";
  } else if (classified === "denied") {
    commandReadinessStatus = "blocked_by_policy";
    blockedReason = "command_class_denied";
  } else if (classified === "unknown") {
    commandReadinessStatus = "waiting_for_evidence";
    blockedReason = "command_class_unknown";
  } else if (missing) {
    commandReadinessStatus = "waiting_for_evidence";
    blockedReason = missing;
  } else if (!isReadyAuthority(diffDescriptor.expectedAuthority)) {
    commandReadinessStatus = "blocked_by_policy";
    blockedReason = "authority_mismatch";
  } else if (!READY_POINTER_KINDS.has(pointerKind)) {
    commandReadinessStatus = "blocked_by_policy";
    blockedReason = "unsupported_pointer_kind";
  }
  return validateVerificationCommandObservationDescriptor({
    descriptorId: `command_descriptor_${diffDescriptor.descriptorId}`,
    sourceDiffDescriptorId: diffDescriptor.descriptorId,
    sourceHandoffItemId: diffDescriptor.sourceHandoffItemId,
    declaredCommandId: policy.requiredDeclaredCommandId,
    commandTextEvidenceId: policy.requiredCommandTextEvidenceId,
    exitCodeEvidenceId: policy.requiredExitCodeEvidenceId,
    statusEvidenceId: policy.requiredStatusEvidenceId,
    outputPointerId: policy.requiredOutputPointerId,
    commandClass,
    commandObservationStatus,
    commandReadinessStatus,
    blockedReason,
    expectedAuthority: diffDescriptor.expectedAuthority,
    pointerKind,
    rawContentAllowed: false
  });
}

export function buildVerificationCommandReadiness(
  policyData: unknown,
  diffReadinessResultData: unknown,
  diffPolicyAuditData: unknown
): VerificationCommandReadinessResult {
  const policy = validateVerificationCommandObservationPolicy(policyData);
  const diffReadiness = validateDeterministicDiffReadinessResult(diffReadinessResultData);
  const diffAudit = validateDeterministicDiffPolicyAuditResult(diffPolicyAuditData);
  const duplicateOutputPointers = new Set(duplicateIds(diffReadiness.descriptors.map(() => policy.requiredOutputPointerId)));
  const descriptors = diffReadiness.descriptors.map((entry) => buildDescriptor(policy, entry, diffAudit, duplicateOutputPointers));
  const status = deriveDescriptorStatus(descriptors);
  return validateVerificationCommandReadinessResult({
    contract: VERIFICATION_COMMAND_OBSERVATION_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
    readinessResultId: `${policy.policyId}_readiness`,
    policyId: policy.policyId,
    diffReadinessResultId: diffReadiness.readinessResultId,
    status,
    descriptors,
    readyDescriptorIds: descriptors.filter((entry) => entry.commandReadinessStatus === "ready_for_policy").map((entry) => entry.descriptorId),
    waitingDescriptorIds: descriptors.filter((entry) => entry.commandReadinessStatus === "waiting_for_evidence").map((entry) => entry.descriptorId),
    blockedDescriptorIds: descriptors.filter((entry) => entry.commandReadinessStatus === "blocked_by_policy").map((entry) => entry.descriptorId),
    failedDescriptorIds: descriptors.filter((entry) => entry.commandReadinessStatus === "failed_metadata_check").map((entry) => entry.descriptorId),
    declaredCommandIds: descriptors.map((entry) => entry.declaredCommandId),
    commandTextEvidenceIds: descriptors.map((entry) => entry.commandTextEvidenceId),
    exitCodeEvidenceIds: descriptors.map((entry) => entry.exitCodeEvidenceId),
    statusEvidenceIds: descriptors.map((entry) => entry.statusEvidenceId),
    outputPointerIds: descriptors.map((entry) => entry.outputPointerId),
    canExecuteCommand: false,
    canValidateCommandOutput: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function failedPolicyAuditFromUnknown(policyData: unknown, resultData: unknown, invalidBoundaryFlagIds: string[], unsafeMetadataIds: string[]): VerificationCommandPolicyAuditResult {
  const policyId = (policyData && typeof policyData === "object" && typeof (policyData as Record<string, unknown>).policyId === "string")
    ? (policyData as Record<string, string>).policyId
    : "unknown_policy";
  const resultId = (resultData && typeof resultData === "object" && typeof (resultData as Record<string, unknown>).readinessResultId === "string")
    ? (resultData as Record<string, string>).readinessResultId
    : "unknown_readiness";
  return validateVerificationCommandPolicyAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
    status: "failed",
    readinessResultId: COMPACT_IDENTIFIER.test(resultId) ? resultId : "unknown_readiness",
    policyId: COMPACT_IDENTIFIER.test(policyId) ? policyId : "unknown_policy",
    checkedDescriptorIds: [],
    checkedOutputPointerIds: [],
    missingDeclaredCommandIds: [],
    missingCommandTextEvidenceIds: [],
    missingExitCodeEvidenceIds: [],
    missingStatusEvidenceIds: [],
    missingOutputPointerIds: [],
    deniedCommandClassIds: [],
    unknownCommandClassIds: [],
    authorityMismatchDescriptorIds: [],
    unsupportedPointerKindDescriptorIds: [],
    duplicateOutputPointerIds: [],
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds.length > 0 ? invalidBoundaryFlagIds : ["contract_shape"]),
    unsafeMetadataIds: uniqueInOrder(unsafeMetadataIds.length > 0 ? unsafeMetadataIds : ["contract_shape"]),
    notes: ["command_policy_shape_invalid"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditVerificationCommandObservationPolicy(
  policyData: unknown,
  readinessResultData: unknown,
  diffReadinessResultData: unknown
): VerificationCommandPolicyAuditResult {
  let policy: VerificationCommandObservationPolicy;
  let result: VerificationCommandReadinessResult;
  let diffReadiness: DeterministicDiffReadinessResult;
  try {
    policy = validateVerificationCommandObservationPolicy(policyData);
    result = validateVerificationCommandReadinessResult(readinessResultData);
    diffReadiness = validateDeterministicDiffReadinessResult(diffReadinessResultData);
  } catch (error) {
    return failedPolicyAuditFromUnknown(policyData, readinessResultData, ["contract_shape"], [
      "command_policy_contract_shape_invalid",
      error instanceof Error ? "shape_error" : "unknown_error"
    ]);
  }

  const sourceDiffDescriptorIds = new Set(diffReadiness.descriptors.map((entry) => entry.descriptorId));
  const duplicateOutputPointerIds = duplicateIds(result.descriptors.map((entry) => entry.outputPointerId));
  const readyDescriptors = result.descriptors.filter((entry) => entry.commandReadinessStatus === "ready_for_policy");
  const missingDeclaredCommandIds = readyDescriptors.filter((entry) => isMissingEvidenceId(entry.declaredCommandId)).map((entry) => entry.declaredCommandId);
  const missingCommandTextEvidenceIds = readyDescriptors.filter((entry) => isMissingEvidenceId(entry.commandTextEvidenceId)).map((entry) => entry.commandTextEvidenceId);
  const missingExitCodeEvidenceIds = readyDescriptors.filter((entry) => isMissingEvidenceId(entry.exitCodeEvidenceId)).map((entry) => entry.exitCodeEvidenceId);
  const missingStatusEvidenceIds = readyDescriptors.filter((entry) => isMissingEvidenceId(entry.statusEvidenceId)).map((entry) => entry.statusEvidenceId);
  const missingOutputPointerIds = readyDescriptors.filter((entry) => isMissingEvidenceId(entry.outputPointerId)).map((entry) => entry.outputPointerId);
  const deniedCommandClassIds = result.descriptors
    .filter((entry) => entry.commandObservationStatus === "denied" || entry.blockedReason === "command_class_denied")
    .map((entry) => entry.descriptorId);
  const unknownCommandClassIds = result.descriptors
    .filter((entry) => entry.commandObservationStatus === "unknown" || entry.blockedReason === "command_class_unknown")
    .map((entry) => entry.descriptorId);
  const authorityMismatchDescriptorIds = readyDescriptors.filter((entry) => !isReadyAuthority(entry.expectedAuthority)).map((entry) => entry.descriptorId);
  const unsupportedPointerKindDescriptorIds = readyDescriptors.filter((entry) => !READY_POINTER_KINDS.has(entry.pointerKind)).map((entry) => entry.descriptorId);
  const invalidBoundaryFlagIds = [
    ...(result.canExecuteCommand !== false ? ["can_execute_command"] : []),
    ...(result.canValidateCommandOutput !== false ? ["can_validate_command_output"] : []),
    ...(result.canBindToProof !== false ? ["can_bind_to_proof"] : []),
    ...(result.canWriteLedger !== false ? ["can_write_ledger"] : []),
    ...(result.canCloseObligations !== false ? ["can_close_obligations"] : []),
    ...result.descriptors.filter((entry) => entry.rawContentAllowed !== false).map((entry) => entry.descriptorId),
    ...result.descriptors.filter((entry) => !sourceDiffDescriptorIds.has(entry.sourceDiffDescriptorId)).map((entry) => entry.sourceDiffDescriptorId)
  ];
  const unsafeMetadataIds = uniqueInOrder([
    ...scanUnsafeClaims([policyData, readinessResultData, diffReadinessResultData], "command_policy"),
    ...(!metadataFlagsUnchanged(policyData) || !metadataFlagsUnchanged(readinessResultData) || !metadataFlagsUnchanged(diffReadinessResultData) ? ["metadata_flags"] : [])
  ]);
  const failed =
    duplicateOutputPointerIds.length > 0 ||
    missingDeclaredCommandIds.length > 0 ||
    missingCommandTextEvidenceIds.length > 0 ||
    missingExitCodeEvidenceIds.length > 0 ||
    missingStatusEvidenceIds.length > 0 ||
    missingOutputPointerIds.length > 0 ||
    authorityMismatchDescriptorIds.length > 0 ||
    unsupportedPointerKindDescriptorIds.length > 0 ||
    invalidBoundaryFlagIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    result.status === "failed";
  const blocked = !failed && (result.status === "blocked" || result.descriptors.some((entry) => entry.commandReadinessStatus === "blocked_by_policy"));
  const partial = !failed && !blocked && (result.status === "partial" || result.descriptors.some((entry) => entry.commandReadinessStatus === "waiting_for_evidence"));
  const status: VerificationCommandObservationPolicyAuditStatus = failed ? "failed" : blocked ? "blocked" : partial ? "partial" : "passed";
  return validateVerificationCommandPolicyAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_VERIFICATION_COMMAND_OBSERVATION_POLICY_VERSION,
    status,
    readinessResultId: result.readinessResultId,
    policyId: policy.policyId,
    checkedDescriptorIds: result.descriptors.map((entry) => entry.descriptorId),
    checkedOutputPointerIds: result.descriptors.map((entry) => entry.outputPointerId),
    missingDeclaredCommandIds: uniqueInOrder(missingDeclaredCommandIds),
    missingCommandTextEvidenceIds: uniqueInOrder(missingCommandTextEvidenceIds),
    missingExitCodeEvidenceIds: uniqueInOrder(missingExitCodeEvidenceIds),
    missingStatusEvidenceIds: uniqueInOrder(missingStatusEvidenceIds),
    missingOutputPointerIds: uniqueInOrder(missingOutputPointerIds),
    deniedCommandClassIds: uniqueInOrder(deniedCommandClassIds),
    unknownCommandClassIds: uniqueInOrder(unknownCommandClassIds),
    authorityMismatchDescriptorIds: uniqueInOrder(authorityMismatchDescriptorIds),
    unsupportedPointerKindDescriptorIds: uniqueInOrder(unsupportedPointerKindDescriptorIds),
    duplicateOutputPointerIds: uniqueInOrder(duplicateOutputPointerIds),
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds),
    unsafeMetadataIds,
    notes: [status === "passed" ? "command_observation_metadata_only" : "command_observation_metadata_requires_attention"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
