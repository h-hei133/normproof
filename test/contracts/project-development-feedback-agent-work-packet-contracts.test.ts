import { createHash } from "node:crypto";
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
  buildRuntimeAdmissionEnvelope,
  type RuntimeAdmissionEnvelopeInput,
  type RuntimeAdmissionEnvelopePolicy
} from "../../src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/index.js";
import {
  AGENT_RESULT_STATUSES,
  AGENT_WORK_PACKET_CONTRACT_NAME,
  EXPECTED_AGENT_RESULT_CONTRACT_NAME,
  EXPECTED_AGENT_RESULT_CONTRACT_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
  REQUIRED_AGENT_RESULT_FIELDS,
  agentPromptProjection,
  agentWorkPacket,
  agentWorkPacketAudit,
  agentWorkPacketInput,
  agentWorkPacketPolicy,
  auditAgentWorkPacket,
  buildAgentPromptProjection,
  buildAgentWorkPacket,
  defaultAgentWorkPacketPolicy,
  parseAgentPromptProjectionText,
  parseAgentWorkPacketInputText,
  parseAgentWorkPacketPolicyText,
  parseAgentWorkPacketText,
  validateAgentPromptProjection,
  validateAgentWorkPacket,
  validateAgentWorkPacketAudit,
  validateAgentWorkPacketInput,
  validateAgentWorkPacketPolicy,
  type AgentWorkPacketInput,
  type AgentWorkPacketPolicy
} from "../../src/contracts/proof/project-development-feedback/agent-work-packet-contracts/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";

function runtimePolicy(): RuntimeAdmissionEnvelopePolicy {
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
    noRuntimeProofBehavior: true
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

function loopInput(overrides: Partial<GuardedLoopEntryBuildInput> = {}): GuardedLoopEntryBuildInput {
  return {
    resultId: "guarded_loop_result_a",
    loopRunId: "loop_run_a",
    hostStepId: "host_step_a",
    hostStepKind: "work_step",
    loopCreatedAt: CREATED_AT,
    stageSummaries: [
      stage("inventory", "passed"),
      stage("selected_evidence_read", "passed"),
      stage("binding_candidate", "ready"),
      stage("feedback", "continue_allowed"),
      stage("dry_run", "accepted"),
      stage("approval_gate", "approved"),
      stage("shadow_binding", "ready"),
      stage("shadow_ledger_binding", "partial"),
      stage("sidecar_shadow_artifact", "valid")
    ],
    repairItems: [],
    blockedReasons: [],
    unsafeMetadataIds: [],
    rawContentCarrierIds: [],
    artifactSummaryMismatchIds: [],
    ...overrides
  };
}

function guardedOutput(overrides: Partial<GuardedCommandEntryBuildLoopOutput> = {}) {
  const guardedLoopEntryResult = buildGuardedLoopEntryResult(loopPolicy(), loopInput());
  const commandInput: GuardedCommandEntryInput = {
    contract: GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    commandRunId: "guarded_command_run_a",
    loopInput: { loopRunId: "loop_run_a" },
    outputMode: "object_only",
    createdAt: CREATED_AT
  };
  return buildGuardedCommandEntryOutput(commandPolicy(), commandInput, {
    guardedLoopEntryResult,
    guardedLoopEntryAudit: auditGuardedLoopEntryResult(loopPolicy(), guardedLoopEntryResult),
    feedbackResult: {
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
    },
    shadowArtifactOutput: {
      artifactName: "project-development-binding-shadow.json",
      artifactText: "{\"artifactName\":\"project-development-binding-shadow.json\"}\n"
    },
    ...overrides
  });
}

function runtimeInput(): RuntimeAdmissionEnvelopeInput {
  return {
    contract: RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
    envelopeId: "runtime_admission_envelope_a",
    createdAt: CREATED_AT,
    guardedCommandEntryOutput: guardedOutput()
  };
}

function agentInput(overrides: Partial<AgentWorkPacketInput> = {}): AgentWorkPacketInput {
  return {
    contract: AGENT_WORK_PACKET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
    packetId: "agent_work_packet_a",
    runtimeAdmissionEnvelope: buildRuntimeAdmissionEnvelope(runtimePolicy(), runtimeInput()),
    taskSummary: "Update documentation wording and return verification evidence.",
    allowedMutationPaths: ["README.md", "docs/architecture/current-implementation-system-map.md"],
    requiredEvidenceReturnIds: ["typecheck_command", "test_command"],
    requiredVerificationClaims: ["typecheck_passed", "focused_tests_passed"],
    createdAt: CREATED_AT,
    ...overrides
  };
}

function agentPolicy(overrides: Partial<AgentWorkPacketPolicy> = {}): AgentWorkPacketPolicy {
  return defaultAgentWorkPacketPolicy(overrides);
}

describe("v0.95 - agent work packet contracts", () => {
  it("exports the v0.95 contract surface from module, domain barrel, and central contracts", () => {
    expect(agentWorkPacketPolicy).toBe("agentWorkPacketPolicy");
    expect(agentWorkPacketInput).toBe("agentWorkPacketInput");
    expect(agentWorkPacket).toBe("agentWorkPacket");
    expect(agentPromptProjection).toBe("agentPromptProjection");
    expect(agentWorkPacketAudit).toBe("agentWorkPacketAudit");
    expect(PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION).toBe("0.95");
    expect(EXPECTED_AGENT_RESULT_CONTRACT_NAME).toBe("ProjectDevelopmentAgentResultIntake");
    expect(EXPECTED_AGENT_RESULT_CONTRACT_VERSION).toBe("0.96");
    expect(domainContracts.buildAgentWorkPacket).toBe(buildAgentWorkPacket);
    expect(centralContracts.buildAgentWorkPacket).toBe(buildAgentWorkPacket);
  });

  it("validates policy, input, packet, prompt projection, audit, and deterministic JSON parsers", () => {
    const policy = agentPolicy();
    const input = agentInput();
    const packet = buildAgentWorkPacket(policy, input);
    const projection = buildAgentPromptProjection(packet);
    const audit = auditAgentWorkPacket(policy, packet, projection);

    expect(validateAgentWorkPacketPolicy(policy).jsonPacketIsTruth).toBe(true);
    expect(validateAgentWorkPacketInput(input).packetId).toBe("agent_work_packet_a");
    expect(validateAgentWorkPacket(packet).packetStatus).toBe("ready_for_agent");
    expect(validateAgentPromptProjection(projection).promptDerivedFromPacket).toBe(true);
    expect(validateAgentWorkPacketAudit(audit).status).toBe("passed");
    expect(parseAgentWorkPacketPolicyText(JSON.stringify(policy)).policyId).toBe("agent_work_packet_policy_v095");
    expect(parseAgentWorkPacketInputText(JSON.stringify(input)).packetId).toBe("agent_work_packet_a");
    expect(parseAgentWorkPacketText(JSON.stringify(packet)).sourceEnvelopeId).toBe("runtime_admission_envelope_a");
    expect(parseAgentPromptProjectionText(JSON.stringify(projection)).packetId).toBe("agent_work_packet_a");
  });

  it("preserves v0.96 intake fields, result statuses, evidence ids, mutation paths, and verification claims", () => {
    const packet = buildAgentWorkPacket(agentPolicy(), agentInput());

    expect(packet.expectedResultContract).toEqual({
      contract: "ProjectDevelopmentAgentResultIntake",
      version: "0.96"
    });
    expect(packet.requiredResultFields).toEqual([...REQUIRED_AGENT_RESULT_FIELDS]);
    expect(packet.allowedResultStatuses).toEqual([...AGENT_RESULT_STATUSES]);
    expect(packet.requiredEvidenceReturnIds).toEqual(["typecheck_command", "test_command"]);
    expect(packet.allowedMutationPaths).toEqual(["README.md", "docs/architecture/current-implementation-system-map.md"]);
    expect(packet.requiredVerificationClaims).toEqual(["typecheck_passed", "focused_tests_passed"]);
  });

  it("maps runtime admission status to packet status", () => {
    const base = agentInput();
    expect(buildAgentWorkPacket(agentPolicy(), base).packetStatus).toBe("ready_for_agent");
    expect(buildAgentWorkPacket(agentPolicy(), { ...base, runtimeAdmissionEnvelope: { ...base.runtimeAdmissionEnvelope, admissionStatus: "repair", allowedHostSignals: { ...base.runtimeAdmissionEnvelope.allowedHostSignals, admissionStatus: "repair" }, sourceGuardedStatus: "guarded_repair", requiredHostActions: ["repair_required"], summary: { ...base.runtimeAdmissionEnvelope.summary, admissionStatus: "repair", requiredHostActions: ["repair_required"] } } }).packetStatus).toBe("repair_packet_ready");
    expect(buildAgentWorkPacket(agentPolicy(), { ...base, runtimeAdmissionEnvelope: { ...base.runtimeAdmissionEnvelope, admissionStatus: "blocked", allowedHostSignals: { ...base.runtimeAdmissionEnvelope.allowedHostSignals, admissionStatus: "blocked" }, sourceGuardedStatus: "guarded_blocked", requiredHostActions: ["stop_required"], summary: { ...base.runtimeAdmissionEnvelope.summary, admissionStatus: "blocked", requiredHostActions: ["stop_required"] } } }).packetStatus).toBe("blocked_packet");
    expect(buildAgentWorkPacket(agentPolicy(), { ...base, runtimeAdmissionEnvelope: { ...base.runtimeAdmissionEnvelope, admissionStatus: "failed", allowedHostSignals: { ...base.runtimeAdmissionEnvelope.allowedHostSignals, admissionStatus: "failed" }, sourceGuardedStatus: "guarded_failed", requiredHostActions: ["failure_review_required"], summary: { ...base.runtimeAdmissionEnvelope.summary, admissionStatus: "failed", requiredHostActions: ["failure_review_required"] } } }).packetStatus).toBe("failed_packet");
  });

  it("builds deterministic prompt projection only from packet fields with stable hash", () => {
    const packet = buildAgentWorkPacket(agentPolicy(), agentInput());
    const first = buildAgentPromptProjection(packet);
    const second = buildAgentPromptProjection(packet);

    expect(first).toEqual(second);
    expect(first.promptHashValue).toBe(createHash("sha256").update(first.promptText, "utf8").digest("hex"));
    expect(first.noExtraTaskSemantics).toBe(true);
    expect(first.promptText).toContain(packet.taskSummary);
    expect(first.promptText).toContain(packet.admissionStatus);
    expect(first.promptText).toContain(packet.nextAction);
    for (const field of packet.requiredResultFields) expect(first.promptText).toContain(field);
    for (const status of packet.allowedResultStatuses) expect(first.promptText).toContain(status);
  });

  it("rejects prompt projections whose hash does not match prompt text", () => {
    const projection = buildAgentPromptProjection(buildAgentWorkPacket(agentPolicy(), agentInput()));

    expect(() =>
      validateAgentPromptProjection({
        ...projection,
        promptHashValue: "0".repeat(64)
      })
    ).toThrow("promptHashValue must match promptText");
  });

  it("keeps all proof boundary flags false and fails audit for unsafe boundary flags", () => {
    const policy = agentPolicy();
    const packet = buildAgentWorkPacket(policy, agentInput());
    const projection = buildAgentPromptProjection(packet);
    const unsafeAudit = auditAgentWorkPacket(policy, { ...packet, proofBoundary: { ...packet.proofBoundary, canExecuteAgent: true } }, projection);

    expect(Object.values(packet.proofBoundary).every((value) => value === false)).toBe(true);
    expect(Object.values(projection.proofBoundary).every((value) => value === false)).toBe(true);
    expect(packet.currentBehaviorUnchanged).toBe(true);
    expect(packet.proofSurfaceBehaviorUnchanged).toBe(true);
    expect(packet.noRuntimeProofBehavior).toBe(true);
    expect(unsafeAudit.status).toBe("failed");
    expect(unsafeAudit.auditFailureIds).toContain("unsafe_boundary_flags");
  });

  it("covers deterministic v0.93 guarded command to v0.94 envelope to v0.95 packet and projection", () => {
    const guarded = guardedOutput();
    const envelope = buildRuntimeAdmissionEnvelope(runtimePolicy(), { ...runtimeInput(), guardedCommandEntryOutput: guarded });
    const packet = buildAgentWorkPacket(agentPolicy(), agentInput({ runtimeAdmissionEnvelope: envelope }));
    const projection = buildAgentPromptProjection(packet);

    expect(guarded.summary.guardedStatus).toBe("guarded_continue");
    expect(envelope.admissionStatus).toBe("continue");
    expect(packet.sourceCommandRunId).toBe("guarded_command_run_a");
    expect(packet.packetStatus).toBe("ready_for_agent");
    expect(projection.packetId).toBe(packet.packetId);
  });
});
