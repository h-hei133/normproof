import {
  validationResult,
  parseJsonArtifact,
  type ArtifactValidationResult
} from "../../utils/schema-validation.js";
import {
  requireObjectCollect as requireObject,
  requireStringCollect as requireString,
  requireBooleanCollect as requireBoolean,
  requireArrayCollect as requireArray
} from "../../utils/collecting-validation.js";
import { validateStringArrayEntries } from "./enforcement-contracts.js";

export const TASK_MANIFEST_SCHEMA_ID = "https://normproof.local/schemas/task-manifest.schema.json";
export const TASK_MANIFEST_SCHEMA_VERSION = "0.5";

function validateStatus(value: unknown, path: string, allowed: readonly string[], errors: string[]): void {
  if (typeof value !== "string" || !allowed.includes(value)) {
    errors.push(`${path} must be one of: ${allowed.join(", ")}.`);
  }
}

export function validateTaskManifestArtifact(
  artifact: unknown,
  artifactPath = "task.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(artifact, "artifact", errors)) {
    return validationResult(artifactPath, TASK_MANIFEST_SCHEMA_ID, TASK_MANIFEST_SCHEMA_VERSION, errors);
  }

  const obj = artifact as Record<string, unknown>;

  if (obj.version !== "0.5") {
    errors.push("version must be 0.5.");
  }

  requireString(obj.taskId, "taskId", errors);
  if (obj.normProfile !== undefined) {
    requireString(obj.normProfile, "normProfile", errors);
  }
  validateStatus(obj.mode, "mode", ["no-mutation", "software-dev", "read_only", "controlled_mutation"], errors);
  if (obj.enforcementMode !== undefined) {
    validateStatus(obj.enforcementMode, "enforcementMode", ["shadow", "advisory", "blocking"], errors);
  }
  requireString(obj.goal, "goal", errors);
  requireString(obj.workspace, "workspace", errors);
  requireBoolean(obj.allowsMutation, "allowsMutation", errors);

  if (requireObject(obj.verification, "verification", errors)) {
    const ver = obj.verification as Record<string, unknown>;
    requireBoolean(ver.required, "verification.required", errors);
    if (requireArray(ver.commands, "verification.commands", errors)) {
      (ver.commands as unknown[]).forEach((cmd, idx) => {
        validateStringArrayEntries(cmd, `verification.commands[${idx}]`, errors);
      });
    }
  }

  if (obj.constraints !== undefined) {
    if (requireObject(obj.constraints, "constraints", errors)) {
      const constraints = obj.constraints as Record<string, unknown>;
      if (constraints.allowedPaths !== undefined) {
        validateStringArrayEntries(constraints.allowedPaths, "constraints.allowedPaths", errors);
      }
      if (constraints.forbiddenPaths !== undefined) {
        validateStringArrayEntries(constraints.forbiddenPaths, "constraints.forbiddenPaths", errors);
      }
      if (constraints.includePatterns !== undefined) {
        validateStringArrayEntries(constraints.includePatterns, "constraints.includePatterns", errors);
      }
      if (constraints.excludePatterns !== undefined) {
        validateStringArrayEntries(constraints.excludePatterns, "constraints.excludePatterns", errors);
      }
    }
  }

  return validationResult(artifactPath, TASK_MANIFEST_SCHEMA_ID, TASK_MANIFEST_SCHEMA_VERSION, errors);
}

export function validateTaskManifestText(
  text: string,
  artifactPath = "task.json"
): ArtifactValidationResult {
  const parsed = parseJsonArtifact(text, artifactPath, TASK_MANIFEST_SCHEMA_ID, TASK_MANIFEST_SCHEMA_VERSION);

  return parsed.result ?? validateTaskManifestArtifact(parsed.value, artifactPath);
}
