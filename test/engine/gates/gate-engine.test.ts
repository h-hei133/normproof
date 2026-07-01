import { describe, expect, it } from "vitest";
import {
  evaluateGate,
  evaluateGates
} from "../../../src/engine/gates/gate-engine.js";
import type {
  GateDefinition,
  GateEvidenceInfo,
  GateSource
} from "../../../src/contracts/proof/gate-contracts.js";
import type { EvidenceAuthority } from "../../../src/contracts/base/types.js";

const TEST_SOURCE: GateSource = { kind: "test", detail: "gate-engine test" };

function evidenceInfo(id: string, present: boolean, authority: EvidenceAuthority): GateEvidenceInfo {
  return { id, present, authority };
}

const presentA0 = (id: string): GateEvidenceInfo => evidenceInfo(id, true, "A0");
const presentA1 = (id: string): GateEvidenceInfo => evidenceInfo(id, true, "A1");
const presentA2 = (id: string): GateEvidenceInfo => evidenceInfo(id, true, "A2");
const presentA3 = (id: string): GateEvidenceInfo => evidenceInfo(id, true, "A3");
const presentA4 = (id: string): GateEvidenceInfo => evidenceInfo(id, true, "A4");
const missingA0 = (id: string): GateEvidenceInfo => evidenceInfo(id, false, "A0");

function gate(def: Partial<GateDefinition> & Pick<GateDefinition, "type">): GateDefinition {
  return {
    id: def.id ?? "test-gate",
    severity: def.severity ?? "blocking",
    description: def.description ?? `test ${def.type} gate`,
    requiredEvidenceIds: def.requiredEvidenceIds ?? [],
    source: def.source ?? TEST_SOURCE,
    type: def.type
  };
}

// ── artifact_exists ──────────────────────────────────────────────

describe("Gate Engine v0.29.1 - artifact_exists", () => {
  it("passes when required evidence is present with A0 authority", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["artifact_1"] }),
      [presentA0("artifact_1")]
    );
    expect(result.status).toBe("pass");
    expect(result.observedEvidenceIds).toEqual(["artifact_1"]);
  });

  it("passes when required evidence is present with A1 authority (advisory)", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", severity: "advisory", requiredEvidenceIds: ["artifact_1"] }),
      [presentA1("artifact_1")]
    );
    expect(result.status).toBe("pass");
  });

  it("fails with A3 evidence for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", severity: "blocking", requiredEvidenceIds: ["ev_a3"] }),
      [presentA3("ev_a3")]
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });

  it("fails when required evidence is missing", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["missing_artifact"] }),
      [missingA0("missing_artifact")]
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("Missing evidence");
  });
});

// ── schema_valid ──────────────────────────────────────────────────

describe("Gate Engine v0.29.1 - schema_valid", () => {
  it("passes when validatorResult is true and required evidence is present", () => {
    const result = evaluateGate(
      gate({ type: "schema_valid", requiredEvidenceIds: ["schema"] }),
      [presentA0("schema")],
      { validatorResult: true }
    );
    expect(result.status).toBe("pass");
  });

  it("fails when validatorResult is false", () => {
    const result = evaluateGate(
      gate({ type: "schema_valid", requiredEvidenceIds: ["schema"] }),
      [presentA0("schema")],
      { validatorResult: false }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("Schema validation failed");
  });

  it("returns not_applicable when no validator result provided", () => {
    const result = evaluateGate(
      gate({ type: "schema_valid", requiredEvidenceIds: ["schema"] }),
      [presentA0("schema")]
    );
    expect(result.status).toBe("not_applicable");
  });

  it("fails when validatorResult is true but required evidence is absent", () => {
    const result = evaluateGate(
      gate({ type: "schema_valid", requiredEvidenceIds: ["schema"] }),
      [missingA0("schema")],
      { validatorResult: true }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("required evidence missing");
  });

  it("fails when validatorResult is true but required evidence is present false", () => {
    const result = evaluateGate(
      gate({ type: "schema_valid", requiredEvidenceIds: ["schema"] }),
      [evidenceInfo("schema", false, "A0")],
      { validatorResult: true }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("required evidence missing");
  });

  it("fails for A3 blocking authority", () => {
    const result = evaluateGate(
      gate({ type: "schema_valid", severity: "blocking", requiredEvidenceIds: ["schema"] }),
      [presentA3("schema")],
      { validatorResult: true }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });

  it("fails for A4 blocking authority", () => {
    const result = evaluateGate(
      gate({ type: "schema_valid", severity: "blocking", requiredEvidenceIds: ["schema"] }),
      [presentA4("schema")],
      { validatorResult: true }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });
});

// ── checklist_complete ────────────────────────────────────────────

describe("Gate Engine v0.29.1 - checklist_complete", () => {
  it("passes when all required evidence are present", () => {
    const result = evaluateGate(
      gate({ type: "checklist_complete", requiredEvidenceIds: ["item_1", "item_2", "item_3"] }),
      [presentA0("item_1"), presentA0("item_2"), presentA0("item_3")]
    );
    expect(result.status).toBe("pass");
  });

  it("fails when any required evidence is missing", () => {
    const result = evaluateGate(
      gate({ type: "checklist_complete", requiredEvidenceIds: ["item_1", "item_2"] }),
      [presentA0("item_1"), missingA0("item_2")]
    );
    expect(result.status).toBe("fail");
    expect(result.observedEvidenceIds).toEqual(["item_1"]);
  });

  it("fails for A3 blocking authority", () => {
    const result = evaluateGate(
      gate({ type: "checklist_complete", severity: "blocking", requiredEvidenceIds: ["item"] }),
      [presentA3("item")]
    );
    expect(result.status).toBe("fail");
  });
});

// ── command_passed ────────────────────────────────────────────────

describe("Gate Engine v0.29.1 - command_passed", () => {
  it("passes when exitCode is 0, evidenceId matches required, pointer is present with A0", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", requiredEvidenceIds: ["cmd_status"] }),
      [presentA0("cmd_status")],
      { commandStatus: { evidenceId: "cmd_status", exitCode: 0 } }
    );
    expect(result.status).toBe("pass");
  });

  it("fails when commandStatus is missing", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", requiredEvidenceIds: ["cmd_status"] }),
      [presentA0("cmd_status")]
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("No command status provided");
  });

  it("fails when commandStatus.evidenceId is not in requiredEvidenceIds", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", requiredEvidenceIds: ["cmd_required"] }),
      [presentA0("cmd_other")],
      { commandStatus: { evidenceId: "cmd_other", exitCode: 0 } }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("not in required evidence ids");
  });

  it("fails when matching evidence pointer does not exist", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", requiredEvidenceIds: ["cmd_status"] }),
      [presentA0("other_evidence")],
      { commandStatus: { evidenceId: "cmd_status", exitCode: 0 } }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("not found in evidence pointers");
  });

  it("fails when matching evidence pointer is present false", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", requiredEvidenceIds: ["cmd_status"] }),
      [missingA0("cmd_status")],
      { commandStatus: { evidenceId: "cmd_status", exitCode: 0 } }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("not present");
  });

  it("fails for nonzero exit code", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", requiredEvidenceIds: ["cmd_status"] }),
      [presentA0("cmd_status")],
      { commandStatus: { evidenceId: "cmd_status", exitCode: 1 } }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("exited with code 1");
  });

  it("fails for A3 blocking authority", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", severity: "blocking", requiredEvidenceIds: ["cmd_status"] }),
      [presentA3("cmd_status")],
      { commandStatus: { evidenceId: "cmd_status", exitCode: 0 } }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });

  it("fails for A4 blocking authority", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", severity: "blocking", requiredEvidenceIds: ["cmd_status"] }),
      [presentA4("cmd_status")],
      { commandStatus: { evidenceId: "cmd_status", exitCode: 0 } }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });
});

// ── human_review_required ─────────────────────────────────────────

describe("Gate Engine v0.29.1 - human_review_required (blocking)", () => {
  it("passes with explicit A2 evidence", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "blocking", requiredEvidenceIds: ["approval"] }),
      [presentA2("approval")]
    );
    expect(result.status).toBe("pass");
  });

  it("fails with A0 evidence for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "blocking", requiredEvidenceIds: ["approval"] }),
      [presentA0("approval")]
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("blocking human review requires explicit A2");
  });

  it("fails with A1 evidence for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "blocking", requiredEvidenceIds: ["approval"] }),
      [presentA1("approval")]
    );
    expect(result.status).toBe("fail");
  });

  it("fails with A3 evidence for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "blocking", requiredEvidenceIds: ["approval"] }),
      [presentA3("approval")]
    );
    expect(result.status).toBe("fail");
  });

  it("fails with A4 evidence for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "blocking", requiredEvidenceIds: ["approval"] }),
      [presentA4("approval")]
    );
    expect(result.status).toBe("fail");
  });

  it("fails when evidence is missing", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "blocking", requiredEvidenceIds: ["approval"] }),
      [missingA0("approval")]
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("Missing human review evidence");
  });

  it("passes for advisory gate with A0 evidence", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "advisory", requiredEvidenceIds: ["approval"] }),
      [presentA0("approval")]
    );
    // Advisory: A0/A1/A2 → pass
    expect(result.status).toBe("pass");
  });

  it("passes for advisory gate with A1 evidence", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "advisory", requiredEvidenceIds: ["approval"] }),
      [presentA1("approval")]
    );
    expect(result.status).toBe("pass");
  });

  it("warns for advisory gate with A3 evidence", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "advisory", requiredEvidenceIds: ["approval"] }),
      [presentA3("approval")]
    );
    expect(result.status).toBe("warn");
  });

  it("warns for advisory gate with A4 evidence", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "advisory", requiredEvidenceIds: ["approval"] }),
      [presentA4("approval")]
    );
    expect(result.status).toBe("warn");
  });
});

// ── source metadata ───────────────────────────────────────────────

describe("Gate Engine v0.29.1 - source metadata", () => {
  it("GateResult includes source field from GateDefinition", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["ev"], source: { kind: "norm-pack", detail: "software-v0" } }),
      [presentA0("ev")]
    );
    expect(result.source).toEqual({ kind: "norm-pack", detail: "software-v0" });
  });

  it("source field is metadata-only (no raw evidence body)", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["ev"] }),
      [presentA0("ev")]
    );
    const sourceJson = JSON.stringify(result.source);
    expect(sourceJson).not.toContain("RAW_DATASET_SENTINEL");
    expect(sourceJson).not.toContain("RAW_PAPER_BODY_SENTINEL");
    expect(sourceJson).not.toContain("Host final answer");
    expect(sourceJson).not.toContain("diff --git");
  });
});

// ── metadata-only safety ──────────────────────────────────────────

describe("Gate Engine v0.29.1 - GateResult is metadata-only", () => {
  it("does not contain raw evidence body", () => {
    const json = JSON.stringify(evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["ev"] }),
      [presentA0("ev")]
    ));
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("RAW_PAPER_BODY_SENTINEL");
    expect(json).not.toContain("RAW_SOURCE_SNIPPET_SENTINEL");
    expect(json).not.toContain("RAW_REVIEW_NOTE_SENTINEL");
    expect(json).not.toContain("RAW_COMMAND_OUTPUT_SENTINEL");
  });

  it("does not contain host final answer body", () => {
    const json = JSON.stringify(evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["ev"] }),
      [presentA0("ev")]
    ));
    expect(json).not.toContain("host final answer");
    expect(json).not.toContain("Host final answer body should not prove");
  });

  it("does not contain command output or diff body", () => {
    const json = JSON.stringify(evaluateGate(
      gate({ type: "command_passed", requiredEvidenceIds: ["cmd"] }),
      [presentA0("cmd")],
      { commandStatus: { evidenceId: "cmd", exitCode: 0 } }
    ));
    expect(json).not.toContain("All tests passed");
    expect(json).not.toContain("Changes not staged");
    expect(json).not.toContain("diff --git");
  });

  it("does not contain report body or context bundle body", () => {
    const json = JSON.stringify(evaluateGate(
      gate({ type: "human_review_required", requiredEvidenceIds: ["approval"] }),
      [presentA2("approval")]
    ));
    expect(json).not.toContain("# NormProof Report");
    expect(json).not.toContain("# NormProof Software Benchmark");
    expect(json).not.toContain("terminalVerdictStatus");
    expect(json).not.toContain("context-bundle");
  });

  it("has only compact fields in result shape", () => {
    const result = evaluateGate(
      gate({ type: "checklist_complete", requiredEvidenceIds: ["ev_1", "ev_2"] }),
      [presentA0("ev_1"), presentA0("ev_2")]
    );
    expect(result.id).toBeDefined();
    expect(result.type).toBeDefined();
    expect(result.severity).toBeDefined();
    expect(result.status).toBeDefined();
    expect(result.source).toBeDefined();
    expect(Array.isArray(result.requiredEvidenceIds)).toBe(true);
    expect(Array.isArray(result.observedEvidenceIds)).toBe(true);
    expect(typeof result.reason).toBe("string");
  });
});

// ── summary ───────────────────────────────────────────────────────

describe("Gate Engine v0.29.1 - evaluateGates summary", () => {
  it("returns correct counts for mixed results", () => {
    const gates: GateDefinition[] = [
      gate({ type: "artifact_exists", id: "g1", requiredEvidenceIds: ["ev1"] }),
      gate({ type: "artifact_exists", id: "g2", requiredEvidenceIds: ["ev2"] }),
      gate({ type: "schema_valid", id: "g3", requiredEvidenceIds: [] }),
      gate({ type: "human_review_required", id: "g4", severity: "advisory", requiredEvidenceIds: ["approval"] })
    ];
    const evidence: GateEvidenceInfo[] = [
      presentA0("ev1"),
      missingA0("ev2"),
      presentA3("approval")
    ];
    const summary = evaluateGates(gates, evidence);

    expect(summary.passCount).toBe(1);     // g1 passes
    expect(summary.failCount).toBe(1);     // g2 fails
    expect(summary.notApplicableCount).toBe(1); // g3 no validator
    expect(summary.warnCount).toBe(1);     // g4 advisory with A3 → warn
    expect(summary.blockingFailCount).toBe(1); // g2 is blocking fail
    expect(summary.gates.length).toBe(4);
  });

  it("returns zero blocking fails when all blocking gates pass", () => {
    const gates: GateDefinition[] = [
      gate({ type: "artifact_exists", id: "g1", requiredEvidenceIds: ["ev1"] }),
      gate({ type: "checklist_complete", id: "g2", requiredEvidenceIds: ["ev2"] })
    ];
    const evidence: GateEvidenceInfo[] = [presentA0("ev1"), presentA0("ev2")];
    const summary = evaluateGates(gates, evidence);
    expect(summary.passCount).toBe(2);
    expect(summary.blockingFailCount).toBe(0);
  });
});

// ── boundary preservation ─────────────────────────────────────────

describe("Gate Engine v0.29.1 - does not change terminal verdict or RunInputs", () => {
  it("GateResult has no terminal verdict fields", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["ev"] }),
      [presentA0("ev")]
    ) as unknown as Record<string, unknown>;
    expect(result.proven).toBeUndefined();
    expect(result.verdictStatus).toBeUndefined();
    expect(result.terminalVerdict).toBeUndefined();
  });

  it("GateResult has no RunInputs fields", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["ev"] }),
      [presentA0("ev")]
    ) as unknown as Record<string, unknown>;
    expect(result.runId).toBeUndefined();
    expect(result.taskText).toBeUndefined();
    expect(result.taskAllowsMutation).toBeUndefined();
    expect(result.evidences).toBeUndefined();
  });
});
