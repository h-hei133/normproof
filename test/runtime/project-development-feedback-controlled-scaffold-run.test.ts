import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
  runProjectDevelopmentControlledActiveIntegrationScaffold
} from "../../src/contracts/proof/project-development-feedback/controlled-active-integration-scaffold/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.js";
import {
  buildControlledScaffoldInputFromAdapterIntake
} from "../../src/runtime/project-development-feedback/controlled-scaffold-intake.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.js";
import {
  runControlledScaffoldRuntimeRun
} from "../../src/runtime/project-development-feedback/controlled-scaffold-run.js";
import {
  clone,
  controlledScaffoldRuntimeRunInput as runtimeInput
} from "../fixtures/project-development-feedback/controlled-scaffold.js";
import { expectFeedbackMetadataExcluded } from "../contracts/proof-surface-fixture.js";

type ControlledScaffoldRuntimeRunInput = Parameters<typeof runControlledScaffoldRuntimeRun>[0];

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
