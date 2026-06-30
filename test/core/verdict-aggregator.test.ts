import { describe, expect, it } from "vitest";
import { deriveVerdict } from "../../src/core/verdict-aggregator.js";
import type { ProofGap } from "../../src/core/proof-gaps.js";
import type { Obligation } from "../../src/contracts/base/types.js";

function obligation(overrides: Partial<Obligation> = {}): Obligation {
  return {
    id: "verification_passed",
    title: "Verification command passed",
    blocking: true,
    status: "satisfied",
    evidenceIds: ["verification_exit_code"],
    reason: "The captured verification exit code is 0.",
    ...overrides
  };
}

function gap(overrides: Partial<ProofGap> = {}): ProofGap {
  return {
    obligationId: "verification_passed",
    kind: "missing_evidence",
    reason: "No verification exit code was captured.",
    ...overrides
  };
}

describe("verdict aggregator", () => {
  it("derives proven when all blocking obligations are satisfied and no blocking proof gaps remain", async () => {
    const derivation = await deriveVerdict([obligation()]);

    expect(derivation.verdictStatus).toBe("proven");
    expect(derivation.blockingProblemCount).toBe(0);
    expect(derivation.blockingProofGapCount).toBe(0);
  });

  it("derives failed when any blocking obligation failed", async () => {
    const derivation = await deriveVerdict([
      obligation({
        status: "failed",
        reason: "The captured verification exit code is 1."
      })
    ]);

    expect(derivation.verdictStatus).toBe("failed");
    expect(derivation.failedBlockingObligationCount).toBe(1);
  });

  it("derives not_proven when blocking proof is missing but some evidence is satisfied", async () => {
    const derivation = await deriveVerdict([
      obligation(),
      obligation({
        id: "verification_command_captured",
        status: "missing",
        evidenceIds: [],
        reason: "No verification command was captured."
      })
    ]);

    expect(derivation.verdictStatus).toBe("not_proven");
    expect(derivation.missingBlockingObligationCount).toBe(1);
  });

  it("derives not_proven when no blocking obligation is satisfied", async () => {
    const derivation = await deriveVerdict([
      obligation({
        status: "missing",
        evidenceIds: [],
        reason: "No evidence was captured."
      })
    ]);

    expect(derivation.verdictStatus).toBe("not_proven");
  });

  it("does not derive proven when a satisfied blocking obligation still has an untrusted proof gap", async () => {
    const derivation = await deriveVerdict(
      [obligation()],
      [
        gap({
          kind: "untrusted_evidence",
          reason: "Required A0 evidence but received A4 evidence."
        })
      ]
    );

    expect(derivation.verdictStatus).toBe("not_proven");
    expect(derivation.blockingProofGapCount).toBe(1);
  });

  it("derives partial when all blocking obligations are satisfied but a non-blocking obligation is missing", async () => {
    const derivation = await deriveVerdict([
      obligation(),
      obligation({
        id: "optional_style_check",
        blocking: false,
        status: "missing",
        reason: "Optional check was not executed."
      })
    ]);

    expect(derivation.verdictStatus).toBe("partial");
  });
});
