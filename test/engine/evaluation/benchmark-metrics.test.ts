import { describe, expect, it } from "vitest";
import { validateBenchmarkMetrics, BENCHMARK_METRICS_VERSION, BENCHMARK_NAME } from "../../../src/contracts/evaluation/benchmark-metrics-contracts.js";
import { buildBenchmarkMetrics } from "../../../src/engine/evaluation/benchmark-metrics-builder.js";
import type { CaseMetricInput } from "../../../src/engine/evaluation/benchmark-metrics-builder.js";
import type { BenchmarkMetricsV0 } from "../../../src/contracts/evaluation/benchmark-metrics-contracts.js";

function soft(): CaseMetricInput { return { caseId: "sufficient", domain: "software", verdictStatus: "proven", proofStatus: "proof_proven", artifactTotal: 3, artifactPresent: 2, artifactMissing: 1, artifactInvalid: 0, gateTotal: 5, gatePass: 5, gateFail: 0, gateWarn: 0, gateNotApplicable: 0, gateBlockingFail: 0, traceRecordCount: 4, traceEventIdsMatch: true, normReviewResultValid: true, sidecarResultMetadataOnly: true, contextBundleMetadataOnly: true, contextBundleNotProofSource: true }; }
function hard(): CaseMetricInput { return { ...soft(), caseId: "hard", domain: "software", verdictStatus: "failed", proofStatus: "proof_failed", artifactPresent: 0, artifactMissing: 3, gatePass: 1, gateFail: 1, gateBlockingFail: 1, traceEventIdsMatch: false, contextBundleNotProofSource: false }; }
function da(): CaseMetricInput { return { ...soft(), caseId: "da-proven", domain: "data-analysis-review", verdictStatus: "proven", proofStatus: "proof_proven", gatePass: 3, gateTotal: 3, artifactTotal: 2, artifactPresent: 2, artifactMissing: 0 }; }
function built(): BenchmarkMetricsV0 { return buildBenchmarkMetrics([soft(), hard(), da()]); }

describe("v0.34.1 - Benchmark Metrics validation", () => {
  it("validates well-formed metrics", () => {
    expect(() => validateBenchmarkMetrics(built())).not.toThrow();
  });

  it("rejects wrong version", () => {
    expect(() => validateBenchmarkMetrics({ ...built(), version: "0.9.0" })).toThrow("version must be");
  });

  it("rejects missing benchmarkName", () => {
    const b = { ...built() }; delete (b as Record<string, unknown>).benchmarkName;
    expect(() => validateBenchmarkMetrics(b)).toThrow("benchmarkName");
  });

  it("rejects negative caseCount", () => {
    expect(() => validateBenchmarkMetrics({ ...built(), caseCount: -1 })).toThrow("non-negative");
  });

  it("rejects decimal caseCount", () => {
    expect(() => validateBenchmarkMetrics({ ...built(), caseCount: 1.5 })).toThrow("integer");
  });

  it("rejects NaN caseCount", () => {
    expect(() => validateBenchmarkMetrics({ ...built(), caseCount: NaN })).toThrow("finite");
  });

  it("rejects Infinity caseCount", () => {
    expect(() => validateBenchmarkMetrics({ ...built(), caseCount: Infinity })).toThrow("finite");
  });

  it("rejects unknown top-level field", () => {
    expect(() => validateBenchmarkMetrics({ ...built(), extra: 1 })).toThrow("unknown field");
  });

  it("rejects negative value in count map", () => {
    const b = { ...built() };
    b.domainCounts.software = -1;
    expect(() => validateBenchmarkMetrics(b)).toThrow("non-negative");
  });

  it("rejects unknown case metric field", () => {
    const b = built();
    (b.generatedCaseMetrics[0] as Record<string, unknown>).oldField = 1;
    expect(() => validateBenchmarkMetrics(b)).toThrow("unknown field");
  });

  it("rejects non-integer proofGapCount-equivalent (artifactTotal)", () => {
    const b = built();
    b.generatedCaseMetrics[0].artifactTotal = 1.5;
    expect(() => validateBenchmarkMetrics(b)).toThrow("integer");
  });

  it("rejects non-boolean flag in case", () => {
    const b = built();
    (b.generatedCaseMetrics[0] as Record<string, unknown>).traceEventIdsMatch = "yes";
    expect(() => validateBenchmarkMetrics(b)).toThrow("boolean");
  });

  it("rejects invalid verdictStatus", () => {
    const b = built();
    b.generatedCaseMetrics[0].verdictStatus = "partial";
    expect(() => validateBenchmarkMetrics(b)).toThrow("invalid");
  });

  it("rejects invalid proofStatus", () => {
    const b = built();
    b.generatedCaseMetrics[0].proofStatus = "invalid";
    expect(() => validateBenchmarkMetrics(b)).toThrow("invalid");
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

describe("v0.34.1 - Benchmark Metrics builder", () => {
  it("version and benchmarkName are correct", () => {
    expect(built().version).toBe(BENCHMARK_METRICS_VERSION);
    expect(built().benchmarkName).toBe(BENCHMARK_NAME);
  });

  it("caseCount matches input count", () => {
    expect(built().caseCount).toBe(3);
  });

  it("domainCounts are correct", () => {
    expect(built().domainCounts.software).toBe(2);
    expect(built().domainCounts["data-analysis-review"]).toBe(1);
  });

  it("verdictCounts are correct", () => {
    expect(built().verdictCounts.proven).toBe(2);
    expect(built().verdictCounts.failed).toBe(1);
  });

  it("generatedCaseMetrics sorted by domain then caseId", () => {
    const cm = built().generatedCaseMetrics;
    expect(cm[0].caseId).toBe("da-proven");
    expect(cm[1].caseId).toBe("hard");
    expect(cm[2].caseId).toBe("sufficient");
  });

  it("gateStatusCounts has exact keys and values", () => {
    const gs = built().gateStatusCounts;
    expect(Object.keys(gs).sort()).toEqual(["blockingFail", "fail", "notApplicable", "pass", "total", "warn"]);
    expect(gs.total).toBe(soft().gateTotal + hard().gateTotal + da().gateTotal);
    expect(gs.pass).toBe(soft().gatePass + hard().gatePass + da().gatePass);
    expect(gs.fail).toBe(soft().gateFail + hard().gateFail + da().gateFail);
    expect(gs.warn).toBe(0);
    expect(gs.notApplicable).toBe(0);
    expect(gs.blockingFail).toBe(1);
  });

  it("traceStatusCounts has exact keys and values", () => {
    const ts = built().traceStatusCounts;
    expect(Object.keys(ts).sort()).toEqual(["traceEventIdsMatch", "traceEventIdsMismatch", "traceRecordsEmpty", "traceRecordsPresent"]);
    expect(ts.traceRecordsPresent).toBe(3);
    expect(ts.traceRecordsEmpty).toBe(0);
    expect(ts.traceEventIdsMatch).toBe(2);
    expect(ts.traceEventIdsMismatch).toBe(1);
  });

  it("artifactStatusCounts has exact keys and values", () => {
    const as = built().artifactStatusCounts;
    expect(Object.keys(as).sort()).toEqual(["invalid", "missing", "present", "total"]);
    expect(as.total).toBe(soft().artifactTotal + hard().artifactTotal + da().artifactTotal);
    expect(as.present).toBe(soft().artifactPresent + hard().artifactPresent + da().artifactPresent);
    expect(as.missing).toBe(soft().artifactMissing + hard().artifactMissing + da().artifactMissing);
    expect(as.invalid).toBe(0);
  });

  it("validationCounts has exact keys and values", () => {
    const vc = built().validationCounts;
    expect(Object.keys(vc).sort()).toEqual(["contextBundleMetadataOnly", "contextBundleNotProofSource", "normReviewResultValid", "sidecarResultMetadataOnly"]);
    expect(vc.sidecarResultMetadataOnly).toBe(3);
    expect(vc.contextBundleMetadataOnly).toBe(3);
    expect(vc.contextBundleNotProofSource).toBe(2);
    expect(vc.normReviewResultValid).toBe(3);
  });

  it("metadata-only: no forbidden sentinels", () => {
    const json = JSON.stringify(built());
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("Host final answer");
    expect(json).not.toContain("diff --git");
  });
});
