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
  type ControlledScaffoldObservation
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
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.js";
import {
  runControlledScaffoldRuntimeRun
} from "../../src/runtime/project-development-feedback/controlled-scaffold-run.js";
import { expectFeedbackMetadataExcluded } from "../contracts/proof-surface-fixture.js";

type ControlledScaffoldRuntimeRunInput = Parameters<typeof runControlledScaffoldRuntimeRun>[0];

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
  const scenarioInput = await dogfoodInput();
  const invocationInput = hostAdapterInvocationInput(designProposalResult, scenarioInput);
  return {
    replayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
    designProposalResult,
    invocationInput,
    dogfoodScenarioInput: scenarioInput,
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
    observationId: `runtime_${observation.observationId}`,
    kind: observation.kind,
    authority: observation.authority,
    present: observation.present,
    status: observation.status,
    compactSummary: `runtime ${observation.compactSummary}`,
    pointer: `runtime_${observation.pointer}`,
    rawContentAllowed: false,
    createdAt: observation.createdAt,
    noRuntimeProofBehavior: true
  }));
}

async function intakeInput(): Promise<ControlledScaffoldIntakeInput> {
  const replay = await replayInput();
  const observations = scaffoldObservations(replay.invocationInput);
  return {
    intakeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
    hostEnvelope: {
      envelopeId: "controlled_scaffold_runtime_envelope_v062",
      readinessResult: readyReadinessResult(),
      invocationInput: replay.invocationInput,
      replayInput: replay,
      scaffoldMode: "controlled_metadata_only",
      observationBatch: {
        batchId: "controlled_scaffold_runtime_observation_batch_v062",
        invocationId: replay.invocationInput.invocation.invocationId,
        sessionId: replay.invocationInput.invocation.sessionId,
        runId: replay.invocationInput.invocation.runId,
        loopId: replay.invocationInput.invocation.loopId,
        observations,
        rawContentAllowed: false,
        createdAt: "2026-07-05T02:01:00.000Z",
        noRuntimeProofBehavior: true
      },
      scaffoldMapping: {
        mappingId: "controlled_scaffold_runtime_mapping_v062",
        batchId: "controlled_scaffold_runtime_observation_batch_v062",
        target: "ReplayInput",
        observationIds: observations.map((observation) => observation.observationId),
        outputSummary: "controlled scaffold runtime compact mapping",
        rawContentAllowed: false,
        noRuntimeProofBehavior: true
      },
      createdAt: "2026-07-05T02:01:01.000Z",
      noRuntimeProofBehavior: true
    },
    createdAt: "2026-07-05T02:01:02.000Z",
    noRuntimeProofBehavior: true
  };
}

async function runtimeInput(): Promise<ControlledScaffoldRuntimeRunInput> {
  return {
    runtimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    intakeInput: await intakeInput(),
    createdAt: "2026-07-05T02:01:03.000Z",
    noRuntimeProofBehavior: true
  };
}

describe("v0.62 - controlled scaffold runtime run", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/runtime/project-development-feedback-controlled-scaffold-run.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports runtime run version", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION).toBe("0.62");
  });

  it("returns runtime_scaffold_ready only when intake and scaffold are ready", async () => {
    const input = await runtimeInput();
    const expectedIntake = buildControlledScaffoldInputFromAdapterIntake(input.intakeInput);
    const expectedScaffold = runProjectDevelopmentControlledActiveIntegrationScaffold(expectedIntake.scaffoldInput);

    const result = runControlledScaffoldRuntimeRun(input);

    expect(result).toMatchObject({
      runtimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
      status: "runtime_scaffold_ready",
      acceptedIntakeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
      acceptedScaffoldVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
      openRuntimeIssueIds: [],
      blockingReasons: [],
      noRuntimeProofBehavior: true
    });
    expect(result.runtimeGateIds).toEqual([
      "runtime_run_version",
      "runtime_created_at",
      "runtime_no_runtime_proof_behavior",
      "intake_ready",
      "intake_scaffold_input_present",
      "intake_no_runtime_proof_behavior",
      "scaffold_ready",
      "scaffold_no_runtime_proof_behavior"
    ]);
    expect(result.intakeResult).toEqual(expectedIntake);
    expect(result.scaffoldResult).toEqual(expectedScaffold);
  });

  it("returns blocked for bad runtime run version", async () => {
    const input = await runtimeInput();
    input.runtimeRunVersion = "0.61" as ControlledScaffoldRuntimeRunInput["runtimeRunVersion"];

    const result = runControlledScaffoldRuntimeRun(input);

    expect(result.status).toBe("blocked");
    expect(result.openRuntimeIssueIds).toContain("runtime_run_version");
    expect(result.blockingReasons).toContain("runtime_run_version");
  });

  it("returns blocked for invalid createdAt", async () => {
    const input = await runtimeInput();
    input.createdAt = "2026-07-05T02:01:03";

    const result = runControlledScaffoldRuntimeRun(input);

    expect(result.status).toBe("blocked");
    expect(result.openRuntimeIssueIds).toContain("runtime_created_at");
    expect(result.blockingReasons).toContain("runtime_created_at");
  });

  it("returns blocked when top-level noRuntimeProofBehavior is false", async () => {
    const input = await runtimeInput();
    input.noRuntimeProofBehavior = false;

    const result = runControlledScaffoldRuntimeRun(input);

    expect(result.status).toBe("blocked");
    expect(result.openRuntimeIssueIds).toContain("runtime_no_runtime_proof_behavior");
    expect(result.blockingReasons).toContain("runtime_no_runtime_proof_behavior");
  });

  it("returns blocked when adapter intake is blocked", async () => {
    const input = await runtimeInput();
    input.intakeInput.hostEnvelope.observationBatch.rawContentAllowed = true;

    const result = runControlledScaffoldRuntimeRun(input);

    expect(result.status).toBe("blocked");
    expect(result.intakeResult.status).toBe("blocked");
    expect(result.openRuntimeIssueIds).toContain("intake_ready");
    expect(result.blockingReasons).toContain("intake_ready");
  });

  it("returns blocked when scaffold is blocked", async () => {
    const input = await runtimeInput();
    input.intakeInput.hostEnvelope.scaffoldMapping.observationIds = ["missing_observation"];

    const result = runControlledScaffoldRuntimeRun(input);

    expect(result.status).toBe("blocked");
    expect(result.scaffoldResult.status).toBe("blocked");
    expect(result.openRuntimeIssueIds).toContain("scaffold_ready");
    expect(result.blockingReasons).toContain("scaffold_ready");
  });

  it("does not include public proof artifact behavior or project file access in runtime source", async () => {
    const source = await readFile(resolve("src/runtime/project-development-feedback/controlled-scaffold-run.ts"), "utf8");
    expect(source).not.toMatch(/\b(readFile|writeFile|mkdir|readdir|stat|rm|rename)\b/);
    expect(source).not.toMatch(/\b(exec|spawn|fork|execFile)\b/);
    expect(source).not.toContain("verdict.json");
    expect(source).not.toContain("ledger.json");
    expect(source).not.toContain("context-bundle.json");
  });

  it("orders top-level runtime gates before downstream intake and scaffold derivation in source", async () => {
    const source = await readFile(resolve("src/runtime/project-development-feedback/controlled-scaffold-run.ts"), "utf8");
    const runtimeGateIdsIndex = source.indexOf("const runtimeGateIds: string[] = [];");
    const openRuntimeIssueIdsIndex = source.indexOf("const openRuntimeIssueIds: string[] = [];");
    const blockingReasonsIndex = source.indexOf("const blockingReasons: string[] = [];");
    const runtimeRunVersionGateIndex = source.indexOf("RUNTIME_GATES.runtimeRunVersion");
    const runtimeCreatedAtGateIndex = source.indexOf("RUNTIME_GATES.runtimeCreatedAt");
    const runtimeNoRuntimeProofBehaviorGateIndex = source.indexOf("RUNTIME_GATES.runtimeNoRuntimeProofBehavior");
    const intakeResultIndex = source.indexOf("const intakeResult = buildControlledScaffoldInputFromAdapterIntake");
    const scaffoldResultIndex = source.indexOf("const scaffoldResult = runProjectDevelopmentControlledActiveIntegrationScaffold");

    expect(runtimeGateIdsIndex).toBeGreaterThan(-1);
    expect(openRuntimeIssueIdsIndex).toBeGreaterThan(runtimeGateIdsIndex);
    expect(blockingReasonsIndex).toBeGreaterThan(openRuntimeIssueIdsIndex);
    expect(runtimeRunVersionGateIndex).toBeGreaterThan(blockingReasonsIndex);
    expect(runtimeCreatedAtGateIndex).toBeGreaterThan(runtimeRunVersionGateIndex);
    expect(runtimeNoRuntimeProofBehaviorGateIndex).toBeGreaterThan(runtimeCreatedAtGateIndex);
    expect(intakeResultIndex).toBeGreaterThan(runtimeNoRuntimeProofBehaviorGateIndex);
    expect(scaffoldResultIndex).toBeGreaterThan(intakeResultIndex);
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const input = await runtimeInput();
    const result = runControlledScaffoldRuntimeRun(input);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
      ...result.runtimeGateIds,
      ...result.openRuntimeIssueIds,
      ...result.blockingReasons,
      ...result.intakeResult.intakeGateIds,
      ...result.scaffoldResult.scaffoldGateIds,
      input.intakeInput.hostEnvelope.envelopeId,
      input.intakeInput.hostEnvelope.observationBatch.batchId,
      ...input.intakeInput.hostEnvelope.observationBatch.observations.map((observation) => observation.observationId),
      input.intakeInput.hostEnvelope.scaffoldMapping.mappingId,
      input.intakeInput.hostEnvelope.invocationInput.invocation.invocationId,
      input.intakeInput.hostEnvelope.invocationInput.invocation.sessionId,
      input.intakeInput.hostEnvelope.invocationInput.invocation.runId,
      input.intakeInput.hostEnvelope.invocationInput.invocation.loopId
    ]);
    await expectFeedbackMetadataExcluded(forbiddenIds);
  });

  it("keeps direction docs on v0.61 and v0.62 without production runtime authorization", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.61：Controlled Scaffold Adapter Intake");
    expect(direction).toContain("## v0.62：Controlled Scaffold Runtime Run");
    expect(direction).toContain("runtime-owned in-memory run");
    expect(direction).toContain("不执行命令，不扫描目录，不读取项目文件，不写 public proof artifact");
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

  it("does not mutate runtime input", async () => {
    const input = await runtimeInput();
    const before = clone(input);

    runControlledScaffoldRuntimeRun(input);

    expect(input).toEqual(before);
  });
});
