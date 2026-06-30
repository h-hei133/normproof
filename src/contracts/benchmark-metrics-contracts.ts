export const BENCHMARK_METRICS_VERSION = "0.1.0";

export type GeneratedCaseMetrics = {
  caseId: string;
  domain: string;
  actualVerdictStatus: string;
  proofGapCount: number;
  sidecarResultValid: boolean;
  contextBundleValid: boolean;
  normReviewResultValid: boolean;
  traceRecordsValid: boolean;
  traceRecordCount: number;
};

export type BenchmarkMetricsV0 = {
  version: string;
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

const VALID_DOMAINS = new Set(["software", "data-analysis-review", "paper-writing-review"]);
const VALID_VERDICTS = new Set(["proven", "not_proven", "failed"]);
const FORBIDDEN_SENTINELS = [
  "RAW_DATASET_SENTINEL", "RAW_PAPER_BODY_SENTINEL",
  "Host final answer body", "diff --git", "terminalVerdictStatus",
  "normproof.context-bundle", "openObligationCards"
];

export function validateBenchmarkMetrics(data: unknown): BenchmarkMetricsV0 {
  if (typeof data !== "object" || data === null || Array.isArray(data)) throw new Error("BenchmarkMetricsV0 must be an object");
  const obj = data as Record<string, unknown>;

  if (obj.version !== BENCHMARK_METRICS_VERSION) throw new Error(`version must be ${BENCHMARK_METRICS_VERSION}`);
  if (typeof obj.caseCount !== "number" || !Number.isInteger(obj.caseCount) || obj.caseCount < 0) throw new Error("caseCount must be non-negative integer");
  if (typeof obj.domainCounts !== "object" || obj.domainCounts === null) throw new Error("domainCounts must be object");
  if (typeof obj.verdictCounts !== "object" || obj.verdictCounts === null) throw new Error("verdictCounts must be object");
  if (typeof obj.proofStatusCounts !== "object" || obj.proofStatusCounts === null) throw new Error("proofStatusCounts must be object");
  if (typeof obj.artifactStatusCounts !== "object" || obj.artifactStatusCounts === null) throw new Error("artifactStatusCounts must be object");
  if (typeof obj.gateStatusCounts !== "object" || obj.gateStatusCounts === null) throw new Error("gateStatusCounts must be object");
  if (typeof obj.traceStatusCounts !== "object" || obj.traceStatusCounts === null) throw new Error("traceStatusCounts must be object");
  if (typeof obj.validationCounts !== "object" || obj.validationCounts === null) throw new Error("validationCounts must be object");

  if (!Array.isArray(obj.generatedCaseMetrics)) throw new Error("generatedCaseMetrics must be array");

  const allowedKeys = new Set(["version", "caseCount", "domainCounts", "verdictCounts",
    "proofStatusCounts", "artifactStatusCounts", "gateStatusCounts", "traceStatusCounts",
    "validationCounts", "generatedCaseMetrics"]);
  for (const k of Object.keys(obj)) { if (!allowedKeys.has(k)) throw new Error(`BenchmarkMetricsV0 unknown field: ${k}`); }

  for (let i = 0; i < obj.generatedCaseMetrics.length; i++) {
    const c = (obj.generatedCaseMetrics as unknown[])[i];
    if (typeof c !== "object" || c === null) throw new Error(`generatedCaseMetrics[${i}] must be object`);
    const cm = c as Record<string, unknown>;
    if (typeof cm.caseId !== "string" || !cm.caseId) throw new Error(`generatedCaseMetrics[${i}].caseId required`);
    if (typeof cm.domain !== "string") throw new Error(`generatedCaseMetrics[${i}].domain required`);
    if (typeof cm.actualVerdictStatus !== "string" || !VALID_VERDICTS.has(cm.actualVerdictStatus)) throw new Error(`generatedCaseMetrics[${i}].actualVerdictStatus invalid`);
    if (typeof cm.proofGapCount !== "number" || !Number.isInteger(cm.proofGapCount) || cm.proofGapCount < 0) throw new Error(`generatedCaseMetrics[${i}].proofGapCount invalid`);
    if (typeof cm.sidecarResultValid !== "boolean") throw new Error(`generatedCaseMetrics[${i}].sidecarResultValid must be boolean`);
    if (typeof cm.contextBundleValid !== "boolean") throw new Error(`generatedCaseMetrics[${i}].contextBundleValid must be boolean`);
    if (typeof cm.normReviewResultValid !== "boolean") throw new Error(`generatedCaseMetrics[${i}].normReviewResultValid must be boolean`);
    if (typeof cm.traceRecordsValid !== "boolean") throw new Error(`generatedCaseMetrics[${i}].traceRecordsValid must be boolean`);
    if (typeof cm.traceRecordCount !== "number" || !Number.isInteger(cm.traceRecordCount) || cm.traceRecordCount < 0) throw new Error(`generatedCaseMetrics[${i}].traceRecordCount invalid`);
  }

  // Check caseCount matches generatedCaseMetrics length
  if (obj.caseCount !== obj.generatedCaseMetrics.length) throw new Error("caseCount must equal generatedCaseMetrics.length");

  const json = JSON.stringify(obj);
  if (json.length > 500_000) throw new Error("BenchmarkMetricsV0 must be compact (<500KB)");
  for (const s of FORBIDDEN_SENTINELS) { if (json.includes(s)) throw new Error(`BenchmarkMetricsV0 must not contain: ${s}`); }

  return obj as unknown as BenchmarkMetricsV0;
}
