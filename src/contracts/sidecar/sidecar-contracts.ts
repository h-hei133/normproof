import {
  validateEnforcementArtifact,
  validateLedgerArtifact,
  validateOpenObligationsSummaryArtifact,
  type ArtifactContractMetadata
} from "../artifacts/artifact-contracts.js";
import type {
  ContractEnforcement,
  ContractLedger,
  ContractOpenObligations,
  ContractTaskManifest,
  EnforcementMode
} from "../base/contract-dto.js";
import type { EvidenceMap, EvidencePointer, Verdict } from "../base/types.js";

export const SIDECAR_CONTRACT_NAME = "normproof.sidecar.check-run";
export const SIDECAR_CONTRACT_VERSION = "0.22.0";

export const SIDECAR_ARTIFACT_PATHS = {
  verdict: "verdict.json",
  ledger: "ledger.json",
  enforcement: "enforcement.json",
  openObligationsSummary: "open-obligations-summary.json",
  report: "report.md",
  runTrace: "evidence/run-trace.jsonl",
  contextBundle: "context-bundle.json",
  normReviewResult: "norm-review-result.json",
  feedbackToNormProposal: "feedback-to-norm-proposal.json"
} as const;

export type SidecarArtifactPaths = typeof SIDECAR_ARTIFACT_PATHS;

export type SidecarCompatibility = {
  hostNeutral: true;
  piShadowInternalsRequired: false;
  rawEvidenceContentRequired: false;
};

export type SidecarContract = {
  name: typeof SIDECAR_CONTRACT_NAME;
  version: typeof SIDECAR_CONTRACT_VERSION;
  compatibility: SidecarCompatibility;
};

export type SidecarError = {
  code: string;
  message: string;
};

export type ContextCostTelemetry = {
  taskTextBytes: number;
  evidencePointerCount: number;
  evidencePointerMetadataBytes: number;
  declaredEvidenceContentBytes: number;
  presentEvidenceCount: number;
  missingEvidenceCount: number;
  openObligationCount: number;
  failedObligationCount: number;
  proofGapCount: number;
  reportArtifactBytes: number;
  ledgerArtifactBytes: number;
  contextBundleArtifactBytes: number;
  fullContextEstimatedBytes: number;
  minimalContextEstimatedBytes: number;
  omittedEstimatedBytes: number;
};

export type SidecarCheckInput = {
  runId: string;
  taskText: string;
  taskAllowsMutation: boolean;
  evidences: EvidenceMap;
  taskManifest?: ContractTaskManifest;
  runMetadata?: {
    model?: string;
  };
  enforcementMode?: EnforcementMode;
  allowMutation?: boolean;
  completionClaimed?: boolean;
  generatedAt?: string;
};

export type SidecarCheckOutput = {
  contract: SidecarContract;
  verdict: Verdict;
  ledger: ContractLedger;
  enforcement: ContractEnforcement;
  openObligationsSummary: ContractOpenObligations;
  artifactPaths: SidecarArtifactPaths;
  validationMetadata: ArtifactContractMetadata;
  contextCostTelemetry: ContextCostTelemetry;
  hostClaim: {
    completionClaimed: boolean;
    acceptedAsProof: false;
  };
  errors: SidecarError[];
};

export const SIDECAR_CONTRACT: SidecarContract = {
  name: SIDECAR_CONTRACT_NAME,
  version: SIDECAR_CONTRACT_VERSION,
  compatibility: {
    hostNeutral: true,
    piShadowInternalsRequired: false,
    rawEvidenceContentRequired: false
  }
};

const INPUT_KEYS = new Set([
  "runId",
  "taskText",
  "taskAllowsMutation",
  "evidences",
  "taskManifest",
  "runMetadata",
  "enforcementMode",
  "allowMutation",
  "completionClaimed",
  "generatedAt"
]);

function requireObject(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${path} must be an object`);
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${path} must be a non-empty string`);
  }
  return value;
}

function requireAllowedKeys(value: Record<string, unknown>, path: string, allowedKeys: readonly string[]): void {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      throw new Error(`${path} contains unknown field: ${key}`);
    }
  }
}

function requireBoolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${path} must be a boolean`);
  }
  return value;
}

function optionalBoolean(value: unknown, path: string): boolean | undefined {
  if (value === undefined) return undefined;
  return requireBoolean(value, path);
}

function optionalString(value: unknown, path: string): string | undefined {
  if (value === undefined) return undefined;
  return requireString(value, path);
}

function validateEvidenceMap(value: unknown): EvidenceMap {
  const obj = requireObject(value, "evidences");
  const evidences: EvidenceMap = {};
  for (const [key, pointer] of Object.entries(obj)) {
    evidences[key] = validateEvidencePointerShape(pointer);
  }
  return evidences;
}

function validateEvidencePointerShape(data: unknown): EvidencePointer {
  const obj = requireObject(data, "EvidencePointer");
  const allowedKeys = new Set(["id", "path", "present", "byteSize", "contentLoaded", "hash", "modifiedTime", "error"]);
  for (const key of Object.keys(obj)) {
    if (!allowedKeys.has(key)) {
      throw new Error(`EvidencePointer contains forbidden field: ${key}`);
    }
  }
  return {
    id: requireString(obj.id, "EvidencePointer.id"),
    path: requireString(obj.path, "EvidencePointer.path"),
    present: requireBoolean(obj.present, "EvidencePointer.present"),
    byteSize: requireInteger(obj.byteSize, "EvidencePointer.byteSize"),
    contentLoaded: requireBoolean(obj.contentLoaded, "EvidencePointer.contentLoaded"),
    ...(obj.hash !== undefined ? { hash: requireString(obj.hash, "EvidencePointer.hash") } : {}),
    ...(obj.modifiedTime !== undefined ? { modifiedTime: requireInteger(obj.modifiedTime, "EvidencePointer.modifiedTime") } : {}),
    ...(obj.error !== undefined ? { error: requireString(obj.error, "EvidencePointer.error") } : {})
  };
}

function validateRunMetadata(value: unknown): SidecarCheckInput["runMetadata"] {
  if (value === undefined) return undefined;
  const metadata = requireObject(value, "runMetadata");
  return {
    ...(metadata.model !== undefined ? { model: requireString(metadata.model, "runMetadata.model") } : {})
  };
}

function validateMode(value: unknown): ContractTaskManifest["mode"] {
  if (
    value !== "no-mutation" &&
    value !== "software-dev" &&
    value !== "read_only" &&
    value !== "controlled_mutation"
  ) {
    throw new Error("taskManifest.mode must be no-mutation, software-dev, read_only, or controlled_mutation");
  }
  return value;
}

function validateEnforcementMode(value: unknown, path: string): EnforcementMode {
  if (value !== "shadow" && value !== "advisory" && value !== "blocking") {
    throw new Error(`${path} must be shadow, advisory, or blocking`);
  }
  return value;
}

function optionalStringArray(value: unknown, path: string): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    throw new Error(`${path} must be an array of strings`);
  }
  return value;
}

function requireStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    throw new Error(`${path} must be an array of strings`);
  }
  return value;
}

function validateConstraints(value: unknown): ContractTaskManifest["constraints"] {
  if (value === undefined) return undefined;
  const constraints = requireObject(value, "taskManifest.constraints");
  return {
    ...(constraints.allowedPaths !== undefined
      ? { allowedPaths: optionalStringArray(constraints.allowedPaths, "taskManifest.constraints.allowedPaths") }
      : {}),
    ...(constraints.forbiddenPaths !== undefined
      ? { forbiddenPaths: optionalStringArray(constraints.forbiddenPaths, "taskManifest.constraints.forbiddenPaths") }
      : {}),
    ...(constraints.includePatterns !== undefined
      ? { includePatterns: optionalStringArray(constraints.includePatterns, "taskManifest.constraints.includePatterns") }
      : {}),
    ...(constraints.excludePatterns !== undefined
      ? { excludePatterns: optionalStringArray(constraints.excludePatterns, "taskManifest.constraints.excludePatterns") }
      : {})
  };
}

function validateTaskManifest(value: unknown): ContractTaskManifest | undefined {
  if (value === undefined) return undefined;
  const manifest = requireObject(value, "taskManifest");
  const verification = requireObject(manifest.verification, "taskManifest.verification");
  if (manifest.version !== "0.5") {
    throw new Error("taskManifest.version must be 0.5");
  }
  if (!Array.isArray(verification.commands)) {
    throw new Error("taskManifest.verification.commands must be an array");
  }

  return {
    version: "0.5",
    taskId: requireString(manifest.taskId, "taskManifest.taskId"),
    ...(manifest.normProfile !== undefined
      ? { normProfile: requireString(manifest.normProfile, "taskManifest.normProfile") }
      : {}),
    mode: validateMode(manifest.mode),
    ...(manifest.enforcementMode !== undefined
      ? { enforcementMode: validateEnforcementMode(manifest.enforcementMode, "taskManifest.enforcementMode") }
      : {}),
    goal: requireString(manifest.goal, "taskManifest.goal"),
    workspace: requireString(manifest.workspace, "taskManifest.workspace"),
    allowsMutation: requireBoolean(manifest.allowsMutation, "taskManifest.allowsMutation"),
    verification: {
      required: requireBoolean(verification.required, "taskManifest.verification.required"),
      commands: verification.commands.map((command, index) => {
        if (
          !Array.isArray(command) ||
          command.length === 0 ||
          command.some((part) => typeof part !== "string" || part.length === 0)
        ) {
          throw new Error(`taskManifest.verification.commands[${index}] must be a non-empty string array`);
        }
        return command;
      })
    },
    ...(manifest.constraints !== undefined ? { constraints: validateConstraints(manifest.constraints) } : {})
  };
}

function validateArtifactPaths(value: unknown): SidecarArtifactPaths {
  const paths = requireObject(value, "artifactPaths");
  requireAllowedKeys(paths, "artifactPaths", Object.keys(SIDECAR_ARTIFACT_PATHS));
  for (const [key, stablePath] of Object.entries(SIDECAR_ARTIFACT_PATHS)) {
    if (paths[key] !== stablePath) {
      throw new Error(`artifactPaths.${key} must be ${stablePath}`);
    }
  }
  return SIDECAR_ARTIFACT_PATHS;
}

function validateArtifactMetadataEntry(value: unknown, path: string): ArtifactContractMetadata["ledger"] {
  const entry = requireObject(value, path);
  requireAllowedKeys(entry, path, ["artifactPath", "schemaId", "schemaVersion", "validationStatus", "errors"]);
  const validationStatus = entry.validationStatus;
  if (validationStatus !== undefined && validationStatus !== "pass" && validationStatus !== "fail") {
    throw new Error(`${path}.validationStatus must be pass or fail`);
  }
  return {
    artifactPath: requireString(entry.artifactPath, `${path}.artifactPath`),
    schemaId: requireString(entry.schemaId, `${path}.schemaId`),
    schemaVersion: requireString(entry.schemaVersion, `${path}.schemaVersion`),
    ...(validationStatus !== undefined ? { validationStatus } : {}),
    ...(entry.errors !== undefined ? { errors: requireStringArray(entry.errors, `${path}.errors`) } : {})
  };
}

function validateValidationResultEntry(value: unknown, path: string): ArtifactContractMetadata["validationResults"][number] {
  const entry = requireObject(value, path);
  requireAllowedKeys(entry, path, ["artifactPath", "schemaId", "schemaVersion", "status", "errors"]);
  const status = entry.status;
  if (status !== "pass" && status !== "fail") {
    throw new Error(`${path}.status must be pass or fail`);
  }
  return {
    artifactPath: requireString(entry.artifactPath, `${path}.artifactPath`),
    schemaId: requireString(entry.schemaId, `${path}.schemaId`),
    schemaVersion: requireString(entry.schemaVersion, `${path}.schemaVersion`),
    status,
    errors: requireStringArray(entry.errors, `${path}.errors`)
  };
}

function validateValidationMetadata(value: unknown): ArtifactContractMetadata {
  const metadata = requireObject(value, "validationMetadata");
  requireAllowedKeys(metadata, "validationMetadata", ["version", "ledger", "verificationRuns", "validationResults"]);
  if (metadata.version !== "0.8.1") {
    throw new Error("validationMetadata.version must be 0.8.1");
  }
  if (!Array.isArray(metadata.validationResults)) {
    throw new Error("validationMetadata.validationResults must be an array");
  }
  return {
    version: "0.8.1",
    ledger: validateArtifactMetadataEntry(metadata.ledger, "validationMetadata.ledger"),
    ...(metadata.verificationRuns !== undefined
      ? { verificationRuns: validateArtifactMetadataEntry(metadata.verificationRuns, "validationMetadata.verificationRuns") }
      : {}),
    validationResults: metadata.validationResults.map((entry, index) =>
      validateValidationResultEntry(entry, `validationMetadata.validationResults[${index}]`)
    )
  };
}

function assertArtifactValidationPassed(path: string, validation: ReturnType<typeof validateLedgerArtifact>): void {
  if (validation.status !== "pass") {
    throw new Error(`${path} failed contract validation: ${validation.errors.join("; ")}`);
  }
}

function requireInteger(value: unknown, path: string): number {
  if (!Number.isInteger(value) || (value as number) < 0) {
    throw new Error(`${path} must be a non-negative integer`);
  }
  return value as number;
}

function validateTelemetry(value: unknown): ContextCostTelemetry {
  const telemetry = requireObject(value, "contextCostTelemetry");
  requireAllowedKeys(telemetry, "contextCostTelemetry", [
    "taskTextBytes",
    "evidencePointerCount",
    "evidencePointerMetadataBytes",
    "declaredEvidenceContentBytes",
    "presentEvidenceCount",
    "missingEvidenceCount",
    "openObligationCount",
    "failedObligationCount",
    "proofGapCount",
    "reportArtifactBytes",
    "ledgerArtifactBytes",
    "contextBundleArtifactBytes",
    "fullContextEstimatedBytes",
    "minimalContextEstimatedBytes",
    "omittedEstimatedBytes"
  ]);
  return {
    taskTextBytes: requireInteger(telemetry.taskTextBytes, "contextCostTelemetry.taskTextBytes"),
    evidencePointerCount: requireInteger(telemetry.evidencePointerCount, "contextCostTelemetry.evidencePointerCount"),
    evidencePointerMetadataBytes: requireInteger(
      telemetry.evidencePointerMetadataBytes,
      "contextCostTelemetry.evidencePointerMetadataBytes"
    ),
    declaredEvidenceContentBytes: requireInteger(
      telemetry.declaredEvidenceContentBytes,
      "contextCostTelemetry.declaredEvidenceContentBytes"
    ),
    presentEvidenceCount: requireInteger(telemetry.presentEvidenceCount, "contextCostTelemetry.presentEvidenceCount"),
    missingEvidenceCount: requireInteger(telemetry.missingEvidenceCount, "contextCostTelemetry.missingEvidenceCount"),
    openObligationCount: requireInteger(telemetry.openObligationCount, "contextCostTelemetry.openObligationCount"),
    failedObligationCount: requireInteger(telemetry.failedObligationCount, "contextCostTelemetry.failedObligationCount"),
    proofGapCount: requireInteger(telemetry.proofGapCount, "contextCostTelemetry.proofGapCount"),
    reportArtifactBytes: requireInteger(telemetry.reportArtifactBytes, "contextCostTelemetry.reportArtifactBytes"),
    ledgerArtifactBytes: requireInteger(telemetry.ledgerArtifactBytes, "contextCostTelemetry.ledgerArtifactBytes"),
    contextBundleArtifactBytes: requireInteger(
      telemetry.contextBundleArtifactBytes,
      "contextCostTelemetry.contextBundleArtifactBytes"
    ),
    fullContextEstimatedBytes: requireInteger(telemetry.fullContextEstimatedBytes, "contextCostTelemetry.fullContextEstimatedBytes"),
    minimalContextEstimatedBytes: requireInteger(telemetry.minimalContextEstimatedBytes, "contextCostTelemetry.minimalContextEstimatedBytes"),
    omittedEstimatedBytes: requireInteger(telemetry.omittedEstimatedBytes, "contextCostTelemetry.omittedEstimatedBytes")
  };
}

function validateContract(value: unknown): SidecarContract {
  const contract = requireObject(value, "contract");
  const compatibility = requireObject(contract.compatibility, "contract.compatibility");
  if (contract.name !== SIDECAR_CONTRACT_NAME) {
    throw new Error(`contract.name must be ${SIDECAR_CONTRACT_NAME}`);
  }
  if (contract.version !== SIDECAR_CONTRACT_VERSION) {
    throw new Error(`contract.version must be ${SIDECAR_CONTRACT_VERSION}`);
  }
  if (compatibility.hostNeutral !== true) {
    throw new Error("contract.compatibility.hostNeutral must be true");
  }
  if (compatibility.piShadowInternalsRequired !== false) {
    throw new Error("contract.compatibility.piShadowInternalsRequired must be false");
  }
  if (compatibility.rawEvidenceContentRequired !== false) {
    throw new Error("contract.compatibility.rawEvidenceContentRequired must be false");
  }
  return SIDECAR_CONTRACT;
}

function validateHostClaim(value: unknown): SidecarCheckOutput["hostClaim"] {
  const claim = requireObject(value, "hostClaim");
  if (claim.acceptedAsProof !== false) {
    throw new Error("hostClaim.acceptedAsProof must be false");
  }
  return {
    completionClaimed: requireBoolean(claim.completionClaimed, "hostClaim.completionClaimed"),
    acceptedAsProof: false
  };
}

function validateErrors(value: unknown): SidecarError[] {
  if (!Array.isArray(value)) {
    throw new Error("errors must be an array");
  }
  return value.map((entry, index) => {
    const error = requireObject(entry, `errors[${index}]`);
    return {
      code: requireString(error.code, `errors[${index}].code`),
      message: requireString(error.message, `errors[${index}].message`)
    };
  });
}

export function validateSidecarCheckInput(data: unknown): SidecarCheckInput {
  const obj = requireObject(data, "SidecarCheckInput");
  for (const key of Object.keys(obj)) {
    if (!INPUT_KEYS.has(key)) {
      throw new Error(`SidecarCheckInput contains forbidden field: ${key}`);
    }
  }

  return {
    runId: requireString(obj.runId, "runId"),
    taskText: requireString(obj.taskText, "taskText"),
    taskAllowsMutation: requireBoolean(obj.taskAllowsMutation, "taskAllowsMutation"),
    evidences: validateEvidenceMap(obj.evidences),
    ...(obj.taskManifest !== undefined ? { taskManifest: validateTaskManifest(obj.taskManifest) } : {}),
    ...(obj.runMetadata !== undefined ? { runMetadata: validateRunMetadata(obj.runMetadata) } : {}),
    ...(obj.enforcementMode !== undefined ? { enforcementMode: validateEnforcementMode(obj.enforcementMode, "enforcementMode") } : {}),
    ...(obj.allowMutation !== undefined ? { allowMutation: optionalBoolean(obj.allowMutation, "allowMutation") } : {}),
    ...(obj.completionClaimed !== undefined ? { completionClaimed: optionalBoolean(obj.completionClaimed, "completionClaimed") } : {}),
    ...(obj.generatedAt !== undefined ? { generatedAt: optionalString(obj.generatedAt, "generatedAt") } : {})
  };
}

export function validateSidecarCheckOutput(data: unknown): SidecarCheckOutput {
  const obj = requireObject(data, "SidecarCheckOutput");
  requireAllowedKeys(obj, "SidecarCheckOutput", [
    "contract",
    "verdict",
    "ledger",
    "enforcement",
    "openObligationsSummary",
    "artifactPaths",
    "validationMetadata",
    "contextCostTelemetry",
    "hostClaim",
    "errors"
  ]);
  if (typeof obj.verdict !== "object" || obj.verdict === null) {
    throw new Error("verdict must be an object");
  }
  if (typeof obj.ledger !== "object" || obj.ledger === null) {
    throw new Error("ledger must be an object");
  }
  if (typeof obj.enforcement !== "object" || obj.enforcement === null) {
    throw new Error("enforcement must be an object");
  }
  if (typeof obj.openObligationsSummary !== "object" || obj.openObligationsSummary === null) {
    throw new Error("openObligationsSummary must be an object");
  }
  if (typeof obj.validationMetadata !== "object" || obj.validationMetadata === null) {
    throw new Error("validationMetadata must be an object");
  }
  const ledgerValidation = validateLedgerArtifact(obj.ledger);
  const enforcementValidation = validateEnforcementArtifact(obj.enforcement);
  const openSummaryValidation = validateOpenObligationsSummaryArtifact(obj.openObligationsSummary);
  assertArtifactValidationPassed("ledger", ledgerValidation);
  assertArtifactValidationPassed("enforcement", enforcementValidation);
  assertArtifactValidationPassed("openObligationsSummary", openSummaryValidation);

  return {
    contract: validateContract(obj.contract),
    verdict: obj.verdict as Verdict,
    ledger: obj.ledger,
    enforcement: obj.enforcement,
    openObligationsSummary: obj.openObligationsSummary,
    artifactPaths: validateArtifactPaths(obj.artifactPaths),
    validationMetadata: validateValidationMetadata(obj.validationMetadata),
    contextCostTelemetry: validateTelemetry(obj.contextCostTelemetry),
    hostClaim: validateHostClaim(obj.hostClaim),
    errors: validateErrors(obj.errors)
  };
}
