import {
  type ProofOwnedEvidenceBindingCandidateAuthority,
  type ProofOwnedEvidenceBindingCandidateBlockedReason,
  type ProofOwnedEvidenceBindingCandidateDescriptor,
  type ProofOwnedEvidenceBindingCandidateHashStrategy,
  type ProofOwnedEvidenceBindingCandidateResult,
  type ProofOwnedEvidenceBindingCandidateResultStatus,
  type ProofOwnedEvidenceBindingCandidateStatus,
  validateProofOwnedEvidenceBindingCandidateResult
} from "../proof-owned-evidence-binding-candidate-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION = "0.87" as const;
export const PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME = "ProjectDevelopmentProofOwnedBindingDryRun" as const;

const FEEDBACK_LOOP_CONTRACT_NAME = "ProjectDevelopmentMinimalActiveHostFeedbackLoop" as const;
const FEEDBACK_LOOP_VERSION = "0.86" as const;
const COMPACT_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "finalAnswer", "evidenceContent"]);
const FORBIDDEN_SENTINELS = ["RAW_COMMAND_OUTPUT_SENTINEL", "HOST_FINAL_ANSWER_SENTINEL", "RAW_FILE_BODY_SENTINEL"];
const READY_AUTHORITIES = new Set<ProofOwnedEvidenceBindingCandidateAuthority>(["A0", "A1"]);

export type ProofOwnedBindingDryRunFeedbackLoopStatus = "continue_allowed" | "repair_required" | "blocked" | "failed";
export type ProofOwnedBindingDryRunFeedbackLoopNextAction = "continue" | "repair" | "stop";
export type ProofOwnedBindingDryRunFeedbackLoopStepKind = "work_step" | "repair_step" | "finalization_attempt";
export type ProofOwnedBindingDryRunFeedbackLoopAuditStatus = "passed" | "partial" | "blocked" | "failed" | "not_run";
export type ProofOwnedBindingDryRunItemStatus =
  | "accepted_for_dry_run"
  | "rejected_by_policy"
  | "rejected_by_authority"
  | "rejected_by_hash"
  | "rejected_by_source_link"
  | "rejected_by_target_link"
  | "rejected_by_missing_evidence"
  | "rejected_by_unsafe_metadata";
export type ProofOwnedBindingDryRunResultStatus = "accepted" | "partial" | "rejected" | "failed";
export type ProofOwnedBindingDryRunAuditStatus = "passed" | "failed";
export type ProofOwnedBindingDryRunExplanationCode =
  | "candidate_ready"
  | "candidate_not_ready"
  | "feedback_continue_allowed"
  | "feedback_not_continue_allowed"
  | "hash_metadata_present"
  | "hash_metadata_missing"
  | "authority_allowed"
  | "authority_not_allowed"
  | "source_target_links_clean"
  | "source_link_mismatch"
  | "target_link_mismatch"
  | "raw_content_absent"
  | "raw_content_present"
  | "unsafe_boundary_flags"
  | "candidate_result_link_mismatch";

export type ProofOwnedBindingDryRunPolicy = {
  contract: typeof PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION;
  policyId: string;
  allowedAuthorities: ProofOwnedEvidenceBindingCandidateAuthority[];
  requireReadyCandidate: true;
  requireFeedbackContinueAllowed: true;
  requireHashMetadata: true;
  requireCleanSourceTargetLinks: true;
  dryRunOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedBindingDryRunFeedbackLoopResultShape = {
  contract: typeof FEEDBACK_LOOP_CONTRACT_NAME;
  version: typeof FEEDBACK_LOOP_VERSION;
  loopResultId: string;
  loopRunId: string;
  hostStepId: string;
  hostStepKind: ProofOwnedBindingDryRunFeedbackLoopStepKind;
  status: ProofOwnedBindingDryRunFeedbackLoopStatus;
  nextAction: ProofOwnedBindingDryRunFeedbackLoopNextAction;
  inventoryResultId: string;
  selectedReadResultId: string;
  candidateResultId: string;
  candidateAuditStatus: ProofOwnedBindingDryRunFeedbackLoopAuditStatus;
  repairItems: unknown[];
  continueAllowed: boolean;
  finalizationAllowed: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedBindingDryRunItem = {
  dryRunItemId: string;
  candidateId: string;
  candidateResultId: string;
  feedbackLoopResultId: string;
  sourceInventoryItemId: string;
  selectedReadItemId: string;
  selectedEvidenceRequestId: string;
  targetEvidenceId: string;
  expectedAuthority: ProofOwnedEvidenceBindingCandidateAuthority;
  candidateStatus: ProofOwnedEvidenceBindingCandidateStatus;
  candidateBlockedReason: ProofOwnedEvidenceBindingCandidateBlockedReason;
  feedbackStatus: ProofOwnedBindingDryRunFeedbackLoopStatus;
  selectedReadHashStrategy: ProofOwnedEvidenceBindingCandidateHashStrategy;
  selectedReadHashValue: string;
  dryRunStatus: ProofOwnedBindingDryRunItemStatus;
  explanationCodes: ProofOwnedBindingDryRunExplanationCode[];
  authorityAllowed: boolean;
  hashMetadataPresent: boolean;
  sourceTargetLinksClean: boolean;
  feedbackAllowsDryRun: boolean;
  dryRunOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentAllowed: false;
};

export type ProofOwnedBindingDryRunResult = {
  contract: typeof PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION;
  resultId: string;
  policyId: string;
  candidateResultId: string;
  candidateResultStatus: ProofOwnedEvidenceBindingCandidateResultStatus;
  feedbackLoopResultId: string;
  feedbackLoopStatus: ProofOwnedBindingDryRunFeedbackLoopStatus;
  createdAt: string;
  status: ProofOwnedBindingDryRunResultStatus;
  items: ProofOwnedBindingDryRunItem[];
  acceptedItemIds: string[];
  rejectedItemIds: string[];
  checkedCandidateIds: string[];
  targetEvidenceIds: string[];
  selectedReadItemIds: string[];
  dryRunOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type ProofOwnedBindingDryRunAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION;
  status: ProofOwnedBindingDryRunAuditStatus;
  resultId: string;
  policyId: string;
  checkedItemIds: string[];
  checkedCandidateIds: string[];
  acceptedItemIds: string[];
  rejectedItemIds: string[];
  bucketMismatchIds: string[];
  invalidAcceptedItemIds: string[];
  invalidBoundaryFlagIds: string[];
  rawContentCarrierIds: string[];
  unsafeMetadataIds: string[];
  notes: string[];
  dryRunOnly: true;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentAllowed: false;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "allowedAuthorities",
  "requireReadyCandidate",
  "requireFeedbackContinueAllowed",
  "requireHashMetadata",
  "requireCleanSourceTargetLinks",
  "dryRunOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const FEEDBACK_KEYS = new Set([
  "contract",
  "version",
  "loopResultId",
  "loopRunId",
  "hostStepId",
  "hostStepKind",
  "status",
  "nextAction",
  "inventoryResultId",
  "selectedReadResultId",
  "candidateResultId",
  "candidateAuditStatus",
  "repairItems",
  "continueAllowed",
  "finalizationAllowed",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const ITEM_KEYS = new Set([
  "dryRunItemId",
  "candidateId",
  "candidateResultId",
  "feedbackLoopResultId",
  "sourceInventoryItemId",
  "selectedReadItemId",
  "selectedEvidenceRequestId",
  "targetEvidenceId",
  "expectedAuthority",
  "candidateStatus",
  "candidateBlockedReason",
  "feedbackStatus",
  "selectedReadHashStrategy",
  "selectedReadHashValue",
  "dryRunStatus",
  "explanationCodes",
  "authorityAllowed",
  "hashMetadataPresent",
  "sourceTargetLinksClean",
  "feedbackAllowsDryRun",
  "dryRunOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentAllowed"
]);
const RESULT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "policyId",
  "candidateResultId",
  "candidateResultStatus",
  "feedbackLoopResultId",
  "feedbackLoopStatus",
  "createdAt",
  "status",
  "items",
  "acceptedItemIds",
  "rejectedItemIds",
  "checkedCandidateIds",
  "targetEvidenceIds",
  "selectedReadItemIds",
  "dryRunOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);
const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "resultId",
  "policyId",
  "checkedItemIds",
  "checkedCandidateIds",
  "acceptedItemIds",
  "rejectedItemIds",
  "bucketMismatchIds",
  "invalidAcceptedItemIds",
  "invalidBoundaryFlagIds",
  "rawContentCarrierIds",
  "unsafeMetadataIds",
  "notes",
  "dryRunOnly",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentAllowed",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const VALID_AUTHORITIES: ProofOwnedEvidenceBindingCandidateAuthority[] = ["A0", "A1", "A2", "A3", "A4"];
const VALID_CANDIDATE_STATUSES: ProofOwnedEvidenceBindingCandidateStatus[] = ["ready_for_binding_review", "waiting_for_evidence", "blocked_by_policy", "failed_metadata_check"];
const VALID_CANDIDATE_BLOCKED_REASONS: ProofOwnedEvidenceBindingCandidateBlockedReason[] = [
  "none",
  "upstream_waiting",
  "upstream_blocked",
  "upstream_failed",
  "source_handoff_not_ready",
  "selected_read_absent",
  "selected_read_missing",
  "selected_read_oversized",
  "selected_read_denied",
  "selected_read_kind_blocked",
  "selected_read_failed",
  "inventory_item_not_accepted",
  "authority_not_allowed",
  "policy_blocked",
  "hash_metadata_missing",
  "hash_mismatch",
  "source_link_mismatch",
  "target_evidence_id_mismatch",
  "duplicate_candidate_id",
  "duplicate_target_evidence_id",
  "unsafe_metadata",
  "raw_content_present",
  "unsafe_boundary_flags"
];
const VALID_HASH_STRATEGIES: ProofOwnedEvidenceBindingCandidateHashStrategy[] = ["none", "sha256"];
const VALID_FEEDBACK_STATUSES: ProofOwnedBindingDryRunFeedbackLoopStatus[] = ["continue_allowed", "repair_required", "blocked", "failed"];
const VALID_FEEDBACK_NEXT_ACTIONS: ProofOwnedBindingDryRunFeedbackLoopNextAction[] = ["continue", "repair", "stop"];
const VALID_FEEDBACK_STEP_KINDS: ProofOwnedBindingDryRunFeedbackLoopStepKind[] = ["work_step", "repair_step", "finalization_attempt"];
const VALID_FEEDBACK_AUDIT_STATUSES: ProofOwnedBindingDryRunFeedbackLoopAuditStatus[] = ["passed", "partial", "blocked", "failed", "not_run"];
const VALID_ITEM_STATUSES: ProofOwnedBindingDryRunItemStatus[] = [
  "accepted_for_dry_run",
  "rejected_by_policy",
  "rejected_by_authority",
  "rejected_by_hash",
  "rejected_by_source_link",
  "rejected_by_target_link",
  "rejected_by_missing_evidence",
  "rejected_by_unsafe_metadata"
];
const VALID_RESULT_STATUSES: ProofOwnedBindingDryRunResultStatus[] = ["accepted", "partial", "rejected", "failed"];
const VALID_AUDIT_STATUSES: ProofOwnedBindingDryRunAuditStatus[] = ["passed", "failed"];
const VALID_CANDIDATE_RESULT_STATUSES: ProofOwnedEvidenceBindingCandidateResultStatus[] = ["ready", "partial", "blocked", "failed"];
const VALID_EXPLANATION_CODES: ProofOwnedBindingDryRunExplanationCode[] = [
  "candidate_ready",
  "candidate_not_ready",
  "feedback_continue_allowed",
  "feedback_not_continue_allowed",
  "hash_metadata_present",
  "hash_metadata_missing",
  "authority_allowed",
  "authority_not_allowed",
  "source_target_links_clean",
  "source_link_mismatch",
  "target_link_mismatch",
  "raw_content_absent",
  "raw_content_present",
  "unsafe_boundary_flags",
  "candidate_result_link_mismatch"
];

function requireObj(value: unknown, name: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${name} must be an object`);
  }
  return value as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, allowed: Set<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name}.${key} is an unknown field`);
  }
}

function rejectRawContentCarrierFields(value: unknown, path: string): void {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectRawContentCarrierFields(entry, `${path}[${index}]`));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (RAW_CONTENT_CARRIER_KEYS.has(key)) throw new Error(`${path}.${key} is a raw content carrier field`);
    rejectRawContentCarrierFields(nested, `${path}.${key}`);
  }
}

function rejectSentinels(value: unknown, path: string): void {
  if (typeof value === "string") {
    if (FORBIDDEN_SENTINELS.some((sentinel) => value.includes(sentinel))) {
      throw new Error(`${path} contains unsafe sentinel text`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => rejectSentinels(entry, `${path}[${index}]`));
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    rejectSentinels(nested, `${path}.${key}`);
  }
}

function assertCompactEnvelope(value: unknown, path: string): void {
  rejectRawContentCarrierFields(value, path);
  rejectSentinels(value, path);
}

function requireCompactId(value: unknown, name: string): string {
  if (typeof value !== "string" || !COMPACT_IDENTIFIER.test(value)) {
    throw new Error(`${name} must be a compact identifier`);
  }
  return value;
}

function requireStr(value: unknown, name: string): string {
  if (typeof value !== "string") throw new Error(`${name} must be a string`);
  return value;
}

function requireIsoTimestamp(value: unknown, name: string): string {
  if (typeof value !== "string" || !ISO_TIMESTAMP_WITH_TZ.test(value)) {
    throw new Error(`${name} must be an ISO timestamp with timezone marker`);
  }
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

function requireBoolean(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${name} must be boolean`);
  return value;
}

function requireContract(value: unknown, name: string): typeof PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME {
  if (value !== PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME) throw new Error(`${name} must be ${PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME}`);
  return PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME;
}

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION {
  if (value !== PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION;
}

function requireFeedbackContract(value: unknown, name: string): typeof FEEDBACK_LOOP_CONTRACT_NAME {
  if (value !== FEEDBACK_LOOP_CONTRACT_NAME) throw new Error(`${name} must be ${FEEDBACK_LOOP_CONTRACT_NAME}`);
  return FEEDBACK_LOOP_CONTRACT_NAME;
}

function requireFeedbackVersion(value: unknown, name: string): typeof FEEDBACK_LOOP_VERSION {
  if (value !== FEEDBACK_LOOP_VERSION) throw new Error(`${name} must be ${FEEDBACK_LOOP_VERSION}`);
  return FEEDBACK_LOOP_VERSION;
}

function requireEnum<T extends string>(value: unknown, allowed: readonly T[], name: string): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new Error(`${name} must be one of ${allowed.join(", ")}`);
  }
  return value as T;
}

function requireCompactIdArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  return value.map((entry, index) => requireCompactId(entry, `${name}[${index}]`));
}

function rejectDuplicateIds(ids: string[], name: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${name} contains duplicate id ${id}`);
    seen.add(id);
  }
}

function uniqueInOrder<T extends string>(values: T[]): T[] {
  return Array.from(new Set(values));
}

function bucketMatches(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((entry) => right.includes(entry));
}

function parseJsonText(text: string, name: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error(`${name} must be valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function requireAllowedAuthorities(value: unknown, name: string): ProofOwnedEvidenceBindingCandidateAuthority[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${name} must be a non-empty array`);
  const authorities = value.map((entry, index) => requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(entry, VALID_AUTHORITIES, `${name}[${index}]`));
  rejectDuplicateIds(authorities, name);
  if (authorities.some((entry) => !READY_AUTHORITIES.has(entry))) {
    throw new Error(`${name} may only include A0 or A1`);
  }
  return authorities;
}

function requireExplanationCodes(value: unknown, name: string): ProofOwnedBindingDryRunExplanationCode[] {
  if (!Array.isArray(value) || value.length === 0) throw new Error(`${name} must be a non-empty array`);
  return value.map((entry, index) => requireEnum<ProofOwnedBindingDryRunExplanationCode>(entry, VALID_EXPLANATION_CODES, `${name}[${index}]`));
}

function scanRawContentCarriers(value: unknown): boolean {
  if (Array.isArray(value)) return value.some((entry) => scanRawContentCarriers(entry));
  if (!value || typeof value !== "object") return false;
  return Object.entries(value as Record<string, unknown>).some(([key, nested]) => RAW_CONTENT_CARRIER_KEYS.has(key) || scanRawContentCarriers(nested));
}

function scanUnsafeClaims(values: unknown[], id: string): string[] {
  const unsafe = values.some((value) => {
    try {
      rejectSentinels(value, id);
      return false;
    } catch {
      return true;
    }
  });
  return unsafe ? [id] : [];
}

function metadataFlagsUnchanged(value: unknown): boolean {
  if (!value || typeof value !== "object") return true;
  const obj = value as Record<string, unknown>;
  return obj.currentBehaviorUnchanged !== false && obj.proofSurfaceBehaviorUnchanged !== false && obj.noRuntimeProofBehavior !== false;
}

export function validateProofOwnedBindingDryRunPolicy(data: unknown): ProofOwnedBindingDryRunPolicy {
  const obj = requireObj(data, "ProofOwnedBindingDryRunPolicy");
  assertCompactEnvelope(obj, "ProofOwnedBindingDryRunPolicy");
  rejectUnknown(obj, POLICY_KEYS, "ProofOwnedBindingDryRunPolicy");
  return {
    contract: requireContract(obj.contract, "ProofOwnedBindingDryRunPolicy.contract"),
    version: requireVersion(obj.version, "ProofOwnedBindingDryRunPolicy.version"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedBindingDryRunPolicy.policyId"),
    allowedAuthorities: requireAllowedAuthorities(obj.allowedAuthorities, "ProofOwnedBindingDryRunPolicy.allowedAuthorities"),
    requireReadyCandidate: requireTrue(obj.requireReadyCandidate, "ProofOwnedBindingDryRunPolicy.requireReadyCandidate"),
    requireFeedbackContinueAllowed: requireTrue(obj.requireFeedbackContinueAllowed, "ProofOwnedBindingDryRunPolicy.requireFeedbackContinueAllowed"),
    requireHashMetadata: requireTrue(obj.requireHashMetadata, "ProofOwnedBindingDryRunPolicy.requireHashMetadata"),
    requireCleanSourceTargetLinks: requireTrue(obj.requireCleanSourceTargetLinks, "ProofOwnedBindingDryRunPolicy.requireCleanSourceTargetLinks"),
    dryRunOnly: requireTrue(obj.dryRunOnly, "ProofOwnedBindingDryRunPolicy.dryRunOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedBindingDryRunPolicy.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedBindingDryRunPolicy.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedBindingDryRunPolicy.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedBindingDryRunPolicy.finalProofBinding"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedBindingDryRunPolicy.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedBindingDryRunPolicy.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedBindingDryRunPolicy.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedBindingDryRunPolicy.noRuntimeProofBehavior")
  };
}

export function validateProofOwnedBindingDryRunFeedbackLoopResultShape(data: unknown): ProofOwnedBindingDryRunFeedbackLoopResultShape {
  const obj = requireObj(data, "ProofOwnedBindingDryRunFeedbackLoopResultShape");
  assertCompactEnvelope(obj, "ProofOwnedBindingDryRunFeedbackLoopResultShape");
  rejectUnknown(obj, FEEDBACK_KEYS, "ProofOwnedBindingDryRunFeedbackLoopResultShape");
  if (!Array.isArray(obj.repairItems)) throw new Error("ProofOwnedBindingDryRunFeedbackLoopResultShape.repairItems must be array");
  const status = requireEnum<ProofOwnedBindingDryRunFeedbackLoopStatus>(obj.status, VALID_FEEDBACK_STATUSES, "ProofOwnedBindingDryRunFeedbackLoopResultShape.status");
  const continueAllowed = requireBoolean(obj.continueAllowed, "ProofOwnedBindingDryRunFeedbackLoopResultShape.continueAllowed");
  if (continueAllowed !== (status === "continue_allowed")) {
    throw new Error("ProofOwnedBindingDryRunFeedbackLoopResultShape.continueAllowed must match status");
  }
  return {
    contract: requireFeedbackContract(obj.contract, "ProofOwnedBindingDryRunFeedbackLoopResultShape.contract"),
    version: requireFeedbackVersion(obj.version, "ProofOwnedBindingDryRunFeedbackLoopResultShape.version"),
    loopResultId: requireCompactId(obj.loopResultId, "ProofOwnedBindingDryRunFeedbackLoopResultShape.loopResultId"),
    loopRunId: requireCompactId(obj.loopRunId, "ProofOwnedBindingDryRunFeedbackLoopResultShape.loopRunId"),
    hostStepId: requireCompactId(obj.hostStepId, "ProofOwnedBindingDryRunFeedbackLoopResultShape.hostStepId"),
    hostStepKind: requireEnum<ProofOwnedBindingDryRunFeedbackLoopStepKind>(obj.hostStepKind, VALID_FEEDBACK_STEP_KINDS, "ProofOwnedBindingDryRunFeedbackLoopResultShape.hostStepKind"),
    status,
    nextAction: requireEnum<ProofOwnedBindingDryRunFeedbackLoopNextAction>(obj.nextAction, VALID_FEEDBACK_NEXT_ACTIONS, "ProofOwnedBindingDryRunFeedbackLoopResultShape.nextAction"),
    inventoryResultId: requireCompactId(obj.inventoryResultId, "ProofOwnedBindingDryRunFeedbackLoopResultShape.inventoryResultId"),
    selectedReadResultId: requireCompactId(obj.selectedReadResultId, "ProofOwnedBindingDryRunFeedbackLoopResultShape.selectedReadResultId"),
    candidateResultId: requireCompactId(obj.candidateResultId, "ProofOwnedBindingDryRunFeedbackLoopResultShape.candidateResultId"),
    candidateAuditStatus: requireEnum<ProofOwnedBindingDryRunFeedbackLoopAuditStatus>(obj.candidateAuditStatus, VALID_FEEDBACK_AUDIT_STATUSES, "ProofOwnedBindingDryRunFeedbackLoopResultShape.candidateAuditStatus"),
    repairItems: obj.repairItems,
    continueAllowed,
    finalizationAllowed: requireFalse(obj.finalizationAllowed, "ProofOwnedBindingDryRunFeedbackLoopResultShape.finalizationAllowed"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedBindingDryRunFeedbackLoopResultShape.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedBindingDryRunFeedbackLoopResultShape.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedBindingDryRunFeedbackLoopResultShape.canCloseObligations"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedBindingDryRunFeedbackLoopResultShape.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedBindingDryRunFeedbackLoopResultShape.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedBindingDryRunFeedbackLoopResultShape.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedBindingDryRunFeedbackLoopResultShape.noRuntimeProofBehavior")
  };
}

export function validateProofOwnedBindingDryRunItem(data: unknown): ProofOwnedBindingDryRunItem {
  const obj = requireObj(data, "ProofOwnedBindingDryRunItem");
  assertCompactEnvelope(obj, "ProofOwnedBindingDryRunItem");
  rejectUnknown(obj, ITEM_KEYS, "ProofOwnedBindingDryRunItem");
  const dryRunStatus = requireEnum<ProofOwnedBindingDryRunItemStatus>(obj.dryRunStatus, VALID_ITEM_STATUSES, "ProofOwnedBindingDryRunItem.dryRunStatus");
  const item: ProofOwnedBindingDryRunItem = {
    dryRunItemId: requireCompactId(obj.dryRunItemId, "ProofOwnedBindingDryRunItem.dryRunItemId"),
    candidateId: requireCompactId(obj.candidateId, "ProofOwnedBindingDryRunItem.candidateId"),
    candidateResultId: requireCompactId(obj.candidateResultId, "ProofOwnedBindingDryRunItem.candidateResultId"),
    feedbackLoopResultId: requireCompactId(obj.feedbackLoopResultId, "ProofOwnedBindingDryRunItem.feedbackLoopResultId"),
    sourceInventoryItemId: requireCompactId(obj.sourceInventoryItemId, "ProofOwnedBindingDryRunItem.sourceInventoryItemId"),
    selectedReadItemId: requireCompactId(obj.selectedReadItemId, "ProofOwnedBindingDryRunItem.selectedReadItemId"),
    selectedEvidenceRequestId: requireCompactId(obj.selectedEvidenceRequestId, "ProofOwnedBindingDryRunItem.selectedEvidenceRequestId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "ProofOwnedBindingDryRunItem.targetEvidenceId"),
    expectedAuthority: requireEnum<ProofOwnedEvidenceBindingCandidateAuthority>(obj.expectedAuthority, VALID_AUTHORITIES, "ProofOwnedBindingDryRunItem.expectedAuthority"),
    candidateStatus: requireEnum<ProofOwnedEvidenceBindingCandidateStatus>(obj.candidateStatus, VALID_CANDIDATE_STATUSES, "ProofOwnedBindingDryRunItem.candidateStatus"),
    candidateBlockedReason: requireEnum<ProofOwnedEvidenceBindingCandidateBlockedReason>(obj.candidateBlockedReason, VALID_CANDIDATE_BLOCKED_REASONS, "ProofOwnedBindingDryRunItem.candidateBlockedReason"),
    feedbackStatus: requireEnum<ProofOwnedBindingDryRunFeedbackLoopStatus>(obj.feedbackStatus, VALID_FEEDBACK_STATUSES, "ProofOwnedBindingDryRunItem.feedbackStatus"),
    selectedReadHashStrategy: requireEnum<ProofOwnedEvidenceBindingCandidateHashStrategy>(obj.selectedReadHashStrategy, VALID_HASH_STRATEGIES, "ProofOwnedBindingDryRunItem.selectedReadHashStrategy"),
    selectedReadHashValue: requireStr(obj.selectedReadHashValue, "ProofOwnedBindingDryRunItem.selectedReadHashValue"),
    dryRunStatus,
    explanationCodes: requireExplanationCodes(obj.explanationCodes, "ProofOwnedBindingDryRunItem.explanationCodes"),
    authorityAllowed: requireBoolean(obj.authorityAllowed, "ProofOwnedBindingDryRunItem.authorityAllowed"),
    hashMetadataPresent: requireBoolean(obj.hashMetadataPresent, "ProofOwnedBindingDryRunItem.hashMetadataPresent"),
    sourceTargetLinksClean: requireBoolean(obj.sourceTargetLinksClean, "ProofOwnedBindingDryRunItem.sourceTargetLinksClean"),
    feedbackAllowsDryRun: requireBoolean(obj.feedbackAllowsDryRun, "ProofOwnedBindingDryRunItem.feedbackAllowsDryRun"),
    dryRunOnly: requireTrue(obj.dryRunOnly, "ProofOwnedBindingDryRunItem.dryRunOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedBindingDryRunItem.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedBindingDryRunItem.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedBindingDryRunItem.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedBindingDryRunItem.finalProofBinding"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedBindingDryRunItem.rawContentAllowed")
  };
  if (item.dryRunStatus === "accepted_for_dry_run") {
    if (!item.authorityAllowed || !item.hashMetadataPresent || !item.sourceTargetLinksClean || !item.feedbackAllowsDryRun) {
      throw new Error("ProofOwnedBindingDryRunItem accepted item must satisfy dry-run gates");
    }
    if (item.candidateStatus !== "ready_for_binding_review") throw new Error("ProofOwnedBindingDryRunItem accepted item requires ready candidate");
  }
  return item;
}

export function validateProofOwnedBindingDryRunResult(data: unknown): ProofOwnedBindingDryRunResult {
  const obj = requireObj(data, "ProofOwnedBindingDryRunResult");
  assertCompactEnvelope(obj, "ProofOwnedBindingDryRunResult");
  rejectUnknown(obj, RESULT_KEYS, "ProofOwnedBindingDryRunResult");
  if (!Array.isArray(obj.items)) throw new Error("ProofOwnedBindingDryRunResult.items must be array");
  const items = obj.items.map((entry, index) => {
    try {
      return validateProofOwnedBindingDryRunItem(entry);
    } catch (error) {
      throw new Error(`ProofOwnedBindingDryRunResult.items[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  rejectDuplicateIds(items.map((entry) => entry.dryRunItemId), "ProofOwnedBindingDryRunResult.items");
  const result: ProofOwnedBindingDryRunResult = {
    contract: requireContract(obj.contract, "ProofOwnedBindingDryRunResult.contract"),
    version: requireVersion(obj.version, "ProofOwnedBindingDryRunResult.version"),
    resultId: requireCompactId(obj.resultId, "ProofOwnedBindingDryRunResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedBindingDryRunResult.policyId"),
    candidateResultId: requireCompactId(obj.candidateResultId, "ProofOwnedBindingDryRunResult.candidateResultId"),
    candidateResultStatus: requireEnum<ProofOwnedEvidenceBindingCandidateResultStatus>(obj.candidateResultStatus, VALID_CANDIDATE_RESULT_STATUSES, "ProofOwnedBindingDryRunResult.candidateResultStatus"),
    feedbackLoopResultId: requireCompactId(obj.feedbackLoopResultId, "ProofOwnedBindingDryRunResult.feedbackLoopResultId"),
    feedbackLoopStatus: requireEnum<ProofOwnedBindingDryRunFeedbackLoopStatus>(obj.feedbackLoopStatus, VALID_FEEDBACK_STATUSES, "ProofOwnedBindingDryRunResult.feedbackLoopStatus"),
    createdAt: requireIsoTimestamp(obj.createdAt, "ProofOwnedBindingDryRunResult.createdAt"),
    status: requireEnum<ProofOwnedBindingDryRunResultStatus>(obj.status, VALID_RESULT_STATUSES, "ProofOwnedBindingDryRunResult.status"),
    items,
    acceptedItemIds: requireCompactIdArray(obj.acceptedItemIds, "ProofOwnedBindingDryRunResult.acceptedItemIds"),
    rejectedItemIds: requireCompactIdArray(obj.rejectedItemIds, "ProofOwnedBindingDryRunResult.rejectedItemIds"),
    checkedCandidateIds: requireCompactIdArray(obj.checkedCandidateIds, "ProofOwnedBindingDryRunResult.checkedCandidateIds"),
    targetEvidenceIds: requireCompactIdArray(obj.targetEvidenceIds, "ProofOwnedBindingDryRunResult.targetEvidenceIds"),
    selectedReadItemIds: requireCompactIdArray(obj.selectedReadItemIds, "ProofOwnedBindingDryRunResult.selectedReadItemIds"),
    dryRunOnly: requireTrue(obj.dryRunOnly, "ProofOwnedBindingDryRunResult.dryRunOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedBindingDryRunResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedBindingDryRunResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedBindingDryRunResult.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedBindingDryRunResult.finalProofBinding"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedBindingDryRunResult.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedBindingDryRunResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedBindingDryRunResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedBindingDryRunResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds([...result.acceptedItemIds, ...result.rejectedItemIds], "ProofOwnedBindingDryRunResult item ids");
  if (!bucketMatches(result.acceptedItemIds, items.filter((entry) => entry.dryRunStatus === "accepted_for_dry_run").map((entry) => entry.dryRunItemId))) {
    throw new Error("ProofOwnedBindingDryRunResult.acceptedItemIds mismatch");
  }
  if (!bucketMatches(result.rejectedItemIds, items.filter((entry) => entry.dryRunStatus !== "accepted_for_dry_run").map((entry) => entry.dryRunItemId))) {
    throw new Error("ProofOwnedBindingDryRunResult.rejectedItemIds mismatch");
  }
  if (!bucketMatches(result.checkedCandidateIds, items.map((entry) => entry.candidateId))) throw new Error("ProofOwnedBindingDryRunResult.checkedCandidateIds mismatch");
  if (!bucketMatches(result.targetEvidenceIds, items.map((entry) => entry.targetEvidenceId))) throw new Error("ProofOwnedBindingDryRunResult.targetEvidenceIds mismatch");
  if (!bucketMatches(result.selectedReadItemIds, items.map((entry) => entry.selectedReadItemId))) throw new Error("ProofOwnedBindingDryRunResult.selectedReadItemIds mismatch");
  const acceptedCount = result.acceptedItemIds.length;
  const expectedStatus: ProofOwnedBindingDryRunResultStatus = acceptedCount === items.length ? "accepted" : acceptedCount === 0 ? "rejected" : "partial";
  if (result.status !== expectedStatus) throw new Error("ProofOwnedBindingDryRunResult.status mismatch");
  return result;
}

export function validateProofOwnedBindingDryRunAuditResult(data: unknown): ProofOwnedBindingDryRunAuditResult {
  const obj = requireObj(data, "ProofOwnedBindingDryRunAuditResult");
  assertCompactEnvelope(obj, "ProofOwnedBindingDryRunAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "ProofOwnedBindingDryRunAuditResult");
  return {
    auditVersion: requireVersion(obj.auditVersion, "ProofOwnedBindingDryRunAuditResult.auditVersion"),
    status: requireEnum<ProofOwnedBindingDryRunAuditStatus>(obj.status, VALID_AUDIT_STATUSES, "ProofOwnedBindingDryRunAuditResult.status"),
    resultId: requireCompactId(obj.resultId, "ProofOwnedBindingDryRunAuditResult.resultId"),
    policyId: requireCompactId(obj.policyId, "ProofOwnedBindingDryRunAuditResult.policyId"),
    checkedItemIds: requireCompactIdArray(obj.checkedItemIds, "ProofOwnedBindingDryRunAuditResult.checkedItemIds"),
    checkedCandidateIds: requireCompactIdArray(obj.checkedCandidateIds, "ProofOwnedBindingDryRunAuditResult.checkedCandidateIds"),
    acceptedItemIds: requireCompactIdArray(obj.acceptedItemIds, "ProofOwnedBindingDryRunAuditResult.acceptedItemIds"),
    rejectedItemIds: requireCompactIdArray(obj.rejectedItemIds, "ProofOwnedBindingDryRunAuditResult.rejectedItemIds"),
    bucketMismatchIds: requireCompactIdArray(obj.bucketMismatchIds, "ProofOwnedBindingDryRunAuditResult.bucketMismatchIds"),
    invalidAcceptedItemIds: requireCompactIdArray(obj.invalidAcceptedItemIds, "ProofOwnedBindingDryRunAuditResult.invalidAcceptedItemIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "ProofOwnedBindingDryRunAuditResult.invalidBoundaryFlagIds"),
    rawContentCarrierIds: requireCompactIdArray(obj.rawContentCarrierIds, "ProofOwnedBindingDryRunAuditResult.rawContentCarrierIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "ProofOwnedBindingDryRunAuditResult.unsafeMetadataIds"),
    notes: requireCompactIdArray(obj.notes, "ProofOwnedBindingDryRunAuditResult.notes"),
    dryRunOnly: requireTrue(obj.dryRunOnly, "ProofOwnedBindingDryRunAuditResult.dryRunOnly"),
    canBindToProof: requireFalse(obj.canBindToProof, "ProofOwnedBindingDryRunAuditResult.canBindToProof"),
    canWriteLedger: requireFalse(obj.canWriteLedger, "ProofOwnedBindingDryRunAuditResult.canWriteLedger"),
    canCloseObligations: requireFalse(obj.canCloseObligations, "ProofOwnedBindingDryRunAuditResult.canCloseObligations"),
    finalProofBinding: requireFalse(obj.finalProofBinding, "ProofOwnedBindingDryRunAuditResult.finalProofBinding"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProofOwnedBindingDryRunAuditResult.rawContentAllowed"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ProofOwnedBindingDryRunAuditResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ProofOwnedBindingDryRunAuditResult.proofSurfaceBehaviorUnchanged"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProofOwnedBindingDryRunAuditResult.noRuntimeProofBehavior")
  };
}

function parseProofOwnedBindingDryRunPolicyText(text: string): ProofOwnedBindingDryRunPolicy {
  return validateProofOwnedBindingDryRunPolicy(parseJsonText(text, "ProofOwnedBindingDryRunPolicy"));
}

function parseProofOwnedBindingDryRunItemText(text: string): ProofOwnedBindingDryRunItem {
  return validateProofOwnedBindingDryRunItem(parseJsonText(text, "ProofOwnedBindingDryRunItem"));
}

function parseProofOwnedBindingDryRunResultText(text: string): ProofOwnedBindingDryRunResult {
  return validateProofOwnedBindingDryRunResult(parseJsonText(text, "ProofOwnedBindingDryRunResult"));
}

function parseProofOwnedBindingDryRunAuditResultText(text: string): ProofOwnedBindingDryRunAuditResult {
  return validateProofOwnedBindingDryRunAuditResult(parseJsonText(text, "ProofOwnedBindingDryRunAuditResult"));
}

export {
  parseProofOwnedBindingDryRunAuditResultText,
  parseProofOwnedBindingDryRunItemText,
  parseProofOwnedBindingDryRunPolicyText,
  parseProofOwnedBindingDryRunResultText
};

function explanationCodesFor(
  candidateReady: boolean,
  feedbackAllowsDryRun: boolean,
  hashMetadataPresent: boolean,
  authorityAllowed: boolean,
  sourceTargetLinksClean: boolean,
  rawContentAbsent: boolean,
  linkMismatch: boolean
): ProofOwnedBindingDryRunExplanationCode[] {
  const codes: ProofOwnedBindingDryRunExplanationCode[] = [
    candidateReady ? "candidate_ready" : "candidate_not_ready",
    feedbackAllowsDryRun ? "feedback_continue_allowed" : "feedback_not_continue_allowed",
    hashMetadataPresent ? "hash_metadata_present" : "hash_metadata_missing",
    authorityAllowed ? "authority_allowed" : "authority_not_allowed",
    sourceTargetLinksClean ? "source_target_links_clean" : linkMismatch ? "target_link_mismatch" : "source_link_mismatch",
    rawContentAbsent ? "raw_content_absent" : "raw_content_present"
  ];
  return uniqueInOrder(codes);
}

function dryRunStatusFor(
  candidate: ProofOwnedEvidenceBindingCandidateDescriptor,
  feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape,
  authorityAllowed: boolean,
  hashMetadataPresent: boolean,
  sourceTargetLinksClean: boolean,
  rawContentAbsent: boolean,
  candidateResultLinkClean: boolean
): ProofOwnedBindingDryRunItemStatus {
  if (!candidateResultLinkClean || !rawContentAbsent) return "rejected_by_unsafe_metadata";
  if (!feedback.continueAllowed || feedback.status !== "continue_allowed") {
    if (feedback.status === "repair_required") return "rejected_by_missing_evidence";
    if (feedback.status === "failed") return "rejected_by_unsafe_metadata";
    return "rejected_by_policy";
  }
  if (candidate.candidateStatus === "waiting_for_evidence") return "rejected_by_missing_evidence";
  if (!authorityAllowed || candidate.blockedReason === "authority_not_allowed") return "rejected_by_authority";
  if (candidate.blockedReason === "source_link_mismatch") return "rejected_by_source_link";
  if (candidate.blockedReason === "target_evidence_id_mismatch") return "rejected_by_target_link";
  if (candidate.candidateStatus === "failed_metadata_check" || candidate.blockedReason === "unsafe_metadata" || candidate.blockedReason === "raw_content_present" || candidate.blockedReason === "unsafe_boundary_flags") {
    return "rejected_by_unsafe_metadata";
  }
  if (
    candidate.blockedReason === "selected_read_absent" ||
    candidate.blockedReason === "selected_read_missing" ||
    candidate.blockedReason === "selected_read_oversized" ||
    candidate.blockedReason === "selected_read_denied" ||
    candidate.blockedReason === "selected_read_kind_blocked" ||
    candidate.blockedReason === "selected_read_failed"
  ) {
    return "rejected_by_missing_evidence";
  }
  if (candidate.candidateStatus === "blocked_by_policy" && candidate.blockedReason === "policy_blocked") return "rejected_by_policy";
  if (!hashMetadataPresent || candidate.blockedReason === "hash_metadata_missing" || candidate.blockedReason === "hash_mismatch") return "rejected_by_hash";
  if (candidate.candidateStatus !== "ready_for_binding_review") return "rejected_by_policy";
  if (!sourceTargetLinksClean) return "rejected_by_source_link";
  return "accepted_for_dry_run";
}

function buildItem(
  policy: ProofOwnedBindingDryRunPolicy,
  candidateResult: ProofOwnedEvidenceBindingCandidateResult,
  feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape,
  candidate: ProofOwnedEvidenceBindingCandidateDescriptor
): ProofOwnedBindingDryRunItem {
  const authorityAllowed = policy.allowedAuthorities.includes(candidate.expectedAuthority) && READY_AUTHORITIES.has(candidate.expectedAuthority);
  const hashMetadataPresent = candidate.selectedReadHashStrategy !== "none" && candidate.selectedReadHashValue.length > 0;
  const candidateResultLinkClean =
    feedback.candidateResultId === candidateResult.resultId &&
    candidateResult.targetEvidenceIds.includes(candidate.targetEvidenceId) &&
    candidateResult.selectedReadItemIds.includes(candidate.selectedReadItemId);
  const sourceTargetLinksClean =
    candidateResultLinkClean &&
    candidate.blockedReason !== "source_link_mismatch" &&
    candidate.blockedReason !== "target_evidence_id_mismatch";
  const rawContentAbsent =
    !policy.rawContentAllowed &&
    !candidate.rawContentAllowed &&
    !candidateResult.rawContentAllowed &&
    !feedback.rawContentAllowed;
  const feedbackAllowsDryRun = feedback.status === "continue_allowed" && feedback.continueAllowed;
  const candidateReady = candidate.candidateStatus === "ready_for_binding_review";
  const dryRunStatus = dryRunStatusFor(candidate, feedback, authorityAllowed, hashMetadataPresent, sourceTargetLinksClean, rawContentAbsent, candidateResultLinkClean);
  const explanationCodes = explanationCodesFor(candidateReady, feedbackAllowsDryRun, hashMetadataPresent, authorityAllowed, sourceTargetLinksClean, rawContentAbsent, candidate.blockedReason === "target_evidence_id_mismatch");
  if (!candidateResultLinkClean) explanationCodes.push("candidate_result_link_mismatch");
  if (!rawContentAbsent) explanationCodes.push("unsafe_boundary_flags");
  return validateProofOwnedBindingDryRunItem({
    dryRunItemId: `${candidate.candidateId}_dry_run`,
    candidateId: candidate.candidateId,
    candidateResultId: candidateResult.resultId,
    feedbackLoopResultId: feedback.loopResultId,
    sourceInventoryItemId: candidate.sourceInventoryItemId,
    selectedReadItemId: candidate.selectedReadItemId,
    selectedEvidenceRequestId: candidate.selectedEvidenceRequestId,
    targetEvidenceId: candidate.targetEvidenceId,
    expectedAuthority: candidate.expectedAuthority,
    candidateStatus: candidate.candidateStatus,
    candidateBlockedReason: candidate.blockedReason,
    feedbackStatus: feedback.status,
    selectedReadHashStrategy: candidate.selectedReadHashStrategy,
    selectedReadHashValue: candidate.selectedReadHashValue,
    dryRunStatus,
    explanationCodes: uniqueInOrder(explanationCodes),
    authorityAllowed,
    hashMetadataPresent,
    sourceTargetLinksClean,
    feedbackAllowsDryRun,
    dryRunOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false
  });
}

function resultStatusFor(items: ProofOwnedBindingDryRunItem[]): ProofOwnedBindingDryRunResultStatus {
  const accepted = items.filter((entry) => entry.dryRunStatus === "accepted_for_dry_run").length;
  if (accepted === items.length) return "accepted";
  if (accepted === 0) return "rejected";
  return "partial";
}

export function buildProofOwnedBindingDryRunResult(
  policyData: unknown,
  candidateResultData: unknown,
  feedbackLoopResultData: unknown,
  createdAtData: unknown
): ProofOwnedBindingDryRunResult {
  const policy = validateProofOwnedBindingDryRunPolicy(policyData);
  const candidateResult = validateProofOwnedEvidenceBindingCandidateResult(candidateResultData);
  const feedback = validateProofOwnedBindingDryRunFeedbackLoopResultShape(feedbackLoopResultData);
  const createdAt = requireIsoTimestamp(createdAtData, "ProofOwnedBindingDryRunResult.createdAt");
  const items = candidateResult.candidates.map((entry) => buildItem(policy, candidateResult, feedback, entry));
  return validateProofOwnedBindingDryRunResult({
    contract: PROOF_OWNED_BINDING_DRY_RUN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
    resultId: `${candidateResult.resultId}_binding_dry_run`,
    policyId: policy.policyId,
    candidateResultId: candidateResult.resultId,
    candidateResultStatus: candidateResult.status,
    feedbackLoopResultId: feedback.loopResultId,
    feedbackLoopStatus: feedback.status,
    createdAt,
    status: resultStatusFor(items),
    items,
    acceptedItemIds: items.filter((entry) => entry.dryRunStatus === "accepted_for_dry_run").map((entry) => entry.dryRunItemId),
    rejectedItemIds: items.filter((entry) => entry.dryRunStatus !== "accepted_for_dry_run").map((entry) => entry.dryRunItemId),
    checkedCandidateIds: items.map((entry) => entry.candidateId),
    targetEvidenceIds: items.map((entry) => entry.targetEvidenceId),
    selectedReadItemIds: items.map((entry) => entry.selectedReadItemId),
    dryRunOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

function safeId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
}

function rawItemsFrom(data: Record<string, unknown>): Array<Record<string, unknown>> {
  return Array.isArray(data.items) ? data.items.filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === "object" && !Array.isArray(entry)) : [];
}

function failedAudit(policyData: unknown, resultData: unknown, notes: string[]): ProofOwnedBindingDryRunAuditResult {
  const policyId = policyData && typeof policyData === "object" ? safeId((policyData as Record<string, unknown>).policyId, "policy_invalid") : "policy_invalid";
  const resultId = resultData && typeof resultData === "object" ? safeId((resultData as Record<string, unknown>).resultId, "result_invalid") : "result_invalid";
  return validateProofOwnedBindingDryRunAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
    status: "failed",
    resultId,
    policyId,
    checkedItemIds: [],
    checkedCandidateIds: [],
    acceptedItemIds: [],
    rejectedItemIds: [],
    bucketMismatchIds: [],
    invalidAcceptedItemIds: [],
    invalidBoundaryFlagIds: [],
    rawContentCarrierIds: scanRawContentCarriers(resultData) ? ["dry_run_metadata"] : [],
    unsafeMetadataIds: ["contract_shape_invalid"],
    notes: uniqueInOrder(notes.map((entry) => safeId(entry.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 80), "audit_note_invalid"))),
    dryRunOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditProofOwnedBindingDryRun(
  policyData: unknown,
  dryRunResultData: unknown,
  candidateResultData: unknown,
  feedbackLoopResultData: unknown
): ProofOwnedBindingDryRunAuditResult {
  let policy: ProofOwnedBindingDryRunPolicy;
  let candidateResult: ProofOwnedEvidenceBindingCandidateResult;
  let feedback: ProofOwnedBindingDryRunFeedbackLoopResultShape;
  let resultShape: Record<string, unknown>;
  try {
    policy = validateProofOwnedBindingDryRunPolicy(policyData);
    candidateResult = validateProofOwnedEvidenceBindingCandidateResult(candidateResultData);
    feedback = validateProofOwnedBindingDryRunFeedbackLoopResultShape(feedbackLoopResultData);
    resultShape = requireObj(dryRunResultData, "ProofOwnedBindingDryRunResult");
  } catch (error) {
    return failedAudit(policyData, dryRunResultData, [error instanceof Error ? error.message : "unknown_error"]);
  }

  const rawItems = rawItemsFrom(resultShape);
  const itemIds = rawItems.map((entry, index) => safeId(entry.dryRunItemId, `dry_run_item_${index}`));
  const candidateIds = rawItems.map((entry, index) => safeId(entry.candidateId, `candidate_${index}`));
  const acceptedIds = rawItems.filter((entry) => entry.dryRunStatus === "accepted_for_dry_run").map((entry, index) => safeId(entry.dryRunItemId, `accepted_item_${index}`));
  const rejectedIds = rawItems.filter((entry) => entry.dryRunStatus !== "accepted_for_dry_run").map((entry, index) => safeId(entry.dryRunItemId, `rejected_item_${index}`));
  const rawContentCarrierIds = scanRawContentCarriers(dryRunResultData) || scanRawContentCarriers(candidateResultData) || scanRawContentCarriers(feedbackLoopResultData) ? ["dry_run_metadata"] : [];
  const bucketMismatchIds: string[] = [];
  try {
    const resultAcceptedIds = requireCompactIdArray(resultShape.acceptedItemIds, "ProofOwnedBindingDryRunResult.acceptedItemIds");
    const resultRejectedIds = requireCompactIdArray(resultShape.rejectedItemIds, "ProofOwnedBindingDryRunResult.rejectedItemIds");
    if (!bucketMatches(resultAcceptedIds, acceptedIds)) bucketMismatchIds.push("accepted_item_ids_mismatch");
    if (!bucketMatches(resultRejectedIds, rejectedIds)) bucketMismatchIds.push("rejected_item_ids_mismatch");
  } catch {
    bucketMismatchIds.push("item_bucket_invalid");
  }

  const invalidAcceptedItemIds = rawItems
    .filter((entry) => {
      if (entry.dryRunStatus !== "accepted_for_dry_run") return false;
      return entry.authorityAllowed !== true || entry.hashMetadataPresent !== true || entry.sourceTargetLinksClean !== true || entry.feedbackAllowsDryRun !== true || entry.candidateStatus !== "ready_for_binding_review";
    })
    .map((entry, index) => safeId(entry.dryRunItemId, `invalid_accepted_item_${index}`));
  const invalidBoundaryFlagIds = [
    ...(resultShape.dryRunOnly !== true ||
    resultShape.canBindToProof !== false ||
    resultShape.canWriteLedger !== false ||
    resultShape.canCloseObligations !== false ||
    resultShape.finalProofBinding !== false ||
    resultShape.rawContentAllowed !== false
      ? ["result_boundary_flags"]
      : []),
    ...rawItems
      .filter(
        (entry) =>
          entry.dryRunOnly !== true ||
          entry.canBindToProof !== false ||
          entry.canWriteLedger !== false ||
          entry.canCloseObligations !== false ||
          entry.finalProofBinding !== false ||
          entry.rawContentAllowed !== false
      )
      .map((entry, index) => safeId(entry.dryRunItemId, `item_boundary_flags_${index}`))
  ];
  const notes: string[] = [];
  try {
    validateProofOwnedBindingDryRunResult(dryRunResultData);
  } catch (error) {
    notes.push(error instanceof Error ? error.message.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 80) : "result_shape_invalid");
  }
  if (resultShape.candidateResultId !== candidateResult.resultId) bucketMismatchIds.push("candidate_result_id_mismatch");
  if (resultShape.feedbackLoopResultId !== feedback.loopResultId) bucketMismatchIds.push("feedback_loop_result_id_mismatch");
  const candidateResultIds = candidateResult.candidates.map((entry) => entry.candidateId);
  if (!bucketMatches(candidateIds, candidateResultIds)) bucketMismatchIds.push("candidate_ids_mismatch");
  const unsafeMetadataIds = uniqueInOrder([
    ...scanUnsafeClaims([policyData, dryRunResultData, candidateResultData, feedbackLoopResultData], "dry_run_metadata"),
    ...(!metadataFlagsUnchanged(policyData) || !metadataFlagsUnchanged(dryRunResultData) || !metadataFlagsUnchanged(candidateResultData) || !metadataFlagsUnchanged(feedbackLoopResultData) ? ["metadata_flags"] : []),
    ...invalidAcceptedItemIds
  ]);
  const failed =
    bucketMismatchIds.length > 0 ||
    invalidAcceptedItemIds.length > 0 ||
    invalidBoundaryFlagIds.length > 0 ||
    rawContentCarrierIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    notes.length > 0;
  return validateProofOwnedBindingDryRunAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROOF_OWNED_BINDING_DRY_RUN_VERSION,
    status: failed ? "failed" : "passed",
    resultId: safeId(resultShape.resultId, "result_invalid"),
    policyId: policy.policyId,
    checkedItemIds: uniqueInOrder(itemIds),
    checkedCandidateIds: uniqueInOrder(candidateIds),
    acceptedItemIds: uniqueInOrder(acceptedIds),
    rejectedItemIds: uniqueInOrder(rejectedIds),
    bucketMismatchIds: uniqueInOrder(bucketMismatchIds),
    invalidAcceptedItemIds: uniqueInOrder(invalidAcceptedItemIds),
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds),
    rawContentCarrierIds: uniqueInOrder(rawContentCarrierIds),
    unsafeMetadataIds,
    notes: notes.length > 0 ? uniqueInOrder(notes.map((entry) => safeId(entry, "audit_note_invalid"))) : ["compact_dry_run_metadata_only"],
    dryRunOnly: true,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentAllowed: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}
