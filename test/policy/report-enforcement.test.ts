import { describe, expect, it } from "vitest";
import { formatReport } from "../../src/adapters/pi-shadow/report.js";
import type { EnforcementResult } from "../../src/policy/enforcement-result.js";
import type { Verdict } from "../../src/contracts/types.js";

const verdict: Verdict = {
  runId: "report-run",
  status: "failed",
  summary: "Verification failed.",
  evidence: [],
  obligations: [
    {
      id: "verification_passed",
      title: "Verification passed",
      blocking: true,
      status: "failed",
      evidenceIds: ["verification_exit_code"],
      reason: "The captured verification exit code is 1."
    }
  ]
};

const enforcement: EnforcementResult = {
  enforcementVersion: "0.10",
  runId: "report-run",
  mode: "blocking",
  sourceVerdict: "failed",
  wouldBlock: true,
  didBlock: true,
  exitCode: 1,
  reason: "Blocking mode blocks failed proof verdicts.",
  openBlockingObligationCount: 1,
  openBlockingObligations: [
    {
      id: "verification_passed",
      title: "Verification passed",
      status: "failed",
      reason: "The captured verification exit code is 1."
    }
  ],
  proofGapSummary: ["verification_passed: failed - The captured verification exit code is 1."],
  repairPlanAvailable: true,
  createdAt: "2026-06-11T00:00:00.000Z"
};

describe("Enforcement report projection", () => {
  it("includes enforcement summary when enforcement.json exists", async () => {
    const report = formatReport(verdict, { enforcement });

    expect(report).toContain("## Enforcement");
    expect(report).toContain("Mode: blocking");
    expect(report).toContain("Source verdict: failed");
    expect(report).toContain("Would block: yes");
    expect(report).toContain("Did block: yes");
    expect(report).toContain("Reason: Blocking mode blocks failed proof verdicts.");
    expect(report).toContain("Open blocking obligations: 1");
    expect(report).toContain("Repair plan available: yes");
  });

  it("keeps existing report shape when enforcement.json is missing", async () => {
    const report = formatReport(verdict);

    expect(report).toContain("# NormProof Report");
    expect(report).not.toContain("## Enforcement");
  });
});
