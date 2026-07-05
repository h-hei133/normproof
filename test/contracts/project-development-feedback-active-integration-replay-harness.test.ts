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
  PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
  type HostFeedbackSession,
  type HostFeedbackStepSubmission
} from "../../src/contracts/proof/project-development-feedback/adapter-boundary-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
  runProjectDevelopmentActiveIntegrationReplayHarness,
  type ActiveIntegrationReplayEvent,
  type ActiveIntegrationReplayEventKind,
  type ProjectDevelopmentActiveIntegrationReplayInput
} from "../../src/contracts/proof/project-development-feedback/active-integration-replay-harness/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION
} from "../../src/contracts/proof/project-development-feedback/adapter-shell-harness.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
  type ProjectDevelopmentDogfoodScenarioInput
} from "../../src/contracts/proof/project-development-feedback/self-development-dogfood-scenario.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
  type EvidenceHandoffBundle
} from "../../src/contracts/proof/project-development-feedback/evidence-handoff-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
  type ProjectDevelopmentHostAdapterInvocationInput
} from "../../src/contracts/proof/project-development-feedback/host-adapter-invocation-contracts/index.js";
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

async function baseInput(): Promise<ProjectDevelopmentActiveIntegrationReplayInput> {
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

describe("v0.58 - active integration replay harness", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-active-integration-replay-harness.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports replay harness version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION).toBe("0.58");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION
    );
    expect(centralContracts.runProjectDevelopmentActiveIntegrationReplayHarness).toBe(runProjectDevelopmentActiveIntegrationReplayHarness);
  });

  it("produces replay_ready from ready design, invocation, dogfood, and compact ordered replay events", async () => {
    const input = await baseInput();
    const result = runProjectDevelopmentActiveIntegrationReplayHarness(input);

    expect(result).toMatchObject({
      replayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
      status: "replay_ready",
      acceptedDesignProposalVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
      acceptedInvocationVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
      openReplayIssueIds: [],
      dogfoodStatuses: ["repair_required", "repair_required", "continue_allowed"],
      finalCanFinalize: true,
      noRuntimeProofBehavior: true
    });
    expect(result.eventIds).toEqual(input.replayEvents.map((event) => event.eventId));
    expect(result.replayGateIds).toEqual([
      "design_proposal_ready",
      "invocation_ready",
      "dogfood_scenario_ready",
      "replay_events_compact_ordered",
      "replay_event_kinds_complete",
      "replay_identity_matches",
      "no_runtime_proof_behavior"
    ]);
    expect(result.requiredBeforeControlledScaffold.length).toBeGreaterThan(0);
  });

  it.each([
    {
      name: "blocked design proposal",
      mutate: (input: ProjectDevelopmentActiveIntegrationReplayInput) => {
        input.designProposalResult.status = "blocked";
        input.invocationInput.designProposalResult.status = "blocked";
      },
      issueId: "design_proposal_ready"
    },
    {
      name: "invocation references different design proposal",
      mutate: (input: ProjectDevelopmentActiveIntegrationReplayInput) => {
        input.invocationInput.designProposalResult = {
          ...input.invocationInput.designProposalResult,
          proposalId: "other_design_proposal"
        };
      },
      issueId: "design_proposal_ready"
    },
    {
      name: "blocked invocation contract",
      mutate: (input: ProjectDevelopmentActiveIntegrationReplayInput) => {
        input.invocationInput.invocation.consentRequired = false;
      },
      issueId: "invocation_ready"
    },
    {
      name: "missing dogfood typecheck evidence",
      mutate: (input: ProjectDevelopmentActiveIntegrationReplayInput) => {
        input.dogfoodScenarioInput.typecheckHandoffBundle.items = [];
      },
      issueId: "dogfood_scenario_ready"
    },
    {
      name: "unordered events",
      mutate: (input: ProjectDevelopmentActiveIntegrationReplayInput) => {
        input.replayEvents[3]!.order = input.replayEvents[2]!.order;
      },
      issueId: "replay_events_compact_ordered"
    },
    {
      name: "duplicate event kind",
      mutate: (input: ProjectDevelopmentActiveIntegrationReplayInput) => {
        input.replayEvents[7]!.kind = "dogfood_final_continue";
      },
      issueId: "replay_event_kinds_complete"
    },
    {
      name: "session mismatch",
      mutate: (input: ProjectDevelopmentActiveIntegrationReplayInput) => {
        input.replayEvents[0]!.sessionId = "other_session";
      },
      issueId: "replay_identity_matches"
    },
    {
      name: "run mismatch",
      mutate: (input: ProjectDevelopmentActiveIntegrationReplayInput) => {
        input.replayEvents[0]!.runId = "other_run";
      },
      issueId: "replay_identity_matches"
    },
    {
      name: "loop mismatch",
      mutate: (input: ProjectDevelopmentActiveIntegrationReplayInput) => {
        input.replayEvents[0]!.loopId = "other_loop";
      },
      issueId: "replay_identity_matches"
    },
    {
      name: "runtime proof behavior flag false",
      mutate: (input: ProjectDevelopmentActiveIntegrationReplayInput) => {
        input.noRuntimeProofBehavior = false as ProjectDevelopmentActiveIntegrationReplayInput["noRuntimeProofBehavior"];
      },
      issueId: "no_runtime_proof_behavior"
    }
  ])("returns blocked for $name", async ({ mutate, issueId }) => {
    const input = await baseInput();
    mutate(input);

    const result = runProjectDevelopmentActiveIntegrationReplayHarness(input);

    expect(result.status).toBe("blocked");
    expect(result.openReplayIssueIds).toContain(issueId);
    expect(result.requiredBeforeControlledScaffold).toContain(issueId);
  });

  it.each(expectedEventKinds)("returns blocked when %s event is missing", async (missingKind) => {
    const input = await baseInput();
    input.replayEvents = input.replayEvents.filter((event) => event.kind !== missingKind);

    const result = runProjectDevelopmentActiveIntegrationReplayHarness(input);

    expect(result.status).toBe("blocked");
    expect(result.openReplayIssueIds).toContain("replay_event_kinds_complete");
    expect(result.requiredBeforeControlledScaffold).toContain("replay_event_kinds_complete");
  });

  it("returns blocked when dogfood final status is not continue_allowed", async () => {
    const input = await baseInput();
    input.expectedStatuses = ["repair_required", "repair_required", "repair_required"];
    input.dogfoodScenarioInput.initialSubmission.request.openObligationIds.push("manual_review_required");

    const result = runProjectDevelopmentActiveIntegrationReplayHarness(input);

    expect(result.status).toBe("blocked");
    expect(result.openReplayIssueIds).toContain("dogfood_scenario_ready");
    expect(result.requiredBeforeControlledScaffold).toContain("dogfood_scenario_ready");
    expect(result.dogfoodStatuses[2]).toBe("repair_required");
  });

  it("returns blocked when dogfood finalCanFinalize is false", async () => {
    const input = await baseInput();
    input.dogfoodScenarioInput.finalHandoffBundle.items = input.dogfoodScenarioInput.finalHandoffBundle.items.filter(
      (item) => !item.evidenceId.startsWith("benchmark_")
    );

    const result = runProjectDevelopmentActiveIntegrationReplayHarness(input);

    expect(result.status).toBe("blocked");
    expect(result.openReplayIssueIds).toContain("dogfood_scenario_ready");
    expect(result.requiredBeforeControlledScaffold).toContain("dogfood_scenario_ready");
    expect(result.finalCanFinalize).toBe(false);
  });

  it("rejects replay events that allow raw content", async () => {
    const input = await baseInput();
    input.replayEvents[0]!.rawContentAllowed = true;

    expect(() => runProjectDevelopmentActiveIntegrationReplayHarness(input)).toThrow("rawContentAllowed");
  });

  it("rejects invalid replay event kind", async () => {
    const input = await baseInput();
    input.replayEvents[0]!.kind = "runtime_ready" as ActiveIntegrationReplayEventKind;

    expect(() => runProjectDevelopmentActiveIntegrationReplayHarness(input)).toThrow("kind");
  });

  it("rejects invalid replay harness version", async () => {
    const input = await baseInput();
    input.replayVersion = "0.57" as ProjectDevelopmentActiveIntegrationReplayInput["replayVersion"];

    expect(() => runProjectDevelopmentActiveIntegrationReplayHarness(input)).toThrow("replayVersion");
  });

  it("requires ISO timestamps with timezone markers", async () => {
    const input = await baseInput();
    input.replayEvents[0]!.createdAt = "2026-07-04T00:05:00";

    expect(() => runProjectDevelopmentActiveIntegrationReplayHarness(input)).toThrow("createdAt");
  });

  it("keeps direction docs on v0.57 and v0.58 milestones without runtime integration authorization", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.57：Host Adapter Invocation Contract");
    expect(direction).toContain("## v0.58：Active Integration Replay Harness");
    expect(direction).toContain("本文档不授权 runtime integration");
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const input = await baseInput();
    const result = runProjectDevelopmentActiveIntegrationReplayHarness(input);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
      input.designProposalResult.proposalId,
      input.invocationInput.invocation.invocationId,
      input.invocationInput.invocation.sessionId,
      input.invocationInput.invocation.runId,
      input.invocationInput.invocation.loopId,
      input.invocationInput.observationBatch.batchId,
      input.invocationInput.submissionMapping.mappingId,
      input.dogfoodScenarioInput.session.sessionId,
      input.dogfoodScenarioInput.session.runId,
      input.dogfoodScenarioInput.session.loopId,
      ...input.replayEvents.map((event) => event.eventId),
      ...input.replayEvents.map((event) => event.relatedId),
      ...result.replayGateIds,
      ...result.openReplayIssueIds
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

  it("does not mutate replay input", async () => {
    const input = await baseInput();
    const before = clone(input);

    runProjectDevelopmentActiveIntegrationReplayHarness(input);

    expect(input).toEqual(before);
  });
});
