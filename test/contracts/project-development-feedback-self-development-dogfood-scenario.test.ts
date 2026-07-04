import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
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

async function baseInput(): Promise<ProjectDevelopmentDogfoodScenarioInput> {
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

describe("v0.54 - self-development dogfood scenario", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(resolve("test/contracts/project-development-feedback-self-development-dogfood-scenario.test.ts"), "utf8");
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports dogfood scenario version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION).toBe("0.54");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION).toBe(PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION);
    expect(centralContracts.runProjectDevelopmentDogfoodScenario).toBe(runProjectDevelopmentDogfoodScenario);
  });

  it("runs the compact self-development dogfood scenario to continue_allowed", async () => {
    const result = runProjectDevelopmentDogfoodScenario(await baseInput());

    expect(result.scenarioVersion).toBe(PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION);
    expect(result.noRuntimeProofBehavior).toBe(true);
    expect(result.shellResult.stepResults.map((entry) => entry.packet.status)).toEqual(["repair_required", "repair_required", "continue_allowed"]);
    expect(result.shellResult.handoffResults[0]!.providedEvidenceIds).toEqual(["typecheck_command", "typecheck_exit_code"]);
    expect(result.shellResult.handoffResults[0]!.missingEvidenceIds).toEqual(["test_command", "test_exit_code", "benchmark_command", "benchmark_exit_code"]);
    expect(result.shellResult.handoffResults[1]!.providedEvidenceIds).toEqual(["test_command", "test_exit_code", "benchmark_command", "benchmark_exit_code"]);
    expect(result.shellResult.handoffResults[1]!.allRequiredEvidenceSatisfied).toBe(true);
    expect(result.scenarioSummary).toEqual({
      initialStatus: "repair_required",
      afterTypecheckStatus: "repair_required",
      finalStatus: "continue_allowed",
      finalCanFinalize: true,
      satisfiedEvidenceIds: [
        "typecheck_command",
        "typecheck_exit_code",
        "test_command",
        "test_exit_code",
        "benchmark_command",
        "benchmark_exit_code"
      ],
      remainingMissingEvidenceIds: []
    });
  });

  it("builds compact submissions that satisfy typecheck before test and benchmark", async () => {
    const result = runProjectDevelopmentDogfoodScenario(await baseInput());
    const [initial, afterTypecheck, final] = result.shellResult.stepResults;

    expect(initial!.packet.repairInstructions.flatMap((repair) => repair.expectedEvidenceIds)).toEqual([
      "typecheck_command",
      "typecheck_exit_code",
      "test_command",
      "test_exit_code",
      "benchmark_command",
      "benchmark_exit_code"
    ]);
    expect(afterTypecheck!.packet.loopState.openObligationIds).toEqual([
      "test_evidence_present",
      "benchmark_evidence_present"
    ]);
    expect(afterTypecheck!.packet.repairInstructions.flatMap((repair) => repair.expectedEvidenceIds)).toEqual([
      "test_command",
      "test_exit_code",
      "benchmark_command",
      "benchmark_exit_code"
    ]);
    expect(final!.packet.status).toBe("continue_allowed");
    expect(final!.packet.loopState.openObligationIds).toEqual([]);
    expect(final!.packet.loopState.canFinalize).toBe(true);
  });

  it.each([
    {
      name: "bad version",
      mutate: (input: ProjectDevelopmentDogfoodScenarioInput) => {
        input.scenarioVersion = "0.53" as ProjectDevelopmentDogfoodScenarioInput["scenarioVersion"];
      },
      message: "scenarioVersion"
    },
    {
      name: "session not open",
      mutate: (input: ProjectDevelopmentDogfoodScenarioInput) => {
        input.session.status = "terminal";
      },
      message: "session"
    },
    {
      name: "invalid initial submission",
      mutate: (input: ProjectDevelopmentDogfoodScenarioInput) => {
        input.initialSubmission.request.evidenceSummary = input.initialSubmission.request.evidenceSummary.slice(0, 1);
      },
      message: "evidencePointers"
    },
    {
      name: "typecheck handoff contains non-typecheck evidence",
      mutate: (input: ProjectDevelopmentDogfoodScenarioInput) => {
        input.typecheckHandoffBundle.items.push(clone(input.finalHandoffBundle.items[0]!));
      },
      message: "typecheck"
    },
    {
      name: "final handoff lacks test evidence",
      mutate: (input: ProjectDevelopmentDogfoodScenarioInput) => {
        input.finalHandoffBundle.items = input.finalHandoffBundle.items.filter((item) => !item.evidenceId.startsWith("test_"));
      },
      message: "test"
    },
    {
      name: "final handoff lacks benchmark evidence",
      mutate: (input: ProjectDevelopmentDogfoodScenarioInput) => {
        input.finalHandoffBundle.items = input.finalHandoffBundle.items.filter((item) => !item.evidenceId.startsWith("benchmark_"));
      },
      message: "benchmark"
    },
    {
      name: "handoff source mismatch",
      mutate: (input: ProjectDevelopmentDogfoodScenarioInput) => {
        input.typecheckHandoffBundle.sourceResultId = "project-development-dogfood-result-2";
      },
      message: "sourceResultId"
    },
    {
      name: "handoff session mismatch",
      mutate: (input: ProjectDevelopmentDogfoodScenarioInput) => {
        input.typecheckHandoffBundle.sessionId = "project-development-session-2";
      },
      message: "sessionId"
    },
    {
      name: "handoff run mismatch",
      mutate: (input: ProjectDevelopmentDogfoodScenarioInput) => {
        input.typecheckHandoffBundle.runId = "project-development-run-2";
      },
      message: "runId"
    },
    {
      name: "handoff loop mismatch",
      mutate: (input: ProjectDevelopmentDogfoodScenarioInput) => {
        input.typecheckHandoffBundle.loopId = "project-development-loop-2";
      },
      message: "loopId"
    },
    {
      name: "final status invariant fails",
      mutate: (input: ProjectDevelopmentDogfoodScenarioInput) => {
        input.initialSubmission.request.openObligationIds.push("manual_review_evidence_present");
      },
      message: "final status"
    }
  ])("rejects $name", async ({ mutate, message }) => {
    const input = await baseInput();
    mutate(input);
    expect(() => runProjectDevelopmentDogfoodScenario(input)).toThrow(message);
  });

  it("keeps direction docs on v0.53 and v0.54 milestones", async () => {
    const direction = await readFile(resolve("docs/architecture/normproof_direction_docs_v049/05_next_implementation_plan.md"), "utf8");
    expect(direction).toContain("## v0.53：Adapter Shell Test Harness");
    expect(direction).toContain("## v0.54：Self-Development Dogfood Scenario");
  });

  it("does not enter tracked ledger or context-bundle proof surfaces", async () => {
    const input = await baseInput();
    const result = runProjectDevelopmentDogfoodScenario(input);
    const forbiddenIds = new Set([
      PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_SHELL_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
      PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
      input.profile.profileId,
      input.session.sessionId,
      input.session.runId,
      input.session.loopId,
      ...["missing_typecheck_evidence", "missing_test_evidence", "missing_benchmark_evidence"],
      input.initialSubmission.submissionId,
      input.initialSubmission.request.requestId,
      ...result.shellResult.stepResults.map((entry) => entry.packet.requestId),
      input.typecheckHandoffBundle.bundleId,
      input.finalHandoffBundle.bundleId,
      ...input.typecheckHandoffBundle.items.map((item) => item.evidenceId),
      ...input.finalHandoffBundle.items.map((item) => item.evidenceId),
      ...result.shellResult.stepResults.map((entry) => entry.resultId),
      ...result.shellResult.stepResults.map((entry) => entry.submissionId),
      ...result.shellResult.stepResults.map((entry) => entry.packet.packetId),
      ...result.shellResult.stepResults.flatMap((entry) => entry.packet.items.map((item) => item.id)),
      ...result.shellResult.stepResults.flatMap((entry) => entry.packet.repairInstructions.map((repair) => repair.id)),
      ...result.shellResult.handoffResults.flatMap((validation) => validation.satisfactions.map((satisfaction) => satisfaction.repairInstructionId))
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
