import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
  type ControlledScaffoldRuntimeRunResult
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
  type ControlledScaffoldResumeInput
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-resume-contracts/index.js";
import {
  buildControlledScaffoldHostResume
} from "../../src/policy/project-development-feedback/controlled-scaffold-resume.js";
import { expectFeedbackMetadataExcluded } from "../contracts/proof-surface-fixture.js";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function runtimeResult(overrides: Partial<ControlledScaffoldRuntimeRunResult> = {}): ControlledScaffoldRuntimeRunResult {
  return {
    runtimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    status: "runtime_scaffold_ready",
    acceptedIntakeVersion: "0.61",
    acceptedScaffoldVersion: "0.60",
    intakeResult: {
      intakeVersion: "0.61",
      status: "intake_ready",
      envelopeId: "controlled_scaffold_resume_envelope_v063",
      scaffoldInput: {
        scaffoldVersion: "0.60",
        readinessResult: {} as ControlledScaffoldRuntimeRunResult["intakeResult"]["scaffoldInput"]["readinessResult"],
        invocationInput: {
          invocation: {
            invocationId: "host_adapter_invocation_v057",
            sessionId: "host_feedback_session_v063",
            runId: "host_feedback_run_v063",
            loopId: "host_feedback_loop_v063"
          }
        } as ControlledScaffoldRuntimeRunResult["intakeResult"]["scaffoldInput"]["invocationInput"],
        replayInput: {} as ControlledScaffoldRuntimeRunResult["intakeResult"]["scaffoldInput"]["replayInput"],
        scaffoldMode: "controlled_metadata_only",
        observationBatch: {
          batchId: "controlled_scaffold_resume_observation_batch_v063",
          invocationId: "host_adapter_invocation_v057",
          sessionId: "host_feedback_session_v063",
          runId: "host_feedback_run_v063",
          loopId: "host_feedback_loop_v063",
          observations: [],
          rawContentAllowed: false,
          createdAt: "2026-07-05T03:01:00.000Z",
          noRuntimeProofBehavior: true
        },
        scaffoldMapping: {
          mappingId: "controlled_scaffold_resume_mapping_v063",
          batchId: "controlled_scaffold_resume_observation_batch_v063",
          target: "ReplayInput",
          observationIds: [],
          outputSummary: "controlled scaffold resume compact mapping",
          rawContentAllowed: false,
          noRuntimeProofBehavior: true
        },
        createdAt: "2026-07-05T03:01:01.000Z",
        noRuntimeProofBehavior: true
      },
      intakeGateIds: ["intake_ready"],
      openIntakeIssueIds: [],
      blockingReasons: [],
      noRuntimeProofBehavior: true
    },
    scaffoldResult: {
      scaffoldVersion: "0.60",
      status: "scaffold_ready",
      acceptedReadinessVersion: "0.59",
      acceptedInvocationVersion: "0.57",
      acceptedReplayVersion: "0.58",
      scaffoldGateIds: ["scaffold_ready"],
      openScaffoldIssueIds: [],
      blockingReasons: [],
      observationIds: [],
      mappingId: "controlled_scaffold_resume_mapping_v063",
      noRuntimeProofBehavior: true
    },
    runtimeGateIds: ["runtime_run_version", "runtime_created_at", "runtime_no_runtime_proof_behavior"],
    openRuntimeIssueIds: [],
    blockingReasons: [],
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function resumeInput(overrides: Partial<ControlledScaffoldResumeInput> = {}): ControlledScaffoldResumeInput {
  return {
    resumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
    runtimeRunResult: runtimeResult(),
    createdAt: "2026-07-05T03:01:02.000Z",
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

describe("v0.63 - controlled scaffold host resume projection", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/policy/project-development-feedback-controlled-scaffold-resume.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports resume version", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION).toBe("0.63");
  });

  it("returns no_resume_needed with no instructions for runtime_scaffold_ready", () => {
    const input = resumeInput();

    const result = buildControlledScaffoldHostResume(input);

    expect(result).toMatchObject({
      resumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
      status: "no_resume_needed",
      acceptedRuntimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
      resumeInstructionIds: [],
      instructions: [],
      sourceRuntimeGateIds: [],
      sourceIntakeGateIds: [],
      sourceScaffoldGateIds: [],
      openResumeIssueIds: [],
      blockingReasons: [],
      noRuntimeProofBehavior: true
    });
  });

  it("returns blocked instead of resume_ready for blocked runtime result with no source gates", () => {
    const input = resumeInput({
      runtimeRunResult: runtimeResult({
        status: "blocked"
      })
    });

    const result = buildControlledScaffoldHostResume(input);

    expect(result.status).toBe("blocked");
    expect(result.openResumeIssueIds).toContain("resume_instruction_available");
    expect(result.blockingReasons).toContain("resume_instruction_available");
    expect(result.resumeInstructionIds).toEqual([]);
    expect(result.instructions).toEqual([]);
    expect(result.sourceRuntimeGateIds).toEqual([]);
    expect(result.sourceIntakeGateIds).toEqual([]);
    expect(result.sourceScaffoldGateIds).toEqual([]);
  });

  it("maps blocked source gate ids to compact unique host-facing instructions", () => {
    const input = resumeInput({
      runtimeRunResult: runtimeResult({
        status: "blocked",
        openRuntimeIssueIds: [
          "runtime_run_version",
          "runtime_created_at",
          "runtime_no_runtime_proof_behavior",
          "intake_ready",
          "host_envelope_compact",
          "readiness_ready",
          "invocation_ready",
          "replay_ready",
          "observation_batch_compact",
          "scaffold_mapping_compact",
          "scaffold_ready",
          "intake_scaffold_input_present",
          "scaffold_mode_controlled_metadata_only",
          "no_runtime_proof_behavior",
          "unknown_gate"
        ],
        blockingReasons: ["runtime_run_version", "unknown_gate"],
        intakeResult: {
          ...runtimeResult().intakeResult,
          status: "blocked",
          openIntakeIssueIds: ["host_envelope_compact"],
          blockingReasons: ["host_envelope_compact"]
        },
        scaffoldResult: {
          ...runtimeResult().scaffoldResult,
          status: "blocked",
          openScaffoldIssueIds: ["scaffold_mode_controlled_metadata_only"],
          blockingReasons: ["scaffold_mode_controlled_metadata_only"]
        }
      })
    });

    const result = buildControlledScaffoldHostResume(input);

    expect(result.status).toBe("resume_ready");
    expect(result.instructions.map((instruction) => instruction.actionKind)).toEqual([
      "repair_runtime_envelope",
      "repair_no_runtime_proof_behavior",
      "repair_host_envelope",
      "repair_readiness_result",
      "repair_invocation_input",
      "repair_replay_input",
      "repair_observation_batch",
      "repair_scaffold_mapping",
      "repair_scaffold_input"
    ]);
    expect(result.instructions.map((instruction) => instruction.instructionId)).toEqual([
      "repair_runtime_envelope",
      "repair_no_runtime_proof_behavior",
      "repair_host_envelope",
      "repair_readiness_result",
      "repair_invocation_input",
      "repair_replay_input",
      "repair_observation_batch",
      "repair_scaffold_mapping",
      "repair_scaffold_input"
    ]);
    for (const instruction of result.instructions) {
      expect(instruction.instructionId).toMatch(/^[a-z][a-z0-9_]*$/);
      expect(instruction.sourceGateIds.length).toBeGreaterThan(0);
      expect(instruction.retryAllowed).toBe(true);
      expect(instruction.rawContentAllowed).toBe(false);
      expect(instruction.noRuntimeProofBehavior).toBe(true);
    }
    expect(result.resumeInstructionIds).toEqual(result.instructions.map((instruction) => instruction.instructionId));
    expect(result.sourceRuntimeGateIds).toEqual([
      "runtime_run_version",
      "runtime_created_at",
      "runtime_no_runtime_proof_behavior",
      "intake_ready",
      "host_envelope_compact",
      "readiness_ready",
      "invocation_ready",
      "replay_ready",
      "observation_batch_compact",
      "scaffold_mapping_compact",
      "scaffold_ready",
      "intake_scaffold_input_present",
      "scaffold_mode_controlled_metadata_only",
      "no_runtime_proof_behavior",
      "unknown_gate"
    ]);
    expect(result.sourceIntakeGateIds).toEqual(["host_envelope_compact"]);
    expect(result.sourceScaffoldGateIds).toEqual(["scaffold_mode_controlled_metadata_only"]);
    expect(new Set(result.instructions.map((instruction) => instruction.instructionId)).size).toBe(result.instructions.length);
    expect(result.instructions.find((instruction) => instruction.actionKind === "repair_runtime_envelope")?.sourceGateIds).toEqual([
      "runtime_run_version",
      "runtime_created_at"
    ]);
    expect(result.instructions.find((instruction) => instruction.actionKind === "repair_scaffold_input")?.sourceGateIds).toEqual([
      "scaffold_ready",
      "intake_scaffold_input_present",
      "scaffold_mode_controlled_metadata_only",
      "unknown_gate"
    ]);
  });

  it("rejects bad resume version", () => {
    const input = resumeInput({
      resumeVersion: "0.62" as ControlledScaffoldResumeInput["resumeVersion"]
    });

    expect(() => buildControlledScaffoldHostResume(input)).toThrow("resumeVersion");
  });

  it("rejects invalid createdAt", () => {
    const input = resumeInput({
      createdAt: "2026-07-05T03:01:02"
    });

    expect(() => buildControlledScaffoldHostResume(input)).toThrow("createdAt");
  });

  it("returns blocked when top-level noRuntimeProofBehavior is false", () => {
    const input = resumeInput({
      noRuntimeProofBehavior: false
    });

    const result = buildControlledScaffoldHostResume(input);

    expect(result.status).toBe("blocked");
    expect(result.instructions).toEqual([]);
    expect(result.openResumeIssueIds).toContain("resume_no_runtime_proof_behavior");
    expect(result.blockingReasons).toContain("resume_no_runtime_proof_behavior");
  });

  it("does not include public proof artifact behavior or project file access in policy source", async () => {
    const source = await readFile(resolve("src/policy/project-development-feedback/controlled-scaffold-resume.ts"), "utf8");
    expect(source).not.toMatch(/\b(readFile|writeFile|mkdir|readdir|stat|rm|rename)\b/);
    expect(source).not.toMatch(/\b(exec|spawn|fork|execFile)\b/);
    expect(source).not.toContain("verdict.json");
    expect(source).not.toContain("ledger.json");
    expect(source).not.toContain("context-bundle.json");
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const input = resumeInput({
      runtimeRunResult: runtimeResult({
        status: "blocked",
        openRuntimeIssueIds: ["runtime_run_version", "host_envelope_compact"],
        blockingReasons: ["runtime_run_version", "host_envelope_compact"]
      })
    });
    const result = buildControlledScaffoldHostResume(input);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
      ...result.resumeGateIds,
      ...result.openResumeIssueIds,
      ...result.blockingReasons,
      ...result.resumeInstructionIds,
      ...result.sourceRuntimeGateIds,
      ...result.sourceIntakeGateIds,
      ...result.sourceScaffoldGateIds,
      ...result.instructions.map((instruction) => instruction.instructionId),
      ...result.instructions.map((instruction) => instruction.actionKind),
      ...result.instructions.flatMap((instruction) => instruction.sourceGateIds),
      input.runtimeRunResult.runtimeRunVersion,
      input.runtimeRunResult.acceptedIntakeVersion,
      input.runtimeRunResult.acceptedScaffoldVersion,
      input.runtimeRunResult.intakeResult.envelopeId,
      input.runtimeRunResult.intakeResult.scaffoldInput.observationBatch.batchId,
      ...input.runtimeRunResult.intakeResult.scaffoldInput.observationBatch.observations.map((observation) => observation.observationId),
      input.runtimeRunResult.intakeResult.scaffoldInput.scaffoldMapping.mappingId,
      input.runtimeRunResult.intakeResult.scaffoldInput.invocationInput.invocation.invocationId,
      input.runtimeRunResult.intakeResult.scaffoldInput.invocationInput.invocation.sessionId,
      input.runtimeRunResult.intakeResult.scaffoldInput.invocationInput.invocation.runId,
      input.runtimeRunResult.intakeResult.scaffoldInput.invocationInput.invocation.loopId
    ]);

    await expectFeedbackMetadataExcluded(forbiddenIds);
  });

  it("keeps direction docs on v0.62 and v0.63 without production runtime authorization", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.62：Controlled Scaffold Runtime Run");
    expect(direction).toContain("## v0.63：Controlled Scaffold Host Resume Projection");
    expect(direction).toContain("policy-owned host resume projection");
    expect(direction).toContain("本文档不授权 production runtime integration");
  });

  it("keeps stored benchmark totals stable", async () => {
    const softwareSummary = JSON.parse(await readFile(resolve("test/benchmark/summary.json"), "utf8"));
    const crossDomainSummary = JSON.parse(await readFile(resolve("test/benchmark/cross-domain/summary.json"), "utf8"));

    expect(softwareSummary).toMatchObject({
      totalCaseCount: 6,
      provenCount: 2,
      notProvenCount: 3,
      failedCount: 1
    });
    expect(crossDomainSummary).toMatchObject({
      totalCaseCount: 23,
      provenCount: 4,
      notProvenCount: 18,
      failedCount: 1
    });
  });

  it("does not mutate resume input", () => {
    const input = resumeInput({
      runtimeRunResult: runtimeResult({
        status: "blocked",
        openRuntimeIssueIds: ["runtime_run_version"],
        blockingReasons: ["runtime_run_version"]
      })
    });
    const before = clone(input);

    buildControlledScaffoldHostResume(input);

    expect(input).toEqual(before);
  });
});
