import {
  validationResult,
  type ArtifactValidationResult,
  type ArtifactValidationStatus
} from "../../utils/schema-validation.js";
import {
  requireObjectCollect as requireObject,
  requireStringCollect as requireString,
  requireBooleanCollect as requireBoolean,
  requireIntegerCollect as requireInteger
} from "../../utils/collecting-validation.js";
import { validateStringArrayEntries } from "./enforcement-contracts.js";

import {
  LEDGER_SCHEMA_ID,
  LEDGER_SCHEMA_VERSION,
  LEDGER_V0_8_SCHEMA_ID,
  LEDGER_V0_8_SCHEMA_VERSION,
  validateLedgerArtifact,
  validateLedgerText
} from "./ledger-contracts.js";

import {
  VERIFICATION_RUNS_SCHEMA_ID,
  VERIFICATION_RUNS_SCHEMA_VERSION,
  validateVerificationRunsArtifact,
  validateVerificationRunsText
} from "./verification-runs-contracts.js";

import {
  REPAIR_PLAN_SCHEMA_ID,
  REPAIR_PLAN_SCHEMA_VERSION,
  REPAIR_PLAN_GAP_TYPES,
  validateRepairPlanArtifact,
  validateRepairPlanText,
  validateRepairPlanItem
} from "./repair-plan-contracts.js";

import {
  ENFORCEMENT_SCHEMA_ID,
  ENFORCEMENT_SCHEMA_VERSION,
  validateEnforcementArtifact,
  validateEnforcementText,
  validateEnforcementOpenObligation
} from "./enforcement-contracts.js";

import {
  OPEN_OBLIGATIONS_SUMMARY_SCHEMA_ID,
  OPEN_OBLIGATIONS_SUMMARY_SCHEMA_VERSION,
  validateOpenObligationsSummaryArtifact,
  validateOpenObligationsSummaryText,
  validateOpenObligationSummaryEntry,
  validateSummaryProofGap,
  validateSummaryRepairItem
} from "./open-obligations-summary-contracts.js";

import {
  TASK_MANIFEST_SCHEMA_ID,
  TASK_MANIFEST_SCHEMA_VERSION,
  validateTaskManifestArtifact,
  validateTaskManifestText
} from "./task-manifest-artifact-contracts.js";

// Re-export all sub-family symbols for backward compatibility
export {
  LEDGER_SCHEMA_ID,
  LEDGER_SCHEMA_VERSION,
  LEDGER_V0_8_SCHEMA_ID,
  LEDGER_V0_8_SCHEMA_VERSION,
  validateLedgerArtifact,
  validateLedgerText,
  VERIFICATION_RUNS_SCHEMA_ID,
  VERIFICATION_RUNS_SCHEMA_VERSION,
  validateVerificationRunsArtifact,
  validateVerificationRunsText,
  REPAIR_PLAN_SCHEMA_ID,
  REPAIR_PLAN_SCHEMA_VERSION,
  REPAIR_PLAN_GAP_TYPES,
  validateRepairPlanArtifact,
  validateRepairPlanText,
  validateRepairPlanItem,
  ENFORCEMENT_SCHEMA_ID,
  ENFORCEMENT_SCHEMA_VERSION,
  validateEnforcementArtifact,
  validateEnforcementText,
  validateEnforcementOpenObligation,
  validateStringArrayEntries,
  OPEN_OBLIGATIONS_SUMMARY_SCHEMA_ID,
  OPEN_OBLIGATIONS_SUMMARY_SCHEMA_VERSION,
  validateOpenObligationsSummaryArtifact,
  validateOpenObligationsSummaryText,
  validateOpenObligationSummaryEntry,
  validateSummaryProofGap,
  validateSummaryRepairItem,
  TASK_MANIFEST_SCHEMA_ID,
  TASK_MANIFEST_SCHEMA_VERSION,
  validateTaskManifestArtifact,
  validateTaskManifestText,
  type ArtifactValidationResult,
  type ArtifactValidationStatus
};

export const VALIDATION_CONTRACT_VERSION = "0.8.1";
export const INTERFACE_CONTRACTS_SCHEMA_ID = "https://normproof.local/schemas/interface-contracts.schema.json";

export type ArtifactSchemaContract = {
  artifactPath: string;
  schemaId: string;
  schemaVersion: string;
  validationStatus?: ArtifactValidationStatus;
  errors?: string[];
};

export type ArtifactContractMetadata = {
  version: typeof VALIDATION_CONTRACT_VERSION;
  ledger: ArtifactSchemaContract;
  verificationRuns?: ArtifactSchemaContract;
  validationResults: ArtifactValidationResult[];
};

export type RunArtifactValidation = {
  status: ArtifactValidationStatus;
  results: ArtifactValidationResult[];
};

function artifactContract(
  artifactPath: string,
  schemaId: string,
  schemaVersion: string,
  validationResults: ArtifactValidationResult[]
): ArtifactSchemaContract {
  const validation = validationResults.find((result) => result.artifactPath === artifactPath);

  return {
    artifactPath,
    schemaId,
    schemaVersion,
    ...(validation
      ? {
          validationStatus: validation.status,
          errors: validation.errors
        }
      : {})
  };
}

export function createArtifactContractMetadata(options: {
  ledgerVersion?: "0.8" | "0.9";
  verificationRunsPresent: boolean;
  validationResults?: ArtifactValidationResult[];
}): ArtifactContractMetadata {
  const validationResults = options.validationResults ?? [];

  return {
    version: VALIDATION_CONTRACT_VERSION,
    ledger: artifactContract(
      "ledger.json",
      options.ledgerVersion === "0.9" ? LEDGER_SCHEMA_ID : LEDGER_V0_8_SCHEMA_ID,
      options.ledgerVersion === "0.9" ? LEDGER_SCHEMA_VERSION : LEDGER_V0_8_SCHEMA_VERSION,
      validationResults
    ),
    ...(options.verificationRunsPresent
      ? {
          verificationRuns: artifactContract(
            "evidence/verification-runs.json",
            VERIFICATION_RUNS_SCHEMA_ID,
            VERIFICATION_RUNS_SCHEMA_VERSION,
            validationResults
          )
        }
      : {}),
    validationResults
  };
}

export function validateInterfacePayload(
  payload: unknown,
  kind: "initInput" | "initOutput" | "captureBeforeInput" | "captureBeforeOutput" | "captureAfterInput" | "captureAfterOutput" | "verifyInput" | "verifyOutput" | "checkInput" | "checkOutput",
  artifactPath = "interface-contract.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(payload, kind, errors)) {
    return validationResult(artifactPath, INTERFACE_CONTRACTS_SCHEMA_ID, "0.11", errors);
  }

  if (kind === "initInput") {
    const obj = payload as Record<string, unknown>;
    requireString(obj.taskId, "taskId", errors);
    requireString(obj.workspace, "workspace", errors);
    requireString(obj.goal, "goal", errors);
    requireBoolean(obj.allowsMutation, "allowsMutation", errors);
  } else if (kind === "initOutput") {
    const obj = payload as Record<string, unknown>;
    requireObject(obj.manifest, "manifest", errors);
  } else if (kind === "captureBeforeInput") {
    const obj = payload as Record<string, unknown>;
    requireString(obj.workspace, "workspace", errors);
  } else if (kind === "captureBeforeOutput") {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.gitStatusBefore !== "string") errors.push("gitStatusBefore must be a string.");
    if (typeof obj.gitDiffBefore !== "string") errors.push("gitDiffBefore must be a string");
  } else if (kind === "captureAfterInput") {
    const obj = payload as Record<string, unknown>;
    requireString(obj.workspace, "workspace", errors);
  } else if (kind === "captureAfterOutput") {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.gitStatusAfter !== "string") errors.push("gitStatusAfter must be a string.");
    if (typeof obj.gitDiffAfter !== "string") errors.push("gitDiffAfter must be a string");
    validateStringArrayEntries(obj.changedFiles, "changedFiles", errors);
  } else if (kind === "verifyInput") {
    const obj = payload as Record<string, unknown>;
    validateStringArrayEntries(obj.command, "command", errors);
    if (Array.isArray(obj.command)) {
      obj.command.forEach((c, idx) => {
        if (typeof c !== "string" || c.length === 0) {
          errors.push(`command[${idx}] must be a non-empty string.`);
        }
      });
    }
  } else if (kind === "verifyOutput") {
    const obj = payload as Record<string, unknown>;
    validateStringArrayEntries(obj.command, "command", errors);
    if (Array.isArray(obj.command)) {
      obj.command.forEach((c, idx) => {
        if (typeof c !== "string" || c.length === 0) {
          errors.push(`command[${idx}] must be a non-empty string.`);
        }
      });
    }
    requireInteger(obj.exitCode, "exitCode", errors);
    if (typeof obj.output !== "string") errors.push("output must be a string");
  } else if (kind === "checkInput") {
    const obj = payload as Record<string, unknown>;
    requireObject(obj.inputs, "inputs", errors);
  } else if (kind === "checkOutput") {
    const obj = payload as Record<string, unknown>;
    requireObject(obj.verdict, "verdict", errors);
    requireObject(obj.ledger, "ledger", errors);
    requireObject(obj.enforcement, "enforcement", errors);
    requireObject(obj.summary, "summary", errors);
    requireString(obj.report, "report", errors);
  }

  return validationResult(artifactPath, INTERFACE_CONTRACTS_SCHEMA_ID, "0.11", errors);
}

export function validateRunArtifactObjects(input: {
  ledger: unknown;
  verificationRuns?: unknown;
  repairPlan?: unknown;
  enforcement?: unknown;
  openObligationsSummary?: unknown;
}): RunArtifactValidation {
  const results = [
    ...(input.verificationRuns !== undefined
      ? [validateVerificationRunsArtifact(input.verificationRuns)]
      : []),
    ...(input.repairPlan !== undefined ? [validateRepairPlanArtifact(input.repairPlan)] : []),
    ...(input.enforcement !== undefined ? [validateEnforcementArtifact(input.enforcement)] : []),
    ...(input.openObligationsSummary !== undefined
      ? [validateOpenObligationsSummaryArtifact(input.openObligationsSummary)]
      : []),
    validateLedgerArtifact(input.ledger)
  ];

  return {
    status: results.every((result) => result.status === "pass") ? "pass" : "fail",
    results
  };
}

export function validateRunArtifactTexts(input: {
  ledgerText: string;
  verificationRunsText?: string;
  repairPlanText?: string;
  enforcementText?: string;
  openObligationsSummaryText?: string;
}): RunArtifactValidation {
  const results = [
    ...(input.verificationRunsText !== undefined
      ? [validateVerificationRunsText(input.verificationRunsText)]
      : []),
    ...(input.repairPlanText !== undefined ? [validateRepairPlanText(input.repairPlanText)] : []),
    ...(input.enforcementText !== undefined ? [validateEnforcementText(input.enforcementText)] : []),
    ...(input.openObligationsSummaryText !== undefined
      ? [validateOpenObligationsSummaryText(input.openObligationsSummaryText)]
      : []),
    validateLedgerText(input.ledgerText)
  ];

  return {
    status: results.every((result) => result.status === "pass") ? "pass" : "fail",
    results
  };
}
