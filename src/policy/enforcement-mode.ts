import type { EnforcementMode } from "../contracts/base/contract-dto.js";

export type { EnforcementMode };

export const ENFORCEMENT_MODES: EnforcementMode[] = ["shadow", "advisory", "blocking"];

export function isEnforcementMode(value: unknown): value is EnforcementMode {
  return (
    value === "shadow" ||
    value === "advisory" ||
    value === "blocking"
  );
}

export function parseEnforcementMode(value: unknown, source = "enforcement mode"): EnforcementMode {
  if (isEnforcementMode(value)) return value;

  throw new Error(`${source}: Invalid enforcement mode "${String(value)}"; expected shadow, advisory, or blocking.`);
}
