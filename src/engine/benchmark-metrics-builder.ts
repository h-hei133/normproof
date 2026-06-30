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

    artifactStatusCounts["total"] = (artifactStatusCounts["total"] || 0) + input.artifactTotal;
    artifactStatusCounts["present"] = (artifactStatusCounts["present"] || 0) + input.artifactPresent;
    artifactStatusCounts["missing"] = (artifactStatusCounts["missing"] || 0) + input.artifactMissing;
    artifactStatusCounts["invalid"] = (artifactStatusCounts["invalid"] || 0) + input.artifactInvalid;

    gateStatusCounts["total"] = (gateStatusCounts["total"] || 0) + input.gateTotal;
    gateStatusCounts["pass"] = (gateStatusCounts["pass"] || 0) + input.gatePass;
    gateStatusCounts["fail"] = (gateStatusCounts["fail"] || 0) + input.gateFail;
    gateStatusCounts["warn"] = (gateStatusCounts["warn"] || 0) + input.gateWarn;
    gateStatusCounts["notApplicable"] = (gateStatusCounts["notApplicable"] || 0) + input.gateNotApplicable;
    gateStatusCounts["blockingFail"] = (gateStatusCounts["blockingFail"] || 0) + input.gateBlockingFail;
    traceStatusCounts["traceRecordsPresent"] = (traceStatusCounts["traceRecordsPresent"] || 0) + (input.traceRecordCount > 0 ? 1 : 0);
    traceStatusCounts["traceRecordsEmpty"] = (traceStatusCounts["traceRecordsEmpty"] || 0) + (input.traceRecordCount > 0 ? 0 : 1);
    if (input.traceEventIdsMatch) traceStatusCounts["traceEventIdsMatch"] = (traceStatusCounts["traceEventIdsMatch"] || 0) + 1;
    else traceStatusCounts["traceEventIdsMismatch"] = (traceStatusCounts["traceEventIdsMismatch"] || 0) + 1;

    if (input.sidecarResultMetadataOnly) validationCounts["sidecarResultMetadataOnly"] = (validationCounts["sidecarResultMetadataOnly"] || 0) + 1;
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
