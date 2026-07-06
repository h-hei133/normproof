import type {
  VerificationCommandPolicyAuditResult,
  VerificationCommandReadinessResult
} from "../verification-command-observation-policy-contracts/index.js";
import {
  validateVerificationCommandPolicyAuditResult,
  validateVerificationCommandReadinessResult
} from "../verification-command-observation-policy-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION = "0.82" as const;
export const CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME = "ProjectDevelopmentContinuousIntegrationStatusPointerPolicyContract" as const;

export type ContinuousIntegrationStatusReadinessStatus = "ready" | "partial" | "blocked" | "failed";
export type ContinuousIntegrationStatusPolicyAuditStatus = "passed" | "partial" | "blocked" | "failed";
export type ContinuousIntegrationStatusKind = "declared" | "observed" | "missing" | "denied" | "unknown";
export type ContinuousIntegrationStatusDescriptorReadinessStatus = "ready_for_policy" | "waiting_for_evidence" | "blocked_by_policy" | "failed_metadata_check";
export type ContinuousIntegrationStatusBlockedReason =
  | "none"
  | "missing_provider_id"
  | "missing_ci_run_id"
  | "missing_ci_job_id"
  | "missing_check_name"
  | "missing_status_evidence"
  | "missing_conclusion_evidence"
  | "missing_commit_sha_evidence"
  | "missing_branch_evidence"
  | "missing_log_pointer"
  | "missing_artifact_pointer"
  | "provider_denied"
  | "provider_unknown"
  | "check_name_denied"
  | "check_name_unknown"
  | "command_policy_not_ready"
  | "authority_mismatch"
  | "unsupported_pointer_kind"
  | "duplicate_status_pointer_id"
  | "metadata_not_compact";
export type ContinuousIntegrationStatusExpectedAuthority = "A0" | "A1" | "A2" | "A3" | "A4";
export type ContinuousIntegrationStatusPointerKind = "ci_status_pointer" | "ci_conclusion_pointer" | "artifact_pointer" | "external_status_pointer";

export type ContinuousIntegrationStatusPointerPolicy = {
  contract: typeof CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION;
  policyId: string;
  runId: string;
  sessionId: string;
  loopId: string;
  commandReadinessResultId: string;
  allowedProviderIds: string[];
  deniedProviderIds: string[];
  allowedCheckNames: string[];
  deniedCheckNames: string[];
  requiredProviderId: string;
  requiredCiRunId: string;
  requiredCiJobId: string;
  requiredCheckName: string;
  requiredStatusEvidenceId: string;
  requiredConclusionEvidenceId: string;
  requiredCommitShaEvidenceId: string;
  requiredBranchEvidenceId: string;
  requiredLogPointerId: string;
  requiredArtifactPointerId: string;
  maxStatusPointerCount: number;
  rawLogAllowed: false;
  rawArtifactAllowed: false;
  hostSummaryAllowedAsProof: false;
  proofOwnerRequired: true;
  ciInvocationAllowed: false;
  commandExecutionAllowed: false;
  ledgerWriteAllowed: false;
  obligationClosureAllowed: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ContinuousIntegrationStatusPointerDescriptor = {
  descriptorId: string;
  sourceCommandDescriptorId: string;
  sourceCommandReadinessResultId: string;
  providerId: string;
  ciRunId: string;
  ciJobId: string;
  checkName: string;
  statusEvidenceId: string;
  conclusionEvidenceId: string;
  commitShaEvidenceId: string;
  branchEvidenceId: string;
  logPointerId: string;
  artifactPointerId: string;
  ciStatusKind: ContinuousIntegrationStatusKind;
  ciReadinessStatus: ContinuousIntegrationStatusDescriptorReadinessStatus;
  blockedReason: ContinuousIntegrationStatusBlockedReason;
  expectedAuthority: ContinuousIntegrationStatusExpectedAuthority;
  pointerKind: ContinuousIntegrationStatusPointerKind;
  rawContentAllowed: false;
};

export type ContinuousIntegrationStatusReadinessResult = {
  contract: typeof CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION;
  readinessResultId: string;
  policyId: string;
  commandReadinessResultId: string;
  status: ContinuousIntegrationStatusReadinessStatus;
  descriptors: ContinuousIntegrationStatusPointerDescriptor[];
  readyDescriptorIds: string[];
  waitingDescriptorIds: string[];
  blockedDescriptorIds: string[];
  failedDescriptorIds: string[];
  providerIds: string[];
  ciRunIds: string[];
  ciJobIds: string[];
  checkNames: string[];
  statusEvidenceIds: string[];
  conclusionEvidenceIds: string[];
  commitShaEvidenceIds: string[];
  branchEvidenceIds: string[];
  logPointerIds: string[];
  artifactPointerIds: string[];
  canInvokeContinuousIntegration: false;
  canReadContinuousIntegrationLog: false;
  canValidateContinuousIntegrationOutput: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ContinuousIntegrationStatusPolicyAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION;
  status: ContinuousIntegrationStatusPolicyAuditStatus;
  readinessResultId: string;
  policyId: string;
  checkedDescriptorIds: string[];
  checkedStatusPointerIds: string[];
  missingProviderIds: string[];
  missingRunIds: string[];
  missingJobIds: string[];
  missingCheckNames: string[];
  missingStatusEvidenceIds: string[];
  missingConclusionEvidenceIds: string[];
  missingCommitShaEvidenceIds: string[];
  missingBranchEvidenceIds: string[];
  missingLogPointerIds: string[];
  missingArtifactPointerIds: string[];
  deniedProviderIds: string[];
  unknownProviderIds: string[];
  deniedCheckNameIds: string[];
  unknownCheckNameIds: string[];
  authorityMismatchDescriptorIds: string[];
  unsupportedPointerKindDescriptorIds: string[];
  duplicateStatusPointerIds: string[];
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
  "rawLogBody",
  "rawArtifactBody",
  "continuousIntegrationLog",
  "continuousIntegrationOutput",
  "artifactBody",
  "commandOutput",
  "rawCommandOutput",
  "stdout",
  "stderr",
  "finalAnswer"
]);
const FORBIDDEN_SENTINELS = [
  "RAW_CI_LOG_SENTINEL",
  "RAW_CI_ARTIFACT_SENTINEL",
  "RAW_COMMAND_OUTPUT_SENTINEL",
  "RAW_FINAL_ANSWER_SENTINEL",
  "RAW_FILE_CONTENT_SENTINEL",
  "RAW_DIFF_SENTINEL"
];

const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "runId",
  "sessionId",
  "loopId",
  "commandReadinessResultId",
  "allowedProviderIds",
  "deniedProviderIds",
  "allowedCheckNames",
  "deniedCheckNames",
  "requiredProviderId",
  "requiredCiRunId",
  "requiredCiJobId",
  "requiredCheckName",
  "requiredStatusEvidenceId",
  "requiredConclusionEvidenceId",
  "requiredCommitShaEvidenceId",
  "requiredBranchEvidenceId",
  "requiredLogPointerId",
  "requiredArtifactPointerId",
  "maxStatusPointerCount",
  "rawLogAllowed",
  "rawArtifactAllowed",
  "hostSummaryAllowedAsProof",
  "proofOwnerRequired",
  "ciInvocationAllowed",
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
  "sourceCommandDescriptorId",
  "sourceCommandReadinessResultId",
  "providerId",
  "ciRunId",
  "ciJobId",
  "checkName",
  "statusEvidenceId",
  "conclusionEvidenceId",
  "commitShaEvidenceId",
  "branchEvidenceId",
  "logPointerId",
  "artifactPointerId",
  "ciStatusKind",
  "ciReadinessStatus",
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
  "commandReadinessResultId",
  "status",
  "descriptors",
  "readyDescriptorIds",
  "waitingDescriptorIds",
  "blockedDescriptorIds",
  "failedDescriptorIds",
  "providerIds",
  "ciRunIds",
  "ciJobIds",
  "checkNames",
  "statusEvidenceIds",
  "conclusionEvidenceIds",
  "commitShaEvidenceIds",
  "branchEvidenceIds",
  "logPointerIds",
  "artifactPointerIds",
  "canInvokeContinuousIntegration",
  "canReadContinuousIntegrationLog",
  "canValidateContinuousIntegrationOutput",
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
  "checkedStatusPointerIds",
  "missingProviderIds",
  "missingRunIds",
  "missingJobIds",
  "missingCheckNames",
  "missingStatusEvidenceIds",
  "missingConclusionEvidenceIds",
  "missingCommitShaEvidenceIds",
  "missingBranchEvidenceIds",
  "missingLogPointerIds",
  "missingArtifactPointerIds",
  "deniedProviderIds",
  "unknownProviderIds",
  "deniedCheckNameIds",
  "unknownCheckNameIds",
  "authorityMismatchDescriptorIds",
  "unsupportedPointerKindDescriptorIds",
  "duplicateStatusPointerIds",
  "invalidBoundaryFlagIds",
  "unsafeMetadataIds",
  "notes",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const VALID_RESULT_STATUSES = new Set<ContinuousIntegrationStatusReadinessStatus>(["ready", "partial", "blocked", "failed"]);
const VALID_AUDIT_STATUSES = new Set<ContinuousIntegrationStatusPolicyAuditStatus>(["passed", "partial", "blocked", "failed"]);
const VALID_OBSERVATION_STATUSES = new Set<ContinuousIntegrationStatusKind>(["declared", "observed", "missing", "denied", "unknown"]);
const VALID_DESCRIPTOR_STATUSES = new Set<ContinuousIntegrationStatusDescriptorReadinessStatus>(["ready_for_policy", "waiting_for_evidence", "blocked_by_policy", "failed_metadata_check"]);
const VALID_BLOCKED_REASONS = new Set<ContinuousIntegrationStatusBlockedReason>([
  "none",
  "missing_provider_id",
  "missing_ci_run_id",
  "missing_ci_job_id",
  "missing_check_name",
  "missing_status_evidence",
  "missing_conclusion_evidence",
  "missing_commit_sha_evidence",
  "missing_branch_evidence",
  "missing_log_pointer",
  "missing_artifact_pointer",
  "provider_denied",
  "provider_unknown",
  "check_name_denied",
  "check_name_unknown",
  "command_policy_not_ready",
  "authority_mismatch",
  "unsupported_pointer_kind",
  "duplicate_status_pointer_id",
  "metadata_not_compact"
]);
const VALID_AUTHORITIES = new Set<ContinuousIntegrationStatusExpectedAuthority>(["A0", "A1", "A2", "A3", "A4"]);
const VALID_POINTER_KINDS = new Set<ContinuousIntegrationStatusPointerKind>(["ci_status_pointer", "ci_conclusion_pointer", "artifact_pointer", "external_status_pointer"]);
const READY_POINTER_KINDS = new Set<ContinuousIntegrationStatusPointerKind>(["ci_status_pointer", "ci_conclusion_pointer"]);
const MISSING_REASONS = new Set<ContinuousIntegrationStatusBlockedReason>([
  "missing_provider_id",
  "missing_ci_run_id",
  "missing_ci_job_id",
  "missing_check_name",
  "missing_status_evidence",
  "missing_conclusion_evidence",
  "missing_commit_sha_evidence",
  "missing_branch_evidence",
  "missing_log_pointer",
  "missing_artifact_pointer"
]);

function messageClaimsForbiddenState(message: string): string | undefined {
  const normalized = message.toLowerCase().replace(/\s+/g, " ").trim();
  if (/\bmetadata\s+is\s+proof evidence\b/.test(normalized) || /\bcounts\s+as\s+proof evidence\b/.test(normalized)) return "proof_evidence_claim";
  if (/\bobligations?\s+(?:are\s+)?closed\b/.test(normalized) || /\bclose obligations?\b/.test(normalized)) return "obligation_closure_claim";
  if (/\breal task completion\b/.test(normalized) || /\bfinalize completion\b/.test(normalized)) return "completion_claim";
  if (/\bmark proof complete\b/.test(normalized) || /\bproof complete\b/.test(normalized)) return "proof_completion_claim";
  if (/\bmetadata\s+(?:can\s+)?executes?\s+commands?\b/.test(normalized)) return "command_execution_claim";
  if (/\bmetadata\s+(?:can\s+)?validates?\s+command output\b/.test(normalized)) return "command_output_validation_claim";
  if (/\bmetadata\s+(?:can\s+)?invokes?\s+continuous integration\b/.test(normalized)) return "ci_invocation_claim";
  if (/\bmetadata\s+(?:can\s+)?reads?\s+continuous integration logs?\b/.test(normalized)) return "ci_log_read_claim";
  if (/\bmetadata\s+(?:can\s+)?validates?\s+continuous integration output\b/.test(normalized)) return "ci_output_validation_claim";
  if (/\bcommand output\s+(?:is|counts as)\s+proof\b/.test(normalized)) return "command_output_proof_claim";
  if (/\bcontinuous integration output\s+(?:is|counts as)\s+proof\b/.test(normalized)) return "ci_output_proof_claim";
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

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION {
  const version = requireStr(value, name);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION;
}

function requireContract(value: unknown, name: string): typeof CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME {
  const contract = requireStr(value, name);
  if (contract !== CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME) throw new Error(`${name} must be ${CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME}`);
  return CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME;
}

function requireCompactIdArrayUnique(value: unknown, name: string): string[] {
  const ids = requireCompactIdArray(value, name);
  rejectDuplicateIds(ids, name);
  return ids;
}

function requireMaxStatusPointerCount(value: unknown, name: string): number {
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

function classifyProvider(policy: ContinuousIntegrationStatusPointerPolicy): ContinuousIntegrationStatusKind {
  if (isMissingEvidenceId(policy.requiredProviderId)) return "missing";
  if (policy.deniedProviderIds.includes(policy.requiredProviderId)) return "denied";
  if (!policy.allowedProviderIds.includes(policy.requiredProviderId)) return "unknown";
  return "declared";
}

function classifyCheckName(policy: ContinuousIntegrationStatusPointerPolicy): ContinuousIntegrationStatusKind {
  if (isMissingEvidenceId(policy.requiredCheckName)) return "missing";
  if (policy.deniedCheckNames.includes(policy.requiredCheckName)) return "denied";
  if (!policy.allowedCheckNames.includes(policy.requiredCheckName)) return "unknown";
  return "declared";
}

function selectPointerKind(policy: ContinuousIntegrationStatusPointerPolicy): ContinuousIntegrationStatusPointerKind {
  return policy.requiredConclusionEvidenceId.includes("conclusion") ? "ci_conclusion_pointer" : "ci_status_pointer";
}

function pointerKindFromCommandDescriptor(commandDescriptor: VerificationCommandReadinessResult["descriptors"][number], policy: ContinuousIntegrationStatusPointerPolicy) {
  if (commandDescriptor.pointerKind === "artifact_pointer") return "artifact_pointer";
  if (commandDescriptor.pointerKind === "external_status_pointer") return "external_status_pointer";
  return selectPointerKind(policy);
}

function validateDescriptorLogic(descriptor: ContinuousIntegrationStatusPointerDescriptor) {
  if (descriptor.ciReadinessStatus === "ready_for_policy") {
    if (descriptor.blockedReason !== "none") throw new Error("ready_for_policy requires blockedReason none");
    if (!isReadyAuthority(descriptor.expectedAuthority)) throw new Error("ready_for_policy requires A0 or A1 authority");
    if (!READY_POINTER_KINDS.has(descriptor.pointerKind)) throw new Error("ready_for_policy requires Continuous Integration status pointer kind");
    if (descriptor.ciStatusKind !== "declared" && descriptor.ciStatusKind !== "observed") {
      throw new Error("ready_for_policy requires declared or observed Continuous Integration status metadata");
    }
    if (
      isMissingEvidenceId(descriptor.providerId) ||
      isMissingEvidenceId(descriptor.ciRunId) ||
      isMissingEvidenceId(descriptor.ciJobId) ||
      isMissingEvidenceId(descriptor.checkName) ||
      isMissingEvidenceId(descriptor.statusEvidenceId) ||
      isMissingEvidenceId(descriptor.conclusionEvidenceId) ||
      isMissingEvidenceId(descriptor.commitShaEvidenceId) ||
      isMissingEvidenceId(descriptor.branchEvidenceId) ||
      isMissingEvidenceId(descriptor.logPointerId) ||
      isMissingEvidenceId(descriptor.artifactPointerId)
    ) {
      throw new Error("ready_for_policy requires Continuous Integration status evidence ids");
    }
  }
  if (descriptor.ciReadinessStatus !== "ready_for_policy" && descriptor.blockedReason === "none") {
    throw new Error(`${descriptor.ciReadinessStatus} requires blockedReason`);
  }
  if (descriptor.ciStatusKind === "denied") {
    if (
      descriptor.ciReadinessStatus !== "blocked_by_policy" ||
      (descriptor.blockedReason !== "provider_denied" && descriptor.blockedReason !== "check_name_denied")
    ) {
      throw new Error("denied provider or check requires blocked policy status");
    }
  }
  if (descriptor.ciStatusKind === "missing") {
    if (descriptor.ciReadinessStatus !== "waiting_for_evidence" || !MISSING_REASONS.has(descriptor.blockedReason)) {
      throw new Error("missing Continuous Integration status requires waiting evidence status");
    }
  }
  if (descriptor.ciStatusKind === "unknown" && descriptor.ciReadinessStatus === "ready_for_policy") {
    throw new Error("unknown Continuous Integration status cannot be ready");
  }
}

export function validateContinuousIntegrationStatusPointerPolicy(data: unknown): ContinuousIntegrationStatusPointerPolicy {
  const obj = requireObj(data, "ContinuousIntegrationStatusPointerPolicy");
  assertCompactEnvelope(obj, "ContinuousIntegrationStatusPointerPolicy");
  rejectUnknown(obj, POLICY_KEYS, "ContinuousIntegrationStatusPointerPolicy");
  return {
    contract: requireContract(obj.contract, "ContinuousIntegrationStatusPointerPolicy.contract"),
    version: requireVersion(obj.version, "ContinuousIntegrationStatusPointerPolicy.version"),
    policyId: requireCompactId(obj.policyId, "ContinuousIntegrationStatusPointerPolicy.policyId"),
    runId: requireCompactId(obj.runId, "ContinuousIntegrationStatusPointerPolicy.runId"),
    sessionId: requireCompactId(obj.sessionId, "ContinuousIntegrationStatusPointerPolicy.sessionId"),
    loopId: requireCompactId(obj.loopId, "ContinuousIntegrationStatusPointerPolicy.loopId"),
    commandReadinessResultId: requireCompactId(obj.commandReadinessResultId, "ContinuousIntegrationStatusPointerPolicy.commandReadinessResultId"),
    allowedProviderIds: requireCompactIdArrayUnique(obj.allowedProviderIds, "ContinuousIntegrationStatusPointerPolicy.allowedProviderIds"),
    deniedProviderIds: requireCompactIdArrayUnique(obj.deniedProviderIds, "ContinuousIntegrationStatusPointerPolicy.deniedProviderIds"),
    allowedCheckNames: requireCompactIdArrayUnique(obj.allowedCheckNames, "ContinuousIntegrationStatusPointerPolicy.allowedCheckNames"),
    deniedCheckNames: requireCompactIdArrayUnique(obj.deniedCheckNames, "ContinuousIntegrationStatusPointerPolicy.deniedCheckNames"),
    requiredProviderId: requireCompactId(obj.requiredProviderId, "ContinuousIntegrationStatusPointerPolicy.requiredProviderId"),
    requiredCiRunId: requireCompactId(obj.requiredCiRunId, "ContinuousIntegrationStatusPointerPolicy.requiredCiRunId"),
    requiredCiJobId: requireCompactId(obj.requiredCiJobId, "ContinuousIntegrationStatusPointerPolicy.requiredCiJobId"),
    requiredCheckName: requireCompactId(obj.requiredCheckName, "ContinuousIntegrationStatusPointerPolicy.requiredCheckName"),
    requiredStatusEvidenceId: requireCompactId(obj.requiredStatusEvidenceId, "ContinuousIntegrationStatusPointerPolicy.requiredStatusEvidenceId"),
    requiredConclusionEvidenceId: requireCompactId(obj.requiredConclusionEvidenceId, "ContinuousIntegrationStatusPointerPolicy.requiredConclusionEvidenceId"),
    requiredCommitShaEvidenceId: requireCompactId(obj.requiredCommitShaEvidenceId, "ContinuousIntegrationStatusPointerPolicy.requiredCommitShaEvidenceId"),
    requiredBranchEvidenceId: requireCompactId(obj.requiredBranchEvidenceId, "ContinuousIntegrationStatusPointerPolicy.requiredBranchEvidenceId"),
    requiredLogPointerId: requireCompactId(obj.requiredLogPointerId, "ContinuousIntegrationStatusPointerPolicy.requiredLogPointerId"),
    requiredArtifactPointerId: requireCompactId(obj.requiredArtifactPointerId, "ContinuousIntegrationStatusPointerPolicy.requiredArtifactPointerId"),
    maxStatusPointerCount: requireMaxStatusPointerCount(obj.maxStatusPointerCount, "ContinuousIntegrationStatusPointerPolicy.maxStatusPointerCount"),
    rawLogAllowed: requireFalse(obj.rawLogAllowed, "ContinuousIntegrationStatusPointerPolicy.rawLogAllowed"),
    rawArtifactAllowed: requireFalse(obj.rawArtifactAllowed, "ContinuousIntegrationStatusPointerPolicy.rawArtifactAllowed"),
    hostSummaryAllowedAsProof: requireFalse(obj.hostSummaryAllowedAsProof, "ContinuousIntegrationStatusPointerPolicy.hostSummaryAllowedAsProof"),
    proofOwnerRequired: requireTrue(obj.proofOwnerRequired, "ContinuousIntegrationStatusPointerPolicy.proofOwnerRequired"),
    ciInvocationAllowed: requireFalse(obj.ciInvocationAllowed, "ContinuousIntegrationStatusPointerPolicy.ciInvocationAllowed"),
    commandExecutionAllowed: requireFalse(obj.commandExecutionAllowed, "ContinuousIntegrationStatusPointerPolicy.commandExecutionAllowed"),
    ledgerWriteAllowed: requireFalse(obj.ledgerWriteAllowed, "ContinuousIntegrationStatusPointerPolicy.ledgerWriteAllowed"),
    obligationClosureAllowed: requireFalse(obj.obligationClosureAllowed, "ContinuousIntegrationStatusPointerPolicy.obligationClosureAllowed"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ContinuousIntegrationStatusPointerPolicy.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ContinuousIntegrationStatusPointerPolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ContinuousIntegrationStatusPointerPolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ContinuousIntegrationStatusPointerPolicy.noRuntimeProofBehavior")
  };
}

export function validateContinuousIntegrationStatusPointerDescriptor(data: unknown): ContinuousIntegrationStatusPointerDescriptor {
  const obj = requireObj(data, "ContinuousIntegrationStatusPointerDescriptor");
  assertCompactEnvelope(obj, "ContinuousIntegrationStatusPointerDescriptor");
  rejectUnknown(obj, DESCRIPTOR_KEYS, "ContinuousIntegrationStatusPointerDescriptor");
  const descriptor: ContinuousIntegrationStatusPointerDescriptor = {
    descriptorId: requireCompactId(obj.descriptorId, "ContinuousIntegrationStatusPointerDescriptor.descriptorId"),
    sourceCommandDescriptorId: requireCompactId(obj.sourceCommandDescriptorId, "ContinuousIntegrationStatusPointerDescriptor.sourceCommandDescriptorId"),
    sourceCommandReadinessResultId: requireCompactId(obj.sourceCommandReadinessResultId, "ContinuousIntegrationStatusPointerDescriptor.sourceCommandReadinessResultId"),
    providerId: requireCompactId(obj.providerId, "ContinuousIntegrationStatusPointerDescriptor.providerId"),
    ciRunId: requireCompactId(obj.ciRunId, "ContinuousIntegrationStatusPointerDescriptor.ciRunId"),
    ciJobId: requireCompactId(obj.ciJobId, "ContinuousIntegrationStatusPointerDescriptor.ciJobId"),
    checkName: requireCompactId(obj.checkName, "ContinuousIntegrationStatusPointerDescriptor.checkName"),
    statusEvidenceId: requireCompactId(obj.statusEvidenceId, "ContinuousIntegrationStatusPointerDescriptor.statusEvidenceId"),
    conclusionEvidenceId: requireCompactId(obj.conclusionEvidenceId, "ContinuousIntegrationStatusPointerDescriptor.conclusionEvidenceId"),
    commitShaEvidenceId: requireCompactId(obj.commitShaEvidenceId, "ContinuousIntegrationStatusPointerDescriptor.commitShaEvidenceId"),
    branchEvidenceId: requireCompactId(obj.branchEvidenceId, "ContinuousIntegrationStatusPointerDescriptor.branchEvidenceId"),
    logPointerId: requireCompactId(obj.logPointerId, "ContinuousIntegrationStatusPointerDescriptor.logPointerId"),
    artifactPointerId: requireCompactId(obj.artifactPointerId, "ContinuousIntegrationStatusPointerDescriptor.artifactPointerId"),
    ciStatusKind: requireEnum<ContinuousIntegrationStatusKind>(obj.ciStatusKind, VALID_OBSERVATION_STATUSES, "ContinuousIntegrationStatusPointerDescriptor.ciStatusKind"),
    ciReadinessStatus: requireEnum<ContinuousIntegrationStatusDescriptorReadinessStatus>(
      obj.ciReadinessStatus,
      VALID_DESCRIPTOR_STATUSES,
      "ContinuousIntegrationStatusPointerDescriptor.ciReadinessStatus"
    ),
    blockedReason: requireEnum<ContinuousIntegrationStatusBlockedReason>(obj.blockedReason, VALID_BLOCKED_REASONS, "ContinuousIntegrationStatusPointerDescriptor.blockedReason"),
    expectedAuthority: requireEnum<ContinuousIntegrationStatusExpectedAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, "ContinuousIntegrationStatusPointerDescriptor.expectedAuthority"),
    pointerKind: requireEnum<ContinuousIntegrationStatusPointerKind>(obj.pointerKind, VALID_POINTER_KINDS, "ContinuousIntegrationStatusPointerDescriptor.pointerKind"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ContinuousIntegrationStatusPointerDescriptor.rawContentAllowed")
  };
  validateDescriptorLogic(descriptor);
  return descriptor;
}

export function validateContinuousIntegrationStatusReadinessResult(data: unknown): ContinuousIntegrationStatusReadinessResult {
  const obj = requireObj(data, "ContinuousIntegrationStatusReadinessResult");
  assertCompactEnvelope(obj, "ContinuousIntegrationStatusReadinessResult");
  rejectUnknown(obj, RESULT_KEYS, "ContinuousIntegrationStatusReadinessResult");
  const descriptors = Array.isArray(obj.descriptors)
    ? obj.descriptors.map((entry) => validateContinuousIntegrationStatusPointerDescriptor(entry))
    : (() => {
      throw new Error("ContinuousIntegrationStatusReadinessResult.descriptors must be array");
    })();
  rejectDuplicateIds(descriptors.map((entry) => entry.descriptorId), "ContinuousIntegrationStatusReadinessResult.descriptors");
  const result: ContinuousIntegrationStatusReadinessResult = {
    contract: requireContract(obj.contract, "ContinuousIntegrationStatusReadinessResult.contract"),
    version: requireVersion(obj.version, "ContinuousIntegrationStatusReadinessResult.version"),
    readinessResultId: requireCompactId(obj.readinessResultId, "ContinuousIntegrationStatusReadinessResult.readinessResultId"),
    policyId: requireCompactId(obj.policyId, "ContinuousIntegrationStatusReadinessResult.policyId"),
    commandReadinessResultId: requireCompactId(obj.commandReadinessResultId, "ContinuousIntegrationStatusReadinessResult.commandReadinessResultId"),
    status: requireEnum<ContinuousIntegrationStatusReadinessStatus>(obj.status, VALID_RESULT_STATUSES, "ContinuousIntegrationStatusReadinessResult.status"),
    descriptors,
    readyDescriptorIds: requireCompactIdArray(obj.readyDescriptorIds, "ContinuousIntegrationStatusReadinessResult.readyDescriptorIds"),
    waitingDescriptorIds: requireCompactIdArray(obj.waitingDescriptorIds, "ContinuousIntegrationStatusReadinessResult.waitingDescriptorIds"),
    blockedDescriptorIds: requireCompactIdArray(obj.blockedDescriptorIds, "ContinuousIntegrationStatusReadinessResult.blockedDescriptorIds"),
    failedDescriptorIds: requireCompactIdArray(obj.failedDescriptorIds, "ContinuousIntegrationStatusReadinessResult.failedDescriptorIds"),
    providerIds: requireCompactIdArray(obj.providerIds, "ContinuousIntegrationStatusReadinessResult.providerIds"),
    ciRunIds: requireCompactIdArray(obj.ciRunIds, "ContinuousIntegrationStatusReadinessResult.ciRunIds"),
    ciJobIds: requireCompactIdArray(obj.ciJobIds, "ContinuousIntegrationStatusReadinessResult.ciJobIds"),
    checkNames: requireCompactIdArray(obj.checkNames, "ContinuousIntegrationStatusReadinessResult.checkNames"),
    statusEvidenceIds: requireCompactIdArray(obj.statusEvidenceIds, "ContinuousIntegrationStatusReadinessResult.statusEvidenceIds"),
    conclusionEvidenceIds: requireCompactIdArray(obj.conclusionEvidenceIds, "ContinuousIntegrationStatusReadinessResult.conclusionEvidenceIds"),
    commitShaEvidenceIds: requireCompactIdArray(obj.commitShaEvidenceIds, "ContinuousIntegrationStatusReadinessResult.commitShaEvidenceIds"),
    branchEvidenceIds: requireCompactIdArray(obj.branchEvidenceIds, "ContinuousIntegrationStatusReadinessResult.branchEvidenceIds"),
    logPointerIds: requireCompactIdArray(obj.logPointerIds, "ContinuousIntegrationStatusReadinessResult.logPointerIds"),
    artifactPointerIds: requireCompactIdArray(obj.artifactPointerIds, "ContinuousIntegrationStatusReadinessResult.artifactPointerIds"),
    canInvokeContinuousIntegration: requireFalse(obj.canInvokeContinuousIntegration, "ContinuousIntegrationStatusReadinessResult.canInvokeContinuousIntegration"),
    canReadContinuousIntegrationLog: requireFalse(obj.canReadContinuousIntegrationLog, "ContinuousIntegrationStatusReadinessResult.canReadContinuousIntegrationLog"),
    canValidateContinuousIntegrationOutput: requireFalse(
      obj.canValidateContinuousIntegrationOutput,
      "ContinuousIntegrationStatusReadinessResult.canValidateContinuousIntegrationOutput"
    ),
    canBindToProof: requireFalse(obj.canBindToProof, "ContinuousIntegrationStatusReadinessResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ContinuousIntegrationStatusReadinessResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ContinuousIntegrationStatusReadinessResult.canCloseObligations"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ContinuousIntegrationStatusReadinessResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ContinuousIntegrationStatusReadinessResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ContinuousIntegrationStatusReadinessResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds([...result.readyDescriptorIds, ...result.waitingDescriptorIds, ...result.blockedDescriptorIds, ...result.failedDescriptorIds], "ContinuousIntegrationStatusReadinessResult status ids");
  if (!bucketMatches(result.readyDescriptorIds, descriptors.filter((entry) => entry.ciReadinessStatus === "ready_for_policy").map((entry) => entry.descriptorId))) {
    throw new Error("ContinuousIntegrationStatusReadinessResult.readyDescriptorIds mismatch");
  }
  if (!bucketMatches(result.waitingDescriptorIds, descriptors.filter((entry) => entry.ciReadinessStatus === "waiting_for_evidence").map((entry) => entry.descriptorId))) {
    throw new Error("ContinuousIntegrationStatusReadinessResult.waitingDescriptorIds mismatch");
  }
  if (!bucketMatches(result.blockedDescriptorIds, descriptors.filter((entry) => entry.ciReadinessStatus === "blocked_by_policy").map((entry) => entry.descriptorId))) {
    throw new Error("ContinuousIntegrationStatusReadinessResult.blockedDescriptorIds mismatch");
  }
  if (!bucketMatches(result.failedDescriptorIds, descriptors.filter((entry) => entry.ciReadinessStatus === "failed_metadata_check").map((entry) => entry.descriptorId))) {
    throw new Error("ContinuousIntegrationStatusReadinessResult.failedDescriptorIds mismatch");
  }
  if (!bucketMatches(result.providerIds, descriptors.map((entry) => entry.providerId))) throw new Error("ContinuousIntegrationStatusReadinessResult.providerIds mismatch");
  if (!bucketMatches(result.ciRunIds, descriptors.map((entry) => entry.ciRunId))) throw new Error("ContinuousIntegrationStatusReadinessResult.ciRunIds mismatch");
  if (!bucketMatches(result.ciJobIds, descriptors.map((entry) => entry.ciJobId))) throw new Error("ContinuousIntegrationStatusReadinessResult.ciJobIds mismatch");
  if (!bucketMatches(result.checkNames, descriptors.map((entry) => entry.checkName))) throw new Error("ContinuousIntegrationStatusReadinessResult.checkNames mismatch");
  if (!bucketMatches(result.statusEvidenceIds, descriptors.map((entry) => entry.statusEvidenceId))) throw new Error("ContinuousIntegrationStatusReadinessResult.statusEvidenceIds mismatch");
  if (!bucketMatches(result.conclusionEvidenceIds, descriptors.map((entry) => entry.conclusionEvidenceId))) {
    throw new Error("ContinuousIntegrationStatusReadinessResult.conclusionEvidenceIds mismatch");
  }
  if (!bucketMatches(result.commitShaEvidenceIds, descriptors.map((entry) => entry.commitShaEvidenceId))) {
    throw new Error("ContinuousIntegrationStatusReadinessResult.commitShaEvidenceIds mismatch");
  }
  if (!bucketMatches(result.branchEvidenceIds, descriptors.map((entry) => entry.branchEvidenceId))) throw new Error("ContinuousIntegrationStatusReadinessResult.branchEvidenceIds mismatch");
  if (!bucketMatches(result.logPointerIds, descriptors.map((entry) => entry.logPointerId))) throw new Error("ContinuousIntegrationStatusReadinessResult.logPointerIds mismatch");
  if (!bucketMatches(result.artifactPointerIds, descriptors.map((entry) => entry.artifactPointerId))) {
    throw new Error("ContinuousIntegrationStatusReadinessResult.artifactPointerIds mismatch");
  }
  return result;
}

export function validateContinuousIntegrationStatusPolicyAuditResult(data: unknown): ContinuousIntegrationStatusPolicyAuditResult {
  const obj = requireObj(data, "ContinuousIntegrationStatusPolicyAuditResult");
  assertCompactEnvelope(obj, "ContinuousIntegrationStatusPolicyAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "ContinuousIntegrationStatusPolicyAuditResult");
  return {
    auditVersion: requireVersion(obj.auditVersion, "ContinuousIntegrationStatusPolicyAuditResult.auditVersion"),
    status: requireEnum<ContinuousIntegrationStatusPolicyAuditStatus>(obj.status, VALID_AUDIT_STATUSES, "ContinuousIntegrationStatusPolicyAuditResult.status"),
    readinessResultId: requireCompactId(obj.readinessResultId, "ContinuousIntegrationStatusPolicyAuditResult.readinessResultId"),
    policyId: requireCompactId(obj.policyId, "ContinuousIntegrationStatusPolicyAuditResult.policyId"),
    checkedDescriptorIds: requireCompactIdArray(obj.checkedDescriptorIds, "ContinuousIntegrationStatusPolicyAuditResult.checkedDescriptorIds"),
    checkedStatusPointerIds: requireCompactIdArray(obj.checkedStatusPointerIds, "ContinuousIntegrationStatusPolicyAuditResult.checkedStatusPointerIds"),
    missingProviderIds: requireCompactIdArray(obj.missingProviderIds, "ContinuousIntegrationStatusPolicyAuditResult.missingProviderIds"),
    missingRunIds: requireCompactIdArray(obj.missingRunIds, "ContinuousIntegrationStatusPolicyAuditResult.missingRunIds"),
    missingJobIds: requireCompactIdArray(obj.missingJobIds, "ContinuousIntegrationStatusPolicyAuditResult.missingJobIds"),
    missingCheckNames: requireCompactIdArray(obj.missingCheckNames, "ContinuousIntegrationStatusPolicyAuditResult.missingCheckNames"),
    missingStatusEvidenceIds: requireCompactIdArray(obj.missingStatusEvidenceIds, "ContinuousIntegrationStatusPolicyAuditResult.missingStatusEvidenceIds"),
    missingConclusionEvidenceIds: requireCompactIdArray(obj.missingConclusionEvidenceIds, "ContinuousIntegrationStatusPolicyAuditResult.missingConclusionEvidenceIds"),
    missingCommitShaEvidenceIds: requireCompactIdArray(obj.missingCommitShaEvidenceIds, "ContinuousIntegrationStatusPolicyAuditResult.missingCommitShaEvidenceIds"),
    missingBranchEvidenceIds: requireCompactIdArray(obj.missingBranchEvidenceIds, "ContinuousIntegrationStatusPolicyAuditResult.missingBranchEvidenceIds"),
    missingLogPointerIds: requireCompactIdArray(obj.missingLogPointerIds, "ContinuousIntegrationStatusPolicyAuditResult.missingLogPointerIds"),
    missingArtifactPointerIds: requireCompactIdArray(obj.missingArtifactPointerIds, "ContinuousIntegrationStatusPolicyAuditResult.missingArtifactPointerIds"),
    deniedProviderIds: requireCompactIdArray(obj.deniedProviderIds, "ContinuousIntegrationStatusPolicyAuditResult.deniedProviderIds"),
    unknownProviderIds: requireCompactIdArray(obj.unknownProviderIds, "ContinuousIntegrationStatusPolicyAuditResult.unknownProviderIds"),
    deniedCheckNameIds: requireCompactIdArray(obj.deniedCheckNameIds, "ContinuousIntegrationStatusPolicyAuditResult.deniedCheckNameIds"),
    unknownCheckNameIds: requireCompactIdArray(obj.unknownCheckNameIds, "ContinuousIntegrationStatusPolicyAuditResult.unknownCheckNameIds"),
    authorityMismatchDescriptorIds: requireCompactIdArray(obj.authorityMismatchDescriptorIds, "ContinuousIntegrationStatusPolicyAuditResult.authorityMismatchDescriptorIds"),
    unsupportedPointerKindDescriptorIds: requireCompactIdArray(obj.unsupportedPointerKindDescriptorIds, "ContinuousIntegrationStatusPolicyAuditResult.unsupportedPointerKindDescriptorIds"),
    duplicateStatusPointerIds: requireCompactIdArray(obj.duplicateStatusPointerIds, "ContinuousIntegrationStatusPolicyAuditResult.duplicateStatusPointerIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "ContinuousIntegrationStatusPolicyAuditResult.invalidBoundaryFlagIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "ContinuousIntegrationStatusPolicyAuditResult.unsafeMetadataIds"),
    notes: requireSafeNotes(obj.notes, "ContinuousIntegrationStatusPolicyAuditResult.notes"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ContinuousIntegrationStatusPolicyAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ContinuousIntegrationStatusPolicyAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ContinuousIntegrationStatusPolicyAuditResult.noRuntimeProofBehavior")
  };
}

export function parseContinuousIntegrationStatusPointerPolicyText(text: string): ContinuousIntegrationStatusPointerPolicy {
  return validateContinuousIntegrationStatusPointerPolicy(parseJsonText(text, "ContinuousIntegrationStatusPointerPolicy"));
}

export function parseContinuousIntegrationStatusPointerDescriptorText(text: string): ContinuousIntegrationStatusPointerDescriptor {
  return validateContinuousIntegrationStatusPointerDescriptor(parseJsonText(text, "ContinuousIntegrationStatusPointerDescriptor"));
}

export function parseContinuousIntegrationStatusReadinessResultText(text: string): ContinuousIntegrationStatusReadinessResult {
  return validateContinuousIntegrationStatusReadinessResult(parseJsonText(text, "ContinuousIntegrationStatusReadinessResult"));
}

export function parseContinuousIntegrationStatusPolicyAuditResultText(text: string): ContinuousIntegrationStatusPolicyAuditResult {
  return validateContinuousIntegrationStatusPolicyAuditResult(parseJsonText(text, "ContinuousIntegrationStatusPolicyAuditResult"));
}

function deriveDescriptorStatus(descriptors: ContinuousIntegrationStatusPointerDescriptor[]): ContinuousIntegrationStatusReadinessStatus {
  if (descriptors.some((entry) => entry.ciReadinessStatus === "failed_metadata_check")) return "failed";
  if (descriptors.some((entry) => entry.ciReadinessStatus === "blocked_by_policy")) return "blocked";
  if (descriptors.some((entry) => entry.ciReadinessStatus === "waiting_for_evidence")) return "partial";
  return "ready";
}

function missingReason(policy: ContinuousIntegrationStatusPointerPolicy): ContinuousIntegrationStatusBlockedReason | undefined {
  if (isMissingEvidenceId(policy.requiredProviderId)) return "missing_provider_id";
  if (isMissingEvidenceId(policy.requiredCiRunId)) return "missing_ci_run_id";
  if (isMissingEvidenceId(policy.requiredCiJobId)) return "missing_ci_job_id";
  if (isMissingEvidenceId(policy.requiredCheckName)) return "missing_check_name";
  if (isMissingEvidenceId(policy.requiredStatusEvidenceId)) return "missing_status_evidence";
  if (isMissingEvidenceId(policy.requiredConclusionEvidenceId)) return "missing_conclusion_evidence";
  if (isMissingEvidenceId(policy.requiredCommitShaEvidenceId)) return "missing_commit_sha_evidence";
  if (isMissingEvidenceId(policy.requiredBranchEvidenceId)) return "missing_branch_evidence";
  if (isMissingEvidenceId(policy.requiredLogPointerId)) return "missing_log_pointer";
  if (isMissingEvidenceId(policy.requiredArtifactPointerId)) return "missing_artifact_pointer";
  return undefined;
}

function buildDescriptor(
  policy: ContinuousIntegrationStatusPointerPolicy,
  commandDescriptor: VerificationCommandReadinessResult["descriptors"][number],
  commandAudit: VerificationCommandPolicyAuditResult,
  duplicateStatusPointers: Set<string>
): ContinuousIntegrationStatusPointerDescriptor {
  const providerStatus = classifyProvider(policy);
  const checkStatus = classifyCheckName(policy);
  const pointerKind = pointerKindFromCommandDescriptor(commandDescriptor, policy);
  const missing = missingReason(policy);
  let ciStatusKind: ContinuousIntegrationStatusKind =
    missing ? "missing" : providerStatus === "denied" || checkStatus === "denied" ? "denied" : providerStatus === "unknown" || checkStatus === "unknown" ? "unknown" : "observed";
  let ciReadinessStatus: ContinuousIntegrationStatusDescriptorReadinessStatus = "ready_for_policy";
  let blockedReason: ContinuousIntegrationStatusBlockedReason = "none";
  if (commandAudit.status === "failed" || commandDescriptor.commandReadinessStatus === "failed_metadata_check") {
    ciReadinessStatus = "failed_metadata_check";
    blockedReason = duplicateStatusPointers.has(policy.requiredStatusEvidenceId) ? "duplicate_status_pointer_id" : "command_policy_not_ready";
  } else if (duplicateStatusPointers.has(policy.requiredStatusEvidenceId)) {
    ciReadinessStatus = "failed_metadata_check";
    blockedReason = "duplicate_status_pointer_id";
  } else if (!isReadyAuthority(commandDescriptor.expectedAuthority)) {
    ciReadinessStatus = "blocked_by_policy";
    blockedReason = "authority_mismatch";
  } else if (!READY_POINTER_KINDS.has(pointerKind)) {
    ciReadinessStatus = "blocked_by_policy";
    blockedReason = "unsupported_pointer_kind";
  } else if (commandDescriptor.commandReadinessStatus === "waiting_for_evidence" || commandAudit.status === "partial") {
    ciReadinessStatus = "waiting_for_evidence";
    blockedReason = "command_policy_not_ready";
    ciStatusKind = "declared";
  } else if (commandDescriptor.commandReadinessStatus === "blocked_by_policy" || commandAudit.status === "blocked") {
    ciReadinessStatus = "blocked_by_policy";
    blockedReason = "command_policy_not_ready";
  } else if (providerStatus === "denied") {
    ciReadinessStatus = "blocked_by_policy";
    blockedReason = "provider_denied";
  } else if (checkStatus === "denied") {
    ciReadinessStatus = "blocked_by_policy";
    blockedReason = "check_name_denied";
  } else if (providerStatus === "unknown") {
    ciReadinessStatus = "waiting_for_evidence";
    blockedReason = "provider_unknown";
  } else if (checkStatus === "unknown") {
    ciReadinessStatus = "waiting_for_evidence";
    blockedReason = "check_name_unknown";
  } else if (missing) {
    ciReadinessStatus = "waiting_for_evidence";
    blockedReason = missing;
  }
  return validateContinuousIntegrationStatusPointerDescriptor({
    descriptorId: `ci_status_descriptor_${commandDescriptor.descriptorId}`,
    sourceCommandDescriptorId: commandDescriptor.descriptorId,
    sourceCommandReadinessResultId: policy.commandReadinessResultId,
    providerId: policy.requiredProviderId,
    ciRunId: policy.requiredCiRunId,
    ciJobId: policy.requiredCiJobId,
    checkName: policy.requiredCheckName,
    statusEvidenceId: policy.requiredStatusEvidenceId,
    conclusionEvidenceId: policy.requiredConclusionEvidenceId,
    commitShaEvidenceId: policy.requiredCommitShaEvidenceId,
    branchEvidenceId: policy.requiredBranchEvidenceId,
    logPointerId: policy.requiredLogPointerId,
    artifactPointerId: policy.requiredArtifactPointerId,
    ciStatusKind,
    ciReadinessStatus,
    blockedReason,
    expectedAuthority: commandDescriptor.expectedAuthority,
    pointerKind,
    rawContentAllowed: false
  });
}

export function buildContinuousIntegrationStatusReadiness(
  policyData: unknown,
  commandReadinessResultData: unknown,
  commandPolicyAuditData: unknown
): ContinuousIntegrationStatusReadinessResult {
  const policy = validateContinuousIntegrationStatusPointerPolicy(policyData);
  const commandReadiness = validateVerificationCommandReadinessResult(commandReadinessResultData);
  const commandAudit = validateVerificationCommandPolicyAuditResult(commandPolicyAuditData);
  const duplicateStatusPointers = new Set(duplicateIds(commandReadiness.descriptors.map(() => policy.requiredStatusEvidenceId)));
  const descriptors = commandReadiness.descriptors.map((entry) => buildDescriptor(policy, entry, commandAudit, duplicateStatusPointers));
  const status = deriveDescriptorStatus(descriptors);
  return validateContinuousIntegrationStatusReadinessResult({
    contract: CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
    readinessResultId: `${policy.policyId}_readiness`,
    policyId: policy.policyId,
    commandReadinessResultId: commandReadiness.readinessResultId,
    status,
    descriptors,
    readyDescriptorIds: descriptors.filter((entry) => entry.ciReadinessStatus === "ready_for_policy").map((entry) => entry.descriptorId),
    waitingDescriptorIds: descriptors.filter((entry) => entry.ciReadinessStatus === "waiting_for_evidence").map((entry) => entry.descriptorId),
    blockedDescriptorIds: descriptors.filter((entry) => entry.ciReadinessStatus === "blocked_by_policy").map((entry) => entry.descriptorId),
    failedDescriptorIds: descriptors.filter((entry) => entry.ciReadinessStatus === "failed_metadata_check").map((entry) => entry.descriptorId),
    providerIds: descriptors.map((entry) => entry.providerId),
    ciRunIds: descriptors.map((entry) => entry.ciRunId),
    ciJobIds: descriptors.map((entry) => entry.ciJobId),
    checkNames: descriptors.map((entry) => entry.checkName),
    statusEvidenceIds: descriptors.map((entry) => entry.statusEvidenceId),
    conclusionEvidenceIds: descriptors.map((entry) => entry.conclusionEvidenceId),
    commitShaEvidenceIds: descriptors.map((entry) => entry.commitShaEvidenceId),
    branchEvidenceIds: descriptors.map((entry) => entry.branchEvidenceId),
    logPointerIds: descriptors.map((entry) => entry.logPointerId),
    artifactPointerIds: descriptors.map((entry) => entry.artifactPointerId),
    canInvokeContinuousIntegration: false,
    canReadContinuousIntegrationLog: false,
    canValidateContinuousIntegrationOutput: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function failedPolicyAuditFromUnknown(policyData: unknown, resultData: unknown, invalidBoundaryFlagIds: string[], unsafeMetadataIds: string[]): ContinuousIntegrationStatusPolicyAuditResult {
  const policyId = (policyData && typeof policyData === "object" && typeof (policyData as Record<string, unknown>).policyId === "string")
    ? (policyData as Record<string, string>).policyId
    : "unknown_policy";
  const resultId = (resultData && typeof resultData === "object" && typeof (resultData as Record<string, unknown>).readinessResultId === "string")
    ? (resultData as Record<string, string>).readinessResultId
    : "unknown_readiness";
  return validateContinuousIntegrationStatusPolicyAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
    status: "failed",
    readinessResultId: COMPACT_IDENTIFIER.test(resultId) ? resultId : "unknown_readiness",
    policyId: COMPACT_IDENTIFIER.test(policyId) ? policyId : "unknown_policy",
    checkedDescriptorIds: [],
    checkedStatusPointerIds: [],
    missingProviderIds: [],
    missingRunIds: [],
    missingJobIds: [],
    missingCheckNames: [],
    missingStatusEvidenceIds: [],
    missingConclusionEvidenceIds: [],
    missingCommitShaEvidenceIds: [],
    missingBranchEvidenceIds: [],
    missingLogPointerIds: [],
    missingArtifactPointerIds: [],
    deniedProviderIds: [],
    unknownProviderIds: [],
    deniedCheckNameIds: [],
    unknownCheckNameIds: [],
    authorityMismatchDescriptorIds: [],
    unsupportedPointerKindDescriptorIds: [],
    duplicateStatusPointerIds: [],
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds.length > 0 ? invalidBoundaryFlagIds : ["contract_shape"]),
    unsafeMetadataIds: uniqueInOrder(unsafeMetadataIds.length > 0 ? unsafeMetadataIds : ["contract_shape"]),
    notes: ["ci_status_policy_shape_invalid"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditContinuousIntegrationStatusPointerPolicy(
  policyData: unknown,
  readinessResultData: unknown,
  commandReadinessResultData: unknown
): ContinuousIntegrationStatusPolicyAuditResult {
  let policy: ContinuousIntegrationStatusPointerPolicy;
  let result: ContinuousIntegrationStatusReadinessResult;
  let commandReadiness: VerificationCommandReadinessResult;
  try {
    policy = validateContinuousIntegrationStatusPointerPolicy(policyData);
    result = validateContinuousIntegrationStatusReadinessResult(readinessResultData);
    commandReadiness = validateVerificationCommandReadinessResult(commandReadinessResultData);
  } catch (error) {
    return failedPolicyAuditFromUnknown(policyData, readinessResultData, ["contract_shape"], [
      "ci_status_policy_contract_shape_invalid",
      error instanceof Error ? "shape_error" : "unknown_error"
    ]);
  }

  const sourceCommandDescriptorIds = new Set(commandReadiness.descriptors.map((entry) => entry.descriptorId));
  const duplicateStatusPointerIds = duplicateIds(result.descriptors.map((entry) => entry.statusEvidenceId));
  const readyDescriptors = result.descriptors.filter((entry) => entry.ciReadinessStatus === "ready_for_policy");
  const missingProviderIds = result.descriptors.filter((entry) => isMissingEvidenceId(entry.providerId)).map((entry) => entry.descriptorId);
  const missingRunIds = result.descriptors.filter((entry) => isMissingEvidenceId(entry.ciRunId)).map((entry) => entry.descriptorId);
  const missingJobIds = result.descriptors.filter((entry) => isMissingEvidenceId(entry.ciJobId)).map((entry) => entry.descriptorId);
  const missingCheckNames = result.descriptors.filter((entry) => isMissingEvidenceId(entry.checkName)).map((entry) => entry.descriptorId);
  const missingStatusEvidenceIds = result.descriptors.filter((entry) => isMissingEvidenceId(entry.statusEvidenceId)).map((entry) => entry.descriptorId);
  const missingConclusionEvidenceIds = result.descriptors.filter((entry) => isMissingEvidenceId(entry.conclusionEvidenceId)).map((entry) => entry.descriptorId);
  const missingCommitShaEvidenceIds = result.descriptors.filter((entry) => isMissingEvidenceId(entry.commitShaEvidenceId)).map((entry) => entry.descriptorId);
  const missingBranchEvidenceIds = result.descriptors.filter((entry) => isMissingEvidenceId(entry.branchEvidenceId)).map((entry) => entry.descriptorId);
  const missingLogPointerIds = result.descriptors.filter((entry) => isMissingEvidenceId(entry.logPointerId)).map((entry) => entry.descriptorId);
  const missingArtifactPointerIds = result.descriptors.filter((entry) => isMissingEvidenceId(entry.artifactPointerId)).map((entry) => entry.descriptorId);
  const deniedProviderIds = result.descriptors
    .filter((entry) => entry.ciStatusKind === "denied" && entry.blockedReason === "provider_denied")
    .map((entry) => entry.descriptorId);
  const unknownProviderIds = result.descriptors
    .filter((entry) => entry.ciStatusKind === "unknown" && entry.blockedReason === "provider_unknown")
    .map((entry) => entry.descriptorId);
  const deniedCheckNameIds = result.descriptors
    .filter((entry) => entry.ciStatusKind === "denied" && entry.blockedReason === "check_name_denied")
    .map((entry) => entry.descriptorId);
  const unknownCheckNameIds = result.descriptors
    .filter((entry) => entry.ciStatusKind === "unknown" && entry.blockedReason === "check_name_unknown")
    .map((entry) => entry.descriptorId);
  const authorityMismatchDescriptorIds = readyDescriptors.filter((entry) => !isReadyAuthority(entry.expectedAuthority)).map((entry) => entry.descriptorId);
  const unsupportedPointerKindDescriptorIds = readyDescriptors.filter((entry) => !READY_POINTER_KINDS.has(entry.pointerKind)).map((entry) => entry.descriptorId);
  const invalidBoundaryFlagIds = [
    ...(result.canInvokeContinuousIntegration !== false ? ["can_invoke_continuous_integration"] : []),
    ...(result.canReadContinuousIntegrationLog !== false ? ["can_read_continuous_integration_log"] : []),
    ...(result.canValidateContinuousIntegrationOutput !== false ? ["can_validate_continuous_integration_output"] : []),
    ...(result.canBindToProof !== false ? ["can_bind_to_proof"] : []),
    ...(result.canWriteLedger !== false ? ["can_write_ledger"] : []),
    ...(result.canCloseObligations !== false ? ["can_close_obligations"] : []),
    ...result.descriptors.filter((entry) => entry.rawContentAllowed !== false).map((entry) => entry.descriptorId),
    ...result.descriptors.filter((entry) => !sourceCommandDescriptorIds.has(entry.sourceCommandDescriptorId)).map((entry) => entry.sourceCommandDescriptorId)
  ];
  const unsafeMetadataIds = uniqueInOrder([
    ...scanUnsafeClaims([policyData, readinessResultData, commandReadinessResultData], "ci_status_policy"),
    ...(!metadataFlagsUnchanged(policyData) || !metadataFlagsUnchanged(readinessResultData) || !metadataFlagsUnchanged(commandReadinessResultData) ? ["metadata_flags"] : [])
  ]);
  const failed =
    duplicateStatusPointerIds.length > 0 ||
    authorityMismatchDescriptorIds.length > 0 ||
    unsupportedPointerKindDescriptorIds.length > 0 ||
    invalidBoundaryFlagIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    result.status === "failed";
  const blocked = !failed && (result.status === "blocked" || result.descriptors.some((entry) => entry.ciReadinessStatus === "blocked_by_policy"));
  const hasMissingEvidence =
    missingProviderIds.length > 0 ||
    missingRunIds.length > 0 ||
    missingJobIds.length > 0 ||
    missingCheckNames.length > 0 ||
    missingStatusEvidenceIds.length > 0 ||
    missingConclusionEvidenceIds.length > 0 ||
    missingCommitShaEvidenceIds.length > 0 ||
    missingBranchEvidenceIds.length > 0 ||
    missingLogPointerIds.length > 0 ||
    missingArtifactPointerIds.length > 0;
  const partial =
    !failed &&
    !blocked &&
    (result.status === "partial" || hasMissingEvidence || result.descriptors.some((entry) => entry.ciReadinessStatus === "waiting_for_evidence"));
  const status: ContinuousIntegrationStatusPolicyAuditStatus = failed ? "failed" : blocked ? "blocked" : partial ? "partial" : "passed";
  return validateContinuousIntegrationStatusPolicyAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTINUOUS_INTEGRATION_STATUS_POINTER_POLICY_VERSION,
    status,
    readinessResultId: result.readinessResultId,
    policyId: policy.policyId,
    checkedDescriptorIds: result.descriptors.map((entry) => entry.descriptorId),
    checkedStatusPointerIds: result.descriptors.map((entry) => entry.statusEvidenceId),
    missingProviderIds: uniqueInOrder(missingProviderIds),
    missingRunIds: uniqueInOrder(missingRunIds),
    missingJobIds: uniqueInOrder(missingJobIds),
    missingCheckNames: uniqueInOrder(missingCheckNames),
    missingStatusEvidenceIds: uniqueInOrder(missingStatusEvidenceIds),
    missingConclusionEvidenceIds: uniqueInOrder(missingConclusionEvidenceIds),
    missingCommitShaEvidenceIds: uniqueInOrder(missingCommitShaEvidenceIds),
    missingBranchEvidenceIds: uniqueInOrder(missingBranchEvidenceIds),
    missingLogPointerIds: uniqueInOrder(missingLogPointerIds),
    missingArtifactPointerIds: uniqueInOrder(missingArtifactPointerIds),
    deniedProviderIds: uniqueInOrder(deniedProviderIds),
    unknownProviderIds: uniqueInOrder(unknownProviderIds),
    deniedCheckNameIds: uniqueInOrder(deniedCheckNameIds),
    unknownCheckNameIds: uniqueInOrder(unknownCheckNameIds),
    authorityMismatchDescriptorIds: uniqueInOrder(authorityMismatchDescriptorIds),
    unsupportedPointerKindDescriptorIds: uniqueInOrder(unsupportedPointerKindDescriptorIds),
    duplicateStatusPointerIds: uniqueInOrder(duplicateStatusPointerIds),
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds),
    unsafeMetadataIds,
    notes: [status === "passed" ? "ci_status_pointer_metadata_only" : "ci_status_pointer_metadata_requires_attention"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
