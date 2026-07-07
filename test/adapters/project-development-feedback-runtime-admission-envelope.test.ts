import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
  buildGuardedCommandEntryOutput,
  type GuardedCommandEntryBuildLoopOutput,
  type GuardedCommandEntryInput,
  type GuardedCommandEntryPolicy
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
  validateRuntimeAdmissionEnvelope,
  validateRuntimeAdmissionEnvelopeAudit
} from "../../src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/index.js";
import {
  buildProjectDevelopmentRuntimeAdmissionEnvelope
} from "../../src/adapters/project-development-feedback/runtime-admission-envelope/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";
const SOURCE_PATH = "src/adapters/project-development-feedback/runtime-admission-envelope/index.ts";

function commandPolicy(): GuardedCommandEntryPolicy {
  return {
    contract: GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    policyId: "guarded_command_entry_policy_v093",
    deterministicJson: true,
    requireSingleObservationFlow: true,
    allowStdout: true,
    publicCommandEntry: true,
    guardedEntryOnly: true,
    commandOutputOnly: true,
    proofEvidence: false,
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
    hostStepKind: "work_step",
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

function commandInput(): GuardedCommandEntryInput {
  return {
    contract: GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    commandRunId: "guarded_command_run_a",
    loopInput: { loopRunId: "loop_run_a" },
    outputMode: "object_only",
    createdAt: CREATED_AT
  };
}

function feedbackResult(): Record<string, unknown> {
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
    rawContentAllowed: false
  };
}

function loopOutput(overrides: Partial<GuardedCommandEntryBuildLoopOutput> = {}): GuardedCommandEntryBuildLoopOutput {
  const guardedLoopEntryResult = buildGuardedLoopEntryResult(loopPolicy(), loopInput());
  return {
    guardedLoopEntryResult,
    guardedLoopEntryAudit: auditGuardedLoopEntryResult(loopPolicy(), guardedLoopEntryResult),
    feedbackResult: feedbackResult(),
    shadowArtifactOutput: {
      artifactName: "project-development-binding-shadow.json",
      artifactText: "{\"artifactName\":\"project-development-binding-shadow.json\"}\n"
    },
    ...overrides
  };
}

function guardedOutput(overrides: Partial<GuardedCommandEntryBuildLoopOutput> = {}) {
  return buildGuardedCommandEntryOutput(commandPolicy(), commandInput(), loopOutput(overrides));
}

describe("project-development runtime admission envelope adapter", () => {
  it("returns deterministic envelope and audit from v0.93 guarded command output", () => {
    const first = buildProjectDevelopmentRuntimeAdmissionEnvelope({
      guardedCommandEntryOutput: guardedOutput(),
      envelopeId: "runtime_admission_envelope_a",
      createdAt: CREATED_AT
    });
    const second = buildProjectDevelopmentRuntimeAdmissionEnvelope({
      guardedCommandEntryOutput: guardedOutput(),
      envelopeId: "runtime_admission_envelope_a",
      createdAt: CREATED_AT
    });

    expect(validateRuntimeAdmissionEnvelope(first.envelope).admissionStatus).toBe("continue");
    expect(validateRuntimeAdmissionEnvelopeAudit(first.audit).status).toBe("passed");
    expect(first.envelope.commandRunId).toBe("guarded_command_run_a");
    expect(first.envelope.allowedHostSignals).toEqual({
      admissionStatus: "continue",
      nextAction: "continue",
      repairIds: [],
      blockedIds: [],
      stageIds: first.envelope.stageIds,
      shadowArtifactAvailable: true
    });
    expect(first).toEqual(second);
  });

  it("preserves repair and blocked reason ids from guarded command packets", () => {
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

    const repair = buildProjectDevelopmentRuntimeAdmissionEnvelope({
      guardedCommandEntryOutput: guardedOutput({ guardedLoopEntryResult: repairLoop, shadowArtifactOutput: undefined }),
      envelopeId: "runtime_admission_envelope_repair",
      createdAt: CREATED_AT
    });
    const blocked = buildProjectDevelopmentRuntimeAdmissionEnvelope({
      guardedCommandEntryOutput: guardedOutput({ guardedLoopEntryResult: blockedLoop, shadowArtifactOutput: undefined }),
      envelopeId: "runtime_admission_envelope_blocked",
      createdAt: CREATED_AT
    });

    expect(repair.envelope.admissionStatus).toBe("repair");
    expect(repair.envelope.repairIds).toEqual(["repair_feedback"]);
    expect(repair.envelope.shadowArtifactAvailable).toBe(false);
    expect(blocked.envelope.admissionStatus).toBe("blocked");
    expect(blocked.envelope.blockedIds).toEqual(["finalization_attempt"]);
  });

  it("does not import runtime, engine, policy, manifest, command execution, file artifact writers, or Continuous Integration APIs", async () => {
    const source = await readFile(SOURCE_PATH, "utf8");

    expect(source).not.toMatch(/from "\.\.\/\.\.\/\.\.\/runtime|from "\.\.\/\.\.\/\.\.\/engine|from "\.\.\/\.\.\/\.\.\/policy|from "\.\.\/\.\.\/\.\.\/manifest/);
    expect(source).not.toMatch(/\bspawn\b|\bexec\b|child_process/);
    expect(source).not.toMatch(/\breadFile\b|\bwriteFile\b|\bappendFile\b|createWriteStream/);
    expect(source).not.toContain("canExecuteCommand: true");
    expect(source).not.toContain("canValidateCommandOutput: true");
    expect(source).not.toContain("canValidateDiff: true");
    expect(source).not.toContain("canInvokeContinuousIntegration: true");
    expect(source).not.toContain("canWriteLedger: true");
    expect(source).not.toContain("canCloseObligations: true");
  });
});
