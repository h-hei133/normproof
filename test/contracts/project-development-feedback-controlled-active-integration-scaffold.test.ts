import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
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
  PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
  type HostFeedbackSession,
  type HostFeedbackStepSubmission
} from "../../src/contracts/proof/project-development-feedback/adapter-boundary-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
  type EvidenceHandoffBundle
} from "../../src/contracts/proof/project-development-feedback/evidence-handoff-contracts.js";
import { type ProjectDevelopmentFeedbackProfile } from "../../src/contracts/proof/project-development-feedback-profile-contracts.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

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
    observationId: `scaffold_${observation.observationId}`,
    kind: observation.kind,
    authority: observation.authority,
    present: observation.present,
    status: observation.status,
    compactSummary: `scaffold ${observation.compactSummary}`,
    pointer: `scaffold_${observation.pointer}`,
    rawContentAllowed: false,
    createdAt: observation.createdAt,
    noRuntimeProofBehavior: true
  }));
}

async function baseInput(): Promise<ProjectDevelopmentControlledActiveIntegrationScaffoldInput> {
  const replay = await replayInput();
  const observations = scaffoldObservations(replay.invocationInput);
  return {
    scaffoldVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
    readinessResult: readyReadinessResult(),
    invocationInput: replay.invocationInput,
    replayInput: replay,
    scaffoldMode: "controlled_metadata_only",
    observationBatch: {
      batchId: "controlled_scaffold_observation_batch_v060",
      invocationId: replay.invocationInput.invocation.invocationId,
      sessionId: replay.invocationInput.invocation.sessionId,
      runId: replay.invocationInput.invocation.runId,
      loopId: replay.invocationInput.invocation.loopId,
      observations,
      rawContentAllowed: false,
      createdAt: "2026-07-05T01:00:00.000Z",
      noRuntimeProofBehavior: true
    },
    scaffoldMapping: {
      mappingId: "controlled_scaffold_mapping_v060",
      batchId: "controlled_scaffold_observation_batch_v060",
      target: "ReplayInput",
      observationIds: observations.map((observation) => observation.observationId),
      outputSummary: "controlled scaffold compact metadata mapping",
      rawContentAllowed: false,
      noRuntimeProofBehavior: true
    },
    createdAt: "2026-07-05T01:00:01.000Z",
    noRuntimeProofBehavior: true
  };
}

describe("v0.60 - controlled active integration scaffold", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(
      resolve("test/contracts/project-development-feedback-controlled-active-integration-scaffold.test.ts"),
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

  it("exports scaffold version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION).toBe("0.60");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION
    );
    expect(centralContracts.runProjectDevelopmentControlledActiveIntegrationScaffold).toBe(
      runProjectDevelopmentControlledActiveIntegrationScaffold
    );
  });

  it("produces scaffold_ready from ready contracts and compact metadata observations", async () => {
    const input = await baseInput();
    const result = runProjectDevelopmentControlledActiveIntegrationScaffold(input);

    expect(result).toMatchObject({
      scaffoldVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
      status: "scaffold_ready",
      acceptedReadinessVersion: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
      acceptedInvocationVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
      acceptedReplayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
      openScaffoldIssueIds: [],
      blockingReasons: [],
      observationIds: input.observationBatch.observations.map((observation) => observation.observationId),
      mappingId: input.scaffoldMapping.mappingId,
      noRuntimeProofBehavior: true
    });
    expect(result.scaffoldGateIds).toEqual([
      "readiness_ready",
      "invocation_ready",
      "replay_ready",
      "scaffold_mode_controlled_metadata_only",
      "observation_batch_compact",
      "scaffold_mapping_compact",
      "no_runtime_proof_behavior"
    ]);
  });

  const blockingCases: Array<{
    name: string;
    mutate: (input: ProjectDevelopmentControlledActiveIntegrationScaffoldInput) => void;
    issueId: string;
  }> = [
    {
      name: "readiness deferred",
      mutate: (input) => {
        input.readinessResult.status = "deferred";
        input.readinessResult.deferredReasons = ["approval_not_recorded_for_controlled_scaffold"];
      },
      issueId: "readiness_ready"
    },
    {
      name: "readiness blocked",
      mutate: (input) => {
        input.readinessResult.status = "blocked";
        input.readinessResult.blockingReasons = ["runtime_boundary_closed"];
      },
      issueId: "readiness_ready"
    },
    {
      name: "readiness open issue",
      mutate: (input) => {
        input.readinessResult.openReadinessIssueIds = ["approval_not_recorded_for_controlled_scaffold"];
      },
      issueId: "readiness_ready"
    },
    {
      name: "invocation input validates blocked",
      mutate: (input) => {
        input.invocationInput.capabilityDeclaration.canExecuteCommands = true;
      },
      issueId: "invocation_ready"
    },
    {
      name: "replay input validates blocked",
      mutate: (input) => {
        input.replayInput.replayEvents = input.replayInput.replayEvents.slice(0, -1);
      },
      issueId: "replay_ready"
    },
    {
      name: "scaffold mode is not controlled_metadata_only",
      mutate: (input) => {
        input.scaffoldMode = "runtime_ready" as ProjectDevelopmentControlledActiveIntegrationScaffoldInput["scaffoldMode"];
      },
      issueId: "scaffold_mode_controlled_metadata_only"
    },
    {
      name: "observation batch invocationId mismatch",
      mutate: (input) => {
        input.observationBatch.invocationId = "other_invocation";
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation batch sessionId mismatch",
      mutate: (input) => {
        input.observationBatch.sessionId = "other_session";
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation batch runId mismatch",
      mutate: (input) => {
        input.observationBatch.runId = "other_run";
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation batch loopId mismatch",
      mutate: (input) => {
        input.observationBatch.loopId = "other_loop";
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation batch raw content allowed",
      mutate: (input) => {
        input.observationBatch.rawContentAllowed = true;
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "duplicate observation ids",
      mutate: (input) => {
        input.observationBatch.observations[1]!.observationId = input.observationBatch.observations[0]!.observationId;
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation raw content allowed",
      mutate: (input) => {
        input.observationBatch.observations[0]!.rawContentAllowed = true;
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "observation present and status mismatch",
      mutate: (input) => {
        input.observationBatch.observations[0]!.present = false;
      },
      issueId: "observation_batch_compact"
    },
    {
      name: "mapping unknown observation id",
      mutate: (input) => {
        input.scaffoldMapping.observationIds = ["missing_observation"];
      },
      issueId: "scaffold_mapping_compact"
    },
    {
      name: "mapping batchId mismatch",
      mutate: (input) => {
        input.scaffoldMapping.batchId = "other_batch";
      },
      issueId: "scaffold_mapping_compact"
    },
    {
      name: "mapping raw content allowed",
      mutate: (input) => {
        input.scaffoldMapping.rawContentAllowed = true;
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

      const result = runProjectDevelopmentControlledActiveIntegrationScaffold(input);

      expect(result.status).toBe("blocked");
      expect(result.openScaffoldIssueIds).toContain(testCase.issueId);
      expect(result.blockingReasons).toContain(testCase.issueId);
    });
  }

  it("keeps direction docs on v0.59 and v0.60 without production runtime authorization", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.59：Runtime Safety and Implementation Readiness Gate");
    expect(direction).toContain("## v0.60：Minimal Controlled Active Integration Scaffold");
    expect(direction).toContain("implementation-shaped but metadata-only");
    expect(direction).toContain("本文档不授权 production runtime integration");
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const input = await baseInput();
    const result = runProjectDevelopmentControlledActiveIntegrationScaffold(input);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
      ...result.scaffoldGateIds,
      ...result.openScaffoldIssueIds,
      ...result.blockingReasons,
      input.observationBatch.batchId,
      ...input.observationBatch.observations.map((observation) => observation.observationId),
      input.scaffoldMapping.mappingId,
      input.invocationInput.invocation.invocationId,
      input.invocationInput.invocation.sessionId,
      input.invocationInput.invocation.runId,
      input.invocationInput.invocation.loopId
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

  it("does not mutate scaffold input", async () => {
    const input = await baseInput();
    const before = clone(input);

    runProjectDevelopmentControlledActiveIntegrationScaffold(input);

    expect(input).toEqual(before);
  });
});
