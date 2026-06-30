import type { BenchmarkMetricsV0, GeneratedCaseMetrics } from "../contracts/benchmark-metrics-contracts.js";
import { BENCHMARK_METRICS_VERSION } from "../contracts/benchmark-metrics-contracts.js";

export type CaseMetricInput = {
  caseId: string;
  domain: string;
  actualVerdictStatus: string;
  proofGapCount: number;
  sidecarResultMetadataOnly: boolean;
  contextBundleMetadataOnly: boolean;
  artifactStatusConsistent: boolean;
  traceRecordCount: number;
};

/**
 * Pure metrics builder from compact parsed benchmark case results.
 * Deterministic: generatedCaseMetrics sorted by domain then caseId.
 * Metadata-only: no raw evidence, command output, diff, report, or artifact bodies.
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
  const generatedCaseMetrics: GeneratedCaseMetrics[] = [];

  for (const input of sorted) {
    domainCounts[input.domain] = (domainCounts[input.domain] || 0) + 1;
    verdictCounts[input.actualVerdictStatus] = (verdictCounts[input.actualVerdictStatus] || 0) + 1;
    proofStatusCounts[`proof_${input.actualVerdictStatus}`] = (proofStatusCounts[`proof_${input.actualVerdictStatus}`] || 0) + 1;

    const artifactStatus = input.sidecarResultMetadataOnly && input.contextBundleMetadataOnly ? "excluded" : "raw";
    artifactStatusCounts[artifactStatus] = (artifactStatusCounts[artifactStatus] || 0) + 1;

    const gateStatus = input.traceRecordCount > 0 ? "evaluated" : "empty";
    gateStatusCounts[gateStatus] = (gateStatusCounts[gateStatus] || 0) + 1;

    const traceCountKey = input.traceRecordCount > 0 ? "records_present" : "records_empty";
    traceStatusCounts[traceCountKey] = (traceStatusCounts[traceCountKey] || 0) + 1;

    // validationCounts: count boolean flags
    if (input.sidecarResultMetadataOnly) validationCounts["sidecarMetadataOnly"] = (validationCounts["sidecarMetadataOnly"] || 0) + 1;
    if (input.contextBundleMetadataOnly) validationCounts["contextBundleMetadataOnly"] = (validationCounts["contextBundleMetadataOnly"] || 0) + 1;
    if (input.artifactStatusConsistent) validationCounts["artifactStatusConsistent"] = (validationCounts["artifactStatusConsistent"] || 0) + 1;

    generatedCaseMetrics.push({
      caseId: input.caseId,
      domain: input.domain,
      actualVerdictStatus: input.actualVerdictStatus,
      proofGapCount: input.proofGapCount,
      sidecarResultValid: input.sidecarResultMetadataOnly,
      contextBundleValid: input.contextBundleMetadataOnly,
      normReviewResultValid: true,
      traceRecordsValid: input.traceRecordCount > 0,
      traceRecordCount: input.traceRecordCount
    });
  }

  return {
    version: BENCHMARK_METRICS_VERSION,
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
