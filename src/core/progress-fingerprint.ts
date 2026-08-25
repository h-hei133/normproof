import { createHash } from "node:crypto";
import { canonicalJsonText, compareUnicodeCodeUnits } from "../utils/canonical-json.js";

/**
 * GateSemanticSnapshot and progress/equivalence fingerprints.
 *
 * Placed in `src/core` per AGENTS.md / STRUCTURE.md: identities derived from obligation ids,
 * evidence ids, and verification outcomes belong with proof state and accounting, not domain-neutral utils.
 */

export const GATE_SEMANTIC_SNAPSHOT_KEYS = [
  "status",
  "openObligationIds",
  "missingEvidenceIds",
  "failedEvidenceIds",
  "failedVerificationOutcomes"
] as const;

export type GateSemanticVerificationOutcome = {
  commandId: string;
  exitCode: number;
};

export type GateSemanticSnapshot = {
  status: string;
  openObligationIds: readonly string[];
  missingEvidenceIds: readonly string[];
  failedEvidenceIds: readonly string[];
  failedVerificationOutcomes: readonly GateSemanticVerificationOutcome[];
};

function fail(message: string): never {
  throw Object.assign(new Error(message), { code: "invalid_gate_semantic_snapshot" });
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    fail(`${label} must be a record`);
  }
  return value as Record<string, unknown>;
}

function requireStr(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    fail(`${label} must be a non-empty string`);
  }
  return value;
}

function requireInt(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    fail(`${label} must be an integer`);
  }
  return value;
}

function requireStringArray(value: unknown, label: string): readonly string[] {
  if (!Array.isArray(value)) fail(`${label} must be an array`);
  const out: string[] = [];
  for (let i = 0; i < value.length; i++) {
    out.push(requireStr(value[i], `${label}[${i}]`));
  }
  return Object.freeze(out);
}

export function validateGateSemanticSnapshot(value: unknown): GateSemanticSnapshot {
  const obj = requireRecord(value, "GateSemanticSnapshot");
  const knownKeys: readonly string[] = GATE_SEMANTIC_SNAPSHOT_KEYS;
  for (const k of Object.keys(obj)) {
    if (!knownKeys.includes(k)) {
      fail(`Unknown field in GateSemanticSnapshot: ${k}`);
    }
  }

  const status = requireStr(obj.status, "GateSemanticSnapshot.status");
  const openObligationIds = requireStringArray(obj.openObligationIds, "GateSemanticSnapshot.openObligationIds");
  const missingEvidenceIds = requireStringArray(obj.missingEvidenceIds, "GateSemanticSnapshot.missingEvidenceIds");
  const failedEvidenceIds = requireStringArray(obj.failedEvidenceIds, "GateSemanticSnapshot.failedEvidenceIds");

  if (!Array.isArray(obj.failedVerificationOutcomes)) {
    fail("GateSemanticSnapshot.failedVerificationOutcomes must be an array");
  }
  const outcomes: GateSemanticVerificationOutcome[] = [];
  for (let i = 0; i < obj.failedVerificationOutcomes.length; i++) {
    const item = requireRecord(obj.failedVerificationOutcomes[i], `GateSemanticSnapshot.failedVerificationOutcomes[${i}]`);
    outcomes.push({
      commandId: requireStr(item.commandId, `GateSemanticSnapshot.failedVerificationOutcomes[${i}].commandId`),
      exitCode: requireInt(item.exitCode, `GateSemanticSnapshot.failedVerificationOutcomes[${i}].exitCode`)
    });
  }

  return {
    status,
    openObligationIds,
    missingEvidenceIds,
    failedEvidenceIds,
    failedVerificationOutcomes: Object.freeze(outcomes)
  };
}

function canonicalizeGateSemanticSnapshot(value: unknown): GateSemanticSnapshot {
  const validated = validateGateSemanticSnapshot(value);
  const sortIds = (ids: readonly string[]) => [...ids].sort(compareUnicodeCodeUnits);
  const sortOutcomes = (outcomes: readonly GateSemanticVerificationOutcome[]) =>
    [...outcomes].sort(
      (a, b) => compareUnicodeCodeUnits(a.commandId, b.commandId) || a.exitCode - b.exitCode
    );

  return {
    status: validated.status,
    openObligationIds: Object.freeze(sortIds(validated.openObligationIds)),
    missingEvidenceIds: Object.freeze(sortIds(validated.missingEvidenceIds)),
    failedEvidenceIds: Object.freeze(sortIds(validated.failedEvidenceIds)),
    failedVerificationOutcomes: Object.freeze(sortOutcomes(validated.failedVerificationOutcomes))
  };
}

function hashCanonical(value: unknown): string {
  return createHash("sha256").update(canonicalJsonText(value)).digest("hex").slice(0, 16);
}

export function deriveGateEquivalenceFingerprint(snapshot: GateSemanticSnapshot): string {
  return `gate_equivalence_${hashCanonical(canonicalizeGateSemanticSnapshot(snapshot))}`;
}

export function deriveSubstantiveProgressFingerprint(snapshot: GateSemanticSnapshot): string {
  return `substantive_progress_${hashCanonical(canonicalizeGateSemanticSnapshot(snapshot))}`;
}
