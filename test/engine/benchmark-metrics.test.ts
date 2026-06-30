import { describe, expect, it } from "vitest";
import { validateBenchmarkMetrics, BENCHMARK_METRICS_VERSION } from "../../src/contracts/benchmark-metrics-contracts.js";
import { buildBenchmarkMetrics } from "../../src/engine/benchmark-metrics-builder.js";
import type { CaseMetricInput } from "../../src/engine/benchmark-metrics-builder.js";
import type { BenchmarkMetricsV0 } from "../../src/contracts/benchmark-metrics-contracts.js";

function softCases(): CaseMetricInput[] {
  return [
    { caseId: "sufficient", domain: "software", actualVerdictStatus: "proven", proofGapCount: 0, sidecarResultMetadataOnly: true, contextBundleMetadataOnly: true, artifactStatusConsistent: false, traceRecordCount: 4 },
    { caseId: "missing", domain: "software", actualVerdictStatus: "not_proven", proofGapCount: 12, sidecarResultMetadataOnly: true, contextBundleMetadataOnly: true, artifactStatusConsistent: true, traceRecordCount: 4 },
    { caseId: "failed", domain: "software", actualVerdictStatus: "failed", proofGapCount: 5, sidecarResultMetadataOnly: true, contextBundleMetadataOnly: true, artifactStatusConsistent: true, traceRecordCount: 4 },
    { caseId: "da-proven", domain: "data-analysis-review", actualVerdictStatus: "proven", proofGapCount: 0, sidecarResultMetadataOnly: true, contextBundleMetadataOnly: true, artifactStatusConsistent: true, traceRecordCount: 4 },
  ];
}

function built(): BenchmarkMetricsV0 {
  return buildBenchmarkMetrics(softCases());
}

describe("v0.34 - Benchmark Metrics validation", () => {
  it("validates well-formed metrics", () => {
    expect(() => validateBenchmarkMetrics(built())).not.toThrow();
  });

  it("rejects wrong version", () => {
    expect(() => validateBenchmarkMetrics({ ...built(), version: "0.9.0" })).toThrow("version must be");
  });

  it("rejects negative caseCount", () => {
    expect(() => validateBenchmarkMetrics({ ...built(), caseCount: -1 })).toThrow("non-negative");
  });

  it("rejects unknown field", () => {
    expect(() => validateBenchmarkMetrics({ ...built(), extra: 1 })).toThrow("unknown field");
  });

  it("rejects non-integer proofGapCount in case", () => {
    const b = built();
    b.generatedCaseMetrics[0].proofGapCount = 1.5;
    expect(() => validateBenchmarkMetrics(b)).toThrow("proofGapCount invalid");
  });

  it("rejects non-boolean flag in case", () => {
    const b = built();
    (b.generatedCaseMetrics[0] as Record<string, unknown>).sidecarResultValid = "yes";
    expect(() => validateBenchmarkMetrics(b)).toThrow("must be boolean");
  });

  it("rejects invalid verdict status in case", () => {
    const b = built();
    b.generatedCaseMetrics[0].actualVerdictStatus = "partial";
    expect(() => validateBenchmarkMetrics(b)).toThrow("actualVerdictStatus invalid");
  });

  it("rejects caseCount mismatch", () => {
    const b = built();
    b.caseCount = 99;
    expect(() => validateBenchmarkMetrics(b)).toThrow("caseCount must equal");
  });

  it("rejects raw sentinels", () => {
    const b = built();
    b.generatedCaseMetrics[0].caseId = "RAW_DATASET_SENTINEL case";
    expect(() => validateBenchmarkMetrics(b)).toThrow("must not contain");
  });
});

describe("v0.34 - Benchmark Metrics builder", () => {
  it("version is correct", () => {
    expect(built().version).toBe(BENCHMARK_METRICS_VERSION);
  });

  it("caseCount matches input count", () => {
    expect(built().caseCount).toBe(4);
  });

  it("domainCounts are correct", () => {
    expect(built().domainCounts.software).toBe(3);
    expect(built().domainCounts["data-analysis-review"]).toBe(1);
  });

  it("verdictCounts are correct", () => {
    expect(built().verdictCounts.proven).toBe(2);
    expect(built().verdictCounts.not_proven).toBe(1);
    expect(built().verdictCounts.failed).toBe(1);
  });

  it("generatedCaseMetrics sorted by domain then caseId", () => {
    const cm = built().generatedCaseMetrics;
    for (let i = 1; i < cm.length; i++) {
      const prev = `${cm[i - 1].domain}/${cm[i - 1].caseId}`;
      const curr = `${cm[i].domain}/${cm[i].caseId}`;
      expect(prev <= curr).toBe(true);
    }
  });

  it("metadata-only: no forbidden sentinels", () => {
    const json = JSON.stringify(built());
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("Host final answer");
    expect(json).not.toContain("diff --git");
  });

  it("includes all aggregate count objects", () => {
    const b = built();
    expect(b.domainCounts).toBeDefined();
    expect(b.verdictCounts).toBeDefined();
    expect(b.proofStatusCounts).toBeDefined();
    expect(b.artifactStatusCounts).toBeDefined();
    expect(b.gateStatusCounts).toBeDefined();
    expect(b.traceStatusCounts).toBeDefined();
    expect(b.validationCounts).toBeDefined();
  });
});
