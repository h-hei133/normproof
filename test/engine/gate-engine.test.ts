import { describe, expect, it } from "vitest";
import {
  evaluateGate,
  evaluateGates
} from "../../src/engine/gate-engine.js";
import type {
  GateDefinition,
  GateEvidenceInfo,
  GateResult,
  GateRunSummary
} from "../../src/contracts/gate-contracts.js";
import type { EvidenceAuthority } from "../../src/contracts/types.js";

function evidenceInfo(id: string, present: boolean, authority: EvidenceAuthority): GateEvidenceInfo {
  return { id, present, authority };
}

const presentA0 = (id: string): GateEvidenceInfo => evidenceInfo(id, true, "A0");
const presentA1 = (id: string): GateEvidenceInfo => evidenceInfo(id, true, "A1");
const presentA2 = (id: string): GateEvidenceInfo => evidenceInfo(id, true, "A2");
const presentA3 = (id: string): GateEvidenceInfo => evidenceInfo(id, true, "A3");
const presentA4 = (id: string): GateEvidenceInfo => evidenceInfo(id, true, "A4");
const missingA0 = (id: string): GateEvidenceInfo => evidenceInfo(id, false, "A0");

const blockingGate: Omit<GateDefinition, "type" | "requiredEvidenceIds"> = {
  id: "test-gate",
  severity: "blocking",
  description: "test blocking gate"
};

const advisoryGate: Omit<GateDefinition, "type" | "requiredEvidenceIds"> = {
  id: "test-gate",
  severity: "advisory",
  description: "test advisory gate"
};

function gate(def: Partial<GateDefinition> & Pick<GateDefinition, "type">): GateDefinition {
  return {
    id: def.id ?? "test-gate",
    severity: def.severity ?? "blocking",
    description: def.description ?? `test ${def.type} gate`,
    requiredEvidenceIds: def.requiredEvidenceIds ?? [],
    type: def.type
  };
}

describe("Gate Engine v0 - artifact_exists", () => {
  it("passes when required evidence is present with A0 authority", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["artifact_1"] }),
      [presentA0("artifact_1")]
    );
    expect(result.status).toBe("pass");
    expect(result.observedEvidenceIds).toEqual(["artifact_1"]);
  });

  it("passes when required evidence is present with A1 authority", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["artifact_1"] }),
      [presentA1("artifact_1")]
    );
    // A1 passes for artifact_exists (task/run evidence is acceptable for file presence)
    // But not for blocking - actually, artifact_exists with only A1 should be ok since A1 is well above A3/A4
    expect(result.status).toBe("pass");
  });

  it("fails when required evidence is missing", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["missing_artifact"] }),
      [missingA0("missing_artifact")]
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("Missing evidence");
  });

  it("fails when multiple required evidence with some missing", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["has", "missing"] }),
      [presentA0("has"), missingA0("missing")]
    );
    expect(result.status).toBe("fail");
    expect(result.observedEvidenceIds).toEqual(["has"]);
    expect(result.reason).toContain("missing");
  });
});

describe("Gate Engine v0 - schema_valid", () => {
  it("passes when validator result is true", () => {
    const result = evaluateGate(
      gate({ type: "schema_valid", requiredEvidenceIds: ["schema"] }),
      [presentA0("schema")],
      { validatorResult: true }
    );
    expect(result.status).toBe("pass");
  });

  it("fails when validator result is false", () => {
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

  it("returns not_applicable when validator result is null", () => {
    const result = evaluateGate(
      gate({ type: "schema_valid", requiredEvidenceIds: ["schema"] }),
      [presentA0("schema")],
      // eslint-disable-next-line unicorn/no-null
      { validatorResult: null as unknown as boolean }
    );
    expect(result.status).toBe("not_applicable");
  });
});

describe("Gate Engine v0 - checklist_complete", () => {
  it("passes when all required evidence are present", () => {
    const result = evaluateGate(
      gate({ type: "checklist_complete", requiredEvidenceIds: ["item_1", "item_2", "item_3"] }),
      [presentA0("item_1"), presentA0("item_2"), presentA0("item_3")]
    );
    expect(result.status).toBe("pass");
    expect(result.observedEvidenceIds).toEqual(["item_1", "item_2", "item_3"]);
  });

  it("fails when any required evidence is missing", () => {
    const result = evaluateGate(
      gate({ type: "checklist_complete", requiredEvidenceIds: ["item_1", "item_2"] }),
      [presentA0("item_1"), missingA0("item_2")]
    );
    expect(result.status).toBe("fail");
    expect(result.observedEvidenceIds).toEqual(["item_1"]);
  });

  it("fails when no evidence matches required ids", () => {
    const result = evaluateGate(
      gate({ type: "checklist_complete", requiredEvidenceIds: ["unrelated"] }),
      [presentA0("different")]
    );
    expect(result.status).toBe("fail");
    expect(result.observedEvidenceIds).toEqual([]);
  });
});

describe("Gate Engine v0 - command_passed", () => {
  it("passes when command exit code is 0", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", requiredEvidenceIds: ["cmd_status"] }),
      [presentA0("cmd_status")],
      { commandStatus: { evidenceId: "cmd_status", exitCode: 0 } }
    );
    expect(result.status).toBe("pass");
  });

  it("fails when command exit code is non-zero", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", requiredEvidenceIds: ["cmd_status"] }),
      [presentA0("cmd_status")],
      { commandStatus: { evidenceId: "cmd_status", exitCode: 1 } }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("exited with code 1");
  });

  it("fails when no command status is provided", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", requiredEvidenceIds: ["cmd_status"] }),
      [presentA0("cmd_status")]
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("No command status provided");
  });
});

describe("Gate Engine v0 - human_review_required", () => {
  it("passes with explicit A2 evidence", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", requiredEvidenceIds: ["review_approval"] }),
      [presentA2("review_approval")]
    );
    expect(result.status).toBe("pass");
  });

  it("fails for blocking gate without A2 evidence when using A3 authority", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "blocking", requiredEvidenceIds: ["review_approval"] }),
      [presentA3("review_approval")]
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("A3");
  });

  it("fails for blocking gate without A2 evidence when using A4 authority", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "blocking", requiredEvidenceIds: ["review_approval"] }),
      [presentA4("review_approval")]
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("A4");
  });

  it("warns for advisory gate without A2 evidence when using A3 authority", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", severity: "advisory", requiredEvidenceIds: ["review_approval"] }),
      [presentA3("review_approval")]
    );
    expect(result.status).toBe("warn");
  });

  it("fails when human review evidence is missing", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", requiredEvidenceIds: ["review_approval"] }),
      [missingA0("review_approval")]
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("Missing human review evidence");
  });

  it("passes when A0 evidence with higher authority for blocking", () => {
    const result = evaluateGate(
      // A0 is higher authority than A2, so it should pass
      gate({ type: "human_review_required", severity: "blocking", requiredEvidenceIds: ["approval"] }),
      [presentA0("approval")]
    );
    // A0 has higher rank than A2, should be accepted
    expect(result.status).toBe("pass");
  });
});

describe("Gate Engine v0 - A3/A4 cannot satisfy blocking deterministic gates", () => {
  const deterministicEvidence = [
    presentA0("ev_a0"),
    presentA1("ev_a1"),
    presentA3("ev_a3"),
    presentA4("ev_a4")
  ];

  it("artifact_exists fails with A3 evidence for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", severity: "blocking", requiredEvidenceIds: ["ev_a3"] }),
      deterministicEvidence
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });

  it("artifact_exists fails with A4 evidence for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", severity: "blocking", requiredEvidenceIds: ["ev_a4"] }),
      deterministicEvidence
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });

  it("checklist_complete fails with A3 evidence for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "checklist_complete", severity: "blocking", requiredEvidenceIds: ["ev_a3"] }),
      deterministicEvidence
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });

  it("checklist_complete fails with A4 evidence for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "checklist_complete", severity: "blocking", requiredEvidenceIds: ["ev_a4"] }),
      deterministicEvidence
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });

  it("command_passed fails with A3 authority for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", severity: "blocking", requiredEvidenceIds: ["ev_a3"] }),
      deterministicEvidence,
      { commandStatus: { evidenceId: "ev_a3", exitCode: 0 } }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });

  it("command_passed fails with A4 authority for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", severity: "blocking", requiredEvidenceIds: ["ev_a4"] }),
      deterministicEvidence,
      { commandStatus: { evidenceId: "ev_a4", exitCode: 0 } }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });

  it("schema_valid fails with A3 authority for blocking gate", () => {
    const result = evaluateGate(
      gate({ type: "schema_valid", severity: "blocking", requiredEvidenceIds: ["ev_a3"] }),
      deterministicEvidence,
      { validatorResult: true }
    );
    expect(result.status).toBe("fail");
    expect(result.reason).toContain("insufficient authority");
  });

  // A3/A4 advisory gates should pass (only fail on blocking)
  it("artifact_exists passes with A3 evidence for advisory gate", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", severity: "advisory", requiredEvidenceIds: ["ev_a3"] }),
      deterministicEvidence
    );
    expect(result.status).toBe("pass");
  });
});

describe("Gate Engine v0 - GateResult is metadata-only", () => {
  it("GateResult does not contain raw evidence body", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["ev"] }),
      [presentA0("ev")]
    );
    const json = JSON.stringify(result);
    // Forbidden raw content sentinels
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("dataset rows should never be copied");
    expect(json).not.toContain("RAW_PAPER_BODY_SENTINEL");
    expect(json).not.toContain("RAW_SOURCE_SNIPPET_SENTINEL");
    expect(json).not.toContain("RAW_REVIEW_NOTE_SENTINEL");
    expect(json).not.toContain("Host final answer body should not prove this review");
    expect(json).not.toContain("RAW_COMMAND_OUTPUT_SENTINEL");
  });

  it("GateResult has only compact fields", () => {
    const result = evaluateGate(
      gate({ type: "checklist_complete", requiredEvidenceIds: ["ev_1", "ev_2"] }),
      [presentA0("ev_1"), presentA0("ev_2")]
    );
    // All fields should be compact ids, strings, statuses, booleans
    expect(result.id).toBeDefined();
    expect(result.type).toBeDefined();
    expect(result.severity).toBeDefined();
    expect(result.status).toBeDefined();
    expect(result.description).toBeDefined();
    expect(Array.isArray(result.requiredEvidenceIds)).toBe(true);
    expect(Array.isArray(result.observedEvidenceIds)).toBe(true);
    expect(typeof result.reason).toBe("string");
  });

  it("GateResult does not contain command output body", () => {
    const result = evaluateGate(
      gate({ type: "command_passed", requiredEvidenceIds: ["cmd"] }),
      [presentA0("cmd")],
      { commandStatus: { evidenceId: "cmd", exitCode: 0 } }
    );
    const json = JSON.stringify(result);
    expect(json).not.toContain("All tests passed");
    expect(json).not.toContain("Changes not staged");
    expect(json).not.toContain("diff --git");
  });

  it("GateResult does not contain report body or context bundle body", () => {
    const result = evaluateGate(
      gate({ type: "human_review_required", requiredEvidenceIds: ["approval"] }),
      [presentA2("approval")]
    );
    const json = JSON.stringify(result);
    expect(json).not.toContain("# NormProof Report");
    expect(json).not.toContain("# NormProof Software Benchmark");
    expect(json).not.toContain("terminalVerdictStatus");
    expect(json).not.toContain("context-bundle");
  });

  it("GateResult does not contain host final answer body", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["ev"] }),
      [presentA0("ev")]
    );
    const json = JSON.stringify(result);
    expect(json).not.toContain("host final answer");
    expect(json).not.toContain("final answer body");
  });
});

describe("Gate Engine v0 - evaluateGates summary", () => {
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
    expect(summary.notApplicableCount).toBe(1); // g3 no validator result
    expect(summary.warnCount).toBe(1);     // g4 advisory with A3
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
    expect(summary.failCount).toBe(0);
    expect(summary.blockingFailCount).toBe(0);
  });
});

describe("Gate Engine v0 - does not change terminal verdict or RunInputs", () => {
  it("GateResult does not contain terminal verdict status", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["ev"] }),
      [presentA0("ev")]
    );
    expect((result as unknown as Record<string, unknown>).proven).toBeUndefined();
    expect((result as unknown as Record<string, unknown>).verdictStatus).toBeUndefined();
    expect((result as unknown as Record<string, unknown>).terminalVerdict).toBeUndefined();
  });

  it("GateResult does not contain RunInputs fields", () => {
    const result = evaluateGate(
      gate({ type: "artifact_exists", requiredEvidenceIds: ["ev"] }),
      [presentA0("ev")]
    );
    const json = JSON.stringify(result);
    // RunInputs is frozen; GateResult must not reference it
    expect((result as unknown as Record<string, unknown>).runId).toBeUndefined();
    expect((result as unknown as Record<string, unknown>).taskText).toBeUndefined();
    expect((result as unknown as Record<string, unknown>).taskAllowsMutation).toBeUndefined();
    expect((result as unknown as Record<string, unknown>).evidences).toBeUndefined();
  });
});
