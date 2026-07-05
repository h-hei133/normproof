import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
  type ControlledScaffoldRuntimeRunResult
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
  type ControlledScaffoldDryRunPacketInput,
  type ControlledScaffoldDryRunPacketResult
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-dry-run-packet-contracts/index.js";
import {
  buildControlledScaffoldDryRunPacket
} from "../../src/adapters/project-development-feedback/controlled-scaffold-dry-run-packet/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION,
  type ControlledScaffoldReviewSummaryInput
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-review-summary-contracts/index.js";
import {
  buildControlledScaffoldReviewSummary
} from "../../src/adapters/project-development-feedback/controlled-scaffold-review-summary/index.js";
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
      envelopeId: "controlled_scaffold_review_summary_envelope_v065",
      scaffoldInput: {
        scaffoldVersion: "0.60",
        readinessResult: {},
        invocationInput: {
          invocation: {
            invocationId: "host_adapter_invocation_v057",
            sessionId: "host_feedback_session_v065",
            runId: "host_feedback_run_v065",
            loopId: "host_feedback_loop_v065"
          }
        },
        replayInput: {},
        scaffoldMode: "controlled_metadata_only",
        observationBatch: {
          batchId: "controlled_scaffold_review_summary_batch_v065",
          invocationId: "host_adapter_invocation_v057",
          sessionId: "host_feedback_session_v065",
          runId: "host_feedback_run_v065",
          loopId: "host_feedback_loop_v065",
          observations: [{ observationId: "controlled_scaffold_review_summary_observation_v065" }],
          rawContentAllowed: false,
          createdAt: "2026-07-05T05:01:00.000Z",
          noRuntimeProofBehavior: true
        },
        scaffoldMapping: {
          mappingId: "controlled_scaffold_review_summary_mapping_v065",
          batchId: "controlled_scaffold_review_summary_batch_v065",
          target: "ReplayInput",
          observationIds: ["controlled_scaffold_review_summary_observation_v065"],
          outputSummary: "controlled scaffold review summary compact mapping",
          rawContentAllowed: false,
          noRuntimeProofBehavior: true
        },
        createdAt: "2026-07-05T05:01:01.000Z",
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
      observationIds: ["controlled_scaffold_review_summary_observation_v065"],
      mappingId: "controlled_scaffold_review_summary_mapping_v065",
      noRuntimeProofBehavior: true
    },
    runtimeGateIds: ["runtime_run_version", "runtime_created_at", "runtime_no_runtime_proof_behavior"],
    openRuntimeIssueIds: [],
    blockingReasons: [],
    noRuntimeProofBehavior: true,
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

function resumeResult(
  runtimeRunResult: ControlledScaffoldRuntimeRunResult,
  overrides: Partial<ControlledScaffoldResumeResult> = {}
): ControlledScaffoldResumeResult {
  const input: ControlledScaffoldResumeInput = {
    resumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
    runtimeRunResult,
    createdAt: "2026-07-05T05:01:02.000Z",
    noRuntimeProofBehavior: true
  };
  return {
    ...buildControlledScaffoldHostResume(input),
    ...overrides
  };
}

function dryRunPacketResult(
  runtimeRunResult: ControlledScaffoldRuntimeRunResult,
  resume: ControlledScaffoldResumeResult,
  overrides: Partial<ControlledScaffoldDryRunPacketResult> = {}
): ControlledScaffoldDryRunPacketResult {
  const input: ControlledScaffoldDryRunPacketInput = {
    packetVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
    runtimeRunResult,
    resumeResult: resume,
    packetId: "controlled_scaffold_review_summary_packet_v065",
    createdAt: "2026-07-05T05:01:03.000Z",
    noRuntimeProofBehavior: true
  };
  return {
    ...buildControlledScaffoldDryRunPacket(input),
    ...overrides
  };
}

function summaryInput(overrides: Partial<ControlledScaffoldReviewSummaryInput> = {}): ControlledScaffoldReviewSummaryInput {
  const runtimeRunResult = runtimeResult();
  const resume = resumeResult(runtimeRunResult);
  return {
    summaryVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION,
    runtimeRunResult,
    resumeResult: resume,
    dryRunPacketResult: dryRunPacketResult(runtimeRunResult, resume),
    summaryId: "controlled_scaffold_review_summary_v065",
    createdAt: "2026-07-05T05:01:04.000Z",
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

describe("v0.65 - controlled scaffold host review summary", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(
      resolve("test/adapters/project-development-feedback-controlled-scaffold-review-summary.test.ts"),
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

  it("exports review summary version", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION).toBe("0.65");
  });

  it("returns no_action_needed for ready runtime and no_resume_needed resume", () => {
    const input = summaryInput();

    const result = buildControlledScaffoldReviewSummary(input);

    expect(result).toMatchObject({
      summaryVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION,
      status: "review_summary_ready",
      summaryId: input.summaryId,
      acceptedRuntimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
      acceptedResumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
      acceptedDryRunPacketVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
      runtimeStatus: "runtime_scaffold_ready",
      resumeStatus: "no_resume_needed",
      dryRunPacketStatus: "dry_run_ready",
      hostAction: "no_action_needed",
      packetIssueIds: [],
      resumeInstructionIds: [],
      rawContentAllowed: false,
      noRuntimeProofBehavior: true
    });
    expect(result.openSummaryIssueIds).toEqual([]);
    expect(result.blockingReasons).toEqual([]);
    expect(result.compactSummary).toBe("controlled scaffold review no action needed");
  });

  it("returns show_resume_instructions for ready packet with blocked runtime and resume_ready", () => {
    const runtimeRunResult = blockedRuntimeResult();
    const resume = resumeResult(runtimeRunResult);
    const packet = dryRunPacketResult(runtimeRunResult, resume);

    const result = buildControlledScaffoldReviewSummary(summaryInput({
      runtimeRunResult,
      resumeResult: resume,
      dryRunPacketResult: packet
    }));

    expect(result.status).toBe("review_summary_ready");
    expect(result.hostAction).toBe("show_resume_instructions");
    expect(result.resumeInstructionIds).toEqual(resume.resumeInstructionIds);
    expect(result.compactSummary).toBe("controlled scaffold review resume instructions available");
  });

  it("returns show_resume_blockers for ready packet with blocked runtime and blocked resume", () => {
    const runtimeRunResult = runtimeResult({ status: "blocked" });
    const resume = resumeResult(runtimeRunResult);
    const packet = dryRunPacketResult(runtimeRunResult, resume);

    const result = buildControlledScaffoldReviewSummary(summaryInput({
      runtimeRunResult,
      resumeResult: resume,
      dryRunPacketResult: packet
    }));

    expect(result.status).toBe("review_summary_ready");
    expect(result.hostAction).toBe("show_resume_blockers");
    expect(result.resumeInstructionIds).toEqual([]);
  });

  it("returns inspect_packet_blockers for blocked packet with packet issues", () => {
    const runtimeRunResult = runtimeResult();
    const resume = resumeResult(runtimeRunResult);
    const packet = dryRunPacketResult(runtimeRunResult, resume, {
      status: "blocked",
      openPacketIssueIds: ["packet_id_compact"],
      blockingReasons: []
    });

    const result = buildControlledScaffoldReviewSummary(summaryInput({
      runtimeRunResult,
      resumeResult: resume,
      dryRunPacketResult: packet
    }));

    expect(result.status).toBe("review_summary_ready");
    expect(result.hostAction).toBe("inspect_packet_blockers");
    expect(result.packetIssueIds).toEqual(["packet_id_compact"]);
    expect(result.compactSummary).toBe("controlled scaffold review packet blockers available");
  });

  it("rejects bad summary version", () => {
    const input = summaryInput({
      summaryVersion: "0.64" as ControlledScaffoldReviewSummaryInput["summaryVersion"]
    });

    expect(() => buildControlledScaffoldReviewSummary(input)).toThrow("summaryVersion");
  });

  it("rejects invalid createdAt", () => {
    const input = summaryInput({
      createdAt: "2026-07-05T05:01:04"
    });

    expect(() => buildControlledScaffoldReviewSummary(input)).toThrow("createdAt");
  });

  it.each([
    ["summary_id_compact", { summaryId: "not compact" }],
    ["no_runtime_proof_behavior", { noRuntimeProofBehavior: false }]
  ] as const)("returns blocked for %s", (gateId, overrides) => {
    const result = buildControlledScaffoldReviewSummary(summaryInput(overrides));

    expect(result.status).toBe("blocked");
    expect(result.openSummaryIssueIds).toContain(gateId);
    expect(result.blockingReasons).toContain(gateId);
  });

  it("returns blocked for runtime version mismatch", () => {
    const runtimeRunResult = {
      ...runtimeResult(),
      runtimeRunVersion: "0.61"
    } as unknown as ControlledScaffoldRuntimeRunResult;
    const resume = resumeResult(runtimeResult());
    const packet = dryRunPacketResult(runtimeResult(), resume);

    const result = buildControlledScaffoldReviewSummary(summaryInput({ runtimeRunResult, resumeResult: resume, dryRunPacketResult: packet }));

    expect(result.status).toBe("blocked");
    expect(result.openSummaryIssueIds).toContain("runtime_run_result_accepted");
  });

  it("returns blocked for resume version mismatch", () => {
    const resume = {
      ...resumeResult(runtimeResult()),
      resumeVersion: "0.62"
    } as unknown as ControlledScaffoldResumeResult;
    const result = buildControlledScaffoldReviewSummary(summaryInput({ resumeResult: resume }));

    expect(result.status).toBe("blocked");
    expect(result.openSummaryIssueIds).toContain("resume_result_accepted");
  });

  it("returns blocked for dry run packet version mismatch", () => {
    const packet = {
      ...summaryInput().dryRunPacketResult,
      packetVersion: "0.63"
    } as unknown as ControlledScaffoldDryRunPacketResult;
    const result = buildControlledScaffoldReviewSummary(summaryInput({ dryRunPacketResult: packet }));

    expect(result.status).toBe("blocked");
    expect(result.openSummaryIssueIds).toContain("dry_run_packet_result_accepted");
  });

  it("returns blocked for runtimeStatus mismatch", () => {
    const packet = {
      ...summaryInput().dryRunPacketResult,
      runtimeStatus: "blocked"
    } as ControlledScaffoldDryRunPacketResult;
    const result = buildControlledScaffoldReviewSummary(summaryInput({ dryRunPacketResult: packet }));

    expect(result.status).toBe("blocked");
    expect(result.openSummaryIssueIds).toContain("runtime_status_match");
  });

  it("returns blocked for resumeStatus mismatch", () => {
    const packet = {
      ...summaryInput().dryRunPacketResult,
      resumeStatus: "resume_ready"
    } as ControlledScaffoldDryRunPacketResult;
    const result = buildControlledScaffoldReviewSummary(summaryInput({ dryRunPacketResult: packet }));

    expect(result.status).toBe("blocked");
    expect(result.openSummaryIssueIds).toContain("resume_status_match");
  });

  it("returns blocked for resumeInstructionIds mismatch", () => {
    const runtimeRunResult = blockedRuntimeResult();
    const resume = resumeResult(runtimeRunResult);
    const packet = {
      ...dryRunPacketResult(runtimeRunResult, resume),
      resumeInstructionIds: []
    };

    const result = buildControlledScaffoldReviewSummary(summaryInput({
      runtimeRunResult,
      resumeResult: resume,
      dryRunPacketResult: packet
    }));

    expect(result.status).toBe("blocked");
    expect(result.openSummaryIssueIds).toContain("resume_instruction_ids_match");
  });

  it("returns blocked for blocked packet without packet issues", () => {
    const packet: ControlledScaffoldDryRunPacketResult = {
      ...summaryInput().dryRunPacketResult,
      status: "blocked",
      openPacketIssueIds: [],
      blockingReasons: []
    };

    const result = buildControlledScaffoldReviewSummary(summaryInput({ dryRunPacketResult: packet }));

    expect(result.status).toBe("blocked");
    expect(result.openSummaryIssueIds).toContain("packet_blocker_available");
  });

  it("returns blocked for resume_ready without resume instructions", () => {
    const runtimeRunResult = blockedRuntimeResult();
    const resume = resumeResult(runtimeRunResult, {
      resumeInstructionIds: [],
      instructions: []
    } as Partial<ControlledScaffoldResumeResult>);
    const packet = dryRunPacketResult(runtimeRunResult, resume, {
      status: "dry_run_ready",
      openPacketIssueIds: [],
      blockingReasons: []
    });

    const result = buildControlledScaffoldReviewSummary(summaryInput({
      runtimeRunResult,
      resumeResult: resume,
      dryRunPacketResult: packet
    }));

    expect(result.status).toBe("blocked");
    expect(result.openSummaryIssueIds).toContain("resume_instruction_available");
  });

  it("returns blocked for resume instruction with raw content allowed", () => {
    const runtimeRunResult = blockedRuntimeResult();
    const resume = resumeResult(runtimeRunResult);
    const unsafeResume = {
      ...resume,
      instructions: resume.instructions.map((instruction) => ({
        ...instruction,
        rawContentAllowed: true
      }))
    } as unknown as ControlledScaffoldResumeResult;
    const packet = dryRunPacketResult(runtimeRunResult, resume);

    const result = buildControlledScaffoldReviewSummary(summaryInput({
      runtimeRunResult,
      resumeResult: unsafeResume,
      dryRunPacketResult: packet
    }));

    expect(result.status).toBe("blocked");
    expect(result.openSummaryIssueIds).toContain("resume_instruction_raw_content_excluded");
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

    const result = buildControlledScaffoldReviewSummary(summaryInput({ runtimeRunResult }));

    expect(result.status).toBe("blocked");
    expect(result.openSummaryIssueIds).toContain("no_runtime_proof_behavior");
  });

  it("does not include public proof artifact behavior or project file access in review summary source", async () => {
    const source = await readFile(resolve("src/adapters/project-development-feedback/controlled-scaffold-review-summary/index.ts"), "utf8");
    expect(source).not.toMatch(/\b(readFile|writeFile|mkdir|readdir|stat|rm|rename)\b/);
    expect(source).not.toMatch(/\b(exec|spawn|fork|execFile)\b/);
    expect(source).not.toContain(["verdict", "json"].join("."));
    expect(source).not.toContain(["ledger", "json"].join("."));
    expect(source).not.toContain(["context-bundle", "json"].join("."));
  });

  it("does not enter tracked proof surfaces", async () => {
    const runtimeRunResult = blockedRuntimeResult();
    const resume = resumeResult(runtimeRunResult);
    const packet = dryRunPacketResult(runtimeRunResult, resume);
    const result = buildControlledScaffoldReviewSummary(summaryInput({
      runtimeRunResult,
      resumeResult: resume,
      dryRunPacketResult: packet
    }));
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_REVIEW_SUMMARY_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_DRY_RUN_PACKET_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
      runtimeRunResult.acceptedIntakeVersion,
      runtimeRunResult.acceptedScaffoldVersion,
      result.summaryId,
      packet.packetId,
      ...result.summaryGateIds,
      ...result.openSummaryIssueIds,
      ...result.blockingReasons,
      ...result.packetIssueIds,
      ...result.resumeInstructionIds,
      ...packet.packetGateIds,
      ...packet.openPacketIssueIds,
      ...packet.blockingReasons,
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

  it("keeps direction docs on v0.65 without production runtime authorization", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.65：Controlled Scaffold Host Review Summary");
    expect(direction).toContain("adapter-owned review summary packaging");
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

  it("does not mutate review summary input", () => {
    const runtimeRunResult = blockedRuntimeResult();
    const resume = resumeResult(runtimeRunResult);
    const input = summaryInput({
      runtimeRunResult,
      resumeResult: resume,
      dryRunPacketResult: dryRunPacketResult(runtimeRunResult, resume)
    });
    const before = clone(input);

    buildControlledScaffoldReviewSummary(input);

    expect(input).toEqual(before);
  });
});
