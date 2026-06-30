export const BENCHMARK_METRICS_VERSION = "0.1.0";
export const BENCHMARK_NAME = "normproof-cross-domain-review-benchmark";

export type GeneratedCaseMetrics = {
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

export type BenchmarkMetricsV0 = {
  version: string;
  benchmarkName: string;
  caseCount: number;
  domainCounts: Record<string, number>;
  verdictCounts: Record<string, number>;
  proofStatusCounts: Record<string, number>;
  artifactStatusCounts: Record<string, number>;
  gateStatusCounts: Record<string, number>;
  traceStatusCounts: Record<string, number>;
  validationCounts: Record<string, number>;
  generatedCaseMetrics: GeneratedCaseMetrics[];
};

const TOP_KEYS = new Set(["version", "benchmarkName", "caseCount", "domainCounts",
  "verdictCounts", "proofStatusCounts", "artifactStatusCounts", "gateStatusCounts",
  "traceStatusCounts", "validationCounts", "generatedCaseMetrics"]);

const CASE_KEYS = new Set([
  "caseId", "domain", "verdictStatus", "proofStatus",
  "artifactTotal", "artifactPresent", "artifactMissing", "artifactInvalid",
  "gateTotal", "gatePass", "gateFail", "gateWarn", "gateNotApplicable", "gateBlockingFail",
  "traceRecordCount", "traceEventIdsMatch",
  "normReviewResultValid", "sidecarResultMetadataOnly", "contextBundleMetadataOnly", "contextBundleNotProofSource"
]);

const VALID_VERDICTS = new Set(["proven", "not_proven", "failed"]);
const VALID_PROOF_STATUSES = new Set(["proof_proven", "proof_not_proven", "proof_failed"]);

const FORBIDDEN_SENTINELS = [
  "RAW_DATASET_SENTINEL", "RAW_PAPER_BODY_SENTINEL",
  "Host final answer body", "diff --git", "terminalVerdictStatus",
  "normproof.context-bundle", "openObligationCards"
];

function requireValidInteger(value: unknown, name: string): number {
  if (typeof value !== "number") throw new Error(`${name} must be a number`);
  if (!Number.isFinite(value)) throw new Error(`${name} must be finite`);
  if (!Number.isInteger(value)) throw new Error(`${name} must be an integer`);
  if (value < 0) throw new Error(`${name} must be non-negative`);
  return value;
}

function requireBoolean(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${name} must be boolean`);
  return value;
}

function requireString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0) throw new Error(`${name} must be non-empty string`);
  return value;
}

function validateCountMap(value: unknown, name: string): void {
  if (typeof value !== "object" || value === null) throw new Error(`${name} must be an object`);
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    requireValidInteger(v, `${name}.${k}`);
  }
}

export function validateBenchmarkMetrics(data: unknown): BenchmarkMetricsV0 {
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error("BenchmarkMetricsV0 must be an object");
  const obj = data as Record<string, unknown>;

  // Required top-level fields
  for (const key of TOP_KEYS) {
    if (!(key in obj)) throw new Error(`BenchmarkMetricsV0 missing required field: ${key}`);
  }

  // Unknown fields
  for (const k of Object.keys(obj)) { if (!TOP_KEYS.has(k)) throw new Error(`BenchmarkMetricsV0 unknown field: ${k}`); }

  if (obj.version !== BENCHMARK_METRICS_VERSION) throw new Error(`version must be ${BENCHMARK_METRICS_VERSION}`);
  requireString(obj.benchmarkName, "benchmarkName");
  requireValidInteger(obj.caseCount, "caseCount");

  validateCountMap(obj.domainCounts, "domainCounts");
  validateCountMap(obj.verdictCounts, "verdictCounts");
  validateCountMap(obj.proofStatusCounts, "proofStatusCounts");
  validateCountMap(obj.artifactStatusCounts, "artifactStatusCounts");
  validateCountMap(obj.gateStatusCounts, "gateStatusCounts");
  validateCountMap(obj.traceStatusCounts, "traceStatusCounts");
  validateCountMap(obj.validationCounts, "validationCounts");

  if (!Array.isArray(obj.generatedCaseMetrics)) throw new Error("generatedCaseMetrics must be array");

  for (let i = 0; i < obj.generatedCaseMetrics.length; i++) {
    const c = (obj.generatedCaseMetrics as unknown[])[i];
    if (typeof c !== "object" || c === null) throw new Error(`generatedCaseMetrics[${i}] must be object`);
    const cm = c as Record<string, unknown>;

    // Required fields
    for (const key of CASE_KEYS) {
      if (!(key in cm)) throw new Error(`generatedCaseMetrics[${i}] missing required field: ${key}`);
    }
    // Unknown fields
    for (const k of Object.keys(cm)) {
      if (!CASE_KEYS.has(k)) throw new Error(`generatedCaseMetrics[${i}] unknown field: ${k}`);
    }

    requireString(cm.caseId, `generatedCaseMetrics[${i}].caseId`);
    requireString(cm.domain, `generatedCaseMetrics[${i}].domain`);
    const cmVerdict = requireString(cm.verdictStatus, `generatedCaseMetrics[${i}].verdictStatus`);
    if (!VALID_VERDICTS.has(cmVerdict)) throw new Error(`generatedCaseMetrics[${i}].verdictStatus invalid: ${cmVerdict}`);
    const cmProof = requireString(cm.proofStatus, `generatedCaseMetrics[${i}].proofStatus`);
    if (!VALID_PROOF_STATUSES.has(cmProof)) throw new Error(`generatedCaseMetrics[${i}].proofStatus invalid: ${cmProof}`);

    requireValidInteger(cm.artifactTotal, `generatedCaseMetrics[${i}].artifactTotal`);
    requireValidInteger(cm.artifactPresent, `generatedCaseMetrics[${i}].artifactPresent`);
    requireValidInteger(cm.artifactMissing, `generatedCaseMetrics[${i}].artifactMissing`);
    requireValidInteger(cm.artifactInvalid, `generatedCaseMetrics[${i}].artifactInvalid`);
    requireValidInteger(cm.gateTotal, `generatedCaseMetrics[${i}].gateTotal`);
    requireValidInteger(cm.gatePass, `generatedCaseMetrics[${i}].gatePass`);
    requireValidInteger(cm.gateFail, `generatedCaseMetrics[${i}].gateFail`);
    requireValidInteger(cm.gateWarn, `generatedCaseMetrics[${i}].gateWarn`);
    requireValidInteger(cm.gateNotApplicable, `generatedCaseMetrics[${i}].gateNotApplicable`);
    requireValidInteger(cm.gateBlockingFail, `generatedCaseMetrics[${i}].gateBlockingFail`);
    requireValidInteger(cm.traceRecordCount, `generatedCaseMetrics[${i}].traceRecordCount`);

    requireBoolean(cm.traceEventIdsMatch, `generatedCaseMetrics[${i}].traceEventIdsMatch`);
    requireBoolean(cm.normReviewResultValid, `generatedCaseMetrics[${i}].normReviewResultValid`);
    requireBoolean(cm.sidecarResultMetadataOnly, `generatedCaseMetrics[${i}].sidecarResultMetadataOnly`);
    requireBoolean(cm.contextBundleMetadataOnly, `generatedCaseMetrics[${i}].contextBundleMetadataOnly`);
    requireBoolean(cm.contextBundleNotProofSource, `generatedCaseMetrics[${i}].contextBundleNotProofSource`);
  }

  if (obj.caseCount !== obj.generatedCaseMetrics.length) throw new Error("caseCount must equal generatedCaseMetrics.length");

  const json = JSON.stringify(obj);
  if (json.length > 500_000) throw new Error("BenchmarkMetricsV0 must be compact (<500KB)");
  for (const s of FORBIDDEN_SENTINELS) { if (json.includes(s)) throw new Error(`BenchmarkMetricsV0 must not contain: ${s}`); }

  return obj as unknown as BenchmarkMetricsV0;
}
