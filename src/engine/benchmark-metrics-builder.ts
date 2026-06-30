import type { BenchmarkMetricsV0, GeneratedCaseMetrics } from "../contracts/benchmark-metrics-contracts.js";
import { BENCHMARK_METRICS_VERSION, BENCHMARK_NAME } from "../contracts/benchmark-metrics-contracts.js";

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
  const artifactStatusCounts: Record<string, number> = {};
  const gateStatusCounts: Record<string, number> = {};
  const traceStatusCounts: Record<string, number> = {};
  const validationCounts: Record<string, number> = {};

  const generatedCaseMetrics: GeneratedCaseMetrics[] = sorted.map((input) => {
    domainCounts[input.domain] = (domainCounts[input.domain] || 0) + 1;
    verdictCounts[input.verdictStatus] = (verdictCounts[input.verdictStatus] || 0) + 1;
    proofStatusCounts[input.proofStatus] = (proofStatusCounts[input.proofStatus] || 0) + 1;

    const arKey = input.artifactPresent > 0 ? "artifacts_present" : "artifacts_empty";
    artifactStatusCounts[arKey] = (artifactStatusCounts[arKey] || 0) + 1;

    const gateKey = input.gateTotal > 0 ? "gates_present" : "gates_empty";
    gateStatusCounts[gateKey] = (gateStatusCounts[gateKey] || 0) + 1;

    const traceKey = input.traceRecordCount > 0 ? "traces_present" : "traces_empty";
    traceStatusCounts[traceKey] = (traceStatusCounts[traceKey] || 0) + 1;
    if (input.traceEventIdsMatch) traceStatusCounts["traceEventIdsMatch"] = (traceStatusCounts["traceEventIdsMatch"] || 0) + 1;
    else traceStatusCounts["traceEventIdsMismatch"] = (traceStatusCounts["traceEventIdsMismatch"] || 0) + 1;

    if (input.sidecarResultMetadataOnly) validationCounts["sidecarMetadataOnly"] = (validationCounts["sidecarMetadataOnly"] || 0) + 1;
    if (input.contextBundleMetadataOnly) validationCounts["contextBundleMetadataOnly"] = (validationCounts["contextBundleMetadataOnly"] || 0) + 1;
    if (input.contextBundleNotProofSource) validationCounts["contextBundleNotProofSource"] = (validationCounts["contextBundleNotProofSource"] || 0) + 1;
    if (input.normReviewResultValid) validationCounts["normReviewResultValid"] = (validationCounts["normReviewResultValid"] || 0) + 1;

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
