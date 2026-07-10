export const MAX_PROCESS_RECORD_BYTE_LIMIT = 16 * 1024 * 1024;

export type ByteLimitValidationResult =
  | { status: "ok"; value: number }
  | { status: "failed"; message: string };

export function validateByteLimit(
  value: number | undefined,
  defaultValue: number,
  label: string
): ByteLimitValidationResult {
  const selected = value ?? defaultValue;
  if (
    !Number.isFinite(selected) ||
    !Number.isSafeInteger(selected) ||
    selected < 0 ||
    selected > MAX_PROCESS_RECORD_BYTE_LIMIT
  ) {
    return {
      status: "failed",
      message: `${label} must be a non-negative safe integer no greater than ${MAX_PROCESS_RECORD_BYTE_LIMIT}`
    };
  }
  return { status: "ok", value: selected };
}

export function requireByteLimit(value: number, label: string): number {
  const validated = validateByteLimit(value, value, label);
  if (validated.status !== "ok") throw new Error(validated.message);
  return validated.value;
}
