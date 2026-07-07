import {
  type ProofOwnedShadowBindingAuditResult,
  type ProofOwnedShadowBindingResult,
  validateProofOwnedShadowBindingAuditResult,
  validateProofOwnedShadowBindingResult
} from "../proof-owned-shadow-binding-record-contracts/index.js";
import {
  type ShadowLedgerBindingAuditResult,
  type ShadowLedgerBindingResult,
  validateShadowLedgerBindingAuditResult,
  validateShadowLedgerBindingResult
} from "../shadow-ledger-binding-integration-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION = "0.91" as const;
export const SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME = "ProjectDevelopmentSidecarShadowBindingArtifact" as const;
export const SIDECAR_SHADOW_BINDING_ARTIFACT_NAME = "project-development-binding-shadow.json" as const;

export const sidecarShadowBindingArtifactPolicy = "sidecarShadowBindingArtifactPolicy" as const;
export const sidecarShadowBindingArtifact = "sidecarShadowBindingArtifact" as const;
export const sidecarShadowBindingArtifactSummary = "sidecarShadowBindingArtifactSummary" as const;
export const sidecarShadowBindingArtifactAudit = "sidecarShadowBindingArtifactAudit" as const;

const COMPACT_IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
const RAW_CONTENT_CARRIER_KEYS = new Set(["rawContent", "rawText", "rawBody", "commandOutput", "diffContent", "fileBody", "evidenceContent"]);

export type SidecarShadowBindingArtifactAuditStatus = "passed" | "failed";

type BoundaryFlags = {
  artifactOnly: true;
  sidecarVisible: true;
  proofEvidence: false;
  canBindToProof: false;
  canWriteLedger: false;
  canCloseObligations: false;
  finalProofBinding: false;
  rawContentIncluded: false;
  rawContentAllowed: false;
  selectedReadHashIsProof: false;
  shadowBindingIsProofEvidence: false;
};

type RuntimeBoundaryFlags = {
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type SidecarShadowBindingArtifactPolicy = BoundaryFlags &
  RuntimeBoundaryFlags & {
    contract: typeof SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME;
    version: typeof PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION;
    policyId: string;
    artifactName: typeof SIDECAR_SHADOW_BINDING_ARTIFACT_NAME;
    includeShadowBindingResult: true;
    includeShadowBindingAudit: true;
    includeShadowLedgerBindingResult: true;
    includeShadowLedgerBindingAudit: true;
    deterministicJson: true;
  };

export type SidecarShadowRecordBuckets = {
  readyRecordIds: string[];
  waitingRecordIds: string[];
  blockedRecordIds: string[];
  failedRecordIds: string[];
};

export type SidecarPreviewItemBuckets = {
  wouldSatisfyItemIds: string[];
  wouldNotSatisfyItemIds: string[];
  blockedItemIds: string[];
  rejectedItemIds: string[];
  failedItemIds: string[];
};

export type SidecarShadowBindingArtifactSummary = BoundaryFlags &
  RuntimeBoundaryFlags & {
    contract: typeof SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME;
    version: typeof PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION;
    artifactName: typeof SIDECAR_SHADOW_BINDING_ARTIFACT_NAME;
    shadowBindingResultId: string;
    shadowLedgerBindingResultId: string;
    shadowRecordBuckets: SidecarShadowRecordBuckets;
    previewItemBuckets: SidecarPreviewItemBuckets;
    wouldSatisfyObligationIds: string[];
    wouldRemainUnsatisfiedObligationIds: string[];
  };

export type SidecarShadowBindingArtifactSafety = BoundaryFlags &
  RuntimeBoundaryFlags & {
    contract: typeof SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME;
    version: typeof PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION;
    artifactName: typeof SIDECAR_SHADOW_BINDING_ARTIFACT_NAME;
    deterministicJson: true;
    writesProofArtifacts: false;
    executesCommands: false;
    invokesContinuousIntegration: false;
    validatesRealDiff: false;
    publicCommandEntry: false;
  };

export type SidecarShadowBindingArtifact = BoundaryFlags &
  RuntimeBoundaryFlags & {
    contract: typeof SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME;
    version: typeof PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION;
    resultId: string;
    policyId: string;
    artifactName: typeof SIDECAR_SHADOW_BINDING_ARTIFACT_NAME;
    artifactCreatedAt: string;
    shadowBindingResult: ProofOwnedShadowBindingResult;
    shadowBindingAudit: ProofOwnedShadowBindingAuditResult;
    shadowLedgerBindingResult: ShadowLedgerBindingResult;
    shadowLedgerBindingAudit: ShadowLedgerBindingAuditResult;
    summary: SidecarShadowBindingArtifactSummary;
    safety: SidecarShadowBindingArtifactSafety;
  };

export type SidecarShadowBindingArtifactAuditResult = BoundaryFlags &
  RuntimeBoundaryFlags & {
    auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION;
    status: SidecarShadowBindingArtifactAuditStatus;
    artifactName: typeof SIDECAR_SHADOW_BINDING_ARTIFACT_NAME;
    policyId: string;
    resultId: string;
    shadowBindingResultId: string;
    shadowLedgerBindingResultId: string;
    summaryMismatchIds: string[];
    embeddedMismatchIds: string[];
    invalidBoundaryFlagIds: string[];
    rawContentCarrierIds: string[];
    unsafeMetadataIds: string[];
    notes: string[];
  };

const POLICY_KEYS = new Set([
  "contract",
  "version",
  "policyId",
  "artifactName",
  "includeShadowBindingResult",
  "includeShadowBindingAudit",
  "includeShadowLedgerBindingResult",
  "includeShadowLedgerBindingAudit",
  "deterministicJson",
  "artifactOnly",
  "sidecarVisible",
  "proofEvidence",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const SUMMARY_KEYS = new Set([
  "contract",
  "version",
  "artifactName",
  "shadowBindingResultId",
  "shadowLedgerBindingResultId",
  "shadowRecordBuckets",
  "previewItemBuckets",
  "wouldSatisfyObligationIds",
  "wouldRemainUnsatisfiedObligationIds",
  "artifactOnly",
  "sidecarVisible",
  "proofEvidence",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const SHADOW_RECORD_BUCKET_KEYS = new Set(["readyRecordIds", "waitingRecordIds", "blockedRecordIds", "failedRecordIds"]);
const PREVIEW_ITEM_BUCKET_KEYS = new Set(["wouldSatisfyItemIds", "wouldNotSatisfyItemIds", "blockedItemIds", "rejectedItemIds", "failedItemIds"]);

const SAFETY_KEYS = new Set([
  "contract",
  "version",
  "artifactName",
  "deterministicJson",
  "writesProofArtifacts",
  "executesCommands",
  "invokesContinuousIntegration",
  "validatesRealDiff",
  "publicCommandEntry",
  "artifactOnly",
  "sidecarVisible",
  "proofEvidence",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const ARTIFACT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "policyId",
  "artifactName",
  "artifactCreatedAt",
  "shadowBindingResult",
  "shadowBindingAudit",
  "shadowLedgerBindingResult",
  "shadowLedgerBindingAudit",
  "summary",
  "safety",
  "artifactOnly",
  "sidecarVisible",
  "proofEvidence",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const AUDIT_KEYS = new Set([
  "auditVersion",
  "status",
  "artifactName",
  "policyId",
  "resultId",
  "shadowBindingResultId",
  "shadowLedgerBindingResultId",
  "summaryMismatchIds",
  "embeddedMismatchIds",
  "invalidBoundaryFlagIds",
  "rawContentCarrierIds",
  "unsafeMetadataIds",
  "notes",
  "artifactOnly",
  "sidecarVisible",
  "proofEvidence",
  "canBindToProof",
  "canWriteLedger",
  "canCloseObligations",
  "finalProofBinding",
  "rawContentIncluded",
  "rawContentAllowed",
  "selectedReadHashIsProof",
  "shadowBindingIsProofEvidence",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

function requireObj(data: unknown, name: string): Record<string, unknown> {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error(`${name} must be object`);
  return data as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, allowed: Set<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name}.${key} is not allowed`);
  }
}

function requireStr(data: unknown, name: string): string {
  if (typeof data !== "string") throw new Error(`${name} must be string`);
  return data;
}

function requireCompactId(data: unknown, name: string): string {
  const value = requireStr(data, name);
  if (!COMPACT_IDENTIFIER.test(value)) throw new Error(`${name} must be compact id`);
  return value;
}

function requireIsoTimestamp(data: unknown, name: string): string {
  const value = requireStr(data, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(value) || Number.isNaN(Date.parse(value))) throw new Error(`${name} must be ISO timestamp`);
  return value;
}

function requireCompactIdArray(data: unknown, name: string): string[] {
  if (!Array.isArray(data)) throw new Error(`${name} must be array`);
  return data.map((entry, index) => requireCompactId(entry, `${name}[${index}]`));
}

function requireNotes(data: unknown, name: string): string[] {
  if (!Array.isArray(data)) throw new Error(`${name} must be array`);
  return data.map((entry, index) => requireCompactId(entry, `${name}[${index}]`));
}

function requireTrue(data: unknown, name: string): true {
  if (data !== true) throw new Error(`${name} must be true`);
  return true;
}

function requireFalse(data: unknown, name: string): false {
  if (data !== false) throw new Error(`${name} must be false`);
  return false;
}

function requireContract(data: unknown, name: string): typeof SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME {
  if (data !== SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME) throw new Error(`${name} must be ${SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME}`);
  return SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME;
}

function requireVersion(data: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION {
  if (data !== PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION;
}

function requireArtifactName(data: unknown, name: string): typeof SIDECAR_SHADOW_BINDING_ARTIFACT_NAME {
  if (data !== SIDECAR_SHADOW_BINDING_ARTIFACT_NAME) throw new Error(`${name} must be ${SIDECAR_SHADOW_BINDING_ARTIFACT_NAME}`);
  return SIDECAR_SHADOW_BINDING_ARTIFACT_NAME;
}

function requireStatus(data: unknown, name: string): SidecarShadowBindingArtifactAuditStatus {
  if (data !== "passed" && data !== "failed") throw new Error(`${name} must be passed or failed`);
  return data;
}

function requireBoundaryFlags(obj: Record<string, unknown>, name: string): BoundaryFlags & RuntimeBoundaryFlags {
  return {
    artifactOnly: requireTrue(obj.artifactOnly, `${name}.artifactOnly`),
    sidecarVisible: requireTrue(obj.sidecarVisible, `${name}.sidecarVisible`),
    proofEvidence: requireFalse(obj.proofEvidence, `${name}.proofEvidence`),
    canBindToProof: requireFalse(obj.canBindToProof, `${name}.canBindToProof`),
    canWriteLedger: requireFalse(obj.canWriteLedger, `${name}.canWriteLedger`),
    canCloseObligations: requireFalse(obj.canCloseObligations, `${name}.canCloseObligations`),
    finalProofBinding: requireFalse(obj.finalProofBinding, `${name}.finalProofBinding`),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, `${name}.rawContentIncluded`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `${name}.rawContentAllowed`),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, `${name}.selectedReadHashIsProof`),
    shadowBindingIsProofEvidence: requireFalse(obj.shadowBindingIsProofEvidence, `${name}.shadowBindingIsProofEvidence`),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, `${name}.currentBehaviorUnchanged`),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, `${name}.proofSurfaceBehaviorUnchanged`),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, `${name}.noRuntimeProofBehavior`)
  };
}

function boundaryFlagsValid(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return (
    obj.artifactOnly === true &&
    obj.sidecarVisible === true &&
    obj.proofEvidence === false &&
    obj.canBindToProof === false &&
    obj.canWriteLedger === false &&
    obj.canCloseObligations === false &&
    obj.finalProofBinding === false &&
    obj.rawContentIncluded === false &&
    obj.rawContentAllowed === false &&
    obj.selectedReadHashIsProof === false &&
    obj.shadowBindingIsProofEvidence === false
  );
}

function boundaryFlags(): BoundaryFlags & RuntimeBoundaryFlags {
  return {
    artifactOnly: true,
    sidecarVisible: true,
    proofEvidence: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function bucketMatches(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((entry, index) => entry === right[index]);
}

function uniqueInOrder(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      result.push(value);
    }
  }
  return result;
}

function safeId(value: unknown, fallback: string): string {
  if (typeof value === "string" && COMPACT_IDENTIFIER.test(value)) return value;
  return fallback;
}

function parseJsonText(text: string, name: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${name} must be valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function scanRawContentCarriers(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some((entry) => scanRawContentCarriers(entry));
  return Object.entries(value as Record<string, unknown>).some(([key, entry]) => RAW_CONTENT_CARRIER_KEYS.has(key) || scanRawContentCarriers(entry));
}

function sanitizeNote(value: unknown): string {
  const raw = value instanceof Error ? value.message : String(value);
  const sanitized = raw.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 100);
  return sanitized.length > 0 ? sanitized : "audit_note_invalid";
}

function validateShadowRecordBuckets(data: unknown, name: string): SidecarShadowRecordBuckets {
  const obj = requireObj(data, name);
  rejectUnknown(obj, SHADOW_RECORD_BUCKET_KEYS, name);
  return {
    readyRecordIds: requireCompactIdArray(obj.readyRecordIds, `${name}.readyRecordIds`),
    waitingRecordIds: requireCompactIdArray(obj.waitingRecordIds, `${name}.waitingRecordIds`),
    blockedRecordIds: requireCompactIdArray(obj.blockedRecordIds, `${name}.blockedRecordIds`),
    failedRecordIds: requireCompactIdArray(obj.failedRecordIds, `${name}.failedRecordIds`)
  };
}

function validatePreviewItemBuckets(data: unknown, name: string): SidecarPreviewItemBuckets {
  const obj = requireObj(data, name);
  rejectUnknown(obj, PREVIEW_ITEM_BUCKET_KEYS, name);
  return {
    wouldSatisfyItemIds: requireCompactIdArray(obj.wouldSatisfyItemIds, `${name}.wouldSatisfyItemIds`),
    wouldNotSatisfyItemIds: requireCompactIdArray(obj.wouldNotSatisfyItemIds, `${name}.wouldNotSatisfyItemIds`),
    blockedItemIds: requireCompactIdArray(obj.blockedItemIds, `${name}.blockedItemIds`),
    rejectedItemIds: requireCompactIdArray(obj.rejectedItemIds, `${name}.rejectedItemIds`),
    failedItemIds: requireCompactIdArray(obj.failedItemIds, `${name}.failedItemIds`)
  };
}

function deriveSummary(shadowResult: ProofOwnedShadowBindingResult, ledgerResult: ShadowLedgerBindingResult): SidecarShadowBindingArtifactSummary {
  return {
    contract: SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION,
    artifactName: SIDECAR_SHADOW_BINDING_ARTIFACT_NAME,
    shadowBindingResultId: shadowResult.resultId,
    shadowLedgerBindingResultId: ledgerResult.resultId,
    shadowRecordBuckets: {
      readyRecordIds: [...shadowResult.readyRecordIds],
      waitingRecordIds: [...shadowResult.waitingRecordIds],
      blockedRecordIds: [...shadowResult.blockedRecordIds],
      failedRecordIds: [...shadowResult.failedRecordIds]
    },
    previewItemBuckets: {
      wouldSatisfyItemIds: [...ledgerResult.wouldSatisfyItemIds],
      wouldNotSatisfyItemIds: [...ledgerResult.wouldNotSatisfyItemIds],
      blockedItemIds: [...ledgerResult.blockedItemIds],
      rejectedItemIds: [...ledgerResult.rejectedItemIds],
      failedItemIds: [...ledgerResult.failedItemIds]
    },
    wouldSatisfyObligationIds: [...ledgerResult.wouldSatisfyObligationIds],
    wouldRemainUnsatisfiedObligationIds: [...ledgerResult.wouldRemainUnsatisfiedObligationIds],
    ...boundaryFlags()
  };
}

function buildSafety(): SidecarShadowBindingArtifactSafety {
  return {
    contract: SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION,
    artifactName: SIDECAR_SHADOW_BINDING_ARTIFACT_NAME,
    deterministicJson: true,
    writesProofArtifacts: false,
    executesCommands: false,
    invokesContinuousIntegration: false,
    validatesRealDiff: false,
    publicCommandEntry: false,
    ...boundaryFlags()
  };
}

function assertSummaryMatches(summary: SidecarShadowBindingArtifactSummary, expected: SidecarShadowBindingArtifactSummary): void {
  if (!bucketMatches(summary.shadowRecordBuckets.readyRecordIds, expected.shadowRecordBuckets.readyRecordIds)) {
    throw new Error("SidecarShadowBindingArtifact.summary.readyRecordIds mismatch");
  }
  if (!bucketMatches(summary.shadowRecordBuckets.waitingRecordIds, expected.shadowRecordBuckets.waitingRecordIds)) {
    throw new Error("SidecarShadowBindingArtifact.summary.waitingRecordIds mismatch");
  }
  if (!bucketMatches(summary.shadowRecordBuckets.blockedRecordIds, expected.shadowRecordBuckets.blockedRecordIds)) {
    throw new Error("SidecarShadowBindingArtifact.summary.blockedRecordIds mismatch");
  }
  if (!bucketMatches(summary.shadowRecordBuckets.failedRecordIds, expected.shadowRecordBuckets.failedRecordIds)) {
    throw new Error("SidecarShadowBindingArtifact.summary.failedRecordIds mismatch");
  }
  if (!bucketMatches(summary.previewItemBuckets.wouldSatisfyItemIds, expected.previewItemBuckets.wouldSatisfyItemIds)) {
    throw new Error("SidecarShadowBindingArtifact.summary.wouldSatisfyItemIds mismatch");
  }
  if (!bucketMatches(summary.previewItemBuckets.wouldNotSatisfyItemIds, expected.previewItemBuckets.wouldNotSatisfyItemIds)) {
    throw new Error("SidecarShadowBindingArtifact.summary.wouldNotSatisfyItemIds mismatch");
  }
  if (!bucketMatches(summary.previewItemBuckets.blockedItemIds, expected.previewItemBuckets.blockedItemIds)) {
    throw new Error("SidecarShadowBindingArtifact.summary.blockedItemIds mismatch");
  }
  if (!bucketMatches(summary.previewItemBuckets.rejectedItemIds, expected.previewItemBuckets.rejectedItemIds)) {
    throw new Error("SidecarShadowBindingArtifact.summary.rejectedItemIds mismatch");
  }
  if (!bucketMatches(summary.previewItemBuckets.failedItemIds, expected.previewItemBuckets.failedItemIds)) {
    throw new Error("SidecarShadowBindingArtifact.summary.failedItemIds mismatch");
  }
  if (!bucketMatches(summary.wouldSatisfyObligationIds, expected.wouldSatisfyObligationIds)) {
    throw new Error("SidecarShadowBindingArtifact.summary.wouldSatisfyObligationIds mismatch");
  }
  if (!bucketMatches(summary.wouldRemainUnsatisfiedObligationIds, expected.wouldRemainUnsatisfiedObligationIds)) {
    throw new Error("SidecarShadowBindingArtifact.summary.wouldRemainUnsatisfiedObligationIds mismatch");
  }
}

function collectSummaryMismatchIds(summaryData: unknown, expected: SidecarShadowBindingArtifactSummary): string[] {
  const mismatches: string[] = [];
  const summary = requireObj(summaryData, "SidecarShadowBindingArtifact.summary");
  const recordBuckets = requireObj(summary.shadowRecordBuckets, "SidecarShadowBindingArtifact.summary.shadowRecordBuckets");
  const previewBuckets = requireObj(summary.previewItemBuckets, "SidecarShadowBindingArtifact.summary.previewItemBuckets");
  const compare = (actualData: unknown, expectedIds: string[], id: string, label: string) => {
    try {
      const actual = requireCompactIdArray(actualData, label);
      if (!bucketMatches(actual, expectedIds)) mismatches.push(id);
    } catch {
      mismatches.push(id);
    }
  };
  compare(recordBuckets.readyRecordIds, expected.shadowRecordBuckets.readyRecordIds, "ready_record_ids_mismatch", "summary.readyRecordIds");
  compare(recordBuckets.waitingRecordIds, expected.shadowRecordBuckets.waitingRecordIds, "waiting_record_ids_mismatch", "summary.waitingRecordIds");
  compare(recordBuckets.blockedRecordIds, expected.shadowRecordBuckets.blockedRecordIds, "blocked_record_ids_mismatch", "summary.blockedRecordIds");
  compare(recordBuckets.failedRecordIds, expected.shadowRecordBuckets.failedRecordIds, "failed_record_ids_mismatch", "summary.failedRecordIds");
  compare(previewBuckets.wouldSatisfyItemIds, expected.previewItemBuckets.wouldSatisfyItemIds, "would_satisfy_item_ids_mismatch", "summary.wouldSatisfyItemIds");
  compare(previewBuckets.wouldNotSatisfyItemIds, expected.previewItemBuckets.wouldNotSatisfyItemIds, "would_not_satisfy_item_ids_mismatch", "summary.wouldNotSatisfyItemIds");
  compare(previewBuckets.blockedItemIds, expected.previewItemBuckets.blockedItemIds, "blocked_item_ids_mismatch", "summary.blockedItemIds");
  compare(previewBuckets.rejectedItemIds, expected.previewItemBuckets.rejectedItemIds, "rejected_item_ids_mismatch", "summary.rejectedItemIds");
  compare(previewBuckets.failedItemIds, expected.previewItemBuckets.failedItemIds, "failed_item_ids_mismatch", "summary.failedItemIds");
  compare(summary.wouldSatisfyObligationIds, expected.wouldSatisfyObligationIds, "would_satisfy_obligation_ids_mismatch", "summary.wouldSatisfyObligationIds");
  compare(
    summary.wouldRemainUnsatisfiedObligationIds,
    expected.wouldRemainUnsatisfiedObligationIds,
    "would_remain_unsatisfied_obligation_ids_mismatch",
    "summary.wouldRemainUnsatisfiedObligationIds"
  );
  return uniqueInOrder(mismatches);
}

export function validateSidecarShadowBindingArtifactPolicy(data: unknown): SidecarShadowBindingArtifactPolicy {
  const obj = requireObj(data, "SidecarShadowBindingArtifactPolicy");
  rejectUnknown(obj, POLICY_KEYS, "SidecarShadowBindingArtifactPolicy");
  return {
    contract: requireContract(obj.contract, "SidecarShadowBindingArtifactPolicy.contract"),
    version: requireVersion(obj.version, "SidecarShadowBindingArtifactPolicy.version"),
    policyId: requireCompactId(obj.policyId, "SidecarShadowBindingArtifactPolicy.policyId"),
    artifactName: requireArtifactName(obj.artifactName, "SidecarShadowBindingArtifactPolicy.artifactName"),
    includeShadowBindingResult: requireTrue(obj.includeShadowBindingResult, "SidecarShadowBindingArtifactPolicy.includeShadowBindingResult"),
    includeShadowBindingAudit: requireTrue(obj.includeShadowBindingAudit, "SidecarShadowBindingArtifactPolicy.includeShadowBindingAudit"),
    includeShadowLedgerBindingResult: requireTrue(obj.includeShadowLedgerBindingResult, "SidecarShadowBindingArtifactPolicy.includeShadowLedgerBindingResult"),
    includeShadowLedgerBindingAudit: requireTrue(obj.includeShadowLedgerBindingAudit, "SidecarShadowBindingArtifactPolicy.includeShadowLedgerBindingAudit"),
    deterministicJson: requireTrue(obj.deterministicJson, "SidecarShadowBindingArtifactPolicy.deterministicJson"),
    ...requireBoundaryFlags(obj, "SidecarShadowBindingArtifactPolicy")
  };
}

export function validateSidecarShadowBindingArtifactSummary(data: unknown): SidecarShadowBindingArtifactSummary {
  const obj = requireObj(data, "SidecarShadowBindingArtifactSummary");
  rejectUnknown(obj, SUMMARY_KEYS, "SidecarShadowBindingArtifactSummary");
  return {
    contract: requireContract(obj.contract, "SidecarShadowBindingArtifactSummary.contract"),
    version: requireVersion(obj.version, "SidecarShadowBindingArtifactSummary.version"),
    artifactName: requireArtifactName(obj.artifactName, "SidecarShadowBindingArtifactSummary.artifactName"),
    shadowBindingResultId: requireCompactId(obj.shadowBindingResultId, "SidecarShadowBindingArtifactSummary.shadowBindingResultId"),
    shadowLedgerBindingResultId: requireCompactId(obj.shadowLedgerBindingResultId, "SidecarShadowBindingArtifactSummary.shadowLedgerBindingResultId"),
    shadowRecordBuckets: validateShadowRecordBuckets(obj.shadowRecordBuckets, "SidecarShadowBindingArtifactSummary.shadowRecordBuckets"),
    previewItemBuckets: validatePreviewItemBuckets(obj.previewItemBuckets, "SidecarShadowBindingArtifactSummary.previewItemBuckets"),
    wouldSatisfyObligationIds: requireCompactIdArray(obj.wouldSatisfyObligationIds, "SidecarShadowBindingArtifactSummary.wouldSatisfyObligationIds"),
    wouldRemainUnsatisfiedObligationIds: requireCompactIdArray(
      obj.wouldRemainUnsatisfiedObligationIds,
      "SidecarShadowBindingArtifactSummary.wouldRemainUnsatisfiedObligationIds"
    ),
    ...requireBoundaryFlags(obj, "SidecarShadowBindingArtifactSummary")
  };
}

export function validateSidecarShadowBindingArtifactSafety(data: unknown): SidecarShadowBindingArtifactSafety {
  const obj = requireObj(data, "SidecarShadowBindingArtifactSafety");
  rejectUnknown(obj, SAFETY_KEYS, "SidecarShadowBindingArtifactSafety");
  return {
    contract: requireContract(obj.contract, "SidecarShadowBindingArtifactSafety.contract"),
    version: requireVersion(obj.version, "SidecarShadowBindingArtifactSafety.version"),
    artifactName: requireArtifactName(obj.artifactName, "SidecarShadowBindingArtifactSafety.artifactName"),
    deterministicJson: requireTrue(obj.deterministicJson, "SidecarShadowBindingArtifactSafety.deterministicJson"),
    writesProofArtifacts: requireFalse(obj.writesProofArtifacts, "SidecarShadowBindingArtifactSafety.writesProofArtifacts"),
    executesCommands: requireFalse(obj.executesCommands, "SidecarShadowBindingArtifactSafety.executesCommands"),
    invokesContinuousIntegration: requireFalse(obj.invokesContinuousIntegration, "SidecarShadowBindingArtifactSafety.invokesContinuousIntegration"),
    validatesRealDiff: requireFalse(obj.validatesRealDiff, "SidecarShadowBindingArtifactSafety.validatesRealDiff"),
    publicCommandEntry: requireFalse(obj.publicCommandEntry, "SidecarShadowBindingArtifactSafety.publicCommandEntry"),
    ...requireBoundaryFlags(obj, "SidecarShadowBindingArtifactSafety")
  };
}

export function validateSidecarShadowBindingArtifact(data: unknown): SidecarShadowBindingArtifact {
  const obj = requireObj(data, "SidecarShadowBindingArtifact");
  rejectUnknown(obj, ARTIFACT_KEYS, "SidecarShadowBindingArtifact");
  const shadowBindingResult = validateProofOwnedShadowBindingResult(obj.shadowBindingResult);
  const shadowBindingAudit = validateProofOwnedShadowBindingAuditResult(obj.shadowBindingAudit);
  const shadowLedgerBindingResult = validateShadowLedgerBindingResult(obj.shadowLedgerBindingResult);
  const shadowLedgerBindingAudit = validateShadowLedgerBindingAuditResult(obj.shadowLedgerBindingAudit);
  const summary = validateSidecarShadowBindingArtifactSummary(obj.summary);
  const safety = validateSidecarShadowBindingArtifactSafety(obj.safety);
  const result: SidecarShadowBindingArtifact = {
    contract: requireContract(obj.contract, "SidecarShadowBindingArtifact.contract"),
    version: requireVersion(obj.version, "SidecarShadowBindingArtifact.version"),
    resultId: requireCompactId(obj.resultId, "SidecarShadowBindingArtifact.resultId"),
    policyId: requireCompactId(obj.policyId, "SidecarShadowBindingArtifact.policyId"),
    artifactName: requireArtifactName(obj.artifactName, "SidecarShadowBindingArtifact.artifactName"),
    artifactCreatedAt: requireIsoTimestamp(obj.artifactCreatedAt, "SidecarShadowBindingArtifact.artifactCreatedAt"),
    shadowBindingResult,
    shadowBindingAudit,
    shadowLedgerBindingResult,
    shadowLedgerBindingAudit,
    summary,
    safety,
    ...requireBoundaryFlags(obj, "SidecarShadowBindingArtifact")
  };
  if (shadowBindingAudit.resultId !== shadowBindingResult.resultId) throw new Error("SidecarShadowBindingArtifact.shadowBindingAudit result mismatch");
  if (shadowLedgerBindingResult.shadowBindingResultId !== shadowBindingResult.resultId) throw new Error("SidecarShadowBindingArtifact.shadowLedgerBindingResult source mismatch");
  if (shadowLedgerBindingAudit.resultId !== shadowLedgerBindingResult.resultId) throw new Error("SidecarShadowBindingArtifact.shadowLedgerBindingAudit result mismatch");
  if (summary.shadowBindingResultId !== shadowBindingResult.resultId) throw new Error("SidecarShadowBindingArtifact.summary shadowBindingResultId mismatch");
  if (summary.shadowLedgerBindingResultId !== shadowLedgerBindingResult.resultId) throw new Error("SidecarShadowBindingArtifact.summary shadowLedgerBindingResultId mismatch");
  assertSummaryMatches(summary, deriveSummary(shadowBindingResult, shadowLedgerBindingResult));
  return result;
}

export function validateSidecarShadowBindingArtifactAuditResult(data: unknown): SidecarShadowBindingArtifactAuditResult {
  const obj = requireObj(data, "SidecarShadowBindingArtifactAuditResult");
  rejectUnknown(obj, AUDIT_KEYS, "SidecarShadowBindingArtifactAuditResult");
  return {
    auditVersion: requireVersion(obj.auditVersion, "SidecarShadowBindingArtifactAuditResult.auditVersion"),
    status: requireStatus(obj.status, "SidecarShadowBindingArtifactAuditResult.status"),
    artifactName: requireArtifactName(obj.artifactName, "SidecarShadowBindingArtifactAuditResult.artifactName"),
    policyId: requireCompactId(obj.policyId, "SidecarShadowBindingArtifactAuditResult.policyId"),
    resultId: requireCompactId(obj.resultId, "SidecarShadowBindingArtifactAuditResult.resultId"),
    shadowBindingResultId: requireCompactId(obj.shadowBindingResultId, "SidecarShadowBindingArtifactAuditResult.shadowBindingResultId"),
    shadowLedgerBindingResultId: requireCompactId(obj.shadowLedgerBindingResultId, "SidecarShadowBindingArtifactAuditResult.shadowLedgerBindingResultId"),
    summaryMismatchIds: requireCompactIdArray(obj.summaryMismatchIds, "SidecarShadowBindingArtifactAuditResult.summaryMismatchIds"),
    embeddedMismatchIds: requireCompactIdArray(obj.embeddedMismatchIds, "SidecarShadowBindingArtifactAuditResult.embeddedMismatchIds"),
    invalidBoundaryFlagIds: requireCompactIdArray(obj.invalidBoundaryFlagIds, "SidecarShadowBindingArtifactAuditResult.invalidBoundaryFlagIds"),
    rawContentCarrierIds: requireCompactIdArray(obj.rawContentCarrierIds, "SidecarShadowBindingArtifactAuditResult.rawContentCarrierIds"),
    unsafeMetadataIds: requireCompactIdArray(obj.unsafeMetadataIds, "SidecarShadowBindingArtifactAuditResult.unsafeMetadataIds"),
    notes: requireNotes(obj.notes, "SidecarShadowBindingArtifactAuditResult.notes"),
    ...requireBoundaryFlags(obj, "SidecarShadowBindingArtifactAuditResult")
  };
}

export function parseSidecarShadowBindingArtifactPolicyText(text: string): SidecarShadowBindingArtifactPolicy {
  return validateSidecarShadowBindingArtifactPolicy(parseJsonText(text, "SidecarShadowBindingArtifactPolicy"));
}

export function parseSidecarShadowBindingArtifactSummaryText(text: string): SidecarShadowBindingArtifactSummary {
  return validateSidecarShadowBindingArtifactSummary(parseJsonText(text, "SidecarShadowBindingArtifactSummary"));
}

export function parseSidecarShadowBindingArtifactText(text: string): SidecarShadowBindingArtifact {
  return validateSidecarShadowBindingArtifact(parseJsonText(text, "SidecarShadowBindingArtifact"));
}

export function parseSidecarShadowBindingArtifactAuditResultText(text: string): SidecarShadowBindingArtifactAuditResult {
  return validateSidecarShadowBindingArtifactAuditResult(parseJsonText(text, "SidecarShadowBindingArtifactAuditResult"));
}

export function stringifySidecarShadowBindingArtifact(data: unknown): string {
  return `${JSON.stringify(validateSidecarShadowBindingArtifact(data), null, 2)}\n`;
}

export function buildSidecarShadowBindingArtifact(
  policyData: unknown,
  shadowBindingResultData: unknown,
  shadowBindingAuditData: unknown,
  shadowLedgerBindingResultData: unknown,
  shadowLedgerBindingAuditData: unknown,
  artifactCreatedAtData: unknown
): SidecarShadowBindingArtifact {
  const policy = validateSidecarShadowBindingArtifactPolicy(policyData);
  const shadowBindingResult = validateProofOwnedShadowBindingResult(shadowBindingResultData);
  const shadowBindingAudit = validateProofOwnedShadowBindingAuditResult(shadowBindingAuditData);
  const shadowLedgerBindingResult = validateShadowLedgerBindingResult(shadowLedgerBindingResultData);
  const shadowLedgerBindingAudit = validateShadowLedgerBindingAuditResult(shadowLedgerBindingAuditData);
  return validateSidecarShadowBindingArtifact({
    contract: SIDECAR_SHADOW_BINDING_ARTIFACT_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION,
    resultId: `${shadowLedgerBindingResult.resultId}_sidecar_shadow_artifact`,
    policyId: policy.policyId,
    artifactName: SIDECAR_SHADOW_BINDING_ARTIFACT_NAME,
    artifactCreatedAt: requireIsoTimestamp(artifactCreatedAtData, "SidecarShadowBindingArtifact.artifactCreatedAt"),
    shadowBindingResult,
    shadowBindingAudit,
    shadowLedgerBindingResult,
    shadowLedgerBindingAudit,
    summary: deriveSummary(shadowBindingResult, shadowLedgerBindingResult),
    safety: buildSafety(),
    ...boundaryFlags()
  });
}

function failedAudit(policyData: unknown, artifactData: unknown, notes: string[]): SidecarShadowBindingArtifactAuditResult {
  const policyId = typeof policyData === "object" && policyData !== null ? safeId((policyData as Record<string, unknown>).policyId, "policy_invalid") : "policy_invalid";
  const resultId = typeof artifactData === "object" && artifactData !== null ? safeId((artifactData as Record<string, unknown>).resultId, "result_invalid") : "result_invalid";
  return validateSidecarShadowBindingArtifactAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION,
    status: "failed",
    artifactName: SIDECAR_SHADOW_BINDING_ARTIFACT_NAME,
    policyId,
    resultId,
    shadowBindingResultId: "shadow_binding_result_invalid",
    shadowLedgerBindingResultId: "shadow_ledger_binding_result_invalid",
    summaryMismatchIds: [],
    embeddedMismatchIds: [],
    invalidBoundaryFlagIds: [],
    rawContentCarrierIds: scanRawContentCarriers(artifactData) || scanRawContentCarriers(policyData) ? ["sidecar_shadow_binding_artifact_metadata"] : [],
    unsafeMetadataIds: [],
    notes: uniqueInOrder(notes.map(sanitizeNote)),
    ...boundaryFlags()
  });
}

export function auditSidecarShadowBindingArtifact(policyData: unknown, artifactData: unknown): SidecarShadowBindingArtifactAuditResult {
  let policy: SidecarShadowBindingArtifactPolicy;
  let artifactShape: Record<string, unknown>;
  try {
    policy = validateSidecarShadowBindingArtifactPolicy(policyData);
    artifactShape = requireObj(artifactData, "SidecarShadowBindingArtifact");
  } catch (error) {
    return failedAudit(policyData, artifactData, [sanitizeNote(error)]);
  }

  const notes: string[] = [];
  let shadowBindingResult: ProofOwnedShadowBindingResult | undefined;
  let shadowBindingAudit: ProofOwnedShadowBindingAuditResult | undefined;
  let shadowLedgerBindingResult: ShadowLedgerBindingResult | undefined;
  let shadowLedgerBindingAudit: ShadowLedgerBindingAuditResult | undefined;

  try {
    shadowBindingResult = validateProofOwnedShadowBindingResult(artifactShape.shadowBindingResult);
  } catch (error) {
    notes.push(sanitizeNote(error));
  }
  try {
    shadowBindingAudit = validateProofOwnedShadowBindingAuditResult(artifactShape.shadowBindingAudit);
  } catch (error) {
    notes.push(sanitizeNote(error));
  }
  try {
    shadowLedgerBindingResult = validateShadowLedgerBindingResult(artifactShape.shadowLedgerBindingResult);
  } catch (error) {
    notes.push(sanitizeNote(error));
  }
  try {
    shadowLedgerBindingAudit = validateShadowLedgerBindingAuditResult(artifactShape.shadowLedgerBindingAudit);
  } catch (error) {
    notes.push(sanitizeNote(error));
  }

  const embeddedMismatchIds: string[] = [];
  if (artifactShape.artifactName !== SIDECAR_SHADOW_BINDING_ARTIFACT_NAME) embeddedMismatchIds.push("artifact_name_mismatch");
  if (shadowBindingResult && shadowBindingAudit && shadowBindingAudit.resultId !== shadowBindingResult.resultId) embeddedMismatchIds.push("shadow_binding_audit_result_mismatch");
  if (shadowBindingResult && shadowLedgerBindingResult && shadowLedgerBindingResult.shadowBindingResultId !== shadowBindingResult.resultId) {
    embeddedMismatchIds.push("shadow_ledger_binding_source_mismatch");
  }
  if (shadowLedgerBindingResult && shadowLedgerBindingAudit && shadowLedgerBindingAudit.resultId !== shadowLedgerBindingResult.resultId) {
    embeddedMismatchIds.push("shadow_ledger_binding_audit_result_mismatch");
  }

  const expectedSummary =
    shadowBindingResult && shadowLedgerBindingResult ? deriveSummary(shadowBindingResult, shadowLedgerBindingResult) : undefined;
  const summaryMismatchIds = expectedSummary
    ? (() => {
        try {
          return collectSummaryMismatchIds(artifactShape.summary, expectedSummary);
        } catch (error) {
          notes.push(sanitizeNote(error));
          return ["summary_shape_invalid"];
        }
      })()
    : [];

  const invalidBoundaryFlagIds = uniqueInOrder([
    ...(boundaryFlagsValid(artifactShape) ? [] : ["artifact_boundary_flags"]),
    ...(boundaryFlagsValid(artifactShape.summary) ? [] : ["summary_boundary_flags"]),
    ...(boundaryFlagsValid(artifactShape.safety) ? [] : ["safety_boundary_flags"])
  ]);
  const rawContentCarrierIds = scanRawContentCarriers(artifactData) || scanRawContentCarriers(policyData) ? ["sidecar_shadow_binding_artifact_metadata"] : [];
  try {
    validateSidecarShadowBindingArtifact(artifactData);
  } catch (error) {
    notes.push(sanitizeNote(error));
  }
  const unsafeMetadataIds = uniqueInOrder([...summaryMismatchIds, ...embeddedMismatchIds, ...invalidBoundaryFlagIds]);
  const failed =
    summaryMismatchIds.length > 0 ||
    embeddedMismatchIds.length > 0 ||
    invalidBoundaryFlagIds.length > 0 ||
    rawContentCarrierIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    notes.length > 0;

  return validateSidecarShadowBindingArtifactAuditResult({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_SIDECAR_SHADOW_BINDING_ARTIFACT_VERSION,
    status: failed ? "failed" : "passed",
    artifactName: SIDECAR_SHADOW_BINDING_ARTIFACT_NAME,
    policyId: policy.policyId,
    resultId: safeId(artifactShape.resultId, "result_invalid"),
    shadowBindingResultId: shadowBindingResult ? shadowBindingResult.resultId : "shadow_binding_result_invalid",
    shadowLedgerBindingResultId: shadowLedgerBindingResult ? shadowLedgerBindingResult.resultId : "shadow_ledger_binding_result_invalid",
    summaryMismatchIds: uniqueInOrder(summaryMismatchIds),
    embeddedMismatchIds: uniqueInOrder(embeddedMismatchIds),
    invalidBoundaryFlagIds,
    rawContentCarrierIds,
    unsafeMetadataIds,
    notes: notes.length > 0 ? uniqueInOrder(notes) : ["compact_sidecar_shadow_binding_artifact_metadata_only"],
    ...boundaryFlags()
  });
}
