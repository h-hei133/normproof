import { compactText, COMPACT_SOURCE_DETAIL_MAX, COMPACT_TEXT_MAX } from "../../contracts/base/compact-text.js";
import type { GateResult, GateRunSummary } from "../../contracts/proof/gate-contracts.js";
import {
  GATE_RUN_RECORD_CONTRACT_NAME,
  GATE_RUN_RECORD_CONTRACT_VERSION,
  type GateRunRecordReasonCode,
  type GateRunRecordSummary,
  type GateRunRecordV0,
  validateGateRunRecord
} from "../../contracts/proof/gate-run-record-contracts.js";

export type GateRunRecordInput = {
  runId: string;
  gateSetId: string;
  gateEngineVersion: string;
  gateRun: GateRunSummary;
};

export const GATE_ENGINE_VERSION = "gate-engine-v0";

function deriveSummary(gates: GateResult[]): GateRunRecordSummary {
  return {
    total: gates.length,
    pass: gates.filter((gate) => gate.status === "pass").length,
    fail: gates.filter((gate) => gate.status === "fail").length,
    warn: gates.filter((gate) => gate.status === "warn").length,
    notApplicable: gates.filter((gate) => gate.status === "not_applicable").length,
    blockingFail: gates.filter((gate) => gate.severity === "blocking" && gate.status === "fail").length
  };
}

function reasonCodeFor(gate: GateResult): GateRunRecordReasonCode {
  const reason = gate.reason.toLowerCase();

  if (gate.status === "pass") return gate.type === "human_review_required" ? "gate_passed" : "evidence_present";
  if (gate.status === "warn") {
    if (gate.type === "human_review_required" && reason.includes("authority")) return "human_review_authority_advisory";
    return "gate_warn";
  }
  if (gate.status === "not_applicable") {
    if (gate.type === "schema_valid" && reason.includes("validation result")) return "schema_result_missing";
    if (reason.includes("unknown gate type")) return "unknown_gate_type";
    return "not_applicable";
  }

  if (reason.includes("insufficient authority")) return "insufficient_authority";
  if (gate.type === "command_passed") {
    if (reason.includes("no command status")) return "command_status_missing";
    if (reason.includes("not in required evidence ids")) return "command_evidence_mismatch";
    if (reason.includes("not found in evidence pointers")) return "command_evidence_missing";
    if (reason.includes("is not present")) return "command_evidence_not_present";
    if (reason.includes("exited with code")) return "command_failed";
  }
  if (gate.type === "schema_valid" && reason.includes("schema validation failed")) return "schema_failed";
  if (gate.type === "human_review_required") {
    if (reason.includes("missing human review evidence")) return "human_review_missing";
    if (reason.includes("blocking human review requires")) return "human_review_authority_missing";
  }
  if (reason.includes("missing evidence") || reason.includes("required evidence missing")) return "missing_evidence";

  return "gate_failed";
}

export function buildGateRunRecord(input: GateRunRecordInput): GateRunRecordV0 {
  const record: GateRunRecordV0 = {
    contract: GATE_RUN_RECORD_CONTRACT_NAME,
    version: GATE_RUN_RECORD_CONTRACT_VERSION,
    runId: compactText(input.runId, COMPACT_SOURCE_DETAIL_MAX, "gateRunRecord.runId"),
    gateSetId: compactText(input.gateSetId, COMPACT_SOURCE_DETAIL_MAX, "gateRunRecord.gateSetId"),
    gateEngineVersion: compactText(input.gateEngineVersion, COMPACT_SOURCE_DETAIL_MAX, "gateRunRecord.gateEngineVersion"),
    summary: deriveSummary(input.gateRun.gates),
    results: input.gateRun.gates.map((gate) => ({
      gateId: compactText(gate.id, COMPACT_SOURCE_DETAIL_MAX, "gateRunRecord.gateId"),
      gateType: gate.type,
      status: gate.status,
      blocking: gate.severity === "blocking",
      reasonCode: reasonCodeFor(gate),
      message: compactText(gate.reason, COMPACT_TEXT_MAX, "gateRunRecord.message"),
      ...(gate.observedEvidenceIds.length > 0
        ? { evidencePointerIds: gate.observedEvidenceIds.map((id) => compactText(id, COMPACT_SOURCE_DETAIL_MAX, "gateRunRecord.evidencePointerId")) }
        : {})
    }))
  };

  return validateGateRunRecord(record);
}
