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
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

export function isNonEmptyStringArray(value: unknown): value is string[] {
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

/**
 * The throwing validator family shared by contracts modules.
 *
 * One owner because twelve modules carried byte-equivalent copies of these — the duplication
 * the scattered-functionality counter kept naming (`fail` in eight modules, `isObject` in six).
 * Where former copies differed, the unified behaviour is stated here and recorded in
 * `docs/product-direction/decisions.md`: the strictest reading won wherever a copy differed.
 *
 * Message texts are preserved verbatim from the majority copy so tests that pin rejection messages
 * keep passing.
 */

/** Throws with the given message. The plain form used by manifest and core modules. */
export function fail(message: string): never {
  throw new Error(message);
}

export function requireObject(value: unknown, path: string): Record<string, unknown> {
  if (!isObject(value)) {
    throw new Error(`${path} must be an object`);
  }
  return value;
}

export function requireString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${path} must be a non-empty string`);
  }
  return value;
}

/**
 * A string that may be empty. The one variant `context-bundle-contracts.ts` relied on for fields
 * whose emptiness is not itself invalid. Named apart from `requireString` so call sites state which
 * contract they mean.
 */
export function requireMaybeEmptyString(value: unknown, path: string): string {
  if (typeof value !== "string") {
    throw new Error(`${path} must be a string`);
  }
  return value;
}

export function requireBoolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${path} must be a boolean`);
  }
  return value;
}

export function optionalBoolean(value: unknown, path: string): boolean | undefined {
  if (value === undefined) return undefined;
  return requireBoolean(value, path);
}

export function optionalString(value: unknown, path: string): string | undefined {
  if (value === undefined) return undefined;
  return requireString(value, path);
}

export function optionalStringArray(value: unknown, path: string): string[] | undefined {
  if (value === undefined) return undefined;
  return requireStringArray(value, path);
}

export function requireInteger(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new Error(`${path} must be a non-negative integer`);
  }
  return value;
}

export function requireStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string" || entry.length === 0)) {
    throw new Error(`${path} must be a string array`);
  }
  return value;
}

/**
 * Rejects keys outside the allowed set. Caller passes literals; allocation of the Set is cheaper
 * than caching would be complex.
 */
export function requireAllowedKeys(
  value: Record<string, unknown>,
  path: string,
  allowedKeys: readonly string[]
): void {
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      throw new Error(`${path} contains unknown field: ${key}`);
    }
  }
}

export const FORBIDDEN_SENTINELS = [
  "RAW_DATASET_SENTINEL",
  "RAW_PAPER_BODY_SENTINEL",
  "Host final answer body",
  "diff --git",
  "terminalVerdictStatus",
  "normproof.context-bundle",
  "openObligationCards"
] as const;

export function requireValidInteger(value: unknown, name: string): number {
  if (typeof value !== "number") throw new Error(`${name} must be a number`);
  if (!Number.isFinite(value)) throw new Error(`${name} must be finite`);
  if (!Number.isInteger(value)) throw new Error(`${name} must be an integer`);
  if (value < 0) throw new Error(`${name} must be non-negative`);
  return value;
}

export function rejectSentinels(json: string, name = "Artifact"): void {
  for (const sentinel of FORBIDDEN_SENTINELS) {
    if (json.includes(sentinel)) {
      throw new Error(`${name} must not contain: ${sentinel}`);
    }
  }
}
