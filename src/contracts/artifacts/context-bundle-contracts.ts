import { SIDECAR_ARTIFACT_PATHS, type ContextCostTelemetry, type SidecarArtifactPaths } from "../sidecar/sidecar-contracts.js";
import type { EvidenceAuthority, VerdictStatus } from "../base/types.js";

export const CONTEXT_BUNDLE_CONTRACT_NAME = "normproof.context-bundle";
export const CONTEXT_BUNDLE_CONTRACT_VERSION = "0.26.0";

export type ContextBundleMode = "blocking-only" | "full-cards";

export type ContextBundleContract = {
  name: typeof CONTEXT_BUNDLE_CONTRACT_NAME;
  version: typeof CONTEXT_BUNDLE_CONTRACT_VERSION;
};

export type ContextBundleObligationCard = {
  obligationId: string;
  status: string;
  severity: "blocking" | "diagnostic";
  closureId?: string;
  requiredEvidence: string[];
  reason?: string;
};

export type ContextBundleProofGapCard = {
  obligationId?: string;
  claimId?: string;
  kind: string;
  severityClass: "terminal-blocking" | "diagnostic";
  terminalBlocking: boolean;
  requiredEvidence?: string;
  nextEvidenceText: string;
};

export type ContextBundleClaimCard = {
  claimId: string;
  claimType: string;
  domain: string;
  supportStatus: string;
  requiredEvidence: string[];
  missingEvidence: string[];
  linkedObligationIds: string[];
  terminalBlocking: boolean;
};

export type ContextBundleEvidenceCard = {
  evidenceId: string;
  path: string;
  present: boolean;
  declaredContentBytes: number;
  pointerMetadataBytes: number;
  authority?: EvidenceAuthority;
  hash?: string;
  error?: string;
  summary?: string;
  closesOrSupportsIds: string[];
};

export type ContextBundleNextActionRequest = {
  kind: "none" | "provide-evidence" | "rerun-verification";
  message: string;
  requestedEvidence: string[];
  requestedClaimIds: string[];
};

export type ContextBundleOmittedContextNote = {
  group:
    | "full-ledger"
    | "full-report"
    | "full-trace"
    | "full-diff"
    | "full-verification-output"
    | "full-norm-profile"
    | "full-host-final-answer";
  reason: string;
  sourceArtifactPath?: string;
};

export type ContextBundleCostTelemetrySummary = Pick<
  ContextCostTelemetry,
  | "taskTextBytes"
  | "evidencePointerCount"
  | "evidencePointerMetadataBytes"
  | "declaredEvidenceContentBytes"
  | "fullContextEstimatedBytes"
  | "minimalContextEstimatedBytes"
  | "omittedEstimatedBytes"
  | "proofGapCount"
>;

export type ContextBundleOutput = {
  contract: ContextBundleContract;
  runId: string;
  taskSummary: string;
  terminalVerdictStatus: VerdictStatus;
  normProfileId?: string;
  mode?: string;
  bundleMode: ContextBundleMode;
  terminalBlockingGapCount: number;
  diagnosticGapCount: number;
  openObligationCards: ContextBundleObligationCard[];
  failedObligationCards: ContextBundleObligationCard[];
  claimCards: ContextBundleClaimCard[];
  proofGapCards: ContextBundleProofGapCard[];
  evidenceCards: ContextBundleEvidenceCard[];
  nextActionRequest: ContextBundleNextActionRequest;
  omittedContextNotes: ContextBundleOmittedContextNote[];
  costTelemetrySummary: ContextBundleCostTelemetrySummary;
  sourceArtifactPaths: SidecarArtifactPaths;
};

export const CONTEXT_BUNDLE_CONTRACT: ContextBundleContract = {
  name: CONTEXT_BUNDLE_CONTRACT_NAME,
  version: CONTEXT_BUNDLE_CONTRACT_VERSION
};

export const CONTEXT_BUNDLE_TEXT_LIMITS = {
  taskSummary: 220,
  compactField: 180,
  nextActionMessage: 220
} as const;

const RAW_CONTENT_CARRIER_FIELDS: Record<string, boolean> = {
  content: true,
  text: true,
  output: true,
  command: true,
  finalAnswer: true,
  raw: true,
  body: true,
  value: true,
  datasetContent: true,
  diffContent: true,
  contextBundleBody: true
};

function assertNoRawContentCarrierFields(value: unknown, path: string): void {
  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertNoRawContentCarrierFields(entry, `${path}[${index}]`));
    return;
  }
  if (!value || typeof value !== "object") return;

  for (const [key, entry] of Object.entries(value)) {
    const entryPath = `${path}.${key}`;
    if (RAW_CONTENT_CARRIER_FIELDS[key]) {
      throw new Error(`${entryPath} is a forbidden raw content carrier field`);
    }
    assertNoRawContentCarrierFields(entry, entryPath);
  }
}

function requireAllowedKeys(value: Record<string, unknown>, path: string, allowedKeys: readonly string[]): void {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      throw new Error(`${path} contains unknown field: ${key}`);
    }
  }
}

function compactSanitizedText(value: string, maxLength: number): string {
  let compact = value
    .replace(/"[^"]*"/g, "[omitted]")
    .replace(/'[^']*'/g, "[omitted]")
    .replace(/\b(final answer|host final answer)\b\s*:?[^\n\r]*/gi, "[omitted final answer]")
    .replace(/\b(verification output|command output|stdout|stderr)\b\s*:?[^\n\r]*/gi, "[omitted verification output]")
    .replace(/diff --git\b[^\n\r]*/gi, "[omitted diff]")
    .replace(/\b(?:npm|pnpm|yarn|node|git|python|pytest|vitest|tsc)\s+[^\n\r;|&]+/gi, "[omitted command]")
    .replace(/\s+/g, " ")
    .trim();
  if (compact.length === 0) {
    compact = "[omitted]";
  }
  if (compact.length <= maxLength) return compact;
  return `${compact.slice(0, maxLength - 3)}...`;
}

export function sanitizeContextBundleText(
  value: string | undefined,
  fallback: string,
  maxLength: number = CONTEXT_BUNDLE_TEXT_LIMITS.compactField
): string {
  return compactSanitizedText(value ?? fallback, maxLength);
}

function requireObject(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${path} must be an object`);
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== "string") {
    throw new Error(`${path} must be a string`);
  }
  return value;
}

function requireCompactString(
  value: unknown,
  path: string,
  maxLength: number = CONTEXT_BUNDLE_TEXT_LIMITS.compactField
): string {
  return sanitizeContextBundleText(requireString(value, path), `${path} is omitted.`, maxLength);
}

function optionalString(value: unknown, path: string): string | undefined {
  if (value === undefined) return undefined;
  return requireString(value, path);
}

function requireBoolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${path} must be a boolean`);
  }
  return value;
}

function requireInteger(value: unknown, path: string): number {
  if (!Number.isInteger(value) || (value as number) < 0) {
    throw new Error(`${path} must be a non-negative integer`);
  }
  return value as number;
}

function requireStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    throw new Error(`${path} must be a string array`);
  }
  return value;
}

function validateContract(value: unknown): ContextBundleContract {
  const contract = requireObject(value, "contract");
  requireAllowedKeys(contract, "contract", ["name", "version"]);
  if (contract.name !== CONTEXT_BUNDLE_CONTRACT_NAME) {
    throw new Error(`contract.name must be ${CONTEXT_BUNDLE_CONTRACT_NAME}`);
  }
  if (contract.version !== CONTEXT_BUNDLE_CONTRACT_VERSION) {
    throw new Error(`contract.version must be ${CONTEXT_BUNDLE_CONTRACT_VERSION}`);
  }
  return CONTEXT_BUNDLE_CONTRACT;
}

function validateBundleMode(value: unknown): ContextBundleMode {
  const mode = requireString(value, "bundleMode");
  if (mode !== "blocking-only" && mode !== "full-cards") {
    throw new Error("bundleMode must be blocking-only or full-cards");
  }
  return mode;
}

function validateObligationCards(value: unknown, path: string): ContextBundleObligationCard[] {
  if (!Array.isArray(value)) throw new Error(`${path} must be an array`);
  return value.map((raw, index) => {
    const card = requireObject(raw, `${path}[${index}]`);
    requireAllowedKeys(card, `${path}[${index}]`, [
      "obligationId",
      "status",
      "severity",
      "closureId",
      "requiredEvidence",
      "reason"
    ]);
    const severity = requireString(card.severity, `${path}[${index}].severity`);
    if (severity !== "blocking" && severity !== "diagnostic") {
      throw new Error(`${path}[${index}].severity must be blocking or diagnostic`);
    }
    return {
      obligationId: requireString(card.obligationId, `${path}[${index}].obligationId`),
      status: requireString(card.status, `${path}[${index}].status`),
      severity,
      ...(card.closureId !== undefined ? { closureId: requireString(card.closureId, `${path}[${index}].closureId`) } : {}),
      requiredEvidence: requireStringArray(card.requiredEvidence, `${path}[${index}].requiredEvidence`),
      ...(card.reason !== undefined ? { reason: requireCompactString(card.reason, `${path}[${index}].reason`) } : {})
    };
  });
}

function validateProofGapCards(value: unknown): ContextBundleProofGapCard[] {
  if (!Array.isArray(value)) throw new Error("proofGapCards must be an array");
  return value.map((raw, index) => {
    const card = requireObject(raw, `proofGapCards[${index}]`);
    requireAllowedKeys(card, `proofGapCards[${index}]`, [
      "obligationId",
      "claimId",
      "kind",
      "severityClass",
      "terminalBlocking",
      "requiredEvidence",
      "nextEvidenceText"
    ]);
    const severityClass = requireString(card.severityClass, `proofGapCards[${index}].severityClass`);
    if (severityClass !== "terminal-blocking" && severityClass !== "diagnostic") {
      throw new Error(`proofGapCards[${index}].severityClass must be terminal-blocking or diagnostic`);
    }
    return {
      ...(card.obligationId !== undefined
        ? { obligationId: requireString(card.obligationId, `proofGapCards[${index}].obligationId`) }
        : {}),
      ...(card.claimId !== undefined
        ? { claimId: requireString(card.claimId, `proofGapCards[${index}].claimId`) }
        : {}),
      kind: requireString(card.kind, `proofGapCards[${index}].kind`),
      severityClass,
      terminalBlocking: requireBoolean(card.terminalBlocking, `proofGapCards[${index}].terminalBlocking`),
      ...(card.requiredEvidence !== undefined
        ? { requiredEvidence: requireString(card.requiredEvidence, `proofGapCards[${index}].requiredEvidence`) }
        : {}),
      nextEvidenceText: requireCompactString(card.nextEvidenceText, `proofGapCards[${index}].nextEvidenceText`)
    };
  });
}

function validateClaimCards(value: unknown): ContextBundleClaimCard[] {
  if (!Array.isArray(value)) throw new Error("claimCards must be an array");
  return value.map((raw, index) => {
    const card = requireObject(raw, `claimCards[${index}]`);
    requireAllowedKeys(card, `claimCards[${index}]`, [
      "claimId",
      "claimType",
      "domain",
      "supportStatus",
      "requiredEvidence",
      "missingEvidence",
      "linkedObligationIds",
      "terminalBlocking"
    ]);
    return {
      claimId: requireString(card.claimId, `claimCards[${index}].claimId`),
      claimType: requireString(card.claimType, `claimCards[${index}].claimType`),
      domain: requireString(card.domain, `claimCards[${index}].domain`),
      supportStatus: requireString(card.supportStatus, `claimCards[${index}].supportStatus`),
      requiredEvidence: requireStringArray(card.requiredEvidence, `claimCards[${index}].requiredEvidence`),
      missingEvidence: requireStringArray(card.missingEvidence, `claimCards[${index}].missingEvidence`),
      linkedObligationIds: requireStringArray(card.linkedObligationIds, `claimCards[${index}].linkedObligationIds`),
      terminalBlocking: requireBoolean(card.terminalBlocking, `claimCards[${index}].terminalBlocking`)
    };
  });
}

function validateEvidenceCards(value: unknown): ContextBundleEvidenceCard[] {
  if (!Array.isArray(value)) throw new Error("evidenceCards must be an array");
  return value.map((raw, index) => {
    const card = requireObject(raw, `evidenceCards[${index}]`);
    requireAllowedKeys(card, `evidenceCards[${index}]`, [
      "evidenceId",
      "path",
      "present",
      "declaredContentBytes",
      "pointerMetadataBytes",
      "authority",
      "hash",
      "error",
      "summary",
      "closesOrSupportsIds"
    ]);
    return {
      evidenceId: requireString(card.evidenceId, `evidenceCards[${index}].evidenceId`),
      path: requireString(card.path, `evidenceCards[${index}].path`),
      present: requireBoolean(card.present, `evidenceCards[${index}].present`),
      declaredContentBytes: requireInteger(card.declaredContentBytes, `evidenceCards[${index}].declaredContentBytes`),
      pointerMetadataBytes: requireInteger(card.pointerMetadataBytes, `evidenceCards[${index}].pointerMetadataBytes`),
      ...(card.authority !== undefined
        ? { authority: requireString(card.authority, `evidenceCards[${index}].authority`) as EvidenceAuthority }
        : {}),
      ...(card.hash !== undefined ? { hash: requireString(card.hash, `evidenceCards[${index}].hash`) } : {}),
      ...(card.error !== undefined ? { error: requireCompactString(card.error, `evidenceCards[${index}].error`) } : {}),
      ...(card.summary !== undefined ? { summary: requireCompactString(card.summary, `evidenceCards[${index}].summary`) } : {}),
      closesOrSupportsIds: requireStringArray(card.closesOrSupportsIds, `evidenceCards[${index}].closesOrSupportsIds`)
    };
  });
}

function validateNextActionRequest(value: unknown): ContextBundleNextActionRequest {
  const request = requireObject(value, "nextActionRequest");
  requireAllowedKeys(request, "nextActionRequest", ["kind", "message", "requestedEvidence", "requestedClaimIds"]);
  const kind = requireString(request.kind, "nextActionRequest.kind");
  if (kind !== "none" && kind !== "provide-evidence" && kind !== "rerun-verification") {
    throw new Error("nextActionRequest.kind must be none, provide-evidence, or rerun-verification");
  }
  return {
    kind,
    message: requireCompactString(
      request.message,
      "nextActionRequest.message",
      CONTEXT_BUNDLE_TEXT_LIMITS.nextActionMessage
    ),
    requestedEvidence: requireStringArray(request.requestedEvidence, "nextActionRequest.requestedEvidence"),
    requestedClaimIds: request.requestedClaimIds === undefined
      ? []
      : requireStringArray(request.requestedClaimIds, "nextActionRequest.requestedClaimIds")
  };
}

function validateOmittedContextNotes(value: unknown): ContextBundleOmittedContextNote[] {
  const groups = new Set<ContextBundleOmittedContextNote["group"]>([
    "full-ledger",
    "full-report",
    "full-trace",
    "full-diff",
    "full-verification-output",
    "full-norm-profile",
    "full-host-final-answer"
  ]);
  if (!Array.isArray(value)) throw new Error("omittedContextNotes must be an array");
  return value.map((raw, index) => {
    const note = requireObject(raw, `omittedContextNotes[${index}]`);
    requireAllowedKeys(note, `omittedContextNotes[${index}]`, ["group", "reason", "sourceArtifactPath"]);
    const group = requireString(note.group, `omittedContextNotes[${index}].group`);
    if (!groups.has(group as ContextBundleOmittedContextNote["group"])) {
      throw new Error(`omittedContextNotes[${index}].group is not supported`);
    }
    return {
      group: group as ContextBundleOmittedContextNote["group"],
      reason: requireCompactString(note.reason, `omittedContextNotes[${index}].reason`),
      ...(note.sourceArtifactPath !== undefined
        ? { sourceArtifactPath: requireString(note.sourceArtifactPath, `omittedContextNotes[${index}].sourceArtifactPath`) }
        : {})
    };
  });
}

function validateCostTelemetrySummary(value: unknown): ContextBundleCostTelemetrySummary {
  const telemetry = requireObject(value, "costTelemetrySummary");
  requireAllowedKeys(telemetry, "costTelemetrySummary", [
    "taskTextBytes",
    "evidencePointerCount",
    "evidencePointerMetadataBytes",
    "declaredEvidenceContentBytes",
    "fullContextEstimatedBytes",
    "minimalContextEstimatedBytes",
    "omittedEstimatedBytes",
    "proofGapCount"
  ]);
  return {
    taskTextBytes: requireInteger(telemetry.taskTextBytes, "costTelemetrySummary.taskTextBytes"),
    evidencePointerCount: requireInteger(telemetry.evidencePointerCount, "costTelemetrySummary.evidencePointerCount"),
    evidencePointerMetadataBytes: requireInteger(
      telemetry.evidencePointerMetadataBytes,
      "costTelemetrySummary.evidencePointerMetadataBytes"
    ),
    declaredEvidenceContentBytes: requireInteger(
      telemetry.declaredEvidenceContentBytes,
      "costTelemetrySummary.declaredEvidenceContentBytes"
    ),
    fullContextEstimatedBytes: requireInteger(telemetry.fullContextEstimatedBytes, "costTelemetrySummary.fullContextEstimatedBytes"),
    minimalContextEstimatedBytes: requireInteger(
      telemetry.minimalContextEstimatedBytes,
      "costTelemetrySummary.minimalContextEstimatedBytes"
    ),
    omittedEstimatedBytes: requireInteger(telemetry.omittedEstimatedBytes, "costTelemetrySummary.omittedEstimatedBytes"),
    proofGapCount: requireInteger(telemetry.proofGapCount, "costTelemetrySummary.proofGapCount")
  };
}

function validateSourceArtifactPaths(value: unknown): SidecarArtifactPaths {
  const paths = requireObject(value, "sourceArtifactPaths");
  requireAllowedKeys(paths, "sourceArtifactPaths", Object.keys(SIDECAR_ARTIFACT_PATHS));
  for (const [key, stablePath] of Object.entries(SIDECAR_ARTIFACT_PATHS)) {
    if (paths[key] !== stablePath) {
      throw new Error(`sourceArtifactPaths.${key} must be ${stablePath}`);
    }
  }
  return SIDECAR_ARTIFACT_PATHS;
}

function validateVerdictStatus(value: unknown): VerdictStatus {
  const status = requireString(value, "terminalVerdictStatus");
  if (status !== "proven" && status !== "partial" && status !== "not_proven" && status !== "failed") {
    throw new Error("terminalVerdictStatus is not supported");
  }
  return status;
}

export function validateContextBundleOutput(value: unknown): ContextBundleOutput {
  assertNoRawContentCarrierFields(value, "contextBundle");
  const bundle = requireObject(value, "contextBundle");
  requireAllowedKeys(bundle, "contextBundle", [
    "contract",
    "runId",
    "taskSummary",
    "terminalVerdictStatus",
    "normProfileId",
    "mode",
    "bundleMode",
    "terminalBlockingGapCount",
    "diagnosticGapCount",
    "openObligationCards",
    "failedObligationCards",
    "claimCards",
    "proofGapCards",
    "evidenceCards",
    "nextActionRequest",
    "omittedContextNotes",
    "costTelemetrySummary",
    "sourceArtifactPaths"
  ]);
  return {
    contract: validateContract(bundle.contract),
    runId: requireString(bundle.runId, "runId"),
    taskSummary: requireCompactString(bundle.taskSummary, "taskSummary", CONTEXT_BUNDLE_TEXT_LIMITS.taskSummary),
    terminalVerdictStatus: validateVerdictStatus(bundle.terminalVerdictStatus),
    ...(bundle.normProfileId !== undefined ? { normProfileId: optionalString(bundle.normProfileId, "normProfileId") } : {}),
    ...(bundle.mode !== undefined ? { mode: optionalString(bundle.mode, "mode") } : {}),
    bundleMode: validateBundleMode(bundle.bundleMode),
    terminalBlockingGapCount: requireInteger(bundle.terminalBlockingGapCount, "terminalBlockingGapCount"),
    diagnosticGapCount: requireInteger(bundle.diagnosticGapCount, "diagnosticGapCount"),
    openObligationCards: validateObligationCards(bundle.openObligationCards, "openObligationCards"),
    failedObligationCards: validateObligationCards(bundle.failedObligationCards, "failedObligationCards"),
    claimCards: bundle.claimCards === undefined ? [] : validateClaimCards(bundle.claimCards),
    proofGapCards: validateProofGapCards(bundle.proofGapCards),
    evidenceCards: validateEvidenceCards(bundle.evidenceCards),
    nextActionRequest: validateNextActionRequest(bundle.nextActionRequest),
    omittedContextNotes: validateOmittedContextNotes(bundle.omittedContextNotes),
    costTelemetrySummary: validateCostTelemetrySummary(bundle.costTelemetrySummary),
    sourceArtifactPaths: validateSourceArtifactPaths(bundle.sourceArtifactPaths)
  };
}
