import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
  auditGuardedCommandEntryOutput,
  buildGuardedCommandEntryOutput,
  guardedCommandEntryAudit,
  guardedCommandEntryInput,
  guardedCommandEntryOutput,
  guardedCommandEntryOutputSummary,
  guardedCommandEntryPolicy,
  parseGuardedCommandEntryAuditText,
  parseGuardedCommandEntryInputText,
  parseGuardedCommandEntryOutputText,
  parseGuardedCommandEntryPolicyText,
  stringifyGuardedCommandEntryOutput,
  validateGuardedCommandEntryAudit,
  validateGuardedCommandEntryInput,
  validateGuardedCommandEntryOutput,
  validateGuardedCommandEntryOutputSummary,
  validateGuardedCommandEntryPolicy,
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

const CREATED_AT = "2026-07-07T00:00:00.000Z";

function policy(overrides: Partial<GuardedCommandEntryPolicy> = {}): GuardedCommandEntryPolicy {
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
    noRuntimeProofBehavior: true,
    ...overrides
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

describe("v0.93 - guarded project-development command entry contracts", () => {
  it("exports the v0.93 command contract surface from the module and central contracts", () => {
    expect(guardedCommandEntryPolicy).toBe("guardedCommandEntryPolicy");
    expect(guardedCommandEntryInput).toBe("guardedCommandEntryInput");
    expect(guardedCommandEntryOutput).toBe("guardedCommandEntryOutput");
    expect(guardedCommandEntryOutputSummary).toBe("guardedCommandEntryOutputSummary");
    expect(guardedCommandEntryAudit).toBe("guardedCommandEntryAudit");
    expect(PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION).toBe("0.93");
    expect(centralContracts.buildGuardedCommandEntryOutput).toBe(buildGuardedCommandEntryOutput);
  });

  it("builds deterministic guarded_continue command output with empty repair and blocked packets", () => {
    const output = buildGuardedCommandEntryOutput(policy(), commandInput(), loopOutput());
    const audit = auditGuardedCommandEntryOutput(policy(), output);

    expect(output.guardedLoopEntryResult.status).toBe("guarded_continue");
    expect(output.shadowArtifactName).toBe("project-development-binding-shadow.json");
    expect(output.shadowArtifactText).toContain("project-development-binding-shadow.json");
    expect(output.repairPacket.status).toBe("empty");
    expect(output.blockedPacket.status).toBe("empty");
    expect(output.summary.singleObservationFlow).toBe(true);
    expect(output.safety.publicCommandEntry).toBe(true);
    expect(output.safety.proofEvidence).toBe(false);
    expect(output.safety.canBindToProof).toBe(false);
    expect(output.safety.canWriteLedger).toBe(false);
    expect(output.safety.canCloseObligations).toBe(false);
    expect(validateGuardedCommandEntryOutput(output).commandOutputOnly).toBe(true);
    expect(validateGuardedCommandEntryAudit(audit).status).toBe("passed");
    expect(stringifyGuardedCommandEntryOutput(output)).toBe(JSON.stringify(output, null, 2) + "\n");
  });

  it("projects repair, blocked, and failed packets without claiming proof success", () => {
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
    const failedLoop = buildGuardedLoopEntryResult(loopPolicy(), loopInput({ unsafeMetadataIds: ["unsafe_metadata_a"] }));

    const repair = buildGuardedCommandEntryOutput(policy(), commandInput(), loopOutput({ guardedLoopEntryResult: repairLoop, shadowArtifactOutput: undefined }));
    const blocked = buildGuardedCommandEntryOutput(policy(), commandInput(), loopOutput({ guardedLoopEntryResult: blockedLoop, shadowArtifactOutput: undefined }));
    const failed = buildGuardedCommandEntryOutput(policy(), commandInput(), loopOutput({ guardedLoopEntryResult: failedLoop, shadowArtifactOutput: undefined }));

    expect(repair.repairPacket.status).toBe("repair_required");
    expect(repair.repairPacket.reasonIds).toEqual(["repair_feedback"]);
    expect(blocked.blockedPacket.status).toBe("blocked");
    expect(blocked.blockedPacket.reasonIds).toEqual(["finalization_attempt"]);
    expect(failed.summary.auditFailureIds).toContain("unsafe_metadata_a");
    expect(failed.summary.proofSuccessClaimed).toBe(false);
    expect(failed.shadowArtifactText).toBeNull();
  });

  it("validates parsers, output summaries, failed audits, and raw-content rejection", () => {
    const input = commandInput();
    const output = buildGuardedCommandEntryOutput(policy(), input, loopOutput());
    const unsafe = {
      ...output,
      safety: { ...output.safety, canWriteLedger: true },
      rawContent: "not allowed"
    };
    const audit = auditGuardedCommandEntryOutput(policy(), unsafe);

    expect(validateGuardedCommandEntryPolicy(policy()).publicCommandEntry).toBe(true);
    expect(validateGuardedCommandEntryInput(input).outputMode).toBe("object_only");
    expect(validateGuardedCommandEntryOutputSummary(output.summary).singleObservationFlow).toBe(true);
    expect(parseGuardedCommandEntryPolicyText(JSON.stringify(policy())).policyId).toBe("guarded_command_entry_policy_v093");
    expect(parseGuardedCommandEntryInputText(JSON.stringify(input)).commandRunId).toBe("guarded_command_run_a");
    expect(parseGuardedCommandEntryOutputText(JSON.stringify(output)).summary.guardedStatus).toBe("guarded_continue");
    expect(parseGuardedCommandEntryAuditText(JSON.stringify(audit)).status).toBe("failed");
    expect(audit.invalidBoundaryFlagIds).toContain("guarded_command_entry_safety");
    expect(audit.rawContentCarrierIds).toContain("raw_content");
    expect(() => validateGuardedCommandEntryOutput(unsafe)).toThrow(/unknown key|rawContent/);
  });
});
