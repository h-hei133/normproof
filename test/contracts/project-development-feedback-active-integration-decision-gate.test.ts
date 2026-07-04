import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
  runProjectDevelopmentActiveIntegrationDecisionGate,
  type ProjectDevelopmentActiveIntegrationDecisionInput
} from "../../src/contracts/proof/project-development-feedback/active-integration-decision-gate.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
  type HostFeedbackSession,
  type HostFeedbackStepSubmission
} from "../../src/contracts/proof/project-development-feedback/adapter-boundary-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION
} from "../../src/contracts/proof/project-development-feedback/adapter-shell-harness.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
  runProjectDevelopmentDogfoodScenario,
  type ProjectDevelopmentDogfoodScenarioInput
} from "../../src/contracts/proof/project-development-feedback/self-development-dogfood-scenario.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
  type EvidenceHandoffBundle
} from "../../src/contracts/proof/project-development-feedback/evidence-handoff-contracts.js";
import { type ProjectDevelopmentFeedbackProfile } from "../../src/contracts/proof/project-development-feedback-profile-contracts.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

const dogfoodFixtureDir = "test/fixtures/project-development-feedback/self-development-dogfood";

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(resolve(path), "utf8")) as T;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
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

async function baseInput(): Promise<ProjectDevelopmentActiveIntegrationDecisionInput> {
  const scenarioInput = await dogfoodInput();
  const dogfoodResult = runProjectDevelopmentDogfoodScenario(scenarioInput);
  return {
    decisionVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
    profile: scenarioInput.profile,
    session: scenarioInput.session,
    dogfoodResult,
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
        "ledger evidenceRegistry",
        "ledger evidenceBindings",
        "context bundle evidenceCards",
        "context bundle requiredEvidence"
      ],
      forbiddenIdsChecked: [
        PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
        PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
        scenarioInput.profile.profileId,
        scenarioInput.session.sessionId,
        scenarioInput.session.runId,
        scenarioInput.session.loopId,
        "missing_typecheck_evidence",
        "missing_test_evidence",
        "missing_benchmark_evidence",
        ...scenarioInput.typecheckHandoffBundle.items.map((item) => item.evidenceId),
        ...scenarioInput.finalHandoffBundle.items.map((item) => item.evidenceId),
        ...dogfoodResult.shellResult.stepResults.map((entry) => entry.packet.requestId),
        ...dogfoodResult.shellResult.stepResults.map((entry) => entry.resultId),
        ...dogfoodResult.shellResult.stepResults.map((entry) => entry.packet.packetId),
        ...dogfoodResult.shellResult.stepResults.flatMap((entry) => entry.packet.items.map((item) => item.id)),
        ...dogfoodResult.shellResult.stepResults.flatMap((entry) => entry.packet.repairInstructions.map((repair) => repair.id)),
        ...dogfoodResult.shellResult.handoffResults.map((validation) => validation.bundleId)
      ],
      generatedRequestIdsIncluded: true,
      noRuntimeProofBehavior: true
    },
    documentationCheck: {
      checked: true,
      checkedPath: "docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md",
      v054DogfoodPresent: true,
      v055DecisionGatePresent: true,
      noRuntimeProofBehavior: true
    },
    boundaryCheck: {
      activeRuntimeAdded: false,
      activeVerifierAdded: false,
      ledgerProofWriteAdded: false,
      hiddenBenchmarkSetupAdded: false,
      networkServiceAdded: false,
      noRuntimeProofBehavior: true
    },
    sourceTemplateIds: ["missing_typecheck_evidence", "missing_test_evidence", "missing_benchmark_evidence"],
    createdAt: "2026-07-04T00:02:00.000Z",
    noRuntimeProofBehavior: true
  };
}

describe("v0.55 - active integration decision gate", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-active-integration-decision-gate.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports decision version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION).toBe("0.55");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION).toBe(
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION
    );
    expect(centralContracts.runProjectDevelopmentActiveIntegrationDecisionGate).toBe(runProjectDevelopmentActiveIntegrationDecisionGate);
  });

  it("returns ready_for_active_integration_design for complete compact contract evidence", async () => {
    const result = runProjectDevelopmentActiveIntegrationDecisionGate(await baseInput());

    expect(result).toMatchObject({
      decisionVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
      status: "ready_for_active_integration_design",
      canProceedToActiveIntegrationDesign: true,
      openGateIds: [],
      blockingReasons: [],
      deferredReasons: [],
      requiredBeforeActiveIntegration: [],
      noRuntimeProofBehavior: true
    });
    expect(result.satisfiedGateIds).toEqual([
      "contract_profile_valid",
      "session_valid",
      "dogfood_scenario_complete",
      "benchmark_totals_stable",
      "proof_surface_excluded",
      "direction_docs_aligned",
      "runtime_boundaries_closed",
      "source_templates_declared"
    ]);
  });

  it.each([
    {
      name: "bad version",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.decisionVersion = "0.54" as ProjectDevelopmentActiveIntegrationDecisionInput["decisionVersion"];
      },
      message: "decisionVersion"
    },
    {
      name: "invalid session",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.session.sessionId = "";
      },
      message: "sessionId"
    },
    {
      name: "sourceTemplateIds empty",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.sourceTemplateIds = [];
      },
      message: "sourceTemplateIds"
    },
    {
      name: "duplicate sourceTemplateIds",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.sourceTemplateIds = ["missing_typecheck_evidence", "missing_typecheck_evidence"];
      },
      message: "duplicate sourceTemplateIds"
    }
  ])("rejects $name", async ({ mutate, message }) => {
    const input = await baseInput();
    mutate(input);
    expect(() => runProjectDevelopmentActiveIntegrationDecisionGate(input)).toThrow(message);
  });

  it.each([
    {
      name: "dogfood finalStatus not continue_allowed",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.dogfoodResult.scenarioSummary.finalStatus = "repair_required";
      },
      openGate: "dogfood_scenario_complete"
    },
    {
      name: "dogfood finalCanFinalize false",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.dogfoodResult.scenarioSummary.finalCanFinalize = false;
      },
      openGate: "dogfood_scenario_complete"
    },
    {
      name: "dogfood missing remaining evidence",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.dogfoodResult.scenarioSummary.remainingMissingEvidenceIds = ["test_command"];
      },
      openGate: "dogfood_scenario_complete"
    },
    {
      name: "missing typecheck satisfied evidence",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.dogfoodResult.scenarioSummary.satisfiedEvidenceIds = input.dogfoodResult.scenarioSummary.satisfiedEvidenceIds.filter(
          (id) => id !== "typecheck_command"
        );
      },
      openGate: "dogfood_scenario_complete"
    },
    {
      name: "software benchmark total mismatch",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.softwareBenchmarkTotals.failedCount = 2;
      },
      openGate: "benchmark_totals_stable"
    },
    {
      name: "cross-domain benchmark total mismatch",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.crossDomainBenchmarkTotals.notProvenCount = 17;
      },
      openGate: "benchmark_totals_stable"
    },
    {
      name: "proofSurfaceCheck checked false",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.proofSurfaceCheck.checked = false;
      },
      openGate: "proof_surface_excluded"
    },
    {
      name: "generatedRequestIdsIncluded false",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.proofSurfaceCheck.generatedRequestIdsIncluded = false;
      },
      openGate: "proof_surface_excluded"
    },
    {
      name: "proofSurfaceCheck missing expected metadata id",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.proofSurfaceCheck.forbiddenIdsChecked = input.proofSurfaceCheck.forbiddenIdsChecked.filter(
          (id) => id !== input.dogfoodResult.shellResult.stepResults[1]!.packet.requestId
        );
      },
      openGate: "proof_surface_excluded"
    },
    {
      name: "documentationCheck checked false",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.documentationCheck.checked = false;
      },
      openGate: "direction_docs_aligned"
    },
    {
      name: "documentationCheck missing v0.55",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.documentationCheck.v055DecisionGatePresent = false;
      },
      openGate: "direction_docs_aligned"
    },
    {
      name: "boundaryCheck activeRuntimeAdded true",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.boundaryCheck.activeRuntimeAdded = true;
      },
      openGate: "runtime_boundaries_closed"
    },
    {
      name: "boundaryCheck activeVerifierAdded true",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.boundaryCheck.activeVerifierAdded = true;
      },
      openGate: "runtime_boundaries_closed"
    },
    {
      name: "boundaryCheck ledgerProofWriteAdded true",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.boundaryCheck.ledgerProofWriteAdded = true;
      },
      openGate: "runtime_boundaries_closed"
    },
    {
      name: "boundaryCheck hiddenBenchmarkSetupAdded true",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.boundaryCheck.hiddenBenchmarkSetupAdded = true;
      },
      openGate: "runtime_boundaries_closed"
    },
    {
      name: "boundaryCheck networkServiceAdded true",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.boundaryCheck.networkServiceAdded = true;
      },
      openGate: "runtime_boundaries_closed"
    },
    {
      name: "boundaryCheck noRuntimeProofBehavior false",
      mutate: (input: ProjectDevelopmentActiveIntegrationDecisionInput) => {
        input.boundaryCheck.noRuntimeProofBehavior = false as any;
      },
      openGate: "runtime_boundaries_closed"
    }
  ])("blocks when $name", async ({ mutate, openGate }) => {
    const input = await baseInput();
    mutate(input);
    const result = runProjectDevelopmentActiveIntegrationDecisionGate(input);

    expect(result.status).toBe("blocked");
    expect(result.canProceedToActiveIntegrationDesign).toBe(false);
    expect(result.openGateIds).toContain(openGate);
    expect(result.blockingReasons.length).toBeGreaterThan(0);
    expect(result.deferredReasons).toEqual([]);
    expect(result.requiredBeforeActiveIntegration.length).toBeGreaterThan(0);
  });
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-active-integration-decision-gate.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("keeps direction docs on v0.54 and v0.55 milestones", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.54：Self-Development Dogfood Scenario");
    expect(direction).toContain("## v0.55：Active Integration Decision Gate");
    expect(direction).toContain("## v0.56：Active Integration Design Proposal");
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const input = await baseInput();
    const result = runProjectDevelopmentActiveIntegrationDecisionGate(input);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
      input.profile.profileId,
      input.session.sessionId,
      input.session.runId,
      input.session.loopId,
      ...input.sourceTemplateIds,
      ...input.dogfoodResult.shellResult.stepResults.map((entry) => entry.packet.requestId),
      ...input.dogfoodResult.shellResult.stepResults.map((entry) => entry.resultId),
      ...input.dogfoodResult.shellResult.stepResults.map((entry) => entry.packet.packetId),
      ...input.dogfoodResult.shellResult.stepResults.flatMap((entry) => entry.packet.items.map((item) => item.id)),
      ...input.dogfoodResult.shellResult.stepResults.flatMap((entry) => entry.packet.repairInstructions.map((repair) => repair.id)),
      ...input.dogfoodResult.shellResult.handoffResults.map((validation) => validation.bundleId),
      ...input.dogfoodResult.shellResult.handoffResults.flatMap((validation) => validation.providedEvidenceIds),
      ...result.satisfiedGateIds,
      ...result.openGateIds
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
});
