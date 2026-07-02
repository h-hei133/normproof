import type { GateStatus, GateType } from "./gate-contracts.js";

export const GATE_RUN_RECORD_CONTRACT_NAME = "normproof.gate-run-record";
export const GATE_RUN_RECORD_CONTRACT_VERSION = "0";

export type GateRunRecordStatus = GateStatus;

export type GateRunRecordReasonCode =
  | "evidence_present"
  | "missing_evidence"
  | "insufficient_authority"
  | "command_status_missing"
  | "command_evidence_mismatch"
  | "command_evidence_missing"
  | "command_evidence_not_present"
  | "command_failed"
  | "schema_result_missing"
  | "schema_failed"
  | "human_review_missing"
  | "human_review_authority_missing"
  | "human_review_authority_advisory"
  | "not_applicable"
  | "unknown_gate_type"
  | "gate_warn"
  | "gate_failed"
  | "gate_passed";

export type GateRunRecordSummary = {
  total: number;
  pass: number;
  fail: number;
  warn: number;
  notApplicable: number;
  blockingFail: number;
};

export type GateRunRecordResult = {
  gateId: string;
  gateType: GateType;
  status: GateRunRecordStatus;
  blocking: boolean;
  reasonCode: GateRunRecordReasonCode;
  message: string;
  evidencePointerIds?: string[];
};

export type GateRunRecordV0 = {
  contract: typeof GATE_RUN_RECORD_CONTRACT_NAME;
  version: typeof GATE_RUN_RECORD_CONTRACT_VERSION;
  runId: string;
  gateSetId: string;
  gateEngineVersion: string;
  summary: GateRunRecordSummary;
  results: GateRunRecordResult[];
};

const VALID_STATUSES: ReadonlySet<string> = new Set(["pass", "fail", "warn", "not_applicable"]);
const VALID_GATE_TYPES: ReadonlySet<string> = new Set([
  "artifact_exists",
  "schema_valid",
  "checklist_complete",
  "command_passed",
  "human_review_required"
]);
const VALID_REASON_CODES: ReadonlySet<string> = new Set<GateRunRecordReasonCode>([
  "evidence_present",
  "missing_evidence",
  "insufficient_authority",
  "command_status_missing",
  "command_evidence_mismatch",
  "command_evidence_missing",
  "command_evidence_not_present",
  "command_failed",
  "schema_result_missing",
  "schema_failed",
  "human_review_missing",
  "human_review_authority_missing",
  "human_review_authority_advisory",
  "not_applicable",
  "unknown_gate_type",
  "gate_warn",
  "gate_failed",
  "gate_passed"
]);

const TOP_KEYS = new Set(["contract", "version", "runId", "gateSetId", "gateEngineVersion", "summary", "results"]);
const SUMMARY_KEYS = new Set(["total", "pass", "fail", "warn", "notApplicable", "blockingFail"]);
const RESULT_KEYS = new Set(["gateId", "gateType", "status", "blocking", "reasonCode", "message", "evidencePointerIds"]);

function textFromCodes(...codes: number[]): string {
  return String.fromCodePoint(...codes);
}

const FORBIDDEN_SENTINELS: readonly string[] = [
  textFromCodes(82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 80, 65, 80, 69, 82, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 83, 79, 85, 82, 67, 69, 95, 83, 78, 73, 80, 80, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 82, 69, 86, 73, 69, 87, 95, 78, 79, 84, 69, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(72, 79, 83, 84, 95, 70, 73, 78, 65, 76, 95, 65, 78, 83, 87, 69, 82, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(68, 73, 70, 70, 95, 67, 79, 78, 84, 69, 78, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(100, 105, 102, 102, 32, 45, 45, 103, 105, 116)
];

function rejectUnknown(obj: Record<string, unknown>, allowed: ReadonlySet<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name} unknown field: ${key}`);
  }
}

function requireObj(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${name} must be an object`);
  }
  return value as Record<string, unknown>;
}

function requireStr(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} must be non-empty string`);
  }
  return value;
}

function requireBool(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${name} must be a boolean`);
  return value;
}

function requireValidInteger(value: unknown, name: string): number {
  if (typeof value !== "number") throw new Error(`${name} must be a number`);
  if (!Number.isFinite(value)) throw new Error(`${name} must be finite`);
  if (!Number.isInteger(value)) throw new Error(`${name} must be an integer`);
  if (value < 0) throw new Error(`${name} must be non-negative`);
  return value;
}

function rejectSentinels(json: string): void {
  for (const sentinel of FORBIDDEN_SENTINELS) {
    if (json.includes(sentinel)) {
      throw new Error("GateRunRecord must not contain raw content sentinel");
    }
  }
}

function validateSummary(value: unknown): GateRunRecordSummary {
  const obj = requireObj(value, "GateRunRecord.summary");
  rejectUnknown(obj, SUMMARY_KEYS, "GateRunRecord.summary");
  return {
    total: requireValidInteger(obj.total, "GateRunRecord.summary.total"),
    pass: requireValidInteger(obj.pass, "GateRunRecord.summary.pass"),
    fail: requireValidInteger(obj.fail, "GateRunRecord.summary.fail"),
    warn: requireValidInteger(obj.warn, "GateRunRecord.summary.warn"),
    notApplicable: requireValidInteger(obj.notApplicable, "GateRunRecord.summary.notApplicable"),
    blockingFail: requireValidInteger(obj.blockingFail, "GateRunRecord.summary.blockingFail")
  };
}

function validateResult(value: unknown, index: number): GateRunRecordResult {
  const obj = requireObj(value, `GateRunRecord.results[${index}]`);
  rejectUnknown(obj, RESULT_KEYS, `GateRunRecord.results[${index}]`);
  const gateId = requireStr(obj.gateId, `GateRunRecord.results[${index}].gateId`);
  const gateType = requireStr(obj.gateType, `GateRunRecord.results[${index}].gateType`);
  if (!VALID_GATE_TYPES.has(gateType)) {
    throw new Error(`GateRunRecord.results[${index}].gateType must be one of ${[...VALID_GATE_TYPES].join(", ")}`);
  }
  const status = requireStr(obj.status, `GateRunRecord.results[${index}].status`);
  if (!VALID_STATUSES.has(status)) {
    throw new Error(`GateRunRecord.results[${index}].status must be one of ${[...VALID_STATUSES].join(", ")}`);
  }
  const reasonCode = requireStr(obj.reasonCode, `GateRunRecord.results[${index}].reasonCode`);
  if (!VALID_REASON_CODES.has(reasonCode)) {
    throw new Error(`GateRunRecord.results[${index}].reasonCode must be one of ${[...VALID_REASON_CODES].join(", ")}`);
  }

  let evidencePointerIds: string[] | undefined;
  if (obj.evidencePointerIds !== undefined) {
    if (!Array.isArray(obj.evidencePointerIds)) {
      throw new Error(`GateRunRecord.results[${index}].evidencePointerIds must be array`);
    }
    evidencePointerIds = obj.evidencePointerIds.map((id, evidenceIndex) =>
      requireStr(id, `GateRunRecord.results[${index}].evidencePointerIds[${evidenceIndex}]`)
    );
  }

  return {
    gateId,
    gateType: gateType as GateType,
    status: status as GateRunRecordStatus,
    blocking: requireBool(obj.blocking, `GateRunRecord.results[${index}].blocking`),
    reasonCode: reasonCode as GateRunRecordReasonCode,
    message: requireStr(obj.message, `GateRunRecord.results[${index}].message`),
    ...(evidencePointerIds !== undefined ? { evidencePointerIds } : {})
  };
}

function assertSummaryMatchesResults(summary: GateRunRecordSummary, results: GateRunRecordResult[]): void {
  const derived = {
    total: results.length,
    pass: results.filter((result) => result.status === "pass").length,
    fail: results.filter((result) => result.status === "fail").length,
    warn: results.filter((result) => result.status === "warn").length,
    notApplicable: results.filter((result) => result.status === "not_applicable").length,
    blockingFail: results.filter((result) => result.blocking && result.status === "fail").length
  };
  for (const key of Object.keys(derived) as Array<keyof GateRunRecordSummary>) {
    if (summary[key] !== derived[key]) {
      throw new Error(`GateRunRecord summary count mismatch for ${key}`);
    }
  }
}

export function validateGateRunRecord(data: unknown): GateRunRecordV0 {
  const obj = requireObj(data, "GateRunRecord");
  rejectUnknown(obj, TOP_KEYS, "GateRunRecord");

  const contract = requireStr(obj.contract, "GateRunRecord.contract");
  if (contract !== GATE_RUN_RECORD_CONTRACT_NAME) {
    throw new Error(`GateRunRecord.contract must be ${GATE_RUN_RECORD_CONTRACT_NAME}`);
  }
  const version = requireStr(obj.version, "GateRunRecord.version");
  if (version !== GATE_RUN_RECORD_CONTRACT_VERSION) {
    throw new Error(`GateRunRecord.version must be ${GATE_RUN_RECORD_CONTRACT_VERSION}`);
  }

  if (!Array.isArray(obj.results)) throw new Error("GateRunRecord.results must be array");
  const results = obj.results.map((result, index) => validateResult(result, index));
  const seenGateIds = new Set<string>();
  for (const result of results) {
    if (seenGateIds.has(result.gateId)) {
      throw new Error(`GateRunRecord duplicate gate id: ${result.gateId}`);
    }
    seenGateIds.add(result.gateId);
  }

  const record: GateRunRecordV0 = {
    contract: GATE_RUN_RECORD_CONTRACT_NAME,
    version: GATE_RUN_RECORD_CONTRACT_VERSION,
    runId: requireStr(obj.runId, "GateRunRecord.runId"),
    gateSetId: requireStr(obj.gateSetId, "GateRunRecord.gateSetId"),
    gateEngineVersion: requireStr(obj.gateEngineVersion, "GateRunRecord.gateEngineVersion"),
    summary: validateSummary(obj.summary),
    results
  };
  assertSummaryMatchesResults(record.summary, record.results);

  const json = JSON.stringify(record);
  if (json.length > 100_000) throw new Error("GateRunRecord must be compact");
  rejectSentinels(json);

  return record;
}
