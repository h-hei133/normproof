import type { EvidenceAuthority, EvidenceMap, EvidencePointer, RunInputs, Verdict } from "../../../base/types.js";
import { validateProofOwnedEvidenceAdmissionSet } from "../proof-owned-evidence-admission-set-contracts/index.js";
import {
  AUGMENTATION_KEYS,
  AUDIT_KEYS,
  COMPACT_IDENTIFIER,
  CONTROLLED_PROJECTED_EVIDENCE_INPUT_STATUSES,
  CONTROLLED_PROOF_REEVALUATION_ALLOWED_AUTHORITIES,
  CONTROLLED_PROOF_REEVALUATION_AUDIT_STATUSES,
  CONTROLLED_PROOF_REEVALUATION_HASH_STRATEGIES,
  CONTROLLED_PROOF_REEVALUATION_STATUSES,
  DELTA_KEYS,
  EVIDENCE_POINTER_KEYS,
  INPUT_KEYS,
  ISO_TIMESTAMP_WITH_TZ,
  POLICY_KEYS,
  PROJECTED_EVIDENCE_INPUT_KEYS,
  PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION,
  PROOF_BOUNDARY_KEYS,
  RAW_CONTENT_CARRIER_KEYS,
  RESULT_KEYS,
  RUN_INPUTS_KEYS
} from "./constants.js";
import type {
  ControlledProjectedEvidenceInput,
  ControlledProofReevaluationAudit,
  ControlledProofReevaluationAuditStatus,
  ControlledProofReevaluationDelta,
  ControlledProofReevaluationHashStrategy,
  ControlledProofReevaluationInput,
  ControlledProofReevaluationPolicy,
  ControlledProofReevaluationProofBoundary,
  ControlledProofReevaluationResult,
  ControlledProofReevaluationStatus,
  ControlledProjectedEvidenceInputStatus,
  ControlledRunInputsAugmentation
} from "./types.js";

const ALL_AUTHORITIES: EvidenceAuthority[] = ["A0", "A1", "A2", "A3", "A4"];

export function controlledProofReevaluationBoundaryFlags(): ControlledProofReevaluationProofBoundary {
  return {
    admissionSetIsProof: false,
    canPatchLedger: false,
    canWriteLedger: false,
    canWriteVerdict: false,
    canCloseObligationsByAdapter: false,
    canMutateBaselineRunInputs: false,
    canExecuteAgent: false,
    canExecuteCommand: false,
    canValidateCommandOutput: false,
    canValidateDiff: false,
    canInvokeContinuousIntegration: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false
  };
}

function requireObj(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, allowed: Set<string>, label: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${label}.${key} is not allowed`);
  }
}

function requireStr(value: unknown, label: string): string {
  if (typeof value !== "string") throw new Error(`${label} must be a string`);
  return value;
}

function requireCompactId(value: unknown, label: string): string {
  const text = requireStr(value, label);
  if (!COMPACT_IDENTIFIER.test(text)) throw new Error(`${label} must be a compact identifier`);
  return text;
}

function requireSafePath(value: unknown, label: string): string {
  const text = requireStr(value, label);
  if (text.length === 0 || text.startsWith("/") || text.includes("..") || text.includes("\\")) {
    throw new Error(`${label} must be a safe relative path`);
  }
  return text;
}

function requireIsoTimestamp(value: unknown, label: string): string {
  const text = requireStr(value, label);
  if (!ISO_TIMESTAMP_WITH_TZ.test(text)) throw new Error(`${label} must be an ISO timestamp with timezone`);
  return text;
}

function requireTrue(value: unknown, label: string): true {
  if (value !== true) throw new Error(`${label} must be true`);
  return true;
}

function requireFalse(value: unknown, label: string): false {
  if (value !== false) throw new Error(`${label} must be false`);
  return false;
}

function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${label} must be boolean`);
  return value;
}

function requireNonNegativeInteger(value: unknown, label: string): number {
  if (!Number.isInteger(value) || (value as number) < 0) throw new Error(`${label} must be a non-negative integer`);
  return value as number;
}

function requireEnum<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) throw new Error(`${label} must be one of ${allowed.join(", ")}`);
  return value as T;
}

function requireStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value.map((item, index) => requireCompactId(item, `${label}[${index}]`));
}

function unique(values: string[], label: string): void {
  if (new Set(values).size !== values.length) throw new Error(`${label} must contain unique ids`);
}

function requireContract(value: unknown, label: string) {
  const text = requireStr(value, label);
  if (text !== PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME}`);
  }
  return PROJECT_DEVELOPMENT_CONTROLLED_PROOF_REEVALUATION_CONTRACT_NAME;
}

function requireVersion(value: unknown, label: string) {
  const text = requireStr(value, label);
  if (text !== PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION) {
    throw new Error(`${label} must be ${PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_PROOF_REEVALUATION_VERSION;
}

function requireProofBoundary(value: unknown, label: string): ControlledProofReevaluationProofBoundary {
  const obj = requireObj(value, label);
  rejectUnknown(obj, PROOF_BOUNDARY_KEYS, label);
  return {
    admissionSetIsProof: requireFalse(obj.admissionSetIsProof, `${label}.admissionSetIsProof`),
    canPatchLedger: requireFalse(obj.canPatchLedger, `${label}.canPatchLedger`),
    canWriteLedger: requireFalse(obj.canWriteLedger, `${label}.canWriteLedger`),
    canWriteVerdict: requireFalse(obj.canWriteVerdict, `${label}.canWriteVerdict`),
    canCloseObligationsByAdapter: requireFalse(obj.canCloseObligationsByAdapter, `${label}.canCloseObligationsByAdapter`),
    canMutateBaselineRunInputs: requireFalse(obj.canMutateBaselineRunInputs, `${label}.canMutateBaselineRunInputs`),
    canExecuteAgent: requireFalse(obj.canExecuteAgent, `${label}.canExecuteAgent`),
    canExecuteCommand: requireFalse(obj.canExecuteCommand, `${label}.canExecuteCommand`),
    canValidateCommandOutput: requireFalse(obj.canValidateCommandOutput, `${label}.canValidateCommandOutput`),
    canValidateDiff: requireFalse(obj.canValidateDiff, `${label}.canValidateDiff`),
    canInvokeContinuousIntegration: requireFalse(obj.canInvokeContinuousIntegration, `${label}.canInvokeContinuousIntegration`),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, `${label}.rawContentIncluded`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `${label}.rawContentAllowed`),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, `${label}.selectedReadHashIsProof`),
    shadowBindingIsProofEvidence: requireFalse(obj.shadowBindingIsProofEvidence, `${label}.shadowBindingIsProofEvidence`)
  };
}

function requireEvidencePointer(value: unknown, label: string): EvidencePointer {
  const obj = requireObj(value, label);
  rejectUnknown(obj, EVIDENCE_POINTER_KEYS, label);
  const pointer: EvidencePointer = {
    id: requireCompactId(obj.id, `${label}.id`),
    path: requireSafePath(obj.path, `${label}.path`),
    present: requireBoolean(obj.present, `${label}.present`),
    byteSize: requireNonNegativeInteger(obj.byteSize, `${label}.byteSize`),
    contentLoaded: requireBoolean(obj.contentLoaded, `${label}.contentLoaded`)
  };
  if (obj.hash !== undefined) pointer.hash = requireStr(obj.hash, `${label}.hash`);
  if (obj.modifiedTime !== undefined) pointer.modifiedTime = requireNonNegativeInteger(obj.modifiedTime, `${label}.modifiedTime`);
  if (obj.error !== undefined) pointer.error = requireStr(obj.error, `${label}.error`);
  return pointer;
}

function requireEvidenceMap(value: unknown, label: string): EvidenceMap {
  const obj = requireObj(value, label);
  const map: EvidenceMap = {};
  for (const [key, pointerData] of Object.entries(obj)) {
    const pointer = requireEvidencePointer(pointerData, `${label}.${key}`);
    if (pointer.id !== key) throw new Error(`${label}.${key}.id must match evidence map key`);
    map[key] = pointer;
  }
  return map;
}

function requireRunInputs(value: unknown, label: string): RunInputs {
  const obj = requireObj(value, label);
  rejectUnknown(obj, RUN_INPUTS_KEYS, label);
  return {
    runId: requireCompactId(obj.runId, `${label}.runId`),
    taskText: requireStr(obj.taskText, `${label}.taskText`),
    ...(obj.taskAllowsMutation !== undefined ? { taskAllowsMutation: requireBoolean(obj.taskAllowsMutation, `${label}.taskAllowsMutation`) } : {}),
    ...(obj.evidences !== undefined ? { evidences: requireEvidenceMap(obj.evidences, `${label}.evidences`) } : {})
  };
}

function requireVerdict(value: unknown, label: string): Verdict {
  const obj = requireObj(value, label);
  if (!Array.isArray(obj.obligations)) throw new Error(`${label}.obligations must be an array`);
  if (!Array.isArray(obj.evidence)) throw new Error(`${label}.evidence must be an array`);
  return {
    runId: requireCompactId(obj.runId, `${label}.runId`),
    status: requireEnum<Verdict["status"]>(obj.status, ["proven", "not_proven", "failed"], `${label}.status`),
    obligations: obj.obligations.map((item, index) => {
      const ob = requireObj(item, `${label}.obligations[${index}]`);
      return {
        id: requireCompactId(ob.id, `${label}.obligations[${index}].id`),
        title: requireStr(ob.title, `${label}.obligations[${index}].title`),
        blocking: requireBoolean(ob.blocking, `${label}.obligations[${index}].blocking`),
        status: requireEnum<Verdict["obligations"][number]["status"]>(ob.status, ["satisfied", "missing", "failed"], `${label}.obligations[${index}].status`),
        evidenceIds: requireStringArray(ob.evidenceIds, `${label}.obligations[${index}].evidenceIds`),
        reason: requireStr(ob.reason, `${label}.obligations[${index}].reason`)
      };
    }),
    evidence: obj.evidence.map((item, index) => {
      const evidence = requireObj(item, `${label}.evidence[${index}]`);
      return {
        id: requireCompactId(evidence.id, `${label}.evidence[${index}].id`),
        kind: requireStr(evidence.kind, `${label}.evidence[${index}].kind`),
        path: requireSafePath(evidence.path, `${label}.evidence[${index}].path`),
        authority: requireEnum<EvidenceAuthority>(evidence.authority, ALL_AUTHORITIES, `${label}.evidence[${index}].authority`),
        summary: requireStr(evidence.summary, `${label}.evidence[${index}].summary`)
      };
    }),
    summary: requireStr(obj.summary, `${label}.summary`)
  };
}

function requirePreview(value: unknown, label: string, status: ControlledProofReevaluationStatus): Verdict | null {
  if (value === null) {
    if (status === "blocked" || status === "failed") return null;
    throw new Error(`${label} must be present for ${status}`);
  }
  return requireVerdict(value, label);
}

function scanRawContentCarriers(value: unknown, path = "$"): string[] {
  if (typeof value !== "object" || value === null) return [];
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => scanRawContentCarriers(item, `${path}[${index}]`));
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([key, nested]) => {
    const nextPath = `${path}.${key}`;
    return RAW_CONTENT_CARRIER_KEYS.has(key)
      ? [nextPath, ...scanRawContentCarriers(nested, nextPath)]
      : scanRawContentCarriers(nested, nextPath);
  });
}

export function findControlledProofReevaluationRawContentCarrierIds(value: unknown): string[] {
  return scanRawContentCarriers(value);
}

export function validateControlledProofReevaluationPolicy(data: unknown): ControlledProofReevaluationPolicy {
  const obj = requireObj(data, "ControlledProofReevaluationPolicy");
  rejectUnknown(obj, POLICY_KEYS, "ControlledProofReevaluationPolicy");
  if (scanRawContentCarriers(obj).length > 0) throw new Error("ControlledProofReevaluationPolicy must not carry raw content");
  const allowedAuthorities = Array.isArray(obj.allowedAuthorities)
    ? obj.allowedAuthorities.map((item, index) => requireEnum(item, CONTROLLED_PROOF_REEVALUATION_ALLOWED_AUTHORITIES, `ControlledProofReevaluationPolicy.allowedAuthorities[${index}]`))
    : undefined;
  if (!allowedAuthorities) throw new Error("ControlledProofReevaluationPolicy.allowedAuthorities must be an array");
  unique(allowedAuthorities, "ControlledProofReevaluationPolicy.allowedAuthorities");
  return {
    contract: requireContract(obj.contract, "ControlledProofReevaluationPolicy.contract"),
    version: requireVersion(obj.version, "ControlledProofReevaluationPolicy.version"),
    policyId: requireCompactId(obj.policyId, "ControlledProofReevaluationPolicy.policyId"),
    requiresAdmittedAdmissionSet: requireTrue(obj.requiresAdmittedAdmissionSet, "ControlledProofReevaluationPolicy.requiresAdmittedAdmissionSet"),
    requiresMetadataOnlyProjection: requireTrue(obj.requiresMetadataOnlyProjection, "ControlledProofReevaluationPolicy.requiresMetadataOnlyProjection"),
    allowedAuthorities,
    requiresHashMetadata: requireTrue(obj.requiresHashMetadata, "ControlledProofReevaluationPolicy.requiresHashMetadata"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "ControlledProofReevaluationPolicy.proofBoundary")
  };
}

export function validateControlledProofReevaluationInput(data: unknown): ControlledProofReevaluationInput {
  const obj = requireObj(data, "ControlledProofReevaluationInput");
  rejectUnknown(obj, INPUT_KEYS, "ControlledProofReevaluationInput");
  if (scanRawContentCarriers(obj).length > 0) throw new Error("ControlledProofReevaluationInput must not carry raw content");
  return {
    contract: requireContract(obj.contract, "ControlledProofReevaluationInput.contract"),
    version: requireVersion(obj.version, "ControlledProofReevaluationInput.version"),
    inputId: requireCompactId(obj.inputId, "ControlledProofReevaluationInput.inputId"),
    policy: validateControlledProofReevaluationPolicy(obj.policy),
    admissionSet: validateProofOwnedEvidenceAdmissionSet(obj.admissionSet),
    baselineRunInputs: requireRunInputs(obj.baselineRunInputs, "ControlledProofReevaluationInput.baselineRunInputs"),
    resultId: requireCompactId(obj.resultId, "ControlledProofReevaluationInput.resultId"),
    augmentationId: requireCompactId(obj.augmentationId, "ControlledProofReevaluationInput.augmentationId"),
    createdAt: requireIsoTimestamp(obj.createdAt, "ControlledProofReevaluationInput.createdAt")
  };
}

export function validateControlledProjectedEvidenceInput(data: unknown): ControlledProjectedEvidenceInput {
  const obj = requireObj(data, "ControlledProjectedEvidenceInput");
  rejectUnknown(obj, PROJECTED_EVIDENCE_INPUT_KEYS, "ControlledProjectedEvidenceInput");
  const projectionStatus = requireEnum<ControlledProjectedEvidenceInputStatus>(obj.projectionStatus, CONTROLLED_PROJECTED_EVIDENCE_INPUT_STATUSES, "ControlledProjectedEvidenceInput.projectionStatus");
  const authority = requireEnum<EvidenceAuthority>(obj.authority, ALL_AUTHORITIES, "ControlledProjectedEvidenceInput.authority");
  const hashStrategy = requireEnum<ControlledProofReevaluationHashStrategy>(obj.hashStrategy, CONTROLLED_PROOF_REEVALUATION_HASH_STRATEGIES, "ControlledProjectedEvidenceInput.hashStrategy");
  const hashValue = requireStr(obj.hashValue, "ControlledProjectedEvidenceInput.hashValue");
  if (projectionStatus === "projected") {
    requireEnum(authority, CONTROLLED_PROOF_REEVALUATION_ALLOWED_AUTHORITIES, "ControlledProjectedEvidenceInput.authority");
    if (hashStrategy === "none") throw new Error("ControlledProjectedEvidenceInput.hashStrategy must not be none when projected");
    if (hashValue.length === 0) throw new Error("ControlledProjectedEvidenceInput.hashValue must be present when projected");
  }
  return {
    projectedEvidenceInputId: requireCompactId(obj.projectedEvidenceInputId, "ControlledProjectedEvidenceInput.projectedEvidenceInputId"),
    sourceAdmittedEvidencePointerId: requireCompactId(obj.sourceAdmittedEvidencePointerId, "ControlledProjectedEvidenceInput.sourceAdmittedEvidencePointerId"),
    targetEvidenceId: requireCompactId(obj.targetEvidenceId, "ControlledProjectedEvidenceInput.targetEvidenceId"),
    normalizedPath: requireSafePath(obj.normalizedPath, "ControlledProjectedEvidenceInput.normalizedPath"),
    authority,
    hashStrategy,
    hashValue,
    byteSize: requireNonNegativeInteger(obj.byteSize, "ControlledProjectedEvidenceInput.byteSize"),
    projectionStatus
  };
}

export function validateControlledRunInputsAugmentation(data: unknown): ControlledRunInputsAugmentation {
  const obj = requireObj(data, "ControlledRunInputsAugmentation");
  rejectUnknown(obj, AUGMENTATION_KEYS, "ControlledRunInputsAugmentation");
  if (scanRawContentCarriers(obj).length > 0) throw new Error("ControlledRunInputsAugmentation must not carry raw content");
  const admittedEvidencePointerIds = requireStringArray(obj.admittedEvidencePointerIds, "ControlledRunInputsAugmentation.admittedEvidencePointerIds");
  const projectedEvidenceInputs = Array.isArray(obj.projectedEvidenceInputs)
    ? obj.projectedEvidenceInputs.map(validateControlledProjectedEvidenceInput)
    : undefined;
  if (!projectedEvidenceInputs) throw new Error("ControlledRunInputsAugmentation.projectedEvidenceInputs must be an array");
  unique(admittedEvidencePointerIds, "ControlledRunInputsAugmentation.admittedEvidencePointerIds");
  unique(projectedEvidenceInputs.map((item) => item.projectedEvidenceInputId), "ControlledRunInputsAugmentation.projectedEvidenceInputs");
  return {
    contract: requireContract(obj.contract, "ControlledRunInputsAugmentation.contract"),
    version: requireVersion(obj.version, "ControlledRunInputsAugmentation.version"),
    augmentationId: requireCompactId(obj.augmentationId, "ControlledRunInputsAugmentation.augmentationId"),
    admissionSetId: requireCompactId(obj.admissionSetId, "ControlledRunInputsAugmentation.admissionSetId"),
    baselineRunId: requireCompactId(obj.baselineRunId, "ControlledRunInputsAugmentation.baselineRunId"),
    admittedEvidencePointerIds,
    projectedEvidenceInputs,
    mutatesBaselineRunInputs: requireFalse(obj.mutatesBaselineRunInputs, "ControlledRunInputsAugmentation.mutatesBaselineRunInputs"),
    writesArtifacts: requireFalse(obj.writesArtifacts, "ControlledRunInputsAugmentation.writesArtifacts"),
    closesObligations: requireFalse(obj.closesObligations, "ControlledRunInputsAugmentation.closesObligations"),
    createdAt: requireIsoTimestamp(obj.createdAt, "ControlledRunInputsAugmentation.createdAt")
  };
}

export function validateControlledProofReevaluationDelta(data: unknown): ControlledProofReevaluationDelta {
  const obj = requireObj(data, "ControlledProofReevaluationDelta");
  rejectUnknown(obj, DELTA_KEYS, "ControlledProofReevaluationDelta");
  return {
    verdictChanged: requireBoolean(obj.verdictChanged, "ControlledProofReevaluationDelta.verdictChanged"),
    newlySatisfiedObligationIds: requireStringArray(obj.newlySatisfiedObligationIds, "ControlledProofReevaluationDelta.newlySatisfiedObligationIds"),
    stillUnsatisfiedObligationIds: requireStringArray(obj.stillUnsatisfiedObligationIds, "ControlledProofReevaluationDelta.stillUnsatisfiedObligationIds"),
    newlyBoundEvidenceIds: requireStringArray(obj.newlyBoundEvidenceIds, "ControlledProofReevaluationDelta.newlyBoundEvidenceIds"),
    rejectedProjectedEvidenceInputIds: requireStringArray(obj.rejectedProjectedEvidenceInputIds, "ControlledProofReevaluationDelta.rejectedProjectedEvidenceInputIds"),
    notes: Array.isArray(obj.notes) ? obj.notes.map((item, index) => requireStr(item, `ControlledProofReevaluationDelta.notes[${index}]`)) : (() => { throw new Error("ControlledProofReevaluationDelta.notes must be an array"); })()
  };
}

export function validateControlledProofReevaluationResult(data: unknown): ControlledProofReevaluationResult {
  const obj = requireObj(data, "ControlledProofReevaluationResult");
  rejectUnknown(obj, RESULT_KEYS, "ControlledProofReevaluationResult");
  if (scanRawContentCarriers(obj).length > 0) throw new Error("ControlledProofReevaluationResult must not carry raw content");
  const status = requireEnum<ControlledProofReevaluationStatus>(obj.status, CONTROLLED_PROOF_REEVALUATION_STATUSES, "ControlledProofReevaluationResult.status");
  const baselineVerdictPreview = requirePreview(obj.baselineVerdictPreview, "ControlledProofReevaluationResult.baselineVerdictPreview", status);
  const integratedVerdictPreview = requirePreview(obj.integratedVerdictPreview, "ControlledProofReevaluationResult.integratedVerdictPreview", status);
  if ((status === "integrated" || status === "no_change") && (obj.baselineLedgerPreview === null || obj.integratedLedgerPreview === null)) {
    throw new Error("ControlledProofReevaluationResult ledger previews must be present when re-evaluated");
  }
  return {
    contract: requireContract(obj.contract, "ControlledProofReevaluationResult.contract"),
    version: requireVersion(obj.version, "ControlledProofReevaluationResult.version"),
    resultId: requireCompactId(obj.resultId, "ControlledProofReevaluationResult.resultId"),
    admissionSetId: requireCompactId(obj.admissionSetId, "ControlledProofReevaluationResult.admissionSetId"),
    baselineRunId: requireCompactId(obj.baselineRunId, "ControlledProofReevaluationResult.baselineRunId"),
    status,
    augmentation: validateControlledRunInputsAugmentation(obj.augmentation),
    baselineVerdictPreview,
    integratedVerdictPreview,
    baselineLedgerPreview: obj.baselineLedgerPreview ?? null,
    integratedLedgerPreview: obj.integratedLedgerPreview ?? null,
    delta: validateControlledProofReevaluationDelta(obj.delta),
    createdAt: requireIsoTimestamp(obj.createdAt, "ControlledProofReevaluationResult.createdAt"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "ControlledProofReevaluationResult.proofBoundary"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ControlledProofReevaluationResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ControlledProofReevaluationResult.proofSurfaceBehaviorUnchanged"),
    noArtifactWrite: requireTrue(obj.noArtifactWrite, "ControlledProofReevaluationResult.noArtifactWrite")
  };
}

export function validateControlledProofReevaluationAudit(data: unknown): ControlledProofReevaluationAudit {
  const obj = requireObj(data, "ControlledProofReevaluationAudit");
  rejectUnknown(obj, AUDIT_KEYS, "ControlledProofReevaluationAudit");
  return {
    auditVersion: requireVersion(obj.auditVersion, "ControlledProofReevaluationAudit.auditVersion"),
    status: requireEnum<ControlledProofReevaluationAuditStatus>(obj.status, CONTROLLED_PROOF_REEVALUATION_AUDIT_STATUSES, "ControlledProofReevaluationAudit.status"),
    resultId: requireCompactId(obj.resultId, "ControlledProofReevaluationAudit.resultId"),
    admissionSetId: requireCompactId(obj.admissionSetId, "ControlledProofReevaluationAudit.admissionSetId"),
    baselineRunId: requireCompactId(obj.baselineRunId, "ControlledProofReevaluationAudit.baselineRunId"),
    policyId: requireCompactId(obj.policyId, "ControlledProofReevaluationAudit.policyId"),
    augmentationId: requireCompactId(obj.augmentationId, "ControlledProofReevaluationAudit.augmentationId"),
    projectedEvidenceInputIds: requireStringArray(obj.projectedEvidenceInputIds, "ControlledProofReevaluationAudit.projectedEvidenceInputIds"),
    rejectedProjectedEvidenceInputIds: requireStringArray(obj.rejectedProjectedEvidenceInputIds, "ControlledProofReevaluationAudit.rejectedProjectedEvidenceInputIds"),
    invalidBoundaryFlagIds: Array.isArray(obj.invalidBoundaryFlagIds) ? obj.invalidBoundaryFlagIds.map((item, index) => requireStr(item, `ControlledProofReevaluationAudit.invalidBoundaryFlagIds[${index}]`)) : (() => { throw new Error("ControlledProofReevaluationAudit.invalidBoundaryFlagIds must be an array"); })(),
    rawContentCarrierIds: Array.isArray(obj.rawContentCarrierIds) ? obj.rawContentCarrierIds.map((item, index) => requireStr(item, `ControlledProofReevaluationAudit.rawContentCarrierIds[${index}]`)) : (() => { throw new Error("ControlledProofReevaluationAudit.rawContentCarrierIds must be an array"); })(),
    notes: Array.isArray(obj.notes) ? obj.notes.map((item, index) => requireStr(item, `ControlledProofReevaluationAudit.notes[${index}]`)) : (() => { throw new Error("ControlledProofReevaluationAudit.notes must be an array"); })(),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "ControlledProofReevaluationAudit.proofBoundary"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "ControlledProofReevaluationAudit.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, "ControlledProofReevaluationAudit.proofSurfaceBehaviorUnchanged"),
    noArtifactWrite: requireTrue(obj.noArtifactWrite, "ControlledProofReevaluationAudit.noArtifactWrite")
  };
}
