import type { EvidenceAuthority } from "../base/types.js";

export type GateType =
  | "artifact_exists"
  | "schema_valid"
  | "checklist_complete"
  | "command_passed"
  | "human_review_required";

export type GateSeverity = "blocking" | "advisory";

export type GateStatus = "pass" | "fail" | "warn" | "not_applicable";

export type GateDefinition = {
  id: string;
  type: GateType;
  severity: GateSeverity;
  description: string;
  requiredEvidenceIds: string[];
  source: GateSource;
};

/**
 * Compact source metadata identifying where a gate definition or result came from.
 * Must be a small controlled value. Must not contain raw evidence text,
 * command output, report text, host final answer text, or arbitrary artifact body text.
 */
export type GateSource = {
  kind: string;
  detail?: string;
};

/**
 * Compact evidence info for gate evaluation.
 * Must not carry raw evidence bodies, command output, or file content.
 */
export type GateEvidenceInfo = {
  id: string;
  present: boolean;
  authority: EvidenceAuthority;
};

/**
 * Compact command status evidence for command_passed gates.
 * Captured externally, never executed by the gate engine.
 */
export type GateCommandStatus = {
  evidenceId: string;
  exitCode: number;
};

/**
 * Gate result is metadata-only diagnostics.
 * It must not contain raw evidence bodies, command output, diff body,
 * report body, context bundle body, or host final answer body.
 */
export type GateResult = {
  id: string;
  type: GateType;
  severity: GateSeverity;
  status: GateStatus;
  description: string;
  requiredEvidenceIds: string[];
  observedEvidenceIds: string[];
  reason: string;
  source: GateSource;
};

export type GateRunSummary = {
  gates: GateResult[];
  passCount: number;
  failCount: number;
  warnCount: number;
  notApplicableCount: number;
  blockingFailCount: number;
};

/**
 * Gate types that require A0 or A1 evidence.
 * A3 and A4 must not satisfy blocking deterministic gates.
 */
const DETERMINISTIC_GATE_TYPES: ReadonlySet<GateType> = new Set([
  "artifact_exists",
  "schema_valid",
  "checklist_complete",
  "command_passed"
]);

export function isDeterministicGate(type: GateType): boolean {
  return DETERMINISTIC_GATE_TYPES.has(type);
}

/**
 * Minimum required evidence authority per gate type.
 * human_review_required: A2 (explicit human approval)
 * All deterministic gates: A0 or A1 (filesystem, tool, or task-run evidence)
 */
export function requiredGateAuthority(type: GateType): EvidenceAuthority {
  if (type === "human_review_required") return "A2";
  return "A0";
}

/**
 * A3 and A4 evidence authority levels that cannot satisfy blocking deterministic gates.
 */
export const INSUFFICIENT_AUTHORITIES: ReadonlySet<EvidenceAuthority> = new Set(["A3", "A4"]);
