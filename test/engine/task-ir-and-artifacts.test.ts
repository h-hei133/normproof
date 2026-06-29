import { describe, expect, it } from "vitest";
import { compactText, COMPACT_TEXT_MAX, COMPACT_SOURCE_DETAIL_MAX } from "../../src/contracts/compact-text.js";
import { buildTaskIR } from "../../src/contracts/task-ir-contracts.js";
import { compileArtifactRequirements } from "../../src/engine/artifact-requirement-compiler.js";
import { evaluateGate } from "../../src/engine/gate-engine.js";
import type { GateEvidenceInfo } from "../../src/contracts/gate-contracts.js";
import type { EvidenceAuthority } from "../../src/contracts/types.js";
import type { CompilerInput } from "../../src/engine/artifact-requirement-compiler.js";
import type { TaskIRInput } from "../../src/contracts/task-ir-contracts.js";

function e(id: string, present: boolean, authority: EvidenceAuthority): GateEvidenceInfo {
  return { id, present, authority };
}
function presentA0(id: string): GateEvidenceInfo { return e(id, true, "A0"); }

// ── Compact text guard ────────────────────────────────────────────

describe("v0.30 - GateResult compact text guard", () => {
  it("caps description longer than max", () => {
    const long = "x".repeat(COMPACT_TEXT_MAX + 100);
    const result = compactText(long, COMPACT_TEXT_MAX);
    expect(result.length).toBeLessThanOrEqual(COMPACT_TEXT_MAX + 15); // + "[TRUNCATED]" marker
    expect(result).toContain("[TRUNCATED]");
  });

  it("caps reason longer than max", () => {
    const long = "y".repeat(COMPACT_TEXT_MAX + 50);
    const result = compactText(long, COMPACT_TEXT_MAX);
    expect(result).toContain("[TRUNCATED]");
  });

  it("caps source detail longer than max", () => {
    const long = "z".repeat(COMPACT_SOURCE_DETAIL_MAX + 10);
    const result = compactText(long, COMPACT_SOURCE_DETAIL_MAX);
    expect(result).toContain("[TRUNCATED]");
  });

  it("sanitizes text containing forbidden sentinels", () => {
    const result = compactText("contains RAW_DATASET_SENTINEL in text", COMPACT_TEXT_MAX, "description");
    expect(result).toContain("sanitized");
    expect(result).not.toContain("RAW_DATASET_SENTINEL");
  });

  it("sanitizes text containing raw command output sentinel", () => {
    const result = compactText("some RAW_COMMAND_OUTPUT_SENTINEL here", COMPACT_TEXT_MAX);
    expect(result).toContain("sanitized");
  });

  it("sanitizes text containing host final answer sentinel", () => {
    const result = compactText("Host final answer body should not prove this review");
    expect(result).toContain("sanitized");
  });

  it("sanitizes text containing diff body sentinel", () => {
    const result = compactText("here diff --git data");
    expect(result).toContain("sanitized");
  });

  it("keeps short controlled text unchanged", () => {
    const text = "Short reason text";
    const result = compactText(text, COMPACT_TEXT_MAX);
    expect(result).toBe(text);
  });

  it("GateResult has description capped in actual gate evaluation", () => {
    const gate = {
      id: "g",
      type: "artifact_exists" as const,
      severity: "blocking" as const,
      description: "x".repeat(COMPACT_TEXT_MAX + 200),
      requiredEvidenceIds: ["ev"],
      source: { kind: "test" }
    };
    const result = evaluateGate(gate, [presentA0("ev")]);
    expect(result.description).toContain("[TRUNCATED]");
    expect(result.description.length).toBeLessThanOrEqual(COMPACT_TEXT_MAX + 15);
  });

  it("GateResult has reason capped in actual gate evaluation", () => {
    const gate = {
      id: "g",
      type: "artifact_exists" as const,
      severity: "blocking" as const,
      description: "ok",
      requiredEvidenceIds: [],
      source: { kind: "test" }
    };
    const result = evaluateGate(gate, []);
    // missing evidence → long failure reason is generated
    // The reason should be much shorter than COMPACT_TEXT_MAX for this case
    expect(result.reason.length).toBeLessThanOrEqual(COMPACT_TEXT_MAX + 15);
  });

  it("GateResult source detail is capped", () => {
    const gate = {
      id: "g",
      type: "artifact_exists" as const,
      severity: "blocking" as const,
      description: "ok",
      requiredEvidenceIds: ["ev"],
      source: { kind: "test", detail: "d".repeat(COMPACT_SOURCE_DETAIL_MAX + 50) }
    };
    const result = evaluateGate(gate, [presentA0("ev")]);
    expect(result.source.kind).toBe("test");
    expect(result.source.detail).toContain("[TRUNCATED]");
  });
});

// ── Task IR builder ───────────────────────────────────────────────

describe("v0.30 - Task IR builder", () => {
  it("builds Task IR from compact metadata", () => {
    const ir = buildTaskIR({
      taskId: "task-1",
      domain: "software",
      mode: "read_only",
      mutationAllowed: false,
      normProfileId: "software-completion-v0",
      requiredEvidenceIds: ["git_status", "git_diff", "changed_files"]
    });
    expect(ir.taskId).toBe("task-1");
    expect(ir.domain).toBe("software");
    expect(ir.mode).toBe("read_only");
    expect(ir.mutationAllowed).toBe(false);
    expect(ir.riskLevel).toBe("low");
    expect(ir.normProfileId).toBe("software-completion-v0");
  });

  it("includes required evidence ids", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "software",
      mode: "read_only",
      mutationAllowed: false,
      normProfileId: "p",
      requiredEvidenceIds: ["ev1", "ev2", "ev3"]
    });
    expect(ir.requiredEvidenceIds).toEqual(["ev1", "ev2", "ev3"]);
  });

  it("includes required artifact ids (defaults to evidence ids)", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "software",
      mode: "read_only",
      mutationAllowed: false,
      normProfileId: "p",
      requiredEvidenceIds: ["ev1", "ev2"]
    });
    expect(ir.requiredArtifactIds).toEqual(["ev1", "ev2"]);
  });

  it("includes explicit required artifact ids when provided", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "data-analysis-review",
      mode: "review",
      mutationAllowed: false,
      normProfileId: "p",
      requiredEvidenceIds: ["dataset_pointer", "data_dictionary"],
      requiredArtifactIds: ["dataset_pointer", "data_dictionary", "claim_map"]
    });
    expect(ir.requiredArtifactIds).toEqual(["dataset_pointer", "data_dictionary", "claim_map"]);
  });

  it("includes required gate ids when provided", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "software",
      mode: "controlled_mutation",
      mutationAllowed: true,
      normProfileId: "p",
      requiredEvidenceIds: ["ev1"],
      requiredGateIds: ["gate-artifact-exists", "gate-command-passed"]
    });
    expect(ir.requiredGateIds).toEqual(["gate-artifact-exists", "gate-command-passed"]);
  });

  it("preserves mutation allowance", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "software",
      mode: "controlled_mutation",
      mutationAllowed: true,
      normProfileId: "p",
      requiredEvidenceIds: []
    });
    expect(ir.mutationAllowed).toBe(true);
  });

  it("preserves norm profile id", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "paper-writing-review",
      mode: "review",
      mutationAllowed: false,
      normProfileId: "paper-writing-review-v0",
      requiredEvidenceIds: []
    });
    expect(ir.normProfileId).toBe("paper-writing-review-v0");
  });

  it("has compact source metadata", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "software",
      mode: "read_only",
      mutationAllowed: false,
      normProfileId: "p",
      requiredEvidenceIds: []
    });
    expect(ir.source.kind).toBeDefined();
  });

  it("does not contain raw evidence body", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "software",
      mode: "read_only",
      mutationAllowed: false,
      normProfileId: "p",
      requiredEvidenceIds: []
    });
    const json = JSON.stringify(ir);
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("RAW_PAPER_BODY_SENTINEL");
    expect(json).not.toContain("Host final answer");
  });

  it("does not embed RunInputs fields", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "software",
      mode: "read_only",
      mutationAllowed: false,
      normProfileId: "p",
      requiredEvidenceIds: []
    });
    expect((ir as Record<string, unknown>).runId).toBeUndefined();
    expect((ir as Record<string, unknown>).taskText).toBeUndefined();
    expect((ir as Record<string, unknown>).taskAllowsMutation).toBeUndefined();
  });

  it("derives medium risk when humanReviewRequired is true", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "software",
      mode: "read_only",
      mutationAllowed: false,
      normProfileId: "p",
      requiredEvidenceIds: [],
      humanReviewRequired: true
    });
    expect(ir.riskLevel).toBe("medium");
  });

  it("derives high risk for high-risk domains", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "biological-safety",
      mode: "review",
      mutationAllowed: false,
      normProfileId: "p",
      requiredEvidenceIds: []
    });
    expect(ir.riskLevel).toBe("high");
  });

  it("sets default nonGoals to empty array", () => {
    const ir = buildTaskIR({
      taskId: "t1",
      domain: "software",
      mode: "read_only",
      mutationAllowed: false,
      normProfileId: "p",
      requiredEvidenceIds: []
    });
    expect(ir.nonGoals).toEqual([]);
  });
});

// ── Artifact Requirement Compiler ─────────────────────────────────

describe("v0.30 - Artifact Requirement Compiler", () => {
  function makeInput(overrides: Partial<CompilerInput> & { taskIROverrides?: Partial<TaskIRInput> } = {}): CompilerInput {
    const taskIROverrides = overrides.taskIROverrides ?? {};
    return {
      taskIR: buildTaskIR({
        taskId: "t1",
        domain: "software",
        mode: "read_only",
        mutationAllowed: false,
        normProfileId: "p",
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
      ]
    };
  }

  it("marks present evidence as present", () => {
    const reqs = compileArtifactRequirements(makeInput());
    const ev1 = reqs.find((r) => r.artifactId === "ev1");
    expect(ev1?.status).toBe("present");
    expect(ev1?.reason).toContain("present");
  });

  it("marks missing evidence (present false) as missing", () => {
    const reqs = compileArtifactRequirements(makeInput());
    const ev2 = reqs.find((r) => r.artifactId === "ev2");
    expect(ev2?.status).toBe("missing");
    expect(ev2?.reason).toContain("missing");
  });

  it("marks A3/A4 authority evidence as invalid", () => {
    const reqs = compileArtifactRequirements(makeInput());
    const ev3 = reqs.find((r) => r.artifactId === "ev3");
    expect(ev3?.status).toBe("invalid");
    expect(ev3?.reason).toContain("insufficient authority");
  });

  it("preserves required authority from obligation metadata", () => {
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
        { obligationId: "obl_b", requiredEvidenceId: "ev1", requiredAuthority: "A0" },
        { obligationId: "obl_c", requiredEvidenceId: "ev3", requiredAuthority: "A0" }
      ]
    });
    const reqs = compileArtifactRequirements(input);
    const ev1 = reqs.find((r) => r.artifactId === "ev1");
    expect(ev1?.relatedObligationIds).toEqual(["obl_a", "obl_b"]);
  });

  it("output remains metadata-only (no raw evidence body)", () => {
    const reqs = compileArtifactRequirements(makeInput());
    const json = JSON.stringify(reqs);
    expect(json).not.toContain("RAW_DATASET_SENTINEL");
    expect(json).not.toContain("RAW_PAPER_BODY_SENTINEL");
    expect(json).not.toContain("Host final answer");
    expect(json).not.toContain("diff --git");
  });

  it("uses evidence ids as artifact ids (v0.30 default)", () => {
    const reqs = compileArtifactRequirements(makeInput());
    expect(reqs.map((r) => r.artifactId)).toEqual(["ev1", "ev2", "ev3"]);
  });

  it("artifact requirements do not contain terminal verdict fields", () => {
    const reqs = compileArtifactRequirements(makeInput());
    expect((reqs[0] as unknown as Record<string, unknown>).verdictStatus).toBeUndefined();
    expect((reqs[0] as unknown as Record<string, unknown>).proven).toBeUndefined();
  });

  it("includes related gate ids from Task IR", () => {
    const input = makeInput({
      taskIROverrides: { requiredEvidenceIds: ["ev1"], requiredGateIds: ["gate_a", "gate_b"] }
    });
    const reqs = compileArtifactRequirements(input);
    expect(reqs[0].relatedGateIds).toEqual(["gate_a", "gate_b"]);
  });

  it("defaults requiredAuthority to A0 when no obligation matches", () => {
    const input: CompilerInput = {
      taskIR: buildTaskIR({
        taskId: "t1",
        domain: "software",
        mode: "read_only",
        mutationAllowed: false,
        normProfileId: "p",
        requiredEvidenceIds: ["ev_no_match"]
      }),
      evidence: [{ evidenceId: "ev_no_match", present: true, authority: "A0" }],
      obligations: []
    };
    const reqs = compileArtifactRequirements(input);
    expect(reqs[0].requiredAuthority).toBe("A0");
  });
});
