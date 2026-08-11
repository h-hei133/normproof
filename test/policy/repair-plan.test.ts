import { describe, expect, it } from "vitest";
import {
  REPAIR_PLAN_SCHEMA_ID,
  validateRepairPlanArtifact
} from "../../src/contracts/artifacts/artifact-contracts.js";
import { generateRepairPlan } from "../../src/policy/repair-plan.js";
import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";
import type { ProofGap, ProofGapKind } from "../../src/core/proof-gaps.js";

const stableTimestamp = "2026-06-11T00:00:00.000Z";

function ledgerWithGap(
  gap: ProofGap,
  options: {
    obligationId?: string;
    obligationTitle?: string;
    obligationStatus?: "open" | "failed";
    binding?: ProofObligationLedger["evidenceBindings"][number];
  } = {}
): ProofObligationLedger {
  const obligationId = options.obligationId ?? gap.obligationId;
  const obligationStatus = options.obligationStatus ?? "open";

  return {
    version: "0.8",
    runId: "repair-run",
    generatedAt: stableTimestamp,
    schemaContracts: {
      version: "0.8.1",
      ledger: {
        artifactPath: "ledger.json",
        schemaId: "https://normproof.local/schemas/ledger-v0.8.schema.json",
        schemaVersion: "0.8",
        validationStatus: "pass",
        errors: []
      },
      validationResults: []
    },
    evidenceRegistry: {
      version: "0.8",
      items: [],
      summary: {
        presentCount: 0,
        missingCount: 0,
        byAuthority: {}
      }
    },
    obligations: [
      {
        id: obligationId,
        title: options.obligationTitle ?? "Verification evidence is available",
        status: obligationStatus,
        blocking: true,
        requiredAuthority: "A0",
        providedAuthorities: [],
        evidenceIds: [],
        reason: gap.reason
      }
    ],
    evidenceBindings: options.binding ? [options.binding] : [],
    proofGaps: [gap],
    summary: {
      statusCounts: {
        open: obligationStatus === "open" ? 1 : 0,
        satisfied: 0,
        failed: obligationStatus === "failed" ? 1 : 0,
        not_proven: 0,
        waived: 0
      },
      openCount: obligationStatus === "open" ? 1 : 0,
      failedCount: obligationStatus === "failed" ? 1 : 0,
      proofGapCount: 1,
      obligationFirings: {}
    },
    derivation: {
      verdictStatus: obligationStatus === "failed" ? "failed" : "partial",
      blockingProblemCount: 1,
      failedBlockingObligationCount: obligationStatus === "failed" ? 1 : 0,
      missingBlockingObligationCount: obligationStatus === "open" ? 1 : 0,
      blockingProofGapCount: 1,
      failedBlockingProofGapCount: obligationStatus === "failed" ? 1 : 0,
      summary: "A blocking proof gap remains.",
      ledgerStatus: obligationStatus,
      inputVerdictStatus: obligationStatus === "failed" ? "failed" : "partial"
    }
  };
}

function gap(kind: ProofGapKind, reason: string, context: Partial<ProofGap> = {}): ProofGap {
  return {
    obligationId: "verification_command_captured",
    kind,
    reason,
    ...context
  };
}

describe("generateRepairPlan", () => {
  it("creates an actionable plan for missing evidence proof gaps", async () => {
    const plan = generateRepairPlan(
      ledgerWithGap(
        gap("missing_evidence", "No verification command was captured.", {
          requiredEvidenceKind: "verification_command"
        })
      ),
      { createdAt: stableTimestamp }
    );

    expect(plan).toMatchObject({
      repairPlanVersion: "0.9",
      runId: "repair-run",
      createdAt: stableTimestamp,
      sourceLedger: "ledger.json",
      sourceVerdict: "partial",
      summary: {
        status: "actions_required",
        itemCount: 1,
        highPriorityCount: 1
      }
    });
    expect(plan.items[0]).toMatchObject({
      id: "repair-1",
      obligationId: "verification_command_captured",
      gapType: "missing_evidence",
      owner: "verifier",
      priority: "high",
      nextEvidenceNeeded: expect.stringContaining("verification_command"),
      recommendedActions: expect.arrayContaining([
        expect.stringContaining("Capture the missing evidence")
      ]),
      forbiddenShortcuts: expect.arrayContaining([
        "do not use final answer text as deterministic evidence"
      ]),
      reason: "No verification command was captured."
    });
  });

  it("creates an actionable plan for verification failed proof gaps", async () => {
    const plan = generateRepairPlan(
      ledgerWithGap(
        gap("verification_failed", "The declared verification command exited with code 1.", {
          obligationId: "verification_passed",
          evidenceId: "verification_exit_code"
        }),
        {
          obligationId: "verification_passed",
          obligationTitle: "Verification command passed",
          obligationStatus: "failed"
        }
      ),
      { createdAt: stableTimestamp }
    );

    expect(plan.items[0]).toMatchObject({
      obligationId: "verification_passed",
      obligationTitle: "Verification command passed",
      gapType: "verification_failed",
      owner: "host",
      priority: "high",
      nextEvidenceNeeded: expect.stringContaining("exit code 0"),
      forbiddenShortcuts: expect.arrayContaining([
        "do not mark verification passed without exit code zero"
      ])
    });
  });

  it("creates an actionable plan for captured command mismatch proof gaps", async () => {
    const plan = generateRepairPlan(
      ledgerWithGap(
        gap("captured_command_mismatch", "Captured command does not match task.json.", {
          obligationId: "manifest_verification_executed_when_manifest_declares_commands",
          declaredCommand: "npm test",
          evidenceId: "verification_command"
        }),
        {
          obligationId: "manifest_verification_executed_when_manifest_declares_commands",
          binding: {
            obligationId: "manifest_verification_executed_when_manifest_declares_commands",
            requiredEvidenceKind: "verification_command",
            evidenceId: "verification_command",
            bindingStatus: "mismatched",
            authority: "A0",
            requiredAuthority: "A0",
            reason: "Captured command does not match task.json.",
            declaredCommand: "npm test",
            matchedCommand: "npm run build"
          }
        }
      ),
      { createdAt: stableTimestamp }
    );

    expect(plan.items[0]).toMatchObject({
      gapType: "captured_command_mismatch",
      bindingId: "binding-1",
      owner: "verifier",
      nextEvidenceNeeded: expect.stringContaining("npm test"),
      forbiddenShortcuts: expect.arrayContaining([
        "do not satisfy a declared command with a different captured command"
      ])
    });
  });

  it("creates an actionable plan for unexpected mutation proof gaps", async () => {
    const plan = generateRepairPlan(
      ledgerWithGap(
        gap("unexpected_mutation", "git diff contains file changes for a read-only task.", {
          obligationId: "no_file_mutation_when_requested",
          evidenceId: "git_diff"
        }),
        {
          obligationId: "no_file_mutation_when_requested",
          obligationTitle: "No files were modified when the task requested no modification",
          obligationStatus: "failed"
        }
      ),
      { createdAt: stableTimestamp }
    );

    expect(plan.items[0]).toMatchObject({
      gapType: "unexpected_mutation",
      owner: "host",
      priority: "high",
      nextEvidenceNeeded: expect.stringContaining("git diff"),
      forbiddenShortcuts: expect.arrayContaining([
        "do not ignore unexpected file changes"
      ])
    });
  });

  it("returns an empty no-op plan for a proven ledger", async () => {
    const ledger = ledgerWithGap(gap("missing_evidence", "unused"));
    ledger.proofGaps = [];
    ledger.obligations[0] = {
      ...ledger.obligations[0],
      status: "satisfied",
      reason: "All required evidence is present."
    };
    ledger.summary = {
      statusCounts: {
        open: 0,
        satisfied: 1,
        failed: 0,
        not_proven: 0,
        waived: 0
      },
      openCount: 0,
      failedCount: 0,
      proofGapCount: 0,
      obligationFirings: {}
    };
    ledger.derivation = {
      ...ledger.derivation,
      verdictStatus: "proven",
      blockingProblemCount: 0,
      failedBlockingObligationCount: 0,
      missingBlockingObligationCount: 0,
      blockingProofGapCount: 0,
      failedBlockingProofGapCount: 0,
      ledgerStatus: "satisfied",
      inputVerdictStatus: "proven"
    };

    const plan = generateRepairPlan(ledger, { createdAt: stableTimestamp });

    expect(plan.summary).toMatchObject({
      status: "no_action_needed",
      itemCount: 0,
      highPriorityCount: 0
    });
    expect(plan.items).toEqual([]);
  });

  it("does not alter ledger verdict derivation", async () => {
    const ledger = ledgerWithGap(
      gap("verification_failed", "The declared verification command exited with code 1.", {
        obligationId: "verification_passed"
      }),
      {
        obligationId: "verification_passed",
        obligationStatus: "failed"
      }
    );
    const originalDerivation = structuredClone(ledger.derivation);

    generateRepairPlan(ledger, { createdAt: stableTimestamp });

    expect(ledger.derivation).toEqual(originalDerivation);
  });
});

describe("repair-plan artifact contract", () => {
  it("passes a valid repair plan artifact", async () => {
    const plan = generateRepairPlan(
      ledgerWithGap(gap("missing_verification_command", "No verification command was captured.")),
      { createdAt: stableTimestamp }
    );
    const result = validateRepairPlanArtifact(plan, "repair-plan.json");

    expect(result).toEqual({
      artifactPath: "repair-plan.json",
      schemaId: REPAIR_PLAN_SCHEMA_ID,
      schemaVersion: "0.9",
      status: "pass",
      errors: []
    });
  });

  it("accepts every current proof gap kind in repair plan validation", async () => {
    const kinds: ProofGapKind[] = [
      "missing_evidence",
      "missing_verification_command",
      "missing_verification_output",
      "missing_verification_exit_code",
      "captured_command_mismatch",
      "declared_command_not_executed",
      "verification_failed",
      "untrusted_evidence",
      "mutation_not_accounted",
      "unexpected_mutation",
      "unauthorized_mutation",
      "insufficient_final_answer_claim",
      "weak_evidence",
      "stale_evidence",
      "irrelevant_evidence",
      "contradictory_evidence",
      "untrusted_source",
      "artifact_unbound",
      "human_authority_required",
      "missing_file",
      "unreadable_file",
      "oversized_file",
      "invalid_content"
    ];

    for (const kind of kinds) {
      const obligationStatus = kind === "verification_failed" ? "failed" : "open";
      const plan = generateRepairPlan(
        ledgerWithGap(
          gap(kind, `Proof gap ${kind} remains.`, {
            claimId: "claim_revenue_change",
            requiredEvidenceId: "calculation_artifact"
          }),
          { obligationStatus }
        ),
        { createdAt: stableTimestamp }
      );
      const result = validateRepairPlanArtifact(plan, `${kind}-repair-plan.json`);

      expect(result.status, kind).toBe("pass");
      expect(result.errors, kind).toEqual([]);
      expect(plan.items[0]).toMatchObject({
        claimId: "claim_revenue_change",
        gapType: kind
      });
    }
  });

  it("fails repair plans with invalid items", async () => {
    const result = validateRepairPlanArtifact(
      {
        repairPlanVersion: "0.9",
        runId: "repair-run",
        createdAt: stableTimestamp,
        sourceLedger: "ledger.json",
        sourceVerdict: "partial",
        summary: {
          status: "actions_required",
          itemCount: 1,
          highPriorityCount: 1
        },
        items: [
          {
            id: "repair-1",
            obligationId: "verification_command_captured",
            obligationTitle: "Verification command was captured",
            gapType: "missing_evidence",
            blocking: true,
            priority: "urgent",
            owner: "agent",
            nextEvidenceNeeded: "Capture verification evidence.",
            recommendedActions: [],
            forbiddenShortcuts: [],
            reason: "No evidence."
          }
        ]
      },
      "repair-plan.json"
    );

    expect(result.status).toBe("fail");
    expect(result.errors).toContain("items[0].owner must be one of: host, human, verifier.");
    expect(result.errors).toContain("items[0].priority must be one of: high, medium, low.");
    expect(result.errors).toContain("items[0].recommendedActions must be a non-empty array of strings.");
    expect(result.errors).toContain("items[0].forbiddenShortcuts must be a non-empty array of strings.");
  });
});
