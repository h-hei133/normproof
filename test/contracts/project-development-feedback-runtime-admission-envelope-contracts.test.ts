import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import * as domainContracts from "../../src/contracts/proof/project-development-feedback/index.js";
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
  PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
  RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME,
  auditRuntimeAdmissionEnvelope,
  buildRuntimeAdmissionEnvelope,
  parseRuntimeAdmissionEnvelopeAuditText,
  parseRuntimeAdmissionEnvelopeInputText,
  parseRuntimeAdmissionEnvelopePolicyText,
  parseRuntimeAdmissionEnvelopeSummaryText,
  parseRuntimeAdmissionEnvelopeText,
  runtimeAdmissionEnvelope,
  runtimeAdmissionEnvelopeAudit,
  runtimeAdmissionEnvelopeInput,
  runtimeAdmissionEnvelopePolicy,
  runtimeAdmissionEnvelopeSummary,
  validateRuntimeAdmissionEnvelope,
  validateRuntimeAdmissionEnvelopeAudit,
  validateRuntimeAdmissionEnvelopeInput,
  validateRuntimeAdmissionEnvelopePolicy,
  validateRuntimeAdmissionEnvelopeSummary,
  type RuntimeAdmissionEnvelopeInput,
  type RuntimeAdmissionEnvelopePolicy
} from "../../src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";

function runtimePolicy(overrides: Partial<RuntimeAdmissionEnvelopePolicy> = {}): RuntimeAdmissionEnvelopePolicy {
  return {
    contract: RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
    policyId: "runtime_admission_envelope_policy_v094",
    deterministicJson: true,
    requiresGuardedCommandEntryOutput: true,
    agentWorkPacketReady: true,
    proofBoundary: {
      proofEvidence: false,
      canBindToProof: false,
      canWriteLedger: false,
      canCloseObligations: false,
      finalProofBinding: false,
      finalizationAllowed: false,
      canExecuteCommand: false,
      canValidateCommandOutput: false,
      canValidateDiff: false,
      canInvokeContinuousIntegration: false,
      rawContentIncluded: false,
      rawContentAllowed: false,
      selectedReadHashIsProof: false,
      shadowBindingIsProofEvidence: false
    },
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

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

function guardedOutput(overrides: Partial<GuardedCommandEntryBuildLoopOutput> = {}) {
  return buildGuardedCommandEntryOutput(commandPolicy(), commandInput(), loopOutput(overrides));
}

function runtimeInput(overrides: Partial<RuntimeAdmissionEnvelopeInput> = {}): RuntimeAdmissionEnvelopeInput {
  return {
    contract: RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
    envelopeId: "runtime_admission_envelope_a",
    createdAt: CREATED_AT,
    guardedCommandEntryOutput: guardedOutput(),
    ...overrides
  };
}

describe("v0.94 - runtime admission envelope contracts", () => {
  it("exports the v0.94 runtime admission contract surface from module, domain barrel, and central contracts", () => {
    expect(runtimeAdmissionEnvelopePolicy).toBe("runtimeAdmissionEnvelopePolicy");
    expect(runtimeAdmissionEnvelopeInput).toBe("runtimeAdmissionEnvelopeInput");
    expect(runtimeAdmissionEnvelope).toBe("runtimeAdmissionEnvelope");
    expect(runtimeAdmissionEnvelopeSummary).toBe("runtimeAdmissionEnvelopeSummary");
    expect(runtimeAdmissionEnvelopeAudit).toBe("runtimeAdmissionEnvelopeAudit");
    expect(PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION).toBe("0.94");
    expect(domainContracts.buildRuntimeAdmissionEnvelope).toBe(buildRuntimeAdmissionEnvelope);
    expect(centralContracts.buildRuntimeAdmissionEnvelope).toBe(buildRuntimeAdmissionEnvelope);
  });

  it("validates policy, input, envelope, summary, audit, and deterministic JSON parsers", () => {
    const policy = runtimePolicy();
    const input = runtimeInput();
    const envelope = buildRuntimeAdmissionEnvelope(policy, input);
    const audit = auditRuntimeAdmissionEnvelope(policy, envelope);

    expect(validateRuntimeAdmissionEnvelopePolicy(policy).agentWorkPacketReady).toBe(true);
    expect(validateRuntimeAdmissionEnvelopeInput(input).guardedCommandEntryOutput.commandRunId).toBe("guarded_command_run_a");
    expect(validateRuntimeAdmissionEnvelope(envelope).admissionStatus).toBe("continue");
    expect(validateRuntimeAdmissionEnvelopeSummary(envelope.summary).proofEvidence).toBe(false);
    expect(validateRuntimeAdmissionEnvelopeAudit(audit).status).toBe("passed");
    expect(parseRuntimeAdmissionEnvelopePolicyText(JSON.stringify(policy)).policyId).toBe("runtime_admission_envelope_policy_v094");
    expect(parseRuntimeAdmissionEnvelopeInputText(JSON.stringify(input)).envelopeId).toBe("runtime_admission_envelope_a");
    expect(parseRuntimeAdmissionEnvelopeText(JSON.stringify(envelope)).admissionStatus).toBe("continue");
    expect(parseRuntimeAdmissionEnvelopeSummaryText(JSON.stringify(envelope.summary)).stageIdCount).toBe(9);
    expect(parseRuntimeAdmissionEnvelopeAuditText(JSON.stringify(audit)).status).toBe("passed");
  });

  it("maps guarded status values to stable admission status values and host actions", () => {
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

    const continued = buildRuntimeAdmissionEnvelope(runtimePolicy(), runtimeInput());
    const repair = buildRuntimeAdmissionEnvelope(runtimePolicy(), runtimeInput({ guardedCommandEntryOutput: guardedOutput({ guardedLoopEntryResult: repairLoop, shadowArtifactOutput: undefined }) }));
    const blocked = buildRuntimeAdmissionEnvelope(runtimePolicy(), runtimeInput({ guardedCommandEntryOutput: guardedOutput({ guardedLoopEntryResult: blockedLoop, shadowArtifactOutput: undefined }) }));
    const failed = buildRuntimeAdmissionEnvelope(runtimePolicy(), runtimeInput({ guardedCommandEntryOutput: guardedOutput({ guardedLoopEntryResult: failedLoop, shadowArtifactOutput: undefined }) }));

    expect(continued.admissionStatus).toBe("continue");
    expect(continued.requiredHostActions).toEqual(["continue_allowed"]);
    expect(repair.admissionStatus).toBe("repair");
    expect(repair.requiredHostActions).toEqual(["repair_required"]);
    expect(blocked.admissionStatus).toBe("blocked");
    expect(blocked.requiredHostActions).toEqual(["stop_required"]);
    expect(failed.admissionStatus).toBe("failed");
    expect(failed.requiredHostActions).toEqual(["failure_review_required"]);
  });

  it("preserves repair ids, blocked ids, stage ids, shadow availability, and denied proof signals", () => {
    const repairLoop = buildGuardedLoopEntryResult(
      loopPolicy(),
      loopInput({
        stageSummaries: loopStages({ feedback: stage("feedback", "repair_required") }),
        repairItems: [{ repairItemId: "repair_feedback_a", stageName: "feedback", repairReason: "repair_feedback", targetId: "feedback_result_a" }]
      })
    );
    const envelope = buildRuntimeAdmissionEnvelope(runtimePolicy(), runtimeInput({ guardedCommandEntryOutput: guardedOutput({ guardedLoopEntryResult: repairLoop }) }));

    expect(envelope.repairIds).toEqual(["repair_feedback"]);
    expect(envelope.blockedIds).toEqual([]);
    expect(envelope.stageIds.inventory).toBe("inventory_result_a");
    expect(envelope.allowedHostSignals.stageIds.feedback).toBe("feedback_result_a");
    expect(envelope.shadowArtifactAvailable).toBe(true);
    expect(envelope.deniedProofSignals).toEqual([
      "proof_evidence",
      "proof_binding",
      "ledger_writing",
      "obligation_closure",
      "command_execution",
      "command_output_validation",
      "diff_validation",
      "continuous_integration_invocation",
      "finalization"
    ]);
  });

  it("keeps all proof boundary flags false and fails audit for unsafe boundary flags", () => {
    const envelope = buildRuntimeAdmissionEnvelope(runtimePolicy(), runtimeInput());
    const unsafe = {
      ...envelope,
      proofBoundary: { ...envelope.proofBoundary, canWriteLedger: true }
    };
    const audit = auditRuntimeAdmissionEnvelope(runtimePolicy(), unsafe);

    expect(Object.values(envelope.proofBoundary).every((value) => value === false)).toBe(true);
    expect(envelope.currentBehaviorUnchanged).toBe(true);
    expect(envelope.proofSurfaceBehaviorUnchanged).toBe(true);
    expect(envelope.noRuntimeProofBehavior).toBe(true);
    expect(audit.status).toBe("failed");
    expect(audit.invalidBoundaryFlagIds).toContain("runtime_admission_envelope_proof_boundary");
    expect(audit.proofBoundary.canWriteLedger).toBe(false);
  });

  it("rejects mismatched source status mappings and incomplete denied proof signals", () => {
    const envelope = buildRuntimeAdmissionEnvelope(runtimePolicy(), runtimeInput());

    expect(() =>
      validateRuntimeAdmissionEnvelope({
        ...envelope,
        admissionStatus: "failed",
        allowedHostSignals: { ...envelope.allowedHostSignals, admissionStatus: "failed" },
        summary: { ...envelope.summary, admissionStatus: "failed" }
      })
    ).toThrow(/admissionStatus must match sourceGuardedStatus/);
    expect(() =>
      validateRuntimeAdmissionEnvelope({
        ...envelope,
        deniedProofSignals: envelope.deniedProofSignals.filter((signal) => signal !== "ledger_writing"),
        summary: {
          ...envelope.summary,
          deniedProofSignals: envelope.summary.deniedProofSignals.filter((signal) => signal !== "ledger_writing")
        }
      })
    ).toThrow(/denied proof signals/);
  });

  it("rejects required host actions that do not match admission status", () => {
    const envelope = buildRuntimeAdmissionEnvelope(runtimePolicy(), runtimeInput());

    expect(() =>
      validateRuntimeAdmissionEnvelope({
        ...envelope,
        requiredHostActions: ["repair_required"],
        summary: { ...envelope.summary, requiredHostActions: ["repair_required"] }
      })
    ).toThrow(/requiredHostActions must match admissionStatus/);
    expect(() =>
      validateRuntimeAdmissionEnvelope({
        ...envelope,
        summary: { ...envelope.summary, requiredHostActions: ["repair_required"] }
      })
    ).toThrow(/summary.requiredHostActions must match admissionStatus/);
  });
});
