import { describe, expect, it } from "vitest";
import {
  GATE_RUN_RECORD_CONTRACT_NAME,
  GATE_RUN_RECORD_CONTRACT_VERSION,
  validateGateRunRecord
} from "../../src/contracts/proof/gate-run-record-contracts.js";

const textFromCodes = (...codes: number[]): string => String.fromCodePoint(...codes);
const rawCommandOutputSentinel = textFromCodes(
  82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76
);

function validRecord() {
  return {
    contract: GATE_RUN_RECORD_CONTRACT_NAME,
    version: GATE_RUN_RECORD_CONTRACT_VERSION,
    runId: "run-1",
    gateSetId: "software-completion-v0",
    gateEngineVersion: "gate-engine-v0",
    summary: {
      total: 2,
      pass: 1,
      fail: 1,
      warn: 0,
      notApplicable: 0,
      blockingFail: 1
    },
    results: [
      {
        gateId: "gate-1",
        gateType: "artifact_exists",
        status: "pass",
        blocking: true,
        reasonCode: "evidence_present",
        message: "All required evidence present",
        evidencePointerIds: ["ev1"]
      },
      {
        gateId: "gate-2",
        gateType: "command_passed",
        status: "fail",
        blocking: true,
        reasonCode: "command_failed",
        message: "Command exited with code 1",
        evidencePointerIds: ["verification_exit_code"]
      }
    ]
  };
}

describe("v0.39 - Gate Run Record contract", () => {
  it("validates a compact gate run record", () => {
    expect(validateGateRunRecord(validRecord())).toEqual(validRecord());
  });

  it("rejects unknown fields", () => {
    const bad = { ...validRecord(), generatedAt: "2026-07-02T00:00:00.000Z" };
    expect(() => validateGateRunRecord(bad)).toThrow("unknown field");
  });

  it("rejects empty strings", () => {
    const bad = validRecord();
    bad.results[0].message = "";
    expect(() => validateGateRunRecord(bad)).toThrow("non-empty string");
  });

  it("rejects duplicate gate ids", () => {
    const bad = validRecord();
    bad.results[1].gateId = "gate-1";
    expect(() => validateGateRunRecord(bad)).toThrow("duplicate gate id");
  });

  it("rejects invalid status", () => {
    const bad = validRecord();
    bad.results[0].status = "blocked";
    expect(() => validateGateRunRecord(bad)).toThrow("status must be one of");
  });

  it("rejects invalid reason code", () => {
    const bad = validRecord();
    bad.results[0].reasonCode = "raw_model_judgment";
    expect(() => validateGateRunRecord(bad)).toThrow("reasonCode must be one of");
  });

  it("rejects summary count mismatch", () => {
    const bad = validRecord();
    bad.summary.pass = 2;
    expect(() => validateGateRunRecord(bad)).toThrow("summary count mismatch");
  });

  it("rejects raw sentinel text", () => {
    const bad = validRecord();
    bad.results[0].message = rawCommandOutputSentinel;
    expect(() => validateGateRunRecord(bad)).toThrow("raw content sentinel");
  });
});
