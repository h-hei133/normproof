import {
  validateGuardedCommandEntryOutput
} from "../guarded-project-development-command-entry-contracts/index.js";
import {
  ALLOWED_HOST_SIGNAL_KEYS,
  AUDIT_KEYS,
  COMPACT_IDENTIFIER,
  DENIED_PROOF_SIGNALS,
  ENVELOPE_KEYS,
  INPUT_KEYS,
  ISO_TIMESTAMP_WITH_TZ,
  POLICY_KEYS,
  PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
  PROOF_BOUNDARY_KEYS,
  RAW_CONTENT_CARRIER_KEYS,
  RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME,
  SUMMARY_KEYS
} from "./constants.js";
import type {
  RuntimeAdmissionAllowedHostSignals,
  RuntimeAdmissionAuditStatus,
  RuntimeAdmissionDeniedProofSignal,
  RuntimeAdmissionEnvelope,
  RuntimeAdmissionEnvelopeAudit,
  RuntimeAdmissionEnvelopeInput,
  RuntimeAdmissionEnvelopePolicy,
  RuntimeAdmissionEnvelopeProofBoundary,
  RuntimeAdmissionEnvelopeSummary,
  RuntimeAdmissionHostAction,
  RuntimeAdmissionRuntimeBoundary,
  RuntimeAdmissionStatus
} from "./types.js";

export function proofBoundaryFlags(): RuntimeAdmissionEnvelopeProofBoundary {
  return {
    proofEvidence: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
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

export function runtimeBoundaryFlags(): RuntimeAdmissionRuntimeBoundary {
  return {
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function requireObj(data: unknown, name: string): Record<string, unknown> {
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error(`${name} must be object`);
  return data as Record<string, unknown>;
}

function rejectUnknown(obj: Record<string, unknown>, keys: Set<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!keys.has(key)) throw new Error(`${name} has unknown key ${key}`);
  }
}

function requireStr(data: unknown, name: string): string {
  if (typeof data !== "string" || data.length === 0) throw new Error(`${name} must be string`);
  return data;
}

function requireCompactId(data: unknown, name: string): string {
  const value = requireStr(data, name);
  if (!COMPACT_IDENTIFIER.test(value)) throw new Error(`${name} must be compact identifier`);
  return value;
}

function requireIsoTimestamp(data: unknown, name: string): string {
  const value = requireStr(data, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(value) || Number.isNaN(Date.parse(value))) throw new Error(`${name} must be ISO timestamp`);
  return value;
}

function requireVersion(data: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION {
  if (data !== PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION) throw new Error(`${name} must be 0.94`);
  return PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION;
}

function requireContract(data: unknown, name: string): typeof RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME {
  if (data !== RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME) throw new Error(`${name} must match contract`);
  return RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME;
}

function requireTrue(data: unknown, name: string): true {
  if (data !== true) throw new Error(`${name} must be true`);
  return true;
}

function requireFalse(data: unknown, name: string): false {
  if (data !== false) throw new Error(`${name} must be false`);
  return false;
}

function requireBoolean(data: unknown, name: string): boolean {
  if (typeof data !== "boolean") throw new Error(`${name} must be boolean`);
  return data;
}

function requireNonNegativeInteger(data: unknown, name: string): number {
  if (!Number.isInteger(data) || (data as number) < 0) throw new Error(`${name} must be non-negative integer`);
  return data as number;
}

function requireStringArray(data: unknown, name: string): string[] {
  if (!Array.isArray(data)) throw new Error(`${name} must be array`);
  return data.map((entry, index) => requireCompactId(entry, `${name}[${index}]`));
}

function requireNotes(data: unknown, name: string): string[] {
  if (!Array.isArray(data)) throw new Error(`${name} must be array`);
  return data.map((entry, index) => {
    const value = requireStr(entry, `${name}[${index}]`);
    if (value.length > 200) throw new Error(`${name}[${index}] too long`);
    return value;
  });
}

function requireAdmissionStatus(data: unknown, name: string): RuntimeAdmissionStatus {
  if (data === "continue" || data === "repair" || data === "blocked" || data === "failed") return data;
  throw new Error(`${name} must be supported admission status`);
}

function requireAuditStatus(data: unknown, name: string): RuntimeAdmissionAuditStatus {
  if (data === "passed" || data === "failed") return data;
  throw new Error(`${name} must be supported audit status`);
}

function requireNextAction(data: unknown, name: string): RuntimeAdmissionAllowedHostSignals["nextAction"] {
  if (data === "continue" || data === "repair" || data === "stop") return data;
  throw new Error(`${name} must be supported next action`);
}

function requireSourceGuardedStatus(data: unknown, name: string): RuntimeAdmissionEnvelope["sourceGuardedStatus"] {
  if (data === "guarded_continue" || data === "guarded_repair" || data === "guarded_blocked" || data === "guarded_failed") return data;
  throw new Error(`${name} must be supported guarded status`);
}

function requireHostAction(data: unknown, name: string): RuntimeAdmissionHostAction {
  if (data === "continue_allowed" || data === "repair_required" || data === "stop_required" || data === "failure_review_required") return data;
  throw new Error(`${name} must be supported host action`);
}

function requireHostActions(data: unknown, name: string): RuntimeAdmissionHostAction[] {
  if (!Array.isArray(data)) throw new Error(`${name} must be array`);
  return data.map((entry, index) => requireHostAction(entry, `${name}[${index}]`));
}

function expectedHostActions(status: RuntimeAdmissionStatus): RuntimeAdmissionHostAction[] {
  if (status === "continue") return ["continue_allowed"];
  if (status === "repair") return ["repair_required"];
  if (status === "blocked") return ["stop_required"];
  return ["failure_review_required"];
}

function requireHostActionsForStatus(actions: RuntimeAdmissionHostAction[], status: RuntimeAdmissionStatus, name: string): void {
  if (JSON.stringify(actions) !== JSON.stringify(expectedHostActions(status))) throw new Error(`${name} must match admissionStatus`);
}

function requireDeniedSignal(data: unknown, name: string): RuntimeAdmissionDeniedProofSignal {
  if ((DENIED_PROOF_SIGNALS as readonly unknown[]).includes(data)) return data as RuntimeAdmissionDeniedProofSignal;
  throw new Error(`${name} must be supported denied proof signal`);
}

function requireDeniedSignals(data: unknown, name: string): RuntimeAdmissionDeniedProofSignal[] {
  if (!Array.isArray(data)) throw new Error(`${name} must be array`);
  const values = data.map((entry, index) => requireDeniedSignal(entry, `${name}[${index}]`));
  if (JSON.stringify(values) !== JSON.stringify(DENIED_PROOF_SIGNALS)) throw new Error(`${name} must match required denied proof signals`);
  return values;
}

function requireStageIds(data: unknown, name: string): Record<string, string> {
  const obj = requireObj(data, name);
  return Object.fromEntries(Object.entries(obj).map(([key, value]) => [requireCompactId(key, `${name} key`), requireCompactId(value, `${name}.${key}`)]));
}

function requireProofBoundary(data: unknown, name: string): RuntimeAdmissionEnvelopeProofBoundary {
  const obj = requireObj(data, name);
  rejectUnknown(obj, PROOF_BOUNDARY_KEYS, name);
  return {
    proofEvidence: requireFalse(obj.proofEvidence, `${name}.proofEvidence`),
    canBindToProof: requireFalse(obj.canBindToProof, `${name}.canBindToProof`),
    canWriteLedger: requireFalse(obj.canWriteLedger, `${name}.canWriteLedger`),
    canCloseObligations: requireFalse(obj.canCloseObligations, `${name}.canCloseObligations`),
    finalProofBinding: requireFalse(obj.finalProofBinding, `${name}.finalProofBinding`),
    finalizationAllowed: requireFalse(obj.finalizationAllowed, `${name}.finalizationAllowed`),
    canExecuteCommand: requireFalse(obj.canExecuteCommand, `${name}.canExecuteCommand`),
    canValidateCommandOutput: requireFalse(obj.canValidateCommandOutput, `${name}.canValidateCommandOutput`),
    canValidateDiff: requireFalse(obj.canValidateDiff, `${name}.canValidateDiff`),
    canInvokeContinuousIntegration: requireFalse(obj.canInvokeContinuousIntegration, `${name}.canInvokeContinuousIntegration`),
    rawContentIncluded: requireFalse(obj.rawContentIncluded, `${name}.rawContentIncluded`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `${name}.rawContentAllowed`),
    selectedReadHashIsProof: requireFalse(obj.selectedReadHashIsProof, `${name}.selectedReadHashIsProof`),
    shadowBindingIsProofEvidence: requireFalse(obj.shadowBindingIsProofEvidence, `${name}.shadowBindingIsProofEvidence`)
  };
}

function requireRuntimeBoundary(data: Record<string, unknown>, name: string): RuntimeAdmissionRuntimeBoundary {
  return {
    currentBehaviorUnchanged: requireTrue(data.currentBehaviorUnchanged, `${name}.currentBehaviorUnchanged`),
    proofSurfaceBehaviorUnchanged: requireTrue(data.proofSurfaceBehaviorUnchanged, `${name}.proofSurfaceBehaviorUnchanged`),
    noRuntimeProofBehavior: requireTrue(data.noRuntimeProofBehavior, `${name}.noRuntimeProofBehavior`)
  };
}

export function scanRawContentCarriers(value: unknown, path = ""): string[] {
  if (Array.isArray(value)) return value.flatMap((entry, index) => scanRawContentCarriers(entry, `${path}[${index}]`));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, entry]) => {
    const keyPath = path ? `${path}.${key}` : key;
    const own = RAW_CONTENT_CARRIER_KEYS.has(key) ? [keyPath] : [];
    return [...own, ...scanRawContentCarriers(entry, keyPath)];
  });
}

export function compactLabel(value: string): string {
  const normalized = value.replace(/[^A-Za-z0-9._:-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 120);
  return normalized.length > 0 ? normalized.replace(/[A-Z]/g, (match) => `_${match.toLowerCase()}`).replace(/^_+/, "") : "raw_content";
}

export function safeId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
}

export function unique(values: string[]): string[] {
  return [...new Set(values)];
}

export function boundaryFlagsValidRaw(data: unknown): boolean {
  try {
    const obj = requireObj(data, "raw");
    requireProofBoundary(obj.proofBoundary, "raw.proofBoundary");
    requireRuntimeBoundary(obj, "raw");
    return true;
  } catch {
    return false;
  }
}

export function validateRuntimeAdmissionEnvelopePolicy(data: unknown): RuntimeAdmissionEnvelopePolicy {
  const obj = requireObj(data, "RuntimeAdmissionEnvelopePolicy");
  rejectUnknown(obj, POLICY_KEYS, "RuntimeAdmissionEnvelopePolicy");
  return {
    contract: requireContract(obj.contract, "RuntimeAdmissionEnvelopePolicy.contract"),
    version: requireVersion(obj.version, "RuntimeAdmissionEnvelopePolicy.version"),
    policyId: requireCompactId(obj.policyId, "RuntimeAdmissionEnvelopePolicy.policyId"),
    deterministicJson: requireTrue(obj.deterministicJson, "RuntimeAdmissionEnvelopePolicy.deterministicJson"),
    requiresGuardedCommandEntryOutput: requireTrue(obj.requiresGuardedCommandEntryOutput, "RuntimeAdmissionEnvelopePolicy.requiresGuardedCommandEntryOutput"),
    agentWorkPacketReady: requireTrue(obj.agentWorkPacketReady, "RuntimeAdmissionEnvelopePolicy.agentWorkPacketReady"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "RuntimeAdmissionEnvelopePolicy.proofBoundary"),
    ...requireRuntimeBoundary(obj, "RuntimeAdmissionEnvelopePolicy")
  };
}

export function validateRuntimeAdmissionEnvelopeInput(data: unknown): RuntimeAdmissionEnvelopeInput {
  const obj = requireObj(data, "RuntimeAdmissionEnvelopeInput");
  rejectUnknown(obj, INPUT_KEYS, "RuntimeAdmissionEnvelopeInput");
  return {
    contract: requireContract(obj.contract, "RuntimeAdmissionEnvelopeInput.contract"),
    version: requireVersion(obj.version, "RuntimeAdmissionEnvelopeInput.version"),
    envelopeId: requireCompactId(obj.envelopeId, "RuntimeAdmissionEnvelopeInput.envelopeId"),
    createdAt: requireIsoTimestamp(obj.createdAt, "RuntimeAdmissionEnvelopeInput.createdAt"),
    guardedCommandEntryOutput: validateGuardedCommandEntryOutput(obj.guardedCommandEntryOutput)
  };
}

function validateAllowedHostSignals(data: unknown): RuntimeAdmissionAllowedHostSignals {
  const obj = requireObj(data, "RuntimeAdmissionAllowedHostSignals");
  rejectUnknown(obj, ALLOWED_HOST_SIGNAL_KEYS, "RuntimeAdmissionAllowedHostSignals");
  return {
    admissionStatus: requireAdmissionStatus(obj.admissionStatus, "RuntimeAdmissionAllowedHostSignals.admissionStatus"),
    nextAction: requireNextAction(obj.nextAction, "RuntimeAdmissionAllowedHostSignals.nextAction"),
    repairIds: requireStringArray(obj.repairIds, "RuntimeAdmissionAllowedHostSignals.repairIds"),
    blockedIds: requireStringArray(obj.blockedIds, "RuntimeAdmissionAllowedHostSignals.blockedIds"),
    stageIds: requireStageIds(obj.stageIds, "RuntimeAdmissionAllowedHostSignals.stageIds"),
    shadowArtifactAvailable: requireBoolean(obj.shadowArtifactAvailable, "RuntimeAdmissionAllowedHostSignals.shadowArtifactAvailable")
  };
}

export function validateRuntimeAdmissionEnvelopeSummary(data: unknown): RuntimeAdmissionEnvelopeSummary {
  const obj = requireObj(data, "RuntimeAdmissionEnvelopeSummary");
  rejectUnknown(obj, SUMMARY_KEYS, "RuntimeAdmissionEnvelopeSummary");
  return {
    summaryId: requireCompactId(obj.summaryId, "RuntimeAdmissionEnvelopeSummary.summaryId"),
    envelopeId: requireCompactId(obj.envelopeId, "RuntimeAdmissionEnvelopeSummary.envelopeId"),
    commandRunId: requireCompactId(obj.commandRunId, "RuntimeAdmissionEnvelopeSummary.commandRunId"),
    admissionStatus: requireAdmissionStatus(obj.admissionStatus, "RuntimeAdmissionEnvelopeSummary.admissionStatus"),
    nextAction: requireNextAction(obj.nextAction, "RuntimeAdmissionEnvelopeSummary.nextAction"),
    requiredHostActions: requireHostActions(obj.requiredHostActions, "RuntimeAdmissionEnvelopeSummary.requiredHostActions"),
    deniedProofSignals: requireDeniedSignals(obj.deniedProofSignals, "RuntimeAdmissionEnvelopeSummary.deniedProofSignals"),
    repairIdCount: requireNonNegativeInteger(obj.repairIdCount, "RuntimeAdmissionEnvelopeSummary.repairIdCount"),
    blockedIdCount: requireNonNegativeInteger(obj.blockedIdCount, "RuntimeAdmissionEnvelopeSummary.blockedIdCount"),
    stageIdCount: requireNonNegativeInteger(obj.stageIdCount, "RuntimeAdmissionEnvelopeSummary.stageIdCount"),
    shadowArtifactAvailable: requireBoolean(obj.shadowArtifactAvailable, "RuntimeAdmissionEnvelopeSummary.shadowArtifactAvailable"),
    proofEvidence: requireFalse(obj.proofEvidence, "RuntimeAdmissionEnvelopeSummary.proofEvidence")
  };
}

export function validateRuntimeAdmissionEnvelope(data: unknown): RuntimeAdmissionEnvelope {
  const obj = requireObj(data, "RuntimeAdmissionEnvelope");
  rejectUnknown(obj, ENVELOPE_KEYS, "RuntimeAdmissionEnvelope");
  const allowedHostSignals = validateAllowedHostSignals(obj.allowedHostSignals);
  const requiredHostActions = requireHostActions(obj.requiredHostActions, "RuntimeAdmissionEnvelope.requiredHostActions");
  const deniedProofSignals = requireDeniedSignals(obj.deniedProofSignals, "RuntimeAdmissionEnvelope.deniedProofSignals");
  const repairIds = requireStringArray(obj.repairIds, "RuntimeAdmissionEnvelope.repairIds");
  const blockedIds = requireStringArray(obj.blockedIds, "RuntimeAdmissionEnvelope.blockedIds");
  const stageIds = requireStageIds(obj.stageIds, "RuntimeAdmissionEnvelope.stageIds");
  const summary = validateRuntimeAdmissionEnvelopeSummary(obj.summary);
  const admissionStatus = requireAdmissionStatus(obj.admissionStatus, "RuntimeAdmissionEnvelope.admissionStatus");
  const sourceGuardedStatus = requireSourceGuardedStatus(obj.sourceGuardedStatus, "RuntimeAdmissionEnvelope.sourceGuardedStatus");
  const nextAction = requireNextAction(obj.nextAction, "RuntimeAdmissionEnvelope.nextAction");
  const shadowArtifactAvailable = requireBoolean(obj.shadowArtifactAvailable, "RuntimeAdmissionEnvelope.shadowArtifactAvailable");
  const expectedAdmissionStatus = sourceGuardedStatus === "guarded_continue" ? "continue" : sourceGuardedStatus === "guarded_repair" ? "repair" : sourceGuardedStatus === "guarded_blocked" ? "blocked" : "failed";
  if (admissionStatus !== expectedAdmissionStatus) throw new Error("RuntimeAdmissionEnvelope.admissionStatus must match sourceGuardedStatus");
  requireHostActionsForStatus(requiredHostActions, admissionStatus, "RuntimeAdmissionEnvelope.requiredHostActions");
  if (allowedHostSignals.admissionStatus !== admissionStatus) throw new Error("RuntimeAdmissionEnvelope.allowedHostSignals.admissionStatus mismatch");
  if (allowedHostSignals.nextAction !== nextAction) throw new Error("RuntimeAdmissionEnvelope.allowedHostSignals.nextAction mismatch");
  if (JSON.stringify(allowedHostSignals.repairIds) !== JSON.stringify(repairIds)) throw new Error("RuntimeAdmissionEnvelope.allowedHostSignals.repairIds mismatch");
  if (JSON.stringify(allowedHostSignals.blockedIds) !== JSON.stringify(blockedIds)) throw new Error("RuntimeAdmissionEnvelope.allowedHostSignals.blockedIds mismatch");
  if (JSON.stringify(allowedHostSignals.stageIds) !== JSON.stringify(stageIds)) throw new Error("RuntimeAdmissionEnvelope.allowedHostSignals.stageIds mismatch");
  if (allowedHostSignals.shadowArtifactAvailable !== shadowArtifactAvailable) throw new Error("RuntimeAdmissionEnvelope.allowedHostSignals.shadowArtifactAvailable mismatch");
  if (summary.admissionStatus !== admissionStatus) throw new Error("RuntimeAdmissionEnvelope.summary.admissionStatus mismatch");
  requireHostActionsForStatus(summary.requiredHostActions, admissionStatus, "RuntimeAdmissionEnvelope.summary.requiredHostActions");
  if (summary.repairIdCount !== repairIds.length) throw new Error("RuntimeAdmissionEnvelope.summary.repairIdCount mismatch");
  if (summary.blockedIdCount !== blockedIds.length) throw new Error("RuntimeAdmissionEnvelope.summary.blockedIdCount mismatch");
  if (summary.stageIdCount !== Object.keys(stageIds).length) throw new Error("RuntimeAdmissionEnvelope.summary.stageIdCount mismatch");
  return {
    contract: requireContract(obj.contract, "RuntimeAdmissionEnvelope.contract"),
    version: requireVersion(obj.version, "RuntimeAdmissionEnvelope.version"),
    envelopeId: requireCompactId(obj.envelopeId, "RuntimeAdmissionEnvelope.envelopeId"),
    commandRunId: requireCompactId(obj.commandRunId, "RuntimeAdmissionEnvelope.commandRunId"),
    sourceGuardedStatus,
    admissionStatus,
    nextAction,
    allowedHostSignals,
    requiredHostActions,
    deniedProofSignals,
    repairIds,
    blockedIds,
    stageIds,
    shadowArtifactAvailable,
    proofBoundary: requireProofBoundary(obj.proofBoundary, "RuntimeAdmissionEnvelope.proofBoundary"),
    createdAt: requireIsoTimestamp(obj.createdAt, "RuntimeAdmissionEnvelope.createdAt"),
    ...requireRuntimeBoundary(obj, "RuntimeAdmissionEnvelope"),
    summary
  };
}

export function validateRuntimeAdmissionEnvelopeAudit(data: unknown): RuntimeAdmissionEnvelopeAudit {
  const obj = requireObj(data, "RuntimeAdmissionEnvelopeAudit");
  rejectUnknown(obj, AUDIT_KEYS, "RuntimeAdmissionEnvelopeAudit");
  const admissionStatus = obj.admissionStatus === "unknown" ? "unknown" : requireAdmissionStatus(obj.admissionStatus, "RuntimeAdmissionEnvelopeAudit.admissionStatus");
  return {
    auditVersion: requireVersion(obj.auditVersion, "RuntimeAdmissionEnvelopeAudit.auditVersion"),
    status: requireAuditStatus(obj.status, "RuntimeAdmissionEnvelopeAudit.status"),
    envelopeId: requireCompactId(obj.envelopeId, "RuntimeAdmissionEnvelopeAudit.envelopeId"),
    commandRunId: requireCompactId(obj.commandRunId, "RuntimeAdmissionEnvelopeAudit.commandRunId"),
    policyId: requireCompactId(obj.policyId, "RuntimeAdmissionEnvelopeAudit.policyId"),
    admissionStatus,
    invalidBoundaryFlagIds: requireStringArray(obj.invalidBoundaryFlagIds, "RuntimeAdmissionEnvelopeAudit.invalidBoundaryFlagIds"),
    auditFailureIds: requireStringArray(obj.auditFailureIds, "RuntimeAdmissionEnvelopeAudit.auditFailureIds"),
    rawContentCarrierIds: requireStringArray(obj.rawContentCarrierIds, "RuntimeAdmissionEnvelopeAudit.rawContentCarrierIds"),
    notes: requireNotes(obj.notes, "RuntimeAdmissionEnvelopeAudit.notes"),
    proofBoundary: requireProofBoundary(obj.proofBoundary, "RuntimeAdmissionEnvelopeAudit.proofBoundary"),
    ...requireRuntimeBoundary(obj, "RuntimeAdmissionEnvelopeAudit")
  };
}
