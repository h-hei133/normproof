import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { recomputeVerdictFromLedger, hasWeakEvidence } from "./verdict-recomputer.js";

describe("independent verdict recomputer", () => {
  it("recomputes a tracked fixture ledger and confirms its recorded verdict", async () => {
    // A tracked fixture, not a local run output: this test must pass in a clean clone where
    // .normproof/out/ does not exist. The causal-logic-violation fixture carries a failed
    // blocking obligation (verification_passed) and derivation.verdictStatus "failed".
    const ledgerRaw = await readFile(
      join("test/fixtures/v0.13-data-analysis/causal-logic-violation/ledger.json"),
      "utf8"
    );
    const ledger = JSON.parse(ledgerRaw) as Record<string, unknown>;

    const recomputed = recomputeVerdictFromLedger(ledger);

    expect(recomputed.recomputedStatus).toBe("failed");
    expect(recomputed.blockingProblemCount).toBe(1);
    expect(recomputed.openObligationIds).toEqual(["verification_passed"]);
    expect(recomputed.matchesLedger).toBe(true);
    expect(recomputed.mismatches).toEqual([]);
  });
  it("recomputes a proven ledger correctly", () => {
    const provenLedger: Record<string, unknown> = {
      version: "0.8",
      runId: "run-proven",
      obligations: [
        {
          id: "ob_1",
          title: "First obligation",
          status: "satisfied",
          blocking: true,
          requiredAuthority: "A0",
          providedAuthorities: ["A0"],
          evidenceIds: ["ev_1"],
          reason: "Evidence is present."
        },
        {
          id: "ob_2",
          title: "Second obligation",
          status: "satisfied",
          blocking: false,
          requiredAuthority: "A1",
          providedAuthorities: ["A0"],
          evidenceIds: ["ev_2"],
          reason: "Evidence is present."
        }
      ],
      derivation: {
        verdictStatus: "proven",
        blockingProblemCount: 0
      }
    };

    const recomputed = recomputeVerdictFromLedger(provenLedger);
    expect(recomputed.recomputedStatus).toBe("proven");
    expect(recomputed.matchesLedger).toBe(true);
    expect(recomputed.blockingProblemCount).toBe(0);
    expect(recomputed.openObligationIds).toEqual([]);
  });

  it("recomputes a failed blocking ledger correctly", () => {
    const failedLedger: Record<string, unknown> = {
      version: "0.8",
      runId: "run-failed",
      obligations: [
        {
          id: "ob_cycle",
          title: "No cycles",
          status: "failed",
          blocking: true,
          requiredAuthority: "A0",
          providedAuthorities: ["A0"],
          evidenceIds: ["ev_graph"],
          reason: "Found dependency cycle"
        }
      ],
      derivation: {
        verdictStatus: "failed",
        blockingProblemCount: 1
      }
    };

    const recomputed = recomputeVerdictFromLedger(failedLedger);
    expect(recomputed.recomputedStatus).toBe("failed");
    expect(recomputed.matchesLedger).toBe(true);
    expect(recomputed.blockingProblemCount).toBe(1);
    expect(recomputed.openObligationIds).toEqual(["ob_cycle"]);
  });

  it("negative test: detects alteration of obligation status and flags derivation mismatch", () => {
    const alteredLedger: Record<string, unknown> = {
      version: "0.8",
      runId: "run-tampered",
      obligations: [
        {
          id: "ob_blocking",
          title: "Blocking check",
          status: "failed", // Tampered: obligation failed but derivation claims proven
          blocking: true,
          requiredAuthority: "A0",
          providedAuthorities: ["A0"],
          evidenceIds: ["ev_1"],
          reason: "Constraint violated"
        }
      ],
      derivation: {
        verdictStatus: "proven", // Stale or falsified derivation
        blockingProblemCount: 0
      }
    };

    const recomputed = recomputeVerdictFromLedger(alteredLedger);
    expect(recomputed.recomputedStatus).toBe("failed");
    expect(recomputed.matchesLedger).toBe(false);
    expect(recomputed.mismatches.some((m) => m.includes("Verdict status mismatch"))).toBe(true);
  });

  it("negative test: detects weak authority on blocking obligation and flags mismatch", () => {
    const weakAuthLedger: Record<string, unknown> = {
      version: "0.8",
      runId: "run-weak-auth",
      obligations: [
        {
          id: "ob_strict",
          title: "Strict deterministic check",
          status: "satisfied",
          blocking: true,
          requiredAuthority: "A0",
          providedAuthorities: ["A3"], // Weaker authority provided
          evidenceIds: ["ev_model_summary"],
          reason: "AI summary provided"
        }
      ],
      derivation: {
        verdictStatus: "proven",
        blockingProblemCount: 0
      }
    };

    const recomputed = recomputeVerdictFromLedger(weakAuthLedger);
    expect(recomputed.recomputedStatus).toBe("not_proven");
    expect(recomputed.matchesLedger).toBe(false);
    expect(recomputed.proofGaps).toContainEqual(
      expect.objectContaining({
        kind: "untrusted_evidence",
        obligationId: "ob_strict"
      })
    );
  });

  it("tests hasWeakEvidence rank order correctly", () => {
    expect(hasWeakEvidence("A1", ["A0"])).toBe(false); // A0 is stronger than A1
    expect(hasWeakEvidence("A0", ["A0"])).toBe(false); // Same rank
    expect(hasWeakEvidence("A0", ["A3"])).toBe(true);  // A3 is weaker than A0
    expect(hasWeakEvidence("A1", ["A2", "A3"])).toBe(true); // Both weaker
    expect(hasWeakEvidence("A1", [])).toBe(false); // Empty provided
  });
});
