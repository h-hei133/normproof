import {
  validationResult,
  parseJsonArtifact,
  type ArtifactValidationResult
} from "../../utils/schema-validation.js";
import {
  requireObjectCollect as requireObject,
  requireStringCollect as requireString,
  requireBooleanCollect as requireBoolean,
  requireIntegerCollect as requireInteger,
  requireArrayCollect as requireArray
} from "../../utils/collecting-validation.js";

export const ENFORCEMENT_SCHEMA_ID = "https://normproof.local/schemas/enforcement.schema.json";
export const ENFORCEMENT_SCHEMA_VERSION = "0.10";

function validateStatus(value: unknown, path: string, allowed: readonly string[], errors: string[]): void {
  if (typeof value !== "string" || !allowed.includes(value)) {
    errors.push(`${path} must be one of: ${allowed.join(", ")}.`);
  }
}

export function validateStringArrayEntries(value: unknown, path: string, errors: string[]): void {
  if (!requireArray(value, path, errors)) return;

  (value as unknown[]).forEach((entry, index) => {
    if (typeof entry !== "string") {
      errors.push(`${path}[${index}] must be a string.`);
    }
  });
}

export function validateEnforcementOpenObligation(
  obligation: unknown,
  index: number,
  errors: string[]
): void {
  const path = `openBlockingObligations[${index}]`;

  if (!requireObject(obligation, path, errors)) return;
  const obObj = obligation as Record<string, unknown>;

  requireString(obObj.id, `${path}.id`, errors);
  requireString(obObj.title, `${path}.title`, errors);
  validateStatus(obObj.status, `${path}.status`, ["satisfied", "missing", "failed"], errors);
  if (typeof obObj.reason !== "string") {
    errors.push(`${path}.reason must be a string.`);
  }
}

export function validateEnforcementArtifact(
  artifact: unknown,
  artifactPath = "enforcement.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(artifact, "artifact", errors)) {
    return validationResult(artifactPath, ENFORCEMENT_SCHEMA_ID, ENFORCEMENT_SCHEMA_VERSION, errors);
  }

  const obj = artifact as Record<string, unknown>;

  if (obj.enforcementVersion !== "0.10") {
    errors.push("enforcementVersion must be 0.10.");
  }

  requireString(obj.runId, "runId", errors);
  validateStatus(obj.mode, "mode", ["shadow", "advisory", "blocking"], errors);
  validateStatus(obj.sourceVerdict, "sourceVerdict", [
    "proven",
    "partial",
    "not_proven",
    "failed"
  ], errors);
  requireBoolean(obj.wouldBlock, "wouldBlock", errors);
  requireBoolean(obj.didBlock, "didBlock", errors);
  requireInteger(obj.exitCode, "exitCode", errors);
  requireString(obj.reason, "reason", errors);
  requireInteger(obj.openBlockingObligationCount, "openBlockingObligationCount", errors);

  if (requireArray(obj.openBlockingObligations, "openBlockingObligations", errors)) {
    (obj.openBlockingObligations as unknown[]).forEach((obligation, index) => {
      validateEnforcementOpenObligation(obligation, index, errors);
    });
  }

  validateStringArrayEntries(obj.proofGapSummary, "proofGapSummary", errors);
  requireBoolean(obj.repairPlanAvailable, "repairPlanAvailable", errors);
  requireString(obj.createdAt, "createdAt", errors);

  return validationResult(artifactPath, ENFORCEMENT_SCHEMA_ID, ENFORCEMENT_SCHEMA_VERSION, errors);
}

export function validateEnforcementText(
  text: string,
  artifactPath = "enforcement.json"
): ArtifactValidationResult {
  const parsed = parseJsonArtifact(text, artifactPath, ENFORCEMENT_SCHEMA_ID, ENFORCEMENT_SCHEMA_VERSION);

  return parsed.result ?? validateEnforcementArtifact(parsed.value, artifactPath);
}
