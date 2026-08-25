import { describe, expect, it } from "vitest";
import {
  deriveGateEquivalenceFingerprint,
  deriveSubstantiveProgressFingerprint,
  validateGateSemanticSnapshot,
  type GateSemanticSnapshot
} from "../../src/core/progress-fingerprint.js";

describe("core progress and equivalence fingerprints", () => {
  const base: GateSemanticSnapshot = {
    status: "repair_required",
    openObligationIds: ["b_rule", "a_rule"],
    missingEvidenceIds: ["ev_2", "ev_1"],
    failedEvidenceIds: [],
    failedVerificationOutcomes: [
      { commandId: "cmd_b", exitCode: 1 },
      { commandId: "cmd_a", exitCode: 2 }
    ]
  };

  it("canonicalizes ids and outcomes to produce deterministic fingerprints", () => {
    const permuted: GateSemanticSnapshot = {
      status: "repair_required",
      openObligationIds: ["a_rule", "b_rule"],
      missingEvidenceIds: ["ev_1", "ev_2"],
      failedEvidenceIds: [],
      failedVerificationOutcomes: [
        { commandId: "cmd_a", exitCode: 2 },
        { commandId: "cmd_b", exitCode: 1 }
      ]
    };

    expect(deriveGateEquivalenceFingerprint(base)).toBe(deriveGateEquivalenceFingerprint(permuted));
    expect(deriveSubstantiveProgressFingerprint(base)).toBe(deriveSubstantiveProgressFingerprint(permuted));
    expect(deriveGateEquivalenceFingerprint(base)).toMatch(/^gate_equivalence_[0-9a-f]{16}$/);
    expect(deriveSubstantiveProgressFingerprint(base)).toMatch(/^substantive_progress_[0-9a-f]{16}$/);
  });

  it("detects changes in any semantic dimension", () => {
    const fpBase = deriveGateEquivalenceFingerprint(base);

    const changedStatus: GateSemanticSnapshot = { ...base, status: "continue_allowed" };
    expect(deriveGateEquivalenceFingerprint(changedStatus)).not.toBe(fpBase);

    const changedObligations: GateSemanticSnapshot = { ...base, openObligationIds: ["a_rule"] };
    expect(deriveGateEquivalenceFingerprint(changedObligations)).not.toBe(fpBase);

    const changedMissing: GateSemanticSnapshot = { ...base, missingEvidenceIds: ["ev_1"] };
    expect(deriveGateEquivalenceFingerprint(changedMissing)).not.toBe(fpBase);

    const changedFailed: GateSemanticSnapshot = { ...base, failedEvidenceIds: ["ev_err"] };
    expect(deriveGateEquivalenceFingerprint(changedFailed)).not.toBe(fpBase);

    const changedOutcomes: GateSemanticSnapshot = {
      ...base,
      failedVerificationOutcomes: [{ commandId: "cmd_a", exitCode: 2 }]
    };
    expect(deriveGateEquivalenceFingerprint(changedOutcomes)).not.toBe(fpBase);
  });

  it("validates and rejects unknown fields or malformed records", () => {
    expect(() => validateGateSemanticSnapshot(null)).toThrow(/must be a record/);
    expect(() => validateGateSemanticSnapshot({ ...base, unknownKey: 1 })).toThrow(/Unknown field/);
    expect(() => validateGateSemanticSnapshot({ ...base, status: "" })).toThrow(/non-empty string/);
    expect(() => validateGateSemanticSnapshot({ ...base, openObligationIds: "not_array" })).toThrow(/must be an array/);
  });
});
