import { describe, expect, it } from "vitest";
import { evaluateEnforcement } from "../../src/policy/enforcement-policy.js";
import type { EnforcementMode } from "../../src/policy/enforcement-mode.js";
import type { Verdict, VerdictStatus } from "../../src/contracts/base/types.js";

function verdict(status: VerdictStatus): Verdict {
  return {
    runId: "enforcement-run",
    status,
    summary: `${status} verdict`,
    evidence: [],
    obligations:
      status === "proven"
        ? [
            {
              id: "verification_passed",
              title: "Verification passed",
              blocking: true,
              status: "satisfied",
              evidenceIds: ["verification_exit_code"],
              reason: "Verification passed."
            }
          ]
        : [
            {
              id: "verification_passed",
              title: "Verification passed",
              blocking: true,
              status: status === "failed" ? "failed" : "missing",
              evidenceIds: status === "failed" ? ["verification_exit_code"] : [],
              reason:
                status === "failed"
                  ? "The captured verification exit code is 1."
                  : "No passing verification evidence was captured."
            },
            {
              id: "final_answer_exists",
              title: "Host produced a final answer",
              blocking: true,
              status: "satisfied",
              evidenceIds: ["final_answer"],
              reason: "A final answer was captured."
            }
          ]
  };
}

describe("enforcement policy", () => {
  it.each<EnforcementMode>(["shadow", "advisory"])(
    "records that %s mode would block failed proof without blocking",
    (mode) => {
      const result = evaluateEnforcement(verdict("failed"), {
        mode,
        repairPlanAvailable: true,
        createdAt: "2026-06-11T00:00:00.000Z"
      });

      expect(result).toMatchObject({
        enforcementVersion: "0.10",
        runId: "enforcement-run",
        mode,
        sourceVerdict: "failed",
        wouldBlock: true,
        didBlock: false,
        exitCode: 0,
        openBlockingObligationCount: 1,
        repairPlanAvailable: true
      });
      expect(result.openBlockingObligations).toEqual([
        expect.objectContaining({
          id: "verification_passed",
          status: "failed"
        })
      ]);
      expect(result.proofGapSummary).toEqual([
        "verification_passed: failed - The captured verification exit code is 1."
      ]);
    }
  );

  it("blocks failed proof in blocking mode", async () => {
    const result = evaluateEnforcement(verdict("failed"), {
      mode: "blocking",
      repairPlanAvailable: false,
      createdAt: "2026-06-11T00:00:00.000Z"
    });

    expect(result).toMatchObject({
      mode: "blocking",
      sourceVerdict: "failed",
      wouldBlock: true,
      didBlock: true,
      exitCode: 1,
      openBlockingObligationCount: 1,
      repairPlanAvailable: false
    });
  });

  it.each<VerdictStatus>(["failed", "not_proven"])(
    "blocks %s proof in blocking mode",
    (sourceVerdict) => {
      const result = evaluateEnforcement(verdict(sourceVerdict), {
        mode: "blocking",
        repairPlanAvailable: false,
        createdAt: "2026-06-11T00:00:00.000Z"
      });

      expect(result.sourceVerdict).toBe(sourceVerdict);
      expect(result.didBlock).toBe(true);
      expect(result.exitCode).toBe(1);
    }
  );

  it("does not block partial proof in blocking mode, because only advisory obligations are open", () => {
    const result = evaluateEnforcement(verdict("partial"), {
      mode: "blocking",
      repairPlanAvailable: false,
      createdAt: "2026-06-11T00:00:00.000Z"
    });

    expect(result.sourceVerdict).toBe("partial");
    expect(result.didBlock).toBe(false);
    expect(result.wouldBlock).toBe(false);
    expect(result.exitCode).toBe(0);
    expect(result.reason).toContain("advisory");
  });

  it("does not block proven proof in blocking mode", async () => {
    const result = evaluateEnforcement(verdict("proven"), {
      mode: "blocking",
      repairPlanAvailable: false,
      createdAt: "2026-06-11T00:00:00.000Z"
    });

    expect(result).toMatchObject({
      sourceVerdict: "proven",
      wouldBlock: false,
      didBlock: false,
      exitCode: 0,
      openBlockingObligationCount: 0,
      proofGapSummary: []
    });
  });
});
