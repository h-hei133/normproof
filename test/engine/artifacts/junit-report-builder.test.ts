import { describe, expect, it } from "vitest";
import { formatJunitReport, JUNIT_SUITE_NAME } from "../../../src/engine/artifacts/junit-report-builder.js";
import type { OpenObligationsSummary } from "../../../src/core/open-obligations-summary.js";
import type { Verdict } from "../../../src/contracts/base/types.js";

describe("junit report builder", () => {
  const sampleSummary: OpenObligationsSummary = {
    summaryVersion: "0.10.1",
    runId: "run-1",
    sourceVerdict: "failed",
    enforcementMode: "advisory",
    wouldBlock: true,
    didBlock: false,
    openBlockingObligationCount: 1,
    openBlockingObligations: [
      {
        obligationId: "source_graph_is_acyclic",
        title: "No dependency cycle among source modules",
        status: "failed",
        blocking: true,
        topGapTypes: ["contradictory_evidence"],
        neededEvidence: ["source_module_graph"],
        repairItemIds: [],
        reason: "dependency cycle: src/a.ts -> src/b.ts -> src/a.ts & special chars < >"
      }
    ],
    topProofGaps: [],
    nextEvidenceNeeded: [],
    repairItemSummaries: [],
    artifactPaths: {},
    scopeHints: {
      capacityStatus: "healthy",
      totalGapsCount: 0,
      totalObligationsCount: 2,
      totalRepairItemsCount: 0,
      isTruncated: false,
      message: "Scope is within limits"
    },
    tokenBudgetHint: {
      estimatedCategory: "low",
      recommendedLimit: 1000,
      contextSizeRecommendation: "Context is within limits"
    },
    createdAt: "2026-08-25T00:00:00.000Z"
  };
  const sampleVerdict: Verdict = {
    runId: "run-1",
    status: "failed",
    summary: "1 of 2 obligations failed",
    evidence: [],
    obligations: [
      {
        id: "source_graph_is_acyclic",
        title: "No dependency cycle among source modules",
        status: "failed",
        blocking: true,
        evidenceIds: ["source_module_graph"],
        reason: "dependency cycle: src/a.ts -> src/b.ts -> src/a.ts & special chars < >"
      },
      {
        id: "core_within_declared_file_ceiling",
        title: "src/core stays within its declared file ceiling",
        status: "satisfied",
        blocking: false,
        evidenceIds: ["source_files"],
        reason: "count is 8 <= 9"
      }
    ]
  };

  it("formats valid JUnit XML document with testsuite and testcases", () => {
    const xml = formatJunitReport({ summary: sampleSummary, verdict: sampleVerdict });

    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml.endsWith("\n")).toBe(true);
    expect(xml).toContain(`<testsuite name="${JUNIT_SUITE_NAME}" tests="2" failures="1" errors="0"`);
    expect(xml).toContain('<testcase name="No dependency cycle among source modules" classname="normproof.obligations.source_graph_is_acyclic"');
    expect(xml).toContain('<failure message="dependency cycle: src/a.ts -&gt; src/b.ts -&gt; src/a.ts &amp; special chars &lt; &gt;" type="BlockingObligationFailure">');
    expect(xml).toContain('<testcase name="src/core stays within its declared file ceiling" classname="normproof.obligations.core_within_declared_file_ceiling"');
  });

  it("handles summary without verdict object", () => {
    const xml = formatJunitReport({ summary: sampleSummary });
    expect(xml).toContain('<testsuite name="NormProof.ArchitectureObligations" tests="1" failures="1" errors="0"');
    expect(xml).toContain('type="BlockingObligationFailure"');
  });

  it("handles empty obligations cleanly with 0 failures", () => {
    const emptySummary: OpenObligationsSummary = {
      ...sampleSummary,
      openBlockingObligationCount: 0,
      openBlockingObligations: []
    };
    const xml = formatJunitReport({ summary: emptySummary });
    expect(xml).toContain('tests="0" failures="0"');
  });
});
