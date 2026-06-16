import { describe, expect, it } from "vitest";
import type { RepairPlan } from "../../src/policy/repair-plan.js";
import type { Verdict } from "../../src/contracts/types.js";
import { formatReport } from "../../src/adapters/pi-shadow/report.js";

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

function repairPlan(overrides: Partial<RepairPlan> = {}): RepairPlan {
  return {
    repairPlanVersion: "0.9",
    runId: "report-run",
    createdAt: "2026-06-11T00:00:00.000Z",
    sourceLedger: "ledger.json",
    sourceVerdict: "failed",
    summary: {
      status: "actions_required",
      itemCount: 2,
      highPriorityCount: 1
    },
    items: [
      {
        id: "repair-1",
        obligationId: "verification_passed",
        obligationTitle: "Verification passed",
        gapType: "verification_failed",
        blocking: true,
        priority: "high",
        owner: "host",
        nextEvidenceNeeded: "A passing verification run with exit code 0.",
        recommendedActions: ["Fix the failure and rerun verification."],
        forbiddenShortcuts: ["do not mark verification passed without exit code zero"],
        reason: "The declared verification command exited with code 1."
      },
      {
        id: "repair-2",
        obligationId: "manifest_verification_executed_when_manifest_declares_commands",
        obligationTitle: "Manifest verification executed",
        gapType: "captured_command_mismatch",
        blocking: false,
        priority: "medium",
        owner: "verifier",
        nextEvidenceNeeded: "Capture npm test exactly.",
        recommendedActions: ["Run the declared command."],
        forbiddenShortcuts: ["do not satisfy a declared command with a different captured command"],
        reason: "Captured command does not match task.json."
      }
    ],
    ...overrides
  };
}

describe("Repair Plan report projection", () => {
  it("includes repair plan summary and item details when repair-plan.json exists", async () => {
    const report = formatReport(verdict, { repairPlan: repairPlan() });

    expect(report).toContain("## Repair Plan");
    expect(report).toContain("Repair items: 2");
    expect(report).toContain("Blocking repair items: 1");
    expect(report).toContain("Source verdict: failed");
    expect(report).toContain("Top proof gaps: verification_failed=1, captured_command_mismatch=1");
    expect(report).toContain("- verification_passed: verification_failed, owner host, priority high");
    expect(report).toContain("Next evidence needed: A passing verification run with exit code 0.");
    expect(report).toContain("Forbidden shortcuts: do not mark verification passed without exit code zero");
  });

  it("shows no action needed for an empty repair plan", async () => {
    const report = formatReport(verdict, {
      repairPlan: repairPlan({
        sourceVerdict: "proven",
        summary: {
          status: "no_action_needed",
          itemCount: 0,
          highPriorityCount: 0
        },
        items: []
      })
    });

    expect(report).toContain("## Repair Plan");
    expect(report).toContain("Repair items: 0");
    expect(report).toContain("No repair actions are needed.");
  });

  it("keeps existing report shape when repair-plan.json is missing", async () => {
    const report = formatReport(verdict);

    expect(report).toContain("# NormProof Report");
    expect(report).not.toContain("## Repair Plan");
  });

  it("shows a warning for invalid repair-plan.json without crashing", async () => {
    const report = formatReport(verdict, {
      repairPlanValidationErrors: ["items must be an array."]
    });

    expect(report).toContain("## Repair Plan");
    expect(report).toContain("repair-plan.json is invalid");
    expect(report).toContain("items must be an array.");
  });
});
