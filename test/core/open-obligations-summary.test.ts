import { describe, expect, it, vi } from "vitest";
import { generateOpenObligationsSummary } from "../../src/core/open-obligations-summary.js";
import { validateOpenObligationsSummaryArtifact } from "../../src/contracts/artifacts/artifact-contracts.js";
import { evaluateScopeHealth, estimateTokenBudget, truncateItems } from "../../src/utils/scope-control.js";
import type { Verdict, VerdictStatus, Obligation } from "../../src/contracts/base/types.js";
import type { ProofObligationLedger } from "../../src/core/proof-ledger.js";
import type { EnforcementResult } from "../../src/policy/enforcement-result.js";
import type { RepairPlan } from "../../src/policy/repair-plan.js";
import { formatReport } from "../../src/runtime/report.js";
import { runSummaryOpenCli } from "../../src/adapters/pi-shadow/cli/open-obligations-summary-cli.js";
import { join } from "node:path";
import { mkdir, writeFile, readFile, rm } from "node:fs/promises";

function createMockVerdict(status: VerdictStatus, obligations: Obligation[] = []): Verdict {
  return {
    runId: "mock-run-id",
    status,
    summary: "Mock run summary",
    evidence: [
      {
        id: "mock-ev",
        kind: "host_final_answer",
        path: "evidence/pi-final-answer.md",
        authority: "A4",
        summary: "Mock final answer"
      }
    ],
    obligations
  };
}

function createMockLedger(): ProofObligationLedger {
  return {
    version: "0.8",
    runId: "mock-run-id",
    generatedAt: "2026-06-11T00:00:00.000Z",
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
      items: [
        {
          id: "mock-ev",
          kind: "host_final_answer",
          path: "evidence/pi-final-answer.md",
          authority: "A4",
          present: true,
          createdBy: "host",
          summary: "Mock final answer"
        }
      ],
      summary: {
        presentCount: 1,
        missingCount: 0,
        byAuthority: { A4: 1 }
      }
    },
    obligations: [],
    evidenceBindings: [
      {
        obligationId: "ob-1",
        requiredEvidenceKind: "host_final_answer",
        bindingStatus: "bound",
        requiredAuthority: "A4",
        reason: "bound"
      }
    ],
    proofGaps: [
      {
        obligationId: "ob-2",
        kind: "missing_evidence",
        reason: "Mock proof gap",
        requiredEvidenceKind: "verification_exit_code"
      }
    ],
    summary: {
      statusCounts: {
        satisfied: 1,
        open: 1,
        failed: 0,
        not_proven: 0,
        waived: 0
      },
      openCount: 1,
      failedCount: 0,
      proofGapCount: 1,
      obligationFirings: {}
    },
    derivation: {
      verdictStatus: "partial",
      blockingProblemCount: 1,
      failedBlockingObligationCount: 0,
      missingBlockingObligationCount: 1,
      blockingProofGapCount: 1,
      failedBlockingProofGapCount: 0,
      summary: "1 blocking problem open",
      ledgerStatus: "open",
      inputVerdictStatus: "partial"
    }
  };
}

function createMockEnforcement(status: VerdictStatus): EnforcementResult {
  return {
    enforcementVersion: "0.10",
    runId: "mock-run-id",
    mode: "shadow",
    sourceVerdict: status,
    wouldBlock: status !== "proven",
    didBlock: false,
    exitCode: 0,
    reason: "Shadow mode evaluation",
    openBlockingObligationCount: status !== "proven" ? 1 : 0,
    openBlockingObligations: status !== "proven" ? [
      {
        id: "ob-2",
        title: "Mock open obligation",
        status: "missing",
        reason: "Evidence missing"
      }
    ] : [],
    proofGapSummary: [],
    repairPlanAvailable: false,
    createdAt: "2026-06-11T00:00:00.000Z"
  };
}

function createMockRepairPlan(): RepairPlan {
  return {
    repairPlanVersion: "0.9",
    runId: "mock-run-id",
    createdAt: "2026-06-11T00:00:00.000Z",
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
        obligationId: "ob-2",
        obligationTitle: "Mock open obligation",
        gapType: "missing_evidence",
        blocking: true,
        priority: "high",
        owner: "host",
        nextEvidenceNeeded: "verification_exit_code",
        recommendedActions: ["Provide verification exit code"],
        forbiddenShortcuts: [],
        reason: "Evidence is missing"
      }
    ]
  };
}

describe("scope-control core logic", () => {
  it("evaluates scope health correctly under threshold", async () => {
    const health = evaluateScopeHealth(2, 3, 1, 5);
    expect(health.capacityStatus).toBe("healthy");
    expect(health.isTruncated).toBe(false);
  });

  it("evaluates scope health correctly over threshold", async () => {
    const health = evaluateScopeHealth(6, 3, 1, 5);
    expect(health.capacityStatus).toBe("warning");
    expect(health.isTruncated).toBe(true);
  });

  it("evaluates scope health correctly when highly exceeded", async () => {
    const health = evaluateScopeHealth(16, 2, 2, 5);
    expect(health.capacityStatus).toBe("exceeded");
    expect(health.isTruncated).toBe(true);
  });

  it("truncates items correctly keeping priority", async () => {
    const items = [
      { id: "1", priority: "low" as const },
      { id: "2", priority: "high" as const },
      { id: "3", priority: "medium" as const }
    ];
    const prioritizeFn = (a: typeof items[0], b: typeof items[0]) => {
      const ranks = { high: 0, medium: 1, low: 2 };
      return ranks[a.priority] - ranks[b.priority];
    };
    const result = truncateItems(items, 2, prioritizeFn);
    expect(result.items.map(i => i.id)).toEqual(["2", "3"]);
    expect(result.truncatedCount).toBe(1);
  });

  it("estimates token budget correctly", async () => {
    const lowBudget = estimateTokenBudget(1, 1);
    expect(lowBudget.estimatedCategory).toBe("low");
    expect(lowBudget.recommendedLimit).toBe(2000);

    const highBudget = estimateTokenBudget(6, 4);
    expect(highBudget.estimatedCategory).toBe("high");
    expect(highBudget.recommendedLimit).toBe(8000);
  });
});

describe("open obligations summary generation and schema validation", () => {
  it("generates summary for proven run", async () => {
    const verdict = createMockVerdict("proven", [
      { id: "final_answer_exists", title: "Final answer exists", blocking: true, status: "satisfied", evidenceIds: ["final_answer"], reason: "Answer captured" }
    ]);
    const summary = generateOpenObligationsSummary({ verdict });

    expect(summary.sourceVerdict).toBe("proven");
    expect(summary.openBlockingObligationCount).toBe(0);
    expect(summary.openBlockingObligations).toEqual([]);
    expect(summary.topProofGaps).toEqual([]);
    expect(summary.nextEvidenceNeeded).toEqual([]);

    const validation = validateOpenObligationsSummaryArtifact(summary);
    expect(validation.status).toBe("pass");
  });

  it("generates summary for failed run with open obligations", async () => {
    const verdict = createMockVerdict("failed", [
      { id: "verification_passed", title: "Verification passed", blocking: true, status: "failed", evidenceIds: [], reason: "Verification exited with code 1" }
    ]);
    const ledger = createMockLedger();
    ledger.proofGaps = [
      { obligationId: "verification_passed", kind: "verification_failed", reason: "Exit code non-zero", requiredEvidenceKind: "verification_exit_code" }
    ];
    const enforcement = createMockEnforcement("failed");
    const repairPlan = createMockRepairPlan();

    const summary = generateOpenObligationsSummary({ verdict, ledger, enforcement, repairPlan });

    expect(summary.sourceVerdict).toBe("failed");
    expect(summary.openBlockingObligationCount).toBe(1);
    expect(summary.openBlockingObligations[0]).toMatchObject({
      obligationId: "verification_passed",
      status: "failed",
      topGapTypes: ["verification_failed"],
      neededEvidence: ["verification_exit_code"]
    });

    const validation = validateOpenObligationsSummaryArtifact(summary);
    expect(validation.status).toBe("pass");
  });

  it("generates summary for partial/not_proven run", async () => {
    const verdict = createMockVerdict("partial", [
      { id: "final_answer_exists", title: "Final answer exists", blocking: true, status: "satisfied", evidenceIds: ["final_answer"], reason: "Answer captured" },
      { id: "verification_passed", title: "Verification passed", blocking: true, status: "missing", evidenceIds: [], reason: "No verification run captured" }
    ]);
    const ledger = createMockLedger();

    const summary = generateOpenObligationsSummary({ verdict, ledger });
    expect(summary.sourceVerdict).toBe("partial");
    expect(summary.openBlockingObligationCount).toBe(1);
    expect(summary.openBlockingObligations[0].status).toBe("missing");

    const validation = validateOpenObligationsSummaryArtifact(summary);
    expect(validation.status).toBe("pass");
  });

  it("uses requiredEvidenceId fields as concrete needed evidence names", async () => {
    const verdict = createMockVerdict("partial", [
      { id: "claims_trace_to_data", title: "Claims trace to data", blocking: true, status: "missing", evidenceIds: [], reason: "Claim support evidence is missing" }
    ]);
    const ledger = createMockLedger();
    ledger.proofGaps = [
      {
        obligationId: "claims_trace_to_data",
        kind: "missing_evidence",
        reason: "Claim support evidence is missing.",
        requiredEvidenceId: "claim_map"
      },
      {
        obligationId: "claims_trace_to_data",
        kind: "missing_evidence",
        reason: "Calculation support evidence is missing.",
        requiredEvidenceId: "calculation_artifact"
      }
    ];
    ledger.evidenceBindings = [];

    const summary = generateOpenObligationsSummary({ verdict, ledger });

    expect(summary.openBlockingObligations[0]).toMatchObject({
      obligationId: "claims_trace_to_data",
      neededEvidence: ["claim_map", "calculation_artifact"]
    });
    expect(summary.nextEvidenceNeeded).toEqual(["claim_map", "calculation_artifact"]);

    const validation = validateOpenObligationsSummaryArtifact(summary);
    expect(validation.status).toBe("pass");
  });

  it("gracefully falls back when repair-plan.json is missing", async () => {
    const verdict = createMockVerdict("partial", [
      { id: "verification_passed", title: "Verification passed", blocking: true, status: "missing", evidenceIds: [], reason: "No verification run captured" }
    ]);
    const ledger = createMockLedger();
    const enforcement = createMockEnforcement("partial");

    const summary = generateOpenObligationsSummary({ verdict, ledger, enforcement });
    expect(summary.repairItemSummaries).toEqual([]);
    expect(summary.artifactPaths.repairPlan).toBeUndefined();

    const validation = validateOpenObligationsSummaryArtifact(summary);
    expect(validation.status).toBe("pass");
  });

  it("gracefully falls back when enforcement.json is missing", async () => {
    const verdict = createMockVerdict("partial", [
      { id: "verification_passed", title: "Verification passed", blocking: true, status: "missing", evidenceIds: [], reason: "No verification run captured" }
    ]);
    const ledger = createMockLedger();

    const summary = generateOpenObligationsSummary({ verdict, ledger });
    expect(summary.enforcementMode).toBe("shadow");
    expect(summary.wouldBlock).toBe(true);
    expect(summary.didBlock).toBe(false);
    expect(summary.artifactPaths.enforcement).toBeUndefined();

    const validation = validateOpenObligationsSummaryArtifact(summary);
    expect(validation.status).toBe("pass");
  });

  it("bounded summary does not include full ledger or full verification output", async () => {
    const verdict = createMockVerdict("failed", [
      { id: "ob-1", title: "Ob 1", blocking: true, status: "failed", evidenceIds: [], reason: "failed" }
    ]);
    const ledger = createMockLedger();
    // large proof gaps list to check truncation
    ledger.proofGaps = Array.from({ length: 20 }, (_, i) => ({
      obligationId: "ob-1",
      kind: "verification_failed",
      reason: "Large reason text " + "a".repeat(100),
      evidenceId: "large-ev-" + i
    }));

    const summary = generateOpenObligationsSummary({ verdict, ledger });
    expect(summary.topProofGaps.length).toBeLessThanOrEqual(5);
    expect(summary.scopeHints.isTruncated).toBe(true);
    expect(JSON.stringify(summary).length).toBeLessThan(JSON.stringify(ledger).length);
  });

  it("ensures source assets are not mutated (purity test)", async () => {
    const verdict = createMockVerdict("failed", [
      { id: "ob-1", title: "Ob 1", blocking: true, status: "failed", evidenceIds: [], reason: "failed" }
    ]);
    const verdictCopy = JSON.parse(JSON.stringify(verdict));
    const ledger = createMockLedger();
    const ledgerCopy = JSON.parse(JSON.stringify(ledger));
    const enforcement = createMockEnforcement("failed");
    const enforcementCopy = JSON.parse(JSON.stringify(enforcement));

    generateOpenObligationsSummary({ verdict, ledger, enforcement });

    expect(verdict).toEqual(verdictCopy);
    expect(ledger).toEqual(ledgerCopy);
    expect(enforcement).toEqual(enforcementCopy);
  });
});

describe("report projection and CLI command integration", () => {
  it("includes summary section in report when summary exists", async () => {
    const verdict = createMockVerdict("partial");
    const summary = generateOpenObligationsSummary({ verdict });
    const reportText = formatReport(verdict, { openObligationsSummary: summary });

    expect(reportText).toContain("## Open Obligations Summary");
    expect(reportText).toContain("Capacity status:");
    expect(reportText).toContain("Estimated token budget:");
  });

  it("works via CLI on a run directory", async () => {
    const tempDir = join(".", "test-temp-run");
    await mkdir(tempDir, { recursive: true });

    const verdict = createMockVerdict("failed", [
      { id: "verification_passed", title: "Verification passed", blocking: true, status: "failed", evidenceIds: [], reason: "Exited 1" }
    ]);
    const ledger = createMockLedger();

    await writeFile(join(tempDir, "verdict.json"), JSON.stringify(verdict, null, 2));
    await writeFile(join(tempDir, "ledger.json"), JSON.stringify(ledger, null, 2));

    // capture console.log output
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    try {
      await runSummaryOpenCli(tempDir);

      const summaryText = await readFile(join(tempDir, "open-obligations-summary.json"), "utf8");
      const summary = JSON.parse(summaryText);
      expect(summary.summaryVersion).toBe("0.10.1");
      expect(summary.runId).toBe("mock-run-id");

      expect(logSpy).toHaveBeenCalledWith(expect.stringContaining("Open Obligations Summary generated successfully"));
    } finally {
      logSpy.mockRestore();
      await rm(tempDir, { recursive: true, force: true });
    }
  });
});
