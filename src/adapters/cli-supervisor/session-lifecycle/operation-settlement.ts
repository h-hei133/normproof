export const DEFAULT_CONTROL_OPERATION_SETTLEMENT_MS = 1_000;
export const MAX_CONTROL_OPERATION_SETTLEMENT_MS = 60_000;

/** Validates the internal bound for settling one serialized control operation. */
export function validateControlOperationSettlementMs(value?: number): number {
  const resolved = value ?? DEFAULT_CONTROL_OPERATION_SETTLEMENT_MS;
  if (
    !Number.isFinite(resolved) ||
    !Number.isSafeInteger(resolved) ||
    resolved <= 0 ||
    resolved > MAX_CONTROL_OPERATION_SETTLEMENT_MS
  ) {
    throw new Error("control operation settlement interval must be a positive safe integer within the internal ceiling");
  }
  return resolved;
}
