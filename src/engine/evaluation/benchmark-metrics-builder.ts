import type { BenchmarkMetricsV0, GeneratedCaseMetrics } from "../../contracts/evaluation/benchmark-metrics-contracts.js";
import { BENCHMARK_METRICS_VERSION, BENCHMARK_NAME } from "../../contracts/evaluation/benchmark-metrics-contracts.js";

export type CaseMetricInput = {
  caseId: string;
  domain: string;
  verdictStatus: string;
  proofStatus: string;
  artifactTotal: number;
  artifactPresent: number;
  artifactMissing: number;
  artifactInvalid: number;
  gateTotal: number;
  gatePass: number;
  gateFail: number;
  gateWarn: number;
  gateNotApplicable: number;
  gateBlockingFail: number;
  traceRecordCount: number;
  traceEventIdsMatch: boolean;
  normReviewResultValid: boolean;
  sidecarResultMetadataOnly: boolean;
  contextBundleMetadataOnly: boolean;
  contextBundleNotProofSource: boolean;
};

/**
 * Pure metrics builder from compact parsed benchmark case results.
 * Deterministic: generatedCaseMetrics sorted by domain then caseId.
 * Does not read files or execute commands. Metadata-only.
 */
export function buildBenchmarkMetrics(inputs: CaseMetricInput[]): BenchmarkMetricsV0 {
  const sorted = [...inputs].sort((a, b) =>
    a.domain.localeCompare(b.domain) || a.caseId.localeCompare(b.caseId)
  );

  const domainCounts: Record<string, number> = {};
  const verdictCounts: Record<string, number> = {};
  const proofStatusCounts: Record<string, number> = {};

  // Pre-initialize all aggregate map keys to zero so every output is complete.
  const artifactStatusCounts: Record<string, number> = { total: 0, present: 0, missing: 0, invalid: 0 };
  const gateStatusCounts: Record<string, number> = { total: 0, pass: 0, fail: 0, warn: 0, notApplicable: 0, blockingFail: 0 };
  const traceStatusCounts: Record<string, number> = {
    traceRecordsPresent: 0, traceRecordsEmpty: 0,
    traceEventIdsMatch: 0, traceEventIdsMismatch: 0
  };
  const validationCounts: Record<string, number> = {
    sidecarResultMetadataOnly: 0, contextBundleMetadataOnly: 0,
    contextBundleNotProofSource: 0, normReviewResultValid: 0
  };

  const generatedCaseMetrics: GeneratedCaseMetrics[] = sorted.map((input) => {
    domainCounts[input.domain] = (domainCounts[input.domain] || 0) + 1;
    verdictCounts[input.verdictStatus] = (verdictCounts[input.verdictStatus] || 0) + 1;
    proofStatusCounts[input.proofStatus] = (proofStatusCounts[input.proofStatus] || 0) + 1;

    artifactStatusCounts["total"] += input.artifactTotal;
    artifactStatusCounts["present"] += input.artifactPresent;
    artifactStatusCounts["missing"] += input.artifactMissing;
    artifactStatusCounts["invalid"] += input.artifactInvalid;

    gateStatusCounts["total"] += input.gateTotal;
    gateStatusCounts["pass"] += input.gatePass;
    gateStatusCounts["fail"] += input.gateFail;
    gateStatusCounts["warn"] += input.gateWarn;
    gateStatusCounts["notApplicable"] += input.gateNotApplicable;
    gateStatusCounts["blockingFail"] += input.gateBlockingFail;

    traceStatusCounts["traceRecordsPresent"] += input.traceRecordCount > 0 ? 1 : 0;
    traceStatusCounts["traceRecordsEmpty"] += input.traceRecordCount > 0 ? 0 : 1;
    if (input.traceEventIdsMatch) traceStatusCounts["traceEventIdsMatch"] += 1;
    else traceStatusCounts["traceEventIdsMismatch"] += 1;

    if (input.sidecarResultMetadataOnly) validationCounts["sidecarResultMetadataOnly"] += 1;
    if (input.contextBundleMetadataOnly) validationCounts["contextBundleMetadataOnly"] += 1;
    if (input.contextBundleNotProofSource) validationCounts["contextBundleNotProofSource"] += 1;
    if (input.normReviewResultValid) validationCounts["normReviewResultValid"] += 1;

    return input as GeneratedCaseMetrics;
  });

  return {
    version: BENCHMARK_METRICS_VERSION,
    benchmarkName: BENCHMARK_NAME,
    caseCount: inputs.length,
    domainCounts,
    verdictCounts,
    proofStatusCounts,
    artifactStatusCounts,
    gateStatusCounts,
    traceStatusCounts,
    validationCounts,
    generatedCaseMetrics
  };
}
