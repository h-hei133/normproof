import {
  validationResult,
  parseJsonArtifact,
  type ArtifactValidationResult
} from "../../utils/schema-validation.js";
import {
  requireObjectCollect as requireObject,
  requireStringCollect as requireString,
  requireIntegerCollect as requireInteger,
  requireStringArrayCollect as requireStringArray,
  requireArrayCollect as requireArray
} from "../../utils/collecting-validation.js";

export const VERIFICATION_RUNS_SCHEMA_ID =
  "https://normproof.local/schemas/verification-runs.schema.json";
export const VERIFICATION_RUNS_SCHEMA_VERSION = "0.8";

export function validateVerificationRunsArtifact(
  artifact: unknown,
  artifactPath = "evidence/verification-runs.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(artifact, "artifact", errors)) {
    return validationResult(
      artifactPath,
      VERIFICATION_RUNS_SCHEMA_ID,
      VERIFICATION_RUNS_SCHEMA_VERSION,
      errors
    );
  }

  const obj = artifact as Record<string, unknown>;

  if (obj.version !== "0.8") {
    errors.push("version must be 0.8.");
  }

  if (requireArray(obj.runs, "runs", errors)) {
    const runs = obj.runs as unknown[];
    if (runs.length === 0) {
      errors.push("runs must contain at least one verification run.");
    }

    runs.forEach((run, index) => {
      if (!requireObject(run, `runs[${index}]`, errors)) return;
      const runObj = run as Record<string, unknown>;

      requireStringArray(runObj.command, `runs[${index}].command`, errors);
      requireString(runObj.commandText, `runs[${index}].commandText`, errors);
      if (typeof runObj.output !== "string") {
        errors.push(`runs[${index}].output must be a string.`);
      }
      requireInteger(runObj.exitCode, `runs[${index}].exitCode`, errors);
    });
  }

  return validationResult(
    artifactPath,
    VERIFICATION_RUNS_SCHEMA_ID,
    VERIFICATION_RUNS_SCHEMA_VERSION,
    errors
  );
}

export function validateVerificationRunsText(
  text: string,
  artifactPath = "evidence/verification-runs.json"
): ArtifactValidationResult {
  const parsed = parseJsonArtifact(
    text,
    artifactPath,
    VERIFICATION_RUNS_SCHEMA_ID,
    VERIFICATION_RUNS_SCHEMA_VERSION
  );

  return parsed.result ?? validateVerificationRunsArtifact(parsed.value, artifactPath);
}
