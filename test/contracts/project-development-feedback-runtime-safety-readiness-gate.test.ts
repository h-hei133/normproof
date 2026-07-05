import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
  type ProjectDevelopmentActiveIntegrationReplayResult
} from "../../src/contracts/proof/project-development-feedback/active-integration-replay-harness/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
  runProjectDevelopmentRuntimeSafetyReadinessGate,
  type ProjectDevelopmentRuntimeSafetyReadinessInput,
  type RuntimeSafetyBoundaryCheck
} from "../../src/contracts/proof/project-development-feedback/runtime-safety-readiness-gate/index.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

const expectedReadinessGateIds = [
  "replay_ready",
  "runtime_boundary_closed",
  "human_approval_policy_ready",
  "scaffold_plan_ready",
  "benchmark_totals_stable",
  "proof_surface_checked",
  "documentation_checked",
  "no_runtime_proof_behavior"
];

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function replayReadyResult(): ProjectDevelopmentActiveIntegrationReplayResult {
  return {
    replayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
    status: "replay_ready",
    acceptedDesignProposalVersion: "0.56",
    acceptedInvocationVersion: "0.57",
    eventIds: [
      "design_proposal_ready_event",
      "adapter_invocation_ready_event",
      "observation_batch_ready_event",
      "submission_mapping_ready_event",
      "dogfood_initial_repair_event",
      "dogfood_after_typecheck_repair_event",
      "dogfood_final_continue_event",
      "decision_ready_event"
    ],
    replayGateIds: [
      "design_proposal_ready",
      "invocation_ready",
      "dogfood_scenario_ready",
      "replay_events_compact_ordered",
      "replay_event_kinds_complete",
      "replay_identity_matches",
      "no_runtime_proof_behavior"
    ],
    openReplayIssueIds: [],
    dogfoodStatuses: ["repair_required", "repair_required", "continue_allowed"],
    finalCanFinalize: true,
    requiredBeforeControlledScaffold: [],
    noRuntimeProofBehavior: true
  };
}

function baseRuntimeSafetyBoundaryCheck(): RuntimeSafetyBoundaryCheck {
  return {
    activeRuntimeAdded: false,
    activeVerifierAdded: false,
    commandExecutionAdded: false,
    fileScanAdded: false,
    fileWriteAdded: false,
    realDiffValidationAdded: false,
    ledgerProofWriteAdded: false,
    generatedBenchmarkReadAdded: false,
    hiddenBenchmarkSetupAdded: false,
    networkServiceAdded: false,
    noRuntimeProofBehavior: true
  };
}

function baseInput(): ProjectDevelopmentRuntimeSafetyReadinessInput {
  return {
    readinessVersion: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
    replayResult: replayReadyResult(),
    runtimeSafetyBoundaryCheck: baseRuntimeSafetyBoundaryCheck(),
    humanApprovalCheck: {
      explicitApprovalRequiredBeforeScaffold: true,
      approvalRecordedForThisStep: false,
      approvalCanBeDeferred: true,
      noRuntimeProofBehavior: true
    },
    scaffoldPlanCheck: {
      planId: "controlled_scaffold_readiness_plan",
      planMode: "plan_only",
      allowedWork: "controlled scaffold design planning",
      forbiddenWork: "runtime implementation work",
      exitGate: "explicit_approval_recorded",
      controlledScaffoldOnly: true,
      noRuntimeImplementation: true,
      noRuntimeProofBehavior: true
    },
    softwareBenchmarkTotals: {
      totalCaseCount: 6,
      provenCount: 2,
      notProvenCount: 3,
      failedCount: 1
    },
    crossDomainBenchmarkTotals: {
      totalCaseCount: 23,
      provenCount: 4,
      notProvenCount: 18,
      failedCount: 1
    },
    proofSurfaceCheck: {
      checked: true,
      checkedSurfaceNames: [
        "ledger_evidenceRegistry",
        "ledger_evidenceBindings",
        "context_bundle_evidenceCards",
        "context_bundle_requiredEvidence"
      ],
      forbiddenIdsChecked: [
        PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
        PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
        ...expectedReadinessGateIds
      ],
      noRuntimeProofBehavior: true
    },
    documentationCheck: {
      checked: true,
      checkedPath: "docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md",
      v058ReplayHarnessPresent: true,
      v059ReadinessGatePresent: true,
      noRuntimeProofBehavior: true
    },
    createdAt: "2026-07-05T00:59:00.000Z",
    noRuntimeProofBehavior: true
  };
}

describe("v0.59 - runtime safety readiness gate", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-runtime-safety-readiness-gate.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports readiness version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION).toBe("0.59");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION
    );
    expect(centralContracts.runProjectDevelopmentRuntimeSafetyReadinessGate).toBe(runProjectDevelopmentRuntimeSafetyReadinessGate);
  });

  it("returns deferred for replay_ready and complete checks when approval is not recorded", () => {
    const result = runProjectDevelopmentRuntimeSafetyReadinessGate(baseInput());

    expect(result.status).toBe("deferred");
    expect(result.acceptedReplayVersion).toBe(PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION);
    expect(result.readinessGateIds).toEqual(expectedReadinessGateIds);
    expect(result.blockingReasons).toEqual([]);
    expect(result.deferredReasons).toContain("approval_not_recorded_for_controlled_scaffold");
    expect(result.openReadinessIssueIds).toContain("approval_not_recorded_for_controlled_scaffold");
    expect(result.noRuntimeProofBehavior).toBe(true);
  });

  it("returns ready_for_controlled_scaffold_design when approval is recorded and complete checks pass", () => {
    const input = baseInput();
    input.humanApprovalCheck.approvalRecordedForThisStep = true;

    const result = runProjectDevelopmentRuntimeSafetyReadinessGate(input);

    expect(result).toMatchObject({
      readinessVersion: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
      status: "ready_for_controlled_scaffold_design",
      acceptedReplayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
      openReadinessIssueIds: [],
      blockingReasons: [],
      deferredReasons: [],
      requiredBeforeControlledScaffold: [],
      noRuntimeProofBehavior: true
    });
  });

  it("returns deferred when replay requiredBeforeControlledScaffold remains non-empty", () => {
    const input = baseInput();
    input.humanApprovalCheck.approvalRecordedForThisStep = true;
    input.replayResult.requiredBeforeControlledScaffold = ["keep_replay_metadata_out_of_proof_surfaces"];

    const result = runProjectDevelopmentRuntimeSafetyReadinessGate(input);

    expect(result.status).toBe("deferred");
    expect(result.blockingReasons).toEqual([]);
    expect(result.deferredReasons).toContain("replay_required_before_controlled_scaffold");
    expect(result.requiredBeforeControlledScaffold).toContain("keep_replay_metadata_out_of_proof_surfaces");
  });

  it("returns deferred when approval is not recorded and replay prerequisites remain", () => {
    const input = baseInput();
    input.replayResult.requiredBeforeControlledScaffold = ["complete_runtime_integration_design_review"];

    const result = runProjectDevelopmentRuntimeSafetyReadinessGate(input);

    expect(result.status).toBe("deferred");
    expect(result.blockingReasons).toEqual([]);
    expect(result.deferredReasons).toEqual([
      "approval_not_recorded_for_controlled_scaffold",
      "replay_required_before_controlled_scaffold"
    ]);
    expect(result.requiredBeforeControlledScaffold).toEqual([
      "record_explicit_approval_for_controlled_scaffold",
      "complete_runtime_integration_design_review"
    ]);
  });

  it.each([
    "activeRuntimeAdded",
    "activeVerifierAdded",
    "commandExecutionAdded",
    "fileScanAdded",
    "fileWriteAdded",
    "realDiffValidationAdded",
    "ledgerProofWriteAdded",
    "generatedBenchmarkReadAdded",
    "hiddenBenchmarkSetupAdded",
    "networkServiceAdded"
  ] as const)("returns blocked when runtimeSafetyBoundaryCheck.%s is true", (flag) => {
    const input = baseInput();
    input.runtimeSafetyBoundaryCheck[flag] = true;

    const result = runProjectDevelopmentRuntimeSafetyReadinessGate(input);

    expect(result.status).toBe("blocked");
    expect(result.openReadinessIssueIds).toContain("runtime_boundary_closed");
    expect(result.blockingReasons).toContain("runtime_boundary_closed");
  });

  it.each([
    {
      name: "blocked replay result",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.replayResult.status = "blocked";
      },
      issueId: "replay_ready"
    },
    {
      name: "replay finalCanFinalize false",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.replayResult.finalCanFinalize = false;
      },
      issueId: "replay_ready"
    },
    {
      name: "software benchmark mismatch",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.softwareBenchmarkTotals.failedCount = 2;
      },
      issueId: "benchmark_totals_stable"
    },
    {
      name: "cross-domain benchmark mismatch",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.crossDomainBenchmarkTotals.notProvenCount = 17;
      },
      issueId: "benchmark_totals_stable"
    },
    {
      name: "proofSurfaceCheck checked false",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.proofSurfaceCheck.checked = false;
      },
      issueId: "proof_surface_checked"
    },
    {
      name: "proofSurfaceCheck missing required surface",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.proofSurfaceCheck.checkedSurfaceNames = input.proofSurfaceCheck.checkedSurfaceNames.filter(
          (surfaceName) => surfaceName !== "ledger_evidenceBindings"
        );
      },
      issueId: "proof_surface_checked"
    },
    {
      name: "proofSurfaceCheck missing readiness version",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.proofSurfaceCheck.forbiddenIdsChecked = input.proofSurfaceCheck.forbiddenIdsChecked.filter(
          (id) => id !== PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION
        );
      },
      issueId: "proof_surface_checked"
    },
    {
      name: "documentationCheck checked false",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.documentationCheck.checked = false;
      },
      issueId: "documentation_checked"
    },
    {
      name: "documentation missing v0.59",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.documentationCheck.v059ReadinessGatePresent = false;
      },
      issueId: "documentation_checked"
    },
    {
      name: "scaffold plan not plan_only",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.scaffoldPlanCheck.planMode = "runtime_ready" as ProjectDevelopmentRuntimeSafetyReadinessInput["scaffoldPlanCheck"]["planMode"];
      },
      issueId: "scaffold_plan_ready"
    },
    {
      name: "scaffold plan noRuntimeImplementation false",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.scaffoldPlanCheck.noRuntimeImplementation = false;
      },
      issueId: "scaffold_plan_ready"
    },
    {
      name: "human approval not required",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.humanApprovalCheck.explicitApprovalRequiredBeforeScaffold = false;
      },
      issueId: "human_approval_policy_ready"
    },
    {
      name: "top-level noRuntimeProofBehavior false",
      mutate: (input: ProjectDevelopmentRuntimeSafetyReadinessInput) => {
        input.noRuntimeProofBehavior = false;
      },
      issueId: "no_runtime_proof_behavior"
    }
  ])("returns blocked for $name", ({ mutate, issueId }) => {
    const input = baseInput();
    mutate(input);

    const result = runProjectDevelopmentRuntimeSafetyReadinessGate(input);

    expect(result.status).toBe("blocked");
    expect(result.openReadinessIssueIds).toContain(issueId);
    expect(result.blockingReasons).toContain(issueId);
  });

  it("rejects invalid readiness version", () => {
    const input = baseInput();
    input.readinessVersion = "0.58" as ProjectDevelopmentRuntimeSafetyReadinessInput["readinessVersion"];

    expect(() => runProjectDevelopmentRuntimeSafetyReadinessGate(input)).toThrow("readinessVersion");
  });

  it("requires ISO timestamps with timezone markers", () => {
    const input = baseInput();
    input.createdAt = "2026-07-05T00:59:00";

    expect(() => runProjectDevelopmentRuntimeSafetyReadinessGate(input)).toThrow("createdAt");
  });

  it("keeps direction docs on v0.58 and v0.59 milestones without runtime integration authorization", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.58：Active Integration Replay Harness");
    expect(direction).toContain("## v0.59：Runtime Safety and Implementation Readiness Gate");
    expect(direction).toContain("本文档不授权 runtime integration");
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const input = baseInput();
    const result = runProjectDevelopmentRuntimeSafetyReadinessGate(input);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
      ...result.readinessGateIds,
      ...result.openReadinessIssueIds,
      ...result.blockingReasons,
      ...result.deferredReasons,
      ...input.replayResult.eventIds,
      ...input.replayResult.replayGateIds,
      input.scaffoldPlanCheck.planId,
      ...input.proofSurfaceCheck.forbiddenIdsChecked
    ]);
    expect(forbiddenIds.has(input.scaffoldPlanCheck.planId)).toBe(true);
    for (const replayGateId of input.replayResult.replayGateIds) {
      expect(forbiddenIds.has(replayGateId)).toBe(true);
    }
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

  it("does not mutate readiness input", () => {
    const input = baseInput();
    const before = clone(input);

    runProjectDevelopmentRuntimeSafetyReadinessGate(input);

    expect(input).toEqual(before);
  });
});
