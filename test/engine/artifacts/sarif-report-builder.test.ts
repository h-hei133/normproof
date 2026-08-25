import { describe, expect, it } from "vitest";
import {
  buildSarifReport,
  formatSarifReport,
  SARIF_SCHEMA,
  SARIF_VERSION,
  SARIF_TOOL_NAME
} from "../../../src/engine/artifacts/sarif-report-builder.js";
import type { OpenObligationsSummary } from "../../../src/core/open-obligations-summary.js";

describe("sarif report builder", () => {
  const sampleSummary: OpenObligationsSummary = {
    summaryVersion: "0.10.1",
    runId: "run-1",
    sourceVerdict: "failed",
    enforcementMode: "advisory",
    wouldBlock: true,
    didBlock: false,
    openBlockingObligationCount: 2,
    openBlockingObligations: [
      {
        obligationId: "source_graph_is_acyclic",
        title: "No dependency cycle among source modules",
        status: "failed",
        blocking: true,
        topGapTypes: ["contradictory_evidence"],
        neededEvidence: ["source_module_graph"],
        repairItemIds: [],
        reason: "dependency cycle: src/a.ts -> src/b.ts -> src/a.ts"
      },
      {
        obligationId: "core_within_declared_file_ceiling",
        title: "src/core stays within its declared file ceiling",
        status: "missing",
        blocking: false,
        topGapTypes: ["missing_evidence"],
        neededEvidence: ["src/core/extra.ts"],
        repairItemIds: [],
        reason: "expected count <= 9, got 10"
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

  it("builds a valid SARIF v2.1.0 document structure", () => {
    const report = buildSarifReport({ summary: sampleSummary });

    expect(report.$schema).toBe(SARIF_SCHEMA);
    expect(report.version).toBe(SARIF_VERSION);
    expect(report.runs).toHaveLength(1);

    const run = report.runs[0]!;
    expect(run.tool.driver.name).toBe(SARIF_TOOL_NAME);
    expect(run.tool.driver.rules).toHaveLength(2);

    expect(run.tool.driver.rules[0]).toEqual({
      id: "source_graph_is_acyclic",
      shortDescription: { text: "No dependency cycle among source modules" },
      fullDescription: { text: "No dependency cycle among source modules" },
      defaultConfiguration: { level: "error" }
    });

    expect(run.tool.driver.rules[1]).toEqual({
      id: "core_within_declared_file_ceiling",
      shortDescription: { text: "src/core stays within its declared file ceiling" },
      fullDescription: { text: "src/core stays within its declared file ceiling" },
      defaultConfiguration: { level: "warning" }
    });
  });

  it("maps results with appropriate levels and extracted physical locations", () => {
    const report = buildSarifReport({ summary: sampleSummary });
    const results = report.runs[0]!.results;

    expect(results).toHaveLength(2);

    // First result: blocking obligation -> level: error
    expect(results[0]!.ruleId).toBe("source_graph_is_acyclic");
    expect(results[0]!.level).toBe("error");
    expect(results[0]!.message.text).toBe("dependency cycle: src/a.ts -> src/b.ts -> src/a.ts");
    expect(results[0]!.locations).toEqual([
      { physicalLocation: { artifactLocation: { uri: "src/a.ts" } } },
      { physicalLocation: { artifactLocation: { uri: "src/b.ts" } } }
    ]);

    // Second result: advisory obligation -> level: warning
    expect(results[1]!.ruleId).toBe("core_within_declared_file_ceiling");
    expect(results[1]!.level).toBe("warning");
    expect(results[1]!.locations).toEqual([
      { physicalLocation: { artifactLocation: { uri: "src/core/extra.ts" } } }
    ]);
  });

  it("formats valid deterministic JSON text ending with newline", () => {
    const text = formatSarifReport({ summary: sampleSummary });
    expect(text.endsWith("\n")).toBe(true);
    const parsed = JSON.parse(text);
    expect(parsed.version).toBe("2.1.0");
  });

  it("handles empty obligations cleanly", () => {
    const emptySummary: OpenObligationsSummary = {
      ...sampleSummary,
      openBlockingObligationCount: 0,
      openBlockingObligations: []
    };
    const report = buildSarifReport({ summary: emptySummary });
    expect(report.runs[0]!.results).toEqual([]);
    expect(report.runs[0]!.tool.driver.rules).toEqual([]);
  });
});
