import { isObject, isNonEmptyString, isNonEmptyStringArray } from "./schema-validation.js";

/**
 * Collecting validator variants that accumulate an `errors: string[]` list
 * across an entire document rather than throwing on the first violation.
 */

export function requireObjectCollect(
  value: unknown,
  path: string,
  errors: string[]
): value is Record<string, unknown> {
  if (isObject(value)) return true;
  errors.push(`${path} must be an object.`);
  return false;
}

export function requireStringCollect(value: unknown, path: string, errors: string[]): void {
  if (!isNonEmptyString(value)) {
    errors.push(`${path} must be a non-empty string.`);
  }
}

export function requireBooleanCollect(value: unknown, path: string, errors: string[]): void {
  if (typeof value !== "boolean") {
    errors.push(`${path} must be a boolean.`);
  }
}

export function requireIntegerCollect(value: unknown, path: string, errors: string[]): void {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    errors.push(`${path} must be an integer.`);
  }
}

export function requireStringArrayCollect(value: unknown, path: string, errors: string[]): void {
  if (!isNonEmptyStringArray(value)) {
    errors.push(`${path} must be a non-empty array of strings.`);
  }
}

export function requireArrayCollect(value: unknown, path: string, errors: string[]): value is unknown[] {
  if (Array.isArray(value)) return true;
  errors.push(`${path} must be an array.`);
  return false;
}
