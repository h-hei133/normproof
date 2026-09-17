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

  it("counts a failed advisory obligation as a failure and carries its gaps", () => {
    // The regression this guards: with no open *blocking* obligation, a `failed` advisory obligation
    // was rendered as a plain passing testcase while `failures` stayed at 0, so a standard test-result
    // viewer showed a green suite over a workspace whose ledger held findings.
    const advisoryOnlySummary: OpenObligationsSummary = {
      ...sampleSummary,
      sourceVerdict: "partial",
      openBlockingObligationCount: 0,
      openBlockingObligations: [],
      topProofGaps: [
        {
          obligationId: "declared_functions_within_module_ceiling",
          kind: "contradictory_evidence",
          reason: "32 declared names against a ceiling of 20",
          claimId: "packages/ts-shell/src/core/query/runtime/harness.ts"
        }
      ]
    };
    const advisoryVerdict: Verdict = {
      runId: "run-1",
      status: "partial",
      summary: "advisory obligations failed",
      evidence: [],
      obligations: [
        {
          id: "declared_functions_within_module_ceiling",
          title: "No module declares more function-like names than the responsibility ceiling allows",
          status: "failed",
          blocking: false,
          evidenceIds: ["source_module_functions"],
          reason: "25 module(s) exceed the 20-name ceiling"
        }
      ]
    };

    const xml = formatJunitReport({ summary: advisoryOnlySummary, verdict: advisoryVerdict });

    expect(xml).toContain('tests="1" failures="1"');
    expect(xml).toContain('type="AdvisoryObligationFailure"');
    expect(xml).toContain("32 declared names against a ceiling of 20");
  });

  it("survives a reason carrying the CDATA terminator", () => {
    /**
     * A norm pack author writes patterns and repair sentences, so a reason can carry any three characters it
     * likes — including the one sequence that ends a CDATA section. The builder wrapped failure bodies in CDATA
     * until this test existed, which made a well-formed document depend on pack text.
     */
    const hostile = "pattern **/*]]> and then <tag> & 'quote' \"double\"";
    const xml = formatJunitReport({
      summary: {
        summaryVersion: "0.10.1",
        runId: "junit-hostile",
        sourceVerdict: "not_proven",
        enforcementMode: "shadow",
        wouldBlock: true,
        didBlock: false,
        openBlockingObligationCount: 1,
        openBlockingObligations: [
          { obligationId: "hostile_reason", title: "Hostile reason", reason: hostile, blocking: true }
        ],
        topProofGaps: [],
        nextEvidenceNeeded: [],
        repairItemSummaries: [],
        artifactPaths: { verdict: "verdict.json", ledger: "ledger.json", enforcement: "enforcement.json", report: "report.md" },
        scopeHints: { capacityStatus: "healthy", totalGapsCount: 0, totalObligationsCount: 1, totalRepairItemsCount: 0, isTruncated: false, message: "" },
        tokenBudgetHint: { estimatedCategory: "low", recommendedLimit: 1000, contextSizeRecommendation: "" },
        createdAt: "2026-08-26T00:00:00.000Z"
      } as never
    });

    // No CDATA section at all, so no terminator to smuggle.
    expect(xml).not.toContain("<![CDATA[");
    // The raw sequence must not appear as markup anywhere; every special is escaped.
    expect(xml).not.toContain("]]>");
    expect(xml).not.toContain("<tag>");
    expect(xml).toContain("&lt;tag&gt;");
    expect(xml).toContain("&amp;");
    // And the document still parses as one element tree: tags balance.
    const opens = (xml.match(/<(?!\/|\?|!)[A-Za-z][^\s>\/]*/g) ?? []).length;
    const closes = (xml.match(/<\/[A-Za-z][^\s>]*>/g) ?? []).length;
    const selfClosing = (xml.match(/\/>/g) ?? []).length;
    expect(opens - selfClosing).toBe(closes);
  });
});
