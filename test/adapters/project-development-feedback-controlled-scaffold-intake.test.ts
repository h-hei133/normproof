import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION
} from "../../src/contracts/proof/project-development-feedback/active-integration-replay-harness/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
  runProjectDevelopmentControlledActiveIntegrationScaffold
} from "../../src/contracts/proof/project-development-feedback/controlled-active-integration-scaffold/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION
} from "../../src/contracts/proof/project-development-feedback/host-adapter-invocation-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION
} from "../../src/contracts/proof/project-development-feedback/runtime-safety-readiness-gate/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
  type ControlledScaffoldIntakeInput
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.js";
import {
  buildControlledScaffoldInputFromAdapterIntake
} from "../../src/adapters/project-development-feedback/controlled-scaffold-intake/index.js";
import {
  clone,
  controlledScaffoldIntakeInput as baseInput
} from "../fixtures/project-development-feedback/controlled-scaffold.js";
import { expectFeedbackMetadataExcluded } from "../contracts/proof-surface-fixture.js";

describe("v0.61 - controlled scaffold adapter intake", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(
      resolve("test/adapters/project-development-feedback-controlled-scaffold-intake.test.ts"),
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

  it("exports intake version", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION).toBe("0.61");
  });

  it("returns intake_ready and builds scaffold_ready input from a valid compact envelope", async () => {
    const input = await baseInput();
    const result = buildControlledScaffoldInputFromAdapterIntake(input);

    expect(result).toMatchObject({
      intakeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
      status: "intake_ready",
      envelopeId: input.hostEnvelope.envelopeId,
      openIntakeIssueIds: [],
      blockingReasons: [],
      noRuntimeProofBehavior: true
    });
    expect(result.scaffoldInput.scaffoldVersion).toBe(PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION);
    expect(result.intakeGateIds).toEqual([
      "host_envelope_compact",
      "readiness_ready",
      "invocation_ready",
      "replay_ready",
      "scaffold_mode_controlled_metadata_only",
      "observation_batch_compact",
      "scaffold_mapping_compact",
      "scaffold_ready",
      "no_runtime_proof_behavior"
    ]);

    const scaffoldResult = runProjectDevelopmentControlledActiveIntegrationScaffold(result.scaffoldInput);
    expect(scaffoldResult.status).toBe("scaffold_ready");
  });

  it("rejects bad intake version", async () => {
    const input = await baseInput();
    input.intakeVersion = "0.60" as ControlledScaffoldIntakeInput["intakeVersion"];

    expect(() => buildControlledScaffoldInputFromAdapterIntake(input)).toThrow("intakeVersion");
  });

  it("rejects invalid createdAt", async () => {
    const input = await baseInput();
    input.createdAt = "2026-07-05T01:01:02";

    expect(() => buildControlledScaffoldInputFromAdapterIntake(input)).toThrow("createdAt");
  });

  const blockingCases: Array<{
    name: string;
    mutate: (input: ControlledScaffoldIntakeInput) => void;
    issueId: string;
  }> = [
    {
      name: "envelope id is not compact",
      mutate: (input) => {
        input.hostEnvelope.envelopeId = "bad envelope id";
      },
      issueId: "host_envelope_compact"
    },
    {
      name: "readiness deferred",
      mutate: (input) => {
        input.hostEnvelope.readinessResult.status = "deferred";
        input.hostEnvelope.readinessResult.deferredReasons = ["approval_not_recorded_for_controlled_scaffold"];
      },
      issueId: "readiness_ready"
    },
    {
      name: "readiness blocked",
      mutate: (input) => {
        input.hostEnvelope.readinessResult.status = "blocked";
        input.hostEnvelope.readinessResult.blockingReasons = ["runtime_boundary_closed"];
      },
      issueId: "readiness_ready"
    },
    {
      name: "invocation input validates blocked",
      mutate: (input) => {
        input.hostEnvelope.invocationInput.capabilityDeclaration.canExecuteCommands = true;
      },
      issueId: "invocation_ready"
    },
    {
      name: "replay input validates blocked",
      mutate: (input) => {
        input.hostEnvelope.replayInput.replayEvents = input.hostEnvelope.replayInput.replayEvents.slice(0, -1);
      },
      issueId: "replay_ready"
    },
    {
      name: "scaffold mode wrong",
      mutate: (input) => {
        input.hostEnvelope.scaffoldMode = "runtime_ready" as ControlledScaffoldIntakeInput["hostEnvelope"]["scaffoldMode"];
      },
      issueId: "scaffold_mode_controlled_metadata_only"
    },
    {
      name: "observation batch invocationId mismatch",
      mutate: (input) => {
        input.hostEnvelope.observationBatch.invocationId = "other_invocation";
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation batch sessionId mismatch",
      mutate: (input) => {
        input.hostEnvelope.observationBatch.sessionId = "other_session";
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation batch runId mismatch",
      mutate: (input) => {
        input.hostEnvelope.observationBatch.runId = "other_run";
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation batch loopId mismatch",
      mutate: (input) => {
        input.hostEnvelope.observationBatch.loopId = "other_loop";
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation batch raw content allowed",
      mutate: (input) => {
        input.hostEnvelope.observationBatch.rawContentAllowed = true;
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "duplicate observation ids",
      mutate: (input) => {
        input.hostEnvelope.observationBatch.observations[1]!.observationId =
          input.hostEnvelope.observationBatch.observations[0]!.observationId;
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation raw content allowed",
      mutate: (input) => {
        input.hostEnvelope.observationBatch.observations[0]!.rawContentAllowed = true;
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation present and status mismatch",
      mutate: (input) => {
        input.hostEnvelope.observationBatch.observations[0]!.present = false;
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "mapping unknown observation id",
      mutate: (input) => {
        input.hostEnvelope.scaffoldMapping.observationIds = ["missing_observation"];
      },
      issueId: "scaffold_mapping_compact"
    },
    {
      name: "mapping batchId mismatch",
      mutate: (input) => {
        input.hostEnvelope.scaffoldMapping.batchId = "other_batch";
      },
      issueId: "scaffold_mapping_compact"
    },
    {
      name: "mapping raw content allowed",
      mutate: (input) => {
        input.hostEnvelope.scaffoldMapping.rawContentAllowed = true;
      },
      issueId: "scaffold_mapping_compact"
    },
    {
      name: "noRuntimeProofBehavior false",
      mutate: (input) => {
        input.noRuntimeProofBehavior = false;
      },
      issueId: "no_runtime_proof_behavior"
    }
  ];

  for (const testCase of blockingCases) {
    it(`returns blocked when ${testCase.name}`, async () => {
      const input = await baseInput();
      testCase.mutate(input);

      const result = buildControlledScaffoldInputFromAdapterIntake(input);

      expect(result.status).toBe("blocked");
      expect(result.openIntakeIssueIds).toContain(testCase.issueId);
      expect(result.blockingReasons).toContain(testCase.issueId);
    });
  }

  it("keeps direction docs on v0.60 and v0.61 without production runtime authorization", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.60：Minimal Controlled Active Integration Scaffold");
    expect(direction).toContain("## v0.61：Controlled Scaffold Adapter Intake");
    expect(direction).toContain("adapter-owned compact intake");
    expect(direction).toContain("本文档不授权 production runtime integration");
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const input = await baseInput();
    const result = buildControlledScaffoldInputFromAdapterIntake(input);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
      input.hostEnvelope.envelopeId,
      ...result.intakeGateIds,
      ...result.openIntakeIssueIds,
      ...result.blockingReasons,
      input.hostEnvelope.observationBatch.batchId,
      ...input.hostEnvelope.observationBatch.observations.map((observation) => observation.observationId),
      input.hostEnvelope.scaffoldMapping.mappingId,
      input.hostEnvelope.invocationInput.invocation.invocationId,
      input.hostEnvelope.invocationInput.invocation.sessionId,
      input.hostEnvelope.invocationInput.invocation.runId,
      input.hostEnvelope.invocationInput.invocation.loopId
    ]);
    await expectFeedbackMetadataExcluded(forbiddenIds);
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

  it("does not mutate intake input", async () => {
    const input = await baseInput();
    const before = clone(input);

    buildControlledScaffoldInputFromAdapterIntake(input);

    expect(input).toEqual(before);
  });
});
