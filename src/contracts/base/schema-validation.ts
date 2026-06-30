export type ArtifactValidationStatus = "pass" | "fail";

export type ArtifactValidationResult = {
  artifactPath: string;
  schemaId: string;
  schemaVersion: string;
  status: ArtifactValidationStatus;
  errors: string[];
};

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(isNonEmptyString);
}

export function validationResult(
  artifactPath: string,
  schemaId: string,
  schemaVersion: string,
  errors: string[]
): ArtifactValidationResult {
  return {
    artifactPath,
    schemaId,
    schemaVersion,
    status: errors.length === 0 ? "pass" : "fail",
    errors
  };
}

export function parseJsonArtifact(
  text: string,
  artifactPath: string,
  schemaId: string,
  schemaVersion: string
): { value?: unknown; result?: ArtifactValidationResult } {
  try {
    return { value: JSON.parse(text) };
  } catch (error) {
    return {
      result: validationResult(artifactPath, schemaId, schemaVersion, [
        `artifact must be valid JSON: ${(error as Error).message}`
      ])
    };
  }
}
