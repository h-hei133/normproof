import { describe, expect, it } from "vitest";
import { compactText, COMPACT_TEXT_MAX, COMPACT_SOURCE_DETAIL_MAX } from "../../../src/contracts/base/compact-text.js";
import { buildTaskIR } from "../../../src/engine/task/task-ir-builder.js";
import { compileArtifactRequirements } from "../../../src/engine/artifacts/artifact-requirement-compiler.js";
import type { CompilerInput, CompilerValidationMeta } from "../../../src/engine/artifacts/artifact-requirement-compiler.js";
import type { TaskIRInput } from "../../../src/contracts/proof/task-ir-contracts.js";
import { evaluateGate } from "../../../src/engine/gates/gate-engine.js";
import type { GateEvidenceInfo } from "../../../src/contracts/proof/gate-contracts.js";
import type { EvidenceAuthority } from "../../../src/contracts/base/types.js";

function e(id: string, present: boolean, authority: EvidenceAuthority): GateEvidenceInfo {
  return { id, present, authority };
}
function presentA0(id: string): GateEvidenceInfo { return e(id, true, "A0"); }

// ── Compact text guard ────────────────────────────────────────────

describe("v0.30.1 - compactText checks original input before truncation", () => {
  it("catches forbidden sentinel before truncation in long text", () => {
    // Put sentinel WAY past the truncation limit
    const long = "a".repeat(COMPACT_TEXT_MAX + 200) + " RAW_DATASET_SENTINEL";
    const result = compactText(long, COMPACT_TEXT_MAX);
    expect(result).toContain("sanitized");
    expect(result).not.toContain("RAW_DATASET_SENTINEL");
    // Must NOT contain just truncated text without sentinel
    expect(result).not.toContain("aaa");
  });

  it("caps long clean text after checking no forbidden content", () => {
    const long = "x".repeat(COMPACT_TEXT_MAX + 100);
    const result = compactText(long, COMPACT_TEXT_MAX);
    expect(result).toContain("[TRUNCATED]");
    expect(result).not.toContain("sanitized");
  });

  it("keeps short clean text unchanged", () => {
    expect(compactText("ok", COMPACT_TEXT_MAX)).toBe("ok");
  });

  it("caps source detail beyond max", () => {
    const long = "z".repeat(COMPACT_SOURCE_DETAIL_MAX + 10);
    expect(compactText(long, COMPACT_SOURCE_DETAIL_MAX)).toContain("[TRUNCATED]");
  });
});

describe("v0.30.1 - GateResult compact text guard", () => {
  it("capped description in actual gate evaluation", () => {
    const gate = {
      id: "g", type: "artifact_exists" as const, severity: "blocking" as const,
      description: "x".repeat(COMPACT_TEXT_MAX + 200),
      requiredEvidenceIds: ["ev"], source: { kind: "test" }
    };
    const result = evaluateGate(gate, [presentA0("ev")]);
    expect(result.description).toContain("[TRUNCATED]");
  });
});

// ── Task IR builder (engine layer) ────────────────────────────────

describe("v0.30.1 - Task IR builder imports from engine layer", () => {
  it("buildTaskIR is callable from engine import", () => {
    const ir = buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p",
      requiredEvidenceIds: ["ev1"]
    });
    expect(ir.taskId).toBe("t1");
    expect(ir.domain).toBe("software");
  });

  it("guards taskId with compactText (long truncated)", () => {
    const ir = buildTaskIR({
      taskId: "x".repeat(300), domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p",
      requiredEvidenceIds: []
    });
    expect(ir.taskId).toContain("[TRUNCATED]");
  });

  it("guards domain with compactText (forbidden sentinel)", () => {
    const ir = buildTaskIR({
      taskId: "t1", domain: "software RAW_DATASET_SENTINEL xyz", mode: "read_only",
      mutationAllowed: false, normProfileId: "p",
      requiredEvidenceIds: []
    });
    expect(ir.domain).toContain("sanitized");
  });

  it("guards normProfileId (long truncated)", () => {
    const ir = buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p".repeat(300),
      requiredEvidenceIds: []
    });
    expect(ir.normProfileId).toContain("[TRUNCATED]");
  });

  it("guards nonGoals individually", () => {
    const ir = buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p",
      requiredEvidenceIds: [],
      nonGoals: ["ok-goal", "RAW_DATASET_SENTINEL-in-goal", "z".repeat(300)]
    });
    expect(ir.nonGoals[0]).toBe("ok-goal");
    expect(ir.nonGoals[1]).toContain("sanitized");
    expect(ir.nonGoals[2]).toContain("[TRUNCATED]");
  });

  it("guards source.kind and source.detail", () => {
    const ir = buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p",
      requiredEvidenceIds: [], sourceKind: "RAW_PAPER_BODY_SENTINEL-source"
    });
    expect(ir.source.kind).toContain("sanitized");
  });

  it("preserves required evidence ids", () => {
    const ir = buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p",
      requiredEvidenceIds: ["ev1", "ev2", "ev3"]
    });
    expect(ir.requiredEvidenceIds).toEqual(["ev1", "ev2", "ev3"]);
  });

  it("preserves mutation allowance and norm profile", () => {
    const ir = buildTaskIR({
      taskId: "t1", domain: "paper-writing-review", mode: "review",
      mutationAllowed: false, normProfileId: "paper-writing-review-v0",
      requiredEvidenceIds: []
    });
    expect(ir.mutationAllowed).toBe(false);
    expect(ir.normProfileId).toBe("paper-writing-review-v0");
  });

  it("defaults artifact ids to evidence ids", () => {
    const ir = buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p",
      requiredEvidenceIds: ["a", "b"]
    });
    expect(ir.requiredArtifactIds).toEqual(["a", "b"]);
  });

  it("derives risk levels", () => {
    expect(buildTaskIR({
      taskId: "t1", domain: "biological-safety", mode: "review",
      mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: []
    }).riskLevel).toBe("high");

    expect(buildTaskIR({
      taskId: "t1", domain: "software", mode: "review",
      mutationAllowed: false, normProfileId: "p",
      requiredEvidenceIds: [], humanReviewRequired: true
    }).riskLevel).toBe("medium");

    expect(buildTaskIR({
      taskId: "t1", domain: "software", mode: "read_only",
      mutationAllowed: false, normProfileId: "p", requiredEvidenceIds: []
    }).riskLevel).toBe("low");
  });
});

// ── Artifact Requirement Compiler ─────────────────────────────────

describe("v0.30.1 - Artifact Requirement Compiler", () => {
  function makeInput(overrides: Partial<CompilerInput> & { taskIROverrides?: Partial<TaskIRInput> } = {}): CompilerInput {
    const taskIROverrides = overrides.taskIROverrides ?? {};
    return {
      taskIR: buildTaskIR({
        taskId: "t1", domain: "software", mode: "read_only",
        mutationAllowed: false, normProfileId: "p",
        requiredEvidenceIds: ["ev1", "ev2", "ev3"],
        requiredGateIds: ["g1"],
        ...taskIROverrides
      }),
      evidence: overrides.evidence ?? [
        { evidenceId: "ev1", present: true, authority: "A0" },
        { evidenceId: "ev2", present: false, authority: "A0" },
        { evidenceId: "ev3", present: true, authority: "A3" }
      ],
      obligations: overrides.obligations ?? [
        { obligationId: "obl_1", requiredEvidenceId: "ev1", requiredAuthority: "A0" },
        { obligationId: "obl_2", requiredEvidenceId: "ev2", requiredAuthority: "A0" },
        { obligationId: "obl_3", requiredEvidenceId: "ev3", requiredAuthority: "A0" }
      ],
      validationMeta: overrides.validationMeta ?? []
    };
  }

  it("marks present A0 evidence as present", () => {
    const reqs = compileArtifactRequirements(makeInput());
    expect(reqs.find((r) => r.artifactId === "ev1")?.status).toBe("present");
  });

  it("marks missing evidence as missing", () => {
    const reqs = compileArtifactRequirements(makeInput());
    expect(reqs.find((r) => r.artifactId === "ev2")?.status).toBe("missing");
  });

  it("marks present A3 evidence as present (authority does not change status)", () => {
    const reqs = compileArtifactRequirements(makeInput());
    const ev3 = reqs.find((r) => r.artifactId === "ev3");
    expect(ev3?.status).toBe("present");
    // Required authority is still preserved from obligation metadata
    expect(ev3?.requiredAuthority).toBe("A0");
  });

  it("marks present A4 evidence as present", () => {
    const input = makeInput({
      evidence: [{ evidenceId: "ev1", present: true, authority: "A4" }],
      taskIROverrides: { requiredEvidenceIds: ["ev1"] }
    });
    const reqs = compileArtifactRequirements(input);
    expect(reqs[0].status).toBe("present");
  });

  it("produces invalid only from explicit validation failure metadata", () => {
    const validation: CompilerValidationMeta[] = [
      { evidenceId: "ev1", valid: false, reason: "Schema check failed for ev1" }
    ];
    const input = makeInput({ validationMeta: validation });
    const reqs = compileArtifactRequirements(input);
    const ev1 = reqs.find((r) => r.artifactId === "ev1");
    expect(ev1?.status).toBe("invalid");
    expect(ev1?.reason).toContain("Schema check failed");
  });

  it("does not mark present evidence as invalid without validation failure", () => {
    const reqs = compileArtifactRequirements(makeInput());
    for (const r of reqs) {
      if (r.status === "invalid") {
        // Should only be invalid if validation meta says so
        expect(r.reason).toContain("Validation failed");
      }
    }
  });

  it("preserves required authority from obligations", () => {
    const input = makeInput({
      obligations: [
        { obligationId: "obl_1", requiredEvidenceId: "ev1", requiredAuthority: "A1" },
        { obligationId: "obl_2", requiredEvidenceId: "ev2", requiredAuthority: "A2" },
        { obligationId: "obl_3", requiredEvidenceId: "ev3", requiredAuthority: "A0" }
      ]
    });
    const reqs = compileArtifactRequirements(input);
    expect(reqs.find((r) => r.artifactId === "ev1")?.requiredAuthority).toBe("A1");
    expect(reqs.find((r) => r.artifactId === "ev2")?.requiredAuthority).toBe("A2");
  });

  it("links related obligation ids", () => {
    const input = makeInput({
      obligations: [
        { obligationId: "obl_a", requiredEvidenceId: "ev1", requiredAuthority: "A0" },
        { obligationId: "obl_b", requiredEvidenceId: "ev1", requiredAuthority: "A0" }
      ]
    });
    const reqs = compileArtifactRequirements(input);
    expect(reqs.find((r) => r.artifactId === "ev1")?.relatedObligationIds).toEqual(["obl_a", "obl_b"]);
  });

  it("includes related gate ids from Task IR", () => {
    const input = makeInput({
      taskIROverrides: { requiredEvidenceIds: ["ev1"], requiredGateIds: ["gate_a", "gate_b"] }
    });
    expect(compileArtifactRequirements(input)[0].relatedGateIds).toEqual(["gate_a", "gate_b"]);
  });

  it("output remains metadata-only", () => {
    const json = JSON.stringify(compileArtifactRequirements(makeInput()));
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("RAW_PAPER_BODY_SENTINEL");
    expect(json).not.toContain("Host final answer");
    expect(json).not.toContain("diff --git");
  });

  it("defaults requiredAuthority to A0 without matching obligation", () => {
    const input: CompilerInput = {
      taskIR: buildTaskIR({
        taskId: "t1", domain: "software", mode: "read_only",
        mutationAllowed: false, normProfileId: "p",
        requiredEvidenceIds: ["ev_no_match"]
      }),
      evidence: [{ evidenceId: "ev_no_match", present: true, authority: "A0" }],
      obligations: []
    };
    expect(compileArtifactRequirements(input)[0].requiredAuthority).toBe("A0");
  });

  // ── v0.30.2 fixes ───────────────────────────────────────────────

  it("preserves observedAuthority from evidence input", () => {
    const input = makeInput({
      evidence: [
        { evidenceId: "ev1", present: true, authority: "A1" },
        { evidenceId: "ev2", present: true, authority: "A3" }
      ],
      taskIROverrides: { requiredEvidenceIds: ["ev1", "ev2"] }
    });
    const reqs = compileArtifactRequirements(input);
    expect(reqs.find((r) => r.artifactId === "ev1")?.observedAuthority).toBe("A1");
    expect(reqs.find((r) => r.artifactId === "ev2")?.observedAuthority).toBe("A3");
  });

  it("sanitizes forbidden content in validation reason via compactText", () => {
    const validation: CompilerValidationMeta[] = [
      { evidenceId: "ev1", valid: false, reason: "problem RAW_DATASET_SENTINEL in schema" }
    ];
    const reqs = compileArtifactRequirements(makeInput({ validationMeta: validation }));
    const ev1 = reqs.find((r) => r.artifactId === "ev1");
    expect(ev1?.status).toBe("invalid");
    expect(ev1?.reason).toContain("sanitized");
    expect(ev1?.reason).not.toContain("RAW_DATASET_SENTINEL");
  });

  it("truncates long validation reason via compactText", () => {
    const validation: CompilerValidationMeta[] = [
      { evidenceId: "ev1", valid: false, reason: "z".repeat(COMPACT_TEXT_MAX + 50) }
    ];
    const reqs = compileArtifactRequirements(makeInput({ validationMeta: validation }));
    expect(reqs[0].reason).toContain("[TRUNCATED]");
  });

  it("preserves short controlled validation reason", () => {
    const validation: CompilerValidationMeta[] = [
      { evidenceId: "ev1", valid: false, reason: "Schema mismatch in field count" }
    ];
    const reqs = compileArtifactRequirements(makeInput({ validationMeta: validation }));
    expect(reqs[0].status).toBe("invalid");
    expect(reqs[0].reason).toBe("Schema mismatch in field count");
  });

  it("does not mark missing evidence as invalid even with validation meta", () => {
    const validation: CompilerValidationMeta[] = [
      { evidenceId: "ev2", valid: false, reason: "bad" }
    ];
    const reqs = compileArtifactRequirements(makeInput({ validationMeta: validation }));
    const ev2 = reqs.find((r) => r.artifactId === "ev2");
    expect(ev2?.status).toBe("missing"); // present:false, not invalid
  });

  it("does not mark present evidence as invalid when validation meta says valid:true", () => {
    const validation: CompilerValidationMeta[] = [
      { evidenceId: "ev1", valid: true }
    ];
    const reqs = compileArtifactRequirements(makeInput({ validationMeta: validation }));
    expect(reqs.find((r) => r.artifactId === "ev1")?.status).toBe("present");
  });

  it("does not produce invalid from A3 or A4 authority (status stays present)", () => {
    const reqs = compileArtifactRequirements(makeInput());
    const ev3 = reqs.find((r) => r.artifactId === "ev3");
    expect(ev3?.status).toBe("present");
    expect(ev3?.observedAuthority).toBe("A3");
  });
});
