import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION
} from "../../src/contracts/proof/project-development-feedback/active-integration-decision-gate.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
  type ProjectDevelopmentActiveIntegrationDesignProposalResult
} from "../../src/contracts/proof/project-development-feedback/active-integration-design-proposal/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
  type ActiveIntegrationReplayEvent,
  type ActiveIntegrationReplayEventKind,
  type ProjectDevelopmentActiveIntegrationReplayInput
} from "../../src/contracts/proof/project-development-feedback/active-integration-replay-harness/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
  runProjectDevelopmentControlledActiveIntegrationScaffold,
  type ControlledScaffoldObservation,
  type ProjectDevelopmentControlledActiveIntegrationScaffoldInput
} from "../../src/contracts/proof/project-development-feedback/controlled-active-integration-scaffold/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
  type ProjectDevelopmentDogfoodScenarioInput
} from "../../src/contracts/proof/project-development-feedback/self-development-dogfood-scenario.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
  type ProjectDevelopmentHostAdapterInvocationInput
} from "../../src/contracts/proof/project-development-feedback/host-adapter-invocation-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
  type ProjectDevelopmentRuntimeSafetyReadinessResult
} from "../../src/contracts/proof/project-development-feedback/runtime-safety-readiness-gate/index.js";
import {
  type HostFeedbackSession,
  type HostFeedbackStepSubmission
} from "../../src/contracts/proof/project-development-feedback/adapter-boundary-contracts.js";
import {
  type EvidenceHandoffBundle
} from "../../src/contracts/proof/project-development-feedback/evidence-handoff-contracts.js";
import { type ProjectDevelopmentFeedbackProfile } from "../../src/contracts/proof/project-development-feedback-profile-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
  type ControlledScaffoldIntakeInput
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.js";
import {
  buildControlledScaffoldInputFromAdapterIntake
} from "../../src/adapters/project-development-feedback/controlled-scaffold-intake/index.js";
import { expectFeedbackMetadataExcluded } from "../contracts/proof-surface-fixture.js";

const dogfoodFixtureDir = "test/fixtures/project-development-feedback/self-development-dogfood";
const expectedEventKinds: ActiveIntegrationReplayEventKind[] = [
  "design_proposal_ready",
  "adapter_invocation_ready",
  "observation_batch_ready",
  "submission_mapping_ready",
  "dogfood_initial_repair",
  "dogfood_after_typecheck_repair",
  "dogfood_final_continue",
  "decision_ready"
];

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(resolve(path), "utf8")) as T;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function designReadyProposal(): ProjectDevelopmentActiveIntegrationDesignProposalResult {
  return {
    proposalVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
    status: "design_ready",
    proposalId: "project-development-active-integration-design-proposal-v056",
    acceptedDecisionVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
    designGateIds: [
      "ready_decision_accepted",
      "scope_design_only",
      "adapter_io_compact",
      "runtime_actions_forbidden",
      "proof_surface_policy_declared",
      "human_approval_policy_declared",
      "implementation_stages_ordered"
    ],
    openDesignIssueIds: [],
    requiredBeforeImplementation: [
      "complete_design_stage",
      "complete_replay_stage",
      "complete_readiness_stage",
      "record_explicit_human_approval_before_controlled_scaffold"
    ],
    noRuntimeProofBehavior: true
  };
}

async function dogfoodInput(): Promise<ProjectDevelopmentDogfoodScenarioInput> {
  return {
    scenarioVersion: PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
    profile: await readJson<ProjectDevelopmentFeedbackProfile>("norm-packs/project-development-v0/feedback-profile.json"),
    session: await readJson<HostFeedbackSession>("test/fixtures/project-development-feedback/adapter-boundary/valid-session.json"),
    initialSubmission: await readJson<HostFeedbackStepSubmission>(`${dogfoodFixtureDir}/initial-submission.json`),
    typecheckHandoffBundle: await readJson<EvidenceHandoffBundle>(`${dogfoodFixtureDir}/typecheck-handoff-bundle.json`),
    finalHandoffBundle: await readJson<EvidenceHandoffBundle>(`${dogfoodFixtureDir}/final-handoff-bundle.json`),
    packetIdPrefix: "project-development-dogfood-packet-",
    resultIdPrefix: "project-development-dogfood-result-",
    firstIteration: 1,
    maxRetryHint: 2
  };
}

function hostAdapterInvocationInput(
  designProposalResult: ProjectDevelopmentActiveIntegrationDesignProposalResult,
  dogfoodScenarioInput: ProjectDevelopmentDogfoodScenarioInput
): ProjectDevelopmentHostAdapterInvocationInput {
  return {
    invocationVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
    designProposalResult,
    capabilityDeclaration: {
      capabilityVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
      adapterId: "compact_host_adapter",
      supportedObservationKinds: [
        "command_metadata",
        "file_metadata",
        "diff_metadata",
        "handoff_metadata",
        "decision_metadata"
      ],
      canExecuteCommands: false,
      canScanFiles: false,
      canReadFiles: false,
      canWriteFiles: false,
      canValidateRealDiff: false,
      canWriteLedgerProof: false,
      canCallNetworkService: false,
      rawContentAllowed: false,
      noRuntimeProofBehavior: true
    },
    invocation: {
      invocationId: "host_adapter_invocation_v057",
      sessionId: dogfoodScenarioInput.session.sessionId,
      runId: dogfoodScenarioInput.session.runId,
      loopId: dogfoodScenarioInput.session.loopId,
      requestedObservationKinds: ["command_metadata", "file_metadata", "handoff_metadata"],
      purpose: "submit compact host adapter observations for feedback contracts",
      consentRequired: true,
      createdAt: "2026-07-04T00:04:00.000Z",
      noRuntimeProofBehavior: true
    },
    observationBatch: {
      batchId: "host_adapter_observation_batch_v057",
      invocationId: "host_adapter_invocation_v057",
      sessionId: dogfoodScenarioInput.session.sessionId,
      runId: dogfoodScenarioInput.session.runId,
      loopId: dogfoodScenarioInput.session.loopId,
      observations: [
        {
          observationId: "command_metadata_observation",
          kind: "command_metadata",
          authority: "A0",
          present: true,
          status: "present",
          compactSummary: "command status metadata only",
          pointer: "command_metadata_pointer",
          rawContentAllowed: false,
          estimatedBytes: 96,
          createdAt: "2026-07-04T00:04:01.000Z",
          noRuntimeProofBehavior: true
        },
        {
          observationId: "file_metadata_observation",
          kind: "file_metadata",
          authority: "A0",
          present: false,
          status: "missing",
          compactSummary: "file metadata pointer missing",
          pointer: "file_metadata_pointer",
          rawContentAllowed: false,
          estimatedBytes: 64,
          createdAt: "2026-07-04T00:04:02.000Z",
          noRuntimeProofBehavior: true
        },
        {
          observationId: "handoff_metadata_observation",
          kind: "handoff_metadata",
          authority: "A1",
          present: true,
          status: "present",
          compactSummary: "handoff metadata pointer present",
          pointer: "handoff_metadata_pointer",
          rawContentAllowed: false,
          estimatedBytes: 128,
          createdAt: "2026-07-04T00:04:03.000Z",
          noRuntimeProofBehavior: true
        }
      ],
      createdAt: "2026-07-04T00:04:04.000Z",
      noRuntimeProofBehavior: true
    },
    submissionMapping: {
      mappingId: "host_adapter_submission_mapping_v057",
      invocationId: "host_adapter_invocation_v057",
      batchId: "host_adapter_observation_batch_v057",
      target: "HostFeedbackStepSubmission",
      observationIds: ["command_metadata_observation", "handoff_metadata_observation"],
      outputSummary: "compact host feedback submission mapping",
      rawContentAllowed: false,
      noRuntimeProofBehavior: true
    },
    createdAt: "2026-07-04T00:04:05.000Z",
    noRuntimeProofBehavior: true
  };
}

function replayEvents(input: ProjectDevelopmentHostAdapterInvocationInput): ActiveIntegrationReplayEvent[] {
  return expectedEventKinds.map((kind, index) => ({
    eventId: `${kind}_event`,
    order: index + 1,
    kind,
    sessionId: input.invocation.sessionId,
    runId: input.invocation.runId,
    loopId: input.invocation.loopId,
    relatedId: index === 0 ? input.designProposalResult.proposalId : input.invocation.invocationId,
    compactSummary: `${kind} compact replay metadata`,
    rawContentAllowed: false,
    createdAt: `2026-07-04T00:05:0${index}.000Z`,
    noRuntimeProofBehavior: true
  }));
}

async function replayInput(): Promise<ProjectDevelopmentActiveIntegrationReplayInput> {
  const designProposalResult = designReadyProposal();
  const dogfoodScenarioInput = await dogfoodInput();
  const invocationInput = hostAdapterInvocationInput(designProposalResult, dogfoodScenarioInput);
  return {
    replayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
    designProposalResult,
    invocationInput,
    dogfoodScenarioInput,
    replayEvents: replayEvents(invocationInput),
    expectedStatuses: ["repair_required", "repair_required", "continue_allowed"],
    createdAt: "2026-07-04T00:05:10.000Z",
    noRuntimeProofBehavior: true
  };
}

function readyReadinessResult(): ProjectDevelopmentRuntimeSafetyReadinessResult {
  return {
    readinessVersion: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
    status: "ready_for_controlled_scaffold_design",
    acceptedReplayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
    readinessGateIds: [
      "replay_ready",
      "runtime_boundary_closed",
      "human_approval_policy_ready",
      "scaffold_plan_ready",
      "benchmark_totals_stable",
      "proof_surface_checked",
      "documentation_checked",
      "no_runtime_proof_behavior"
    ],
    openReadinessIssueIds: [],
    blockingReasons: [],
    deferredReasons: [],
    requiredBeforeControlledScaffold: [],
    noRuntimeProofBehavior: true
  };
}

function scaffoldObservations(input: ProjectDevelopmentHostAdapterInvocationInput): ControlledScaffoldObservation[] {
  return input.observationBatch.observations.map((observation) => ({
    observationId: `intake_${observation.observationId}`,
    kind: observation.kind,
    authority: observation.authority,
    present: observation.present,
    status: observation.status,
    compactSummary: `intake ${observation.compactSummary}`,
    pointer: `intake_${observation.pointer}`,
    rawContentAllowed: false,
    createdAt: observation.createdAt,
    noRuntimeProofBehavior: true
  }));
}

async function baseInput(): Promise<ControlledScaffoldIntakeInput> {
  const replay = await replayInput();
  const observations = scaffoldObservations(replay.invocationInput);
  return {
    intakeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
    hostEnvelope: {
      envelopeId: "controlled_scaffold_intake_envelope_v061",
      readinessResult: readyReadinessResult(),
      invocationInput: replay.invocationInput,
      replayInput: replay,
      scaffoldMode: "controlled_metadata_only",
      observationBatch: {
        batchId: "controlled_scaffold_intake_observation_batch_v061",
        invocationId: replay.invocationInput.invocation.invocationId,
        sessionId: replay.invocationInput.invocation.sessionId,
        runId: replay.invocationInput.invocation.runId,
        loopId: replay.invocationInput.invocation.loopId,
        observations,
        rawContentAllowed: false,
        createdAt: "2026-07-05T01:01:00.000Z",
        noRuntimeProofBehavior: true
      },
      scaffoldMapping: {
        mappingId: "controlled_scaffold_intake_mapping_v061",
        batchId: "controlled_scaffold_intake_observation_batch_v061",
        target: "ReplayInput",
        observationIds: observations.map((observation) => observation.observationId),
        outputSummary: "controlled scaffold intake compact mapping",
        rawContentAllowed: false,
        noRuntimeProofBehavior: true
      },
      createdAt: "2026-07-05T01:01:01.000Z",
      noRuntimeProofBehavior: true
    },
    createdAt: "2026-07-05T01:01:02.000Z",
    noRuntimeProofBehavior: true
  };
}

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
