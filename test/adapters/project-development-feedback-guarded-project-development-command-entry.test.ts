import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
  validateGuardedCommandEntryOutput,
  type GuardedCommandEntryInput
} from "../../src/contracts/proof/project-development-feedback/guarded-project-development-command-entry-contracts/index.js";
import {
  GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
  auditGuardedLoopEntryResult,
  buildGuardedLoopEntryResult,
  type GuardedLoopEntryBuildInput,
  type GuardedLoopEntryPolicy,
  type GuardedLoopEntryStageSummary
} from "../../src/contracts/proof/project-development-feedback/guarded-project-development-loop-entry-contracts/index.js";
import {
  runGuardedProjectDevelopmentCommandEntry,
  runGuardedProjectDevelopmentCommandEntryText,
  type GuardedProjectDevelopmentCommandEntryLoopRunner
} from "../../src/adapters/project-development-feedback/guarded-project-development-command-entry/index.js";
import type { GuardedProjectDevelopmentLoopEntryOutput } from "../../src/adapters/project-development-feedback/guarded-project-development-loop-entry/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";
const SOURCE_PATH = "src/adapters/project-development-feedback/guarded-project-development-command-entry/index.ts";
const PACKAGE_PATH = "package.json";
const FIXTURE_ROOT = resolve("test/fixtures/project-development-feedback/guarded-command-entry");

function loopPolicy(): GuardedLoopEntryPolicy {
  return {
    contract: GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
    policyId: "guarded_loop_entry_policy_v092",
    requireFeedbackContinueAllowed: true,
    requireReadyCandidate: true,
    requireAcceptedDryRun: true,
    requireApprovedApprovalGate: true,
    requireReadyShadowBinding: true,
    allowPartialShadowLedger: true,
    requireValidSidecarArtifact: true,
    guardedEntryOnly: true,
    adapterLevelOnly: true,
    publicCommandEntry: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    finalProofBinding: false,
    finalizationAllowed: false,
    rawContentIncluded: false,
    rawContentAllowed: false,
    selectedReadHashIsProof: false,
    shadowBindingIsProofEvidence: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function stage(stageName: GuardedLoopEntryStageSummary["stageName"], stageStatus: string, auditStatus = "passed"): GuardedLoopEntryStageSummary {
  return {
    stageName,
    stageResultId: `${stageName}_result_a`,
    stageStatus,
    auditStatus,
    metadataOnly: true,
    proofEvidence: false,
    rawContentIncluded: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false
  };
}

function loopStages(overrides: Partial<Record<GuardedLoopEntryStageSummary["stageName"], GuardedLoopEntryStageSummary>> = {}): GuardedLoopEntryStageSummary[] {
  const stages: Record<GuardedLoopEntryStageSummary["stageName"], GuardedLoopEntryStageSummary> = {
    inventory: stage("inventory", "passed"),
    selected_evidence_read: stage("selected_evidence_read", "passed"),
    binding_candidate: stage("binding_candidate", "ready"),
    feedback: stage("feedback", "continue_allowed"),
    dry_run: stage("dry_run", "accepted"),
    approval_gate: stage("approval_gate", "approved"),
    shadow_binding: stage("shadow_binding", "ready"),
    shadow_ledger_binding: stage("shadow_ledger_binding", "partial"),
    sidecar_shadow_artifact: stage("sidecar_shadow_artifact", "valid")
  };
  return Object.values({ ...stages, ...overrides });
}

function loopInput(overrides: Partial<GuardedLoopEntryBuildInput> = {}): GuardedLoopEntryBuildInput {
  return {
    resultId: "guarded_loop_result_a",
    loopRunId: "loop_run_a",
    hostStepId: "host_step_a",
    hostStepKind: "repair_step",
    loopCreatedAt: CREATED_AT,
    stageSummaries: loopStages(),
    repairItems: [],
    blockedReasons: [],
    unsafeMetadataIds: [],
    rawContentCarrierIds: [],
    artifactSummaryMismatchIds: [],
    ...overrides
  };
}

function feedbackResult(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    loopResultId: "loop_run_a_result",
    status: "continue_allowed",
    nextAction: "continue",
    inventoryResultId: "inventory_result_a",
    selectedReadResultId: "selected_evidence_read_result_a",
    candidateResultId: "binding_candidate_result_a",
    candidateAuditStatus: "passed",
    repairItems: [],
    continueAllowed: true,
    finalizationAllowed: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    rawContentAllowed: false,
    ...overrides
  };
}

function loopOutput(overrides: Partial<GuardedProjectDevelopmentLoopEntryOutput> = {}): GuardedProjectDevelopmentLoopEntryOutput {
  const guardedLoopEntryResult = buildGuardedLoopEntryResult(loopPolicy(), loopInput());
  return {
    guardedLoopEntryResult,
    guardedLoopEntryAudit: auditGuardedLoopEntryResult(loopPolicy(), guardedLoopEntryResult),
    feedbackResult: feedbackResult() as GuardedProjectDevelopmentLoopEntryOutput["feedbackResult"],
    shadowArtifactOutput: {
      artifactName: "project-development-binding-shadow.json",
      artifactCreatedAt: CREATED_AT,
      artifact: { artifactName: "project-development-binding-shadow.json" },
      artifactText: "{\"artifactName\":\"project-development-binding-shadow.json\"}\n",
      artifactAudit: { status: "passed", summaryMismatchIds: [], unsafeMetadataIds: [], rawContentCarrierIds: [] }
    } as unknown as GuardedProjectDevelopmentLoopEntryOutput["shadowArtifactOutput"],
    ...overrides
  };
}

function commandInput(overrides: Partial<GuardedCommandEntryInput> = {}): GuardedCommandEntryInput {
  return {
    contract: GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    commandRunId: "guarded_command_run_a",
    loopInput: { loopRunId: "loop_run_a" },
    outputMode: "object_only",
    createdAt: CREATED_AT,
    ...overrides
  };
}

function runnerReturning(output: GuardedProjectDevelopmentLoopEntryOutput): GuardedProjectDevelopmentCommandEntryLoopRunner {
  return async () => output;
}

describe("project-development guarded command entry adapter", () => {
  it("returns deterministic JSON output for guarded_continue with sidecar shadow artifact text", async () => {
    const input = commandInput();
    const output = await runGuardedProjectDevelopmentCommandEntry(input, { loopRunner: runnerReturning(loopOutput()) });
    const text = await runGuardedProjectDevelopmentCommandEntryText(JSON.stringify(input), { loopRunner: runnerReturning(loopOutput()) });

    expect(validateGuardedCommandEntryOutput(output).guardedLoopEntryResult.status).toBe("guarded_continue");
    expect(output.shadowArtifactName).toBe("project-development-binding-shadow.json");
    expect(output.shadowArtifactText).toContain("project-development-binding-shadow.json");
    expect(output.repairPacket.status).toBe("empty");
    expect(output.blockedPacket.status).toBe("empty");
    expect(output.summary.singleObservationFlow).toBe(true);
    expect(output.safety.publicCommandEntry).toBe(true);
    expect(output.safety.proofEvidence).toBe(false);
    expect(text).toBe(JSON.stringify(output, null, 2) + "\n");
  });

  it("returns repair and blocked packets from guarded loop result metadata", async () => {
    const repairLoop = buildGuardedLoopEntryResult(
      loopPolicy(),
      loopInput({
        stageSummaries: loopStages({ feedback: stage("feedback", "repair_required") }),
        repairItems: [{ repairItemId: "repair_feedback_a", stageName: "feedback", repairReason: "repair_feedback", targetId: "feedback_result_a" }]
      })
    );
    const blockedLoop = buildGuardedLoopEntryResult(
      loopPolicy(),
      loopInput({
        hostStepKind: "finalization_attempt",
        blockedReasons: [{ blockedReasonId: "blocked_finalization_a", stageName: "feedback", blockedReason: "finalization_attempt", targetId: "host_step_a" }]
      })
    );

    const repair = await runGuardedProjectDevelopmentCommandEntry(commandInput(), {
      loopRunner: runnerReturning(loopOutput({ guardedLoopEntryResult: repairLoop, shadowArtifactOutput: undefined }))
    });
    const blocked = await runGuardedProjectDevelopmentCommandEntry(commandInput(), {
      loopRunner: runnerReturning(loopOutput({ guardedLoopEntryResult: blockedLoop, shadowArtifactOutput: undefined }))
    });

    expect(repair.guardedLoopEntryResult.status).toBe("guarded_repair");
    expect(repair.repairPacket.status).toBe("repair_required");
    expect(repair.repairPacket.reasonIds).toEqual(["repair_feedback"]);
    expect(blocked.guardedLoopEntryResult.status).toBe("guarded_blocked");
    expect(blocked.blockedPacket.status).toBe("blocked");
    expect(blocked.blockedPacket.reasonIds).toEqual(["finalization_attempt"]);
  });

  it("returns guarded_failed output for unsafe metadata without proof success or raw content", async () => {
    const failedLoop = buildGuardedLoopEntryResult(loopPolicy(), loopInput({ unsafeMetadataIds: ["unsafe_metadata_a"] }));
    const output = await runGuardedProjectDevelopmentCommandEntry(commandInput(), {
      loopRunner: runnerReturning(loopOutput({ guardedLoopEntryResult: failedLoop, shadowArtifactOutput: undefined }))
    });

    expect(output.guardedLoopEntryResult.status).toBe("guarded_failed");
    expect(output.summary.auditFailureIds).toContain("unsafe_metadata_a");
    expect(output.summary.proofSuccessClaimed).toBe(false);
    expect(output.shadowArtifactText).toBeNull();
    expect(output.guardedLoopEntryResult.rawContentCarrierIds).toEqual([]);
    expect(JSON.stringify(output)).not.toMatch(/rawBody|rawText|fileBody|evidenceContent/);
  });

  it("adds exactly one package script while preserving existing scripts", async () => {
    const packageJson = JSON.parse(await readFile(PACKAGE_PATH, "utf8")) as { scripts: Record<string, string> };

    expect(packageJson.scripts["project-development:guarded-loop"]).toBe("tsx src/adapters/project-development-feedback/guarded-project-development-command-entry/index.ts");
    expect(Object.keys(packageJson.scripts).filter((key) => key === "project-development:guarded-loop")).toHaveLength(1);
    expect(packageJson.scripts.test).toBe("vitest --run");
    expect(packageJson.scripts["benchmark:run"]).toBe("tsx test/benchmark/runners/runner.ts");
    expect(packageJson.scripts["benchmark:cross-domain"]).toBe("tsx test/benchmark/runners/cross-domain-runner.ts");
  });

  it("does not write proof artifacts, execute shell commands, invoke Continuous Integration, validate real diffs, write ledger, or close obligations", async () => {
    await runGuardedProjectDevelopmentCommandEntry(commandInput(), { loopRunner: runnerReturning(loopOutput()) });
    const source = await readFile(SOURCE_PATH, "utf8");

    expect(existsSync(resolve(FIXTURE_ROOT, "verdict.json"))).toBe(false);
    expect(existsSync(resolve(FIXTURE_ROOT, "ledger.json"))).toBe(false);
    expect(existsSync(resolve(FIXTURE_ROOT, "context-bundle.json"))).toBe(false);
    expect(source).not.toMatch(/\bwriteFile\b|\bappendFile\b|createWriteStream/);
    expect(source).not.toMatch(/\bspawn\b|\bexec\b|child_process/);
    expect(source).not.toContain("canValidateRealDiff: true");
    expect(source).not.toContain("canInvokeContinuousIntegration: true");
    expect(source).not.toContain("canWriteLedger: true");
    expect(source).not.toContain("canCloseObligations: true");
  });
});
