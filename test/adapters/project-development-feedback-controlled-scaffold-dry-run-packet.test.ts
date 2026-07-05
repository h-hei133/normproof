import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
  type ControlledScaffoldRuntimeRunResult
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
  type ControlledScaffoldDryRunPacketInput
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-dry-run-packet-contracts/index.js";
import {
  buildControlledScaffoldDryRunPacket
} from "../../src/adapters/project-development-feedback/controlled-scaffold-dry-run-packet/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
  type ControlledScaffoldResumeInput,
  type ControlledScaffoldResumeResult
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
      envelopeId: "controlled_scaffold_dry_run_envelope_v064",
      scaffoldInput: {
        scaffoldVersion: "0.60",
        readinessResult: {},
        invocationInput: {
          invocation: {
            invocationId: "host_adapter_invocation_v057",
            sessionId: "host_feedback_session_v064",
            runId: "host_feedback_run_v064",
            loopId: "host_feedback_loop_v064"
          }
        },
        replayInput: {},
        scaffoldMode: "controlled_metadata_only",
        observationBatch: {
          batchId: "controlled_scaffold_dry_run_observation_batch_v064",
          invocationId: "host_adapter_invocation_v057",
          sessionId: "host_feedback_session_v064",
          runId: "host_feedback_run_v064",
          loopId: "host_feedback_loop_v064",
          observations: [{ observationId: "controlled_scaffold_dry_run_observation_v064" }],
          rawContentAllowed: false,
          createdAt: "2026-07-05T04:01:00.000Z",
          noRuntimeProofBehavior: true
        },
        scaffoldMapping: {
          mappingId: "controlled_scaffold_dry_run_mapping_v064",
          batchId: "controlled_scaffold_dry_run_observation_batch_v064",
          target: "ReplayInput",
          observationIds: [],
          outputSummary: "controlled scaffold dry run compact mapping",
          rawContentAllowed: false,
          noRuntimeProofBehavior: true
        },
        createdAt: "2026-07-05T04:01:01.000Z",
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
      mappingId: "controlled_scaffold_dry_run_mapping_v064",
      noRuntimeProofBehavior: true
    },
    runtimeGateIds: ["runtime_run_version", "runtime_created_at", "runtime_no_runtime_proof_behavior"],
    openRuntimeIssueIds: [],
    blockingReasons: [],
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function resumeResult(
  runtimeRunResult: ControlledScaffoldRuntimeRunResult,
  overrides: Partial<ControlledScaffoldResumeResult> = {}
): ControlledScaffoldResumeResult {
  const input: ControlledScaffoldResumeInput = {
    resumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
    runtimeRunResult,
    createdAt: "2026-07-05T04:01:02.000Z",
    noRuntimeProofBehavior: true
  };
  return {
    ...buildControlledScaffoldHostResume(input),
    ...overrides
  };
}

function blockedRuntimeResult(): ControlledScaffoldRuntimeRunResult {
  return runtimeResult({
    status: "blocked",
    openRuntimeIssueIds: ["runtime_run_version"],
    blockingReasons: ["runtime_run_version"]
  });
}

function packetInput(overrides: Partial<ControlledScaffoldDryRunPacketInput> = {}): ControlledScaffoldDryRunPacketInput {
  const runtimeRunResult = runtimeResult();
  return {
    packetVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
    runtimeRunResult,
    resumeResult: resumeResult(runtimeRunResult),
    packetId: "controlled_scaffold_dry_run_packet_v064",
    createdAt: "2026-07-05T04:01:03.000Z",
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

describe("v0.64 - controlled scaffold host dry run packet", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(
      resolve("test/adapters/project-development-feedback-controlled-scaffold-dry-run-packet.test.ts"),
      "utf8"
    );
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports dry run packet version", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION).toBe("0.64");
  });

  it("returns dry_run_ready for ready runtime with no_resume_needed resume", () => {
    const input = packetInput();

    const result = buildControlledScaffoldDryRunPacket(input);

    expect(result).toMatchObject({
      packetVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
      status: "dry_run_ready",
      packetId: input.packetId,
      acceptedRuntimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
      acceptedResumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
      runtimeStatus: "runtime_scaffold_ready",
      resumeStatus: "no_resume_needed",
      openPacketIssueIds: [],
      blockingReasons: [],
      resumeInstructionIds: [],
      noRuntimeProofBehavior: true
    });
    expect(result.dryRunSummary).toBe("controlled scaffold dry run packet ready");
  });

  it("returns dry_run_ready for blocked runtime with resume_ready and carries resumeInstructionIds", () => {
    const runtimeRunResult = blockedRuntimeResult();
    const resume = resumeResult(runtimeRunResult);
    const input = packetInput({ runtimeRunResult, resumeResult: resume });

    const result = buildControlledScaffoldDryRunPacket(input);

    expect(result.status).toBe("dry_run_ready");
    expect(result.runtimeStatus).toBe("blocked");
    expect(result.resumeStatus).toBe("resume_ready");
    expect(result.resumeInstructionIds).toEqual(resume.resumeInstructionIds);
    expect(result.resumeInstructionIds).toEqual(["repair_runtime_envelope"]);
  });

  it("returns blocked for blocked runtime with resume_ready but no resume instructions", () => {
    const runtimeRunResult = blockedRuntimeResult();
    const resume = resumeResult(runtimeRunResult, {
      resumeInstructionIds: [],
      instructions: []
    } as Partial<ControlledScaffoldResumeResult>);

    const result = buildControlledScaffoldDryRunPacket(packetInput({ runtimeRunResult, resumeResult: resume }));

    expect(result.status).toBe("blocked");
    expect(result.resumeStatus).toBe("resume_ready");
    expect(result.resumeInstructionIds).toEqual([]);
    expect(result.openPacketIssueIds).toContain("resume_instruction_available");
    expect(result.blockingReasons).toContain("resume_instruction_available");
  });

  it("returns dry_run_ready for blocked runtime with blocked resume", () => {
    const runtimeRunResult = runtimeResult({ status: "blocked" });
    const resume = resumeResult(runtimeRunResult);

    const result = buildControlledScaffoldDryRunPacket(packetInput({ runtimeRunResult, resumeResult: resume }));

    expect(result.status).toBe("dry_run_ready");
    expect(result.runtimeStatus).toBe("blocked");
    expect(result.resumeStatus).toBe("blocked");
    expect(result.resumeInstructionIds).toEqual([]);
  });

  it.each([
    ["runtime_scaffold_ready", "resume_ready", blockedRuntimeResult()],
    ["runtime_scaffold_ready", "blocked", runtimeResult({ status: "blocked" })],
    ["blocked", "no_resume_needed", runtimeResult()]
  ] as const)("returns blocked for mismatched %s runtime and %s resume", (_runtimeLabel, _resumeLabel, resumeSource) => {
    const runtimeRunResult = _runtimeLabel === "blocked" ? blockedRuntimeResult() : runtimeResult();
    const resume = resumeResult(resumeSource);

    const result = buildControlledScaffoldDryRunPacket(packetInput({ runtimeRunResult, resumeResult: resume }));

    expect(result.status).toBe("blocked");
    expect(result.openPacketIssueIds).toContain("dry_run_status_pair_allowed");
    expect(result.blockingReasons).toContain("dry_run_status_pair_allowed");
  });

  it("returns blocked when top-level noRuntimeProofBehavior is false", () => {
    const result = buildControlledScaffoldDryRunPacket(packetInput({
      noRuntimeProofBehavior: false
    }));

    expect(result.status).toBe("blocked");
    expect(result.openPacketIssueIds).toContain("no_runtime_proof_behavior");
    expect(result.blockingReasons).toContain("no_runtime_proof_behavior");
  });

  it("returns blocked when runtime version is not accepted", () => {
    const runtimeRunResult = {
      ...runtimeResult(),
      runtimeRunVersion: "0.61"
    } as unknown as ControlledScaffoldRuntimeRunResult;

    const result = buildControlledScaffoldDryRunPacket(packetInput({
      runtimeRunResult,
      resumeResult: resumeResult(runtimeResult())
    }));

    expect(result.status).toBe("blocked");
    expect(result.openPacketIssueIds).toContain("runtime_run_result_accepted");
    expect(result.blockingReasons).toContain("runtime_run_result_accepted");
  });

  it("returns blocked when resume version is not accepted", () => {
    const result = buildControlledScaffoldDryRunPacket(packetInput({
      resumeResult: {
        ...resumeResult(runtimeResult()),
        resumeVersion: "0.62"
      } as unknown as ControlledScaffoldResumeResult
    }));

    expect(result.status).toBe("blocked");
    expect(result.openPacketIssueIds).toContain("resume_result_accepted");
    expect(result.blockingReasons).toContain("resume_result_accepted");
  });

  it("returns blocked when resumeInstructionIds differ from the resume result", () => {
    const runtimeRunResult = blockedRuntimeResult();
    const resume = resumeResult(runtimeRunResult);

    const result = buildControlledScaffoldDryRunPacket(packetInput({
      runtimeRunResult,
      resumeResult: {
        ...resume,
        resumeInstructionIds: []
      }
    }));

    expect(result.status).toBe("blocked");
    expect(result.openPacketIssueIds).toContain("resume_instruction_ids_match");
    expect(result.resumeInstructionIds).toEqual([]);
  });

  it("returns blocked when a resume instruction allows raw content", () => {
    const runtimeRunResult = blockedRuntimeResult();
    const resume = resumeResult(runtimeRunResult);
    const unsafeResume = {
      ...resume,
      instructions: resume.instructions.map((instruction) => ({
        ...instruction,
        rawContentAllowed: true
      }))
    } as unknown as ControlledScaffoldResumeResult;

    const result = buildControlledScaffoldDryRunPacket(packetInput({ runtimeRunResult, resumeResult: unsafeResume }));

    expect(result.status).toBe("blocked");
    expect(result.openPacketIssueIds).toContain("resume_instruction_raw_content_excluded");
    expect(result.blockingReasons).toContain("resume_instruction_raw_content_excluded");
  });

  it("returns blocked when nested noRuntimeProofBehavior is false", () => {
    const runtimeRunResult = {
      ...runtimeResult(),
      intakeResult: {
        ...runtimeResult().intakeResult,
        scaffoldInput: {
          ...runtimeResult().intakeResult.scaffoldInput,
          noRuntimeProofBehavior: false
        }
      }
    } as unknown as ControlledScaffoldRuntimeRunResult;

    const result = buildControlledScaffoldDryRunPacket(packetInput({
      runtimeRunResult,
      resumeResult: resumeResult(runtimeResult())
    }));

    expect(result.status).toBe("blocked");
    expect(result.openPacketIssueIds).toContain("no_runtime_proof_behavior");
    expect(result.blockingReasons).toContain("no_runtime_proof_behavior");
  });

  it("returns blocked when packetId is not compact", () => {
    const result = buildControlledScaffoldDryRunPacket(packetInput({
      packetId: "not compact"
    }));

    expect(result.status).toBe("blocked");
    expect(result.openPacketIssueIds).toContain("packet_id_compact");
  });

  it("rejects bad packet version", () => {
    const input = packetInput({
      packetVersion: "0.63" as ControlledScaffoldDryRunPacketInput["packetVersion"]
    });

    expect(() => buildControlledScaffoldDryRunPacket(input)).toThrow("packetVersion");
  });

  it("rejects invalid createdAt", () => {
    const input = packetInput({
      createdAt: "2026-07-05T04:01:03"
    });

    expect(() => buildControlledScaffoldDryRunPacket(input)).toThrow("createdAt");
  });

  it("does not include public proof artifact behavior or project file access in dry run packet source", async () => {
    const source = await readFile(resolve("src/adapters/project-development-feedback/controlled-scaffold-dry-run-packet/index.ts"), "utf8");
    expect(source).not.toMatch(/\b(readFile|writeFile|mkdir|readdir|stat|rm|rename)\b/);
    expect(source).not.toMatch(/\b(exec|spawn|fork|execFile)\b/);
    expect(source).not.toContain(["verdict", "json"].join("."));
    expect(source).not.toContain(["ledger", "json"].join("."));
    expect(source).not.toContain(["context-bundle", "json"].join("."));
  });

  it("does not enter tracked proof surfaces", async () => {
    const runtimeRunResult = blockedRuntimeResult();
    const resume = resumeResult(runtimeRunResult);
    const result = buildControlledScaffoldDryRunPacket(packetInput({
      runtimeRunResult,
      resumeResult: resume
    }));
    const inputRuntimeVersions = {
      intakeVersion: runtimeRunResult.acceptedIntakeVersion,
      scaffoldVersion: runtimeRunResult.acceptedScaffoldVersion
    };
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
      inputRuntimeVersions.intakeVersion,
      inputRuntimeVersions.scaffoldVersion,
      result.packetId,
      ...result.packetGateIds,
      ...result.openPacketIssueIds,
      ...result.blockingReasons,
      ...result.resumeInstructionIds,
      ...runtimeRunResult.runtimeGateIds,
      ...runtimeRunResult.openRuntimeIssueIds,
      ...runtimeRunResult.blockingReasons,
      ...runtimeRunResult.intakeResult.intakeGateIds,
      ...runtimeRunResult.intakeResult.openIntakeIssueIds,
      ...runtimeRunResult.intakeResult.blockingReasons,
      ...runtimeRunResult.scaffoldResult.scaffoldGateIds,
      ...runtimeRunResult.scaffoldResult.openScaffoldIssueIds,
      ...runtimeRunResult.scaffoldResult.blockingReasons,
      ...resume.sourceRuntimeGateIds,
      ...resume.sourceIntakeGateIds,
      ...resume.sourceScaffoldGateIds,
      runtimeRunResult.intakeResult.envelopeId,
      runtimeRunResult.intakeResult.scaffoldInput.observationBatch.batchId,
      ...runtimeRunResult.intakeResult.scaffoldInput.observationBatch.observations.map((observation) => observation.observationId),
      runtimeRunResult.intakeResult.scaffoldInput.scaffoldMapping.mappingId,
      runtimeRunResult.intakeResult.scaffoldInput.invocationInput.invocation.invocationId,
      runtimeRunResult.intakeResult.scaffoldInput.invocationInput.invocation.sessionId,
      runtimeRunResult.intakeResult.scaffoldInput.invocationInput.invocation.runId,
      runtimeRunResult.intakeResult.scaffoldInput.invocationInput.invocation.loopId
    ]);

    await expectFeedbackMetadataExcluded(forbiddenIds);
  });

  it("keeps direction docs on v0.64 without production runtime authorization", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.64：Controlled Scaffold Host Dry Run Packet");
    expect(direction).toContain("adapter-owned dry run packaging");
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

  it("does not mutate dry run packet input", () => {
    const runtimeRunResult = blockedRuntimeResult();
    const input = packetInput({
      runtimeRunResult,
      resumeResult: resumeResult(runtimeRunResult)
    });
    const before = clone(input);

    buildControlledScaffoldDryRunPacket(input);

    expect(input).toEqual(before);
  });
});
