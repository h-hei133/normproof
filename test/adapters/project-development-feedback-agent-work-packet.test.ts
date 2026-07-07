import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
  buildGuardedCommandEntryOutput,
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
  type RuntimeAdmissionEnvelopePolicy
} from "../../src/contracts/proof/project-development-feedback/runtime-admission-envelope-contracts/index.js";
import {
  validateAgentPromptProjection,
  validateAgentWorkPacket,
  validateAgentWorkPacketAudit
} from "../../src/contracts/proof/project-development-feedback/agent-work-packet-contracts/index.js";
import {
  buildProjectDevelopmentAgentWorkPacket
} from "../../src/adapters/project-development-feedback/agent-work-packet/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";
const SOURCE_PATH = "src/adapters/project-development-feedback/agent-work-packet/index.ts";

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

function stage(stageName: GuardedLoopEntryStageSummary["stageName"], stageStatus: string): GuardedLoopEntryStageSummary {
  return {
    stageName,
    stageResultId: `${stageName}_result_a`,
    stageStatus,
    auditStatus: "passed",
    metadataOnly: true,
    proofEvidence: false,
    rawContentIncluded: false,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false
  };
}

function loopInput(): GuardedLoopEntryBuildInput {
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
    artifactSummaryMismatchIds: []
  };
}

function runtimeEnvelope() {
  const guardedLoopEntryResult = buildGuardedLoopEntryResult(loopPolicy(), loopInput());
  const commandInput: GuardedCommandEntryInput = {
    contract: GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_COMMAND_ENTRY_VERSION,
    commandRunId: "guarded_command_run_a",
    loopInput: { loopRunId: "loop_run_a" },
    outputMode: "object_only",
    createdAt: CREATED_AT
  };
  const guarded = buildGuardedCommandEntryOutput(commandPolicy(), commandInput, {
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
    }
  });
  return buildRuntimeAdmissionEnvelope(runtimePolicy(), {
    contract: RUNTIME_ADMISSION_ENVELOPE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_ADMISSION_ENVELOPE_VERSION,
    envelopeId: "runtime_admission_envelope_a",
    createdAt: CREATED_AT,
    guardedCommandEntryOutput: guarded
  });
}

describe("project-development agent work packet adapter", () => {
  it("returns deterministic packet, prompt projection, and audit from v0.94 runtime admission envelope", () => {
    const input = {
      runtimeAdmissionEnvelope: runtimeEnvelope(),
      packetId: "agent_work_packet_a",
      taskSummary: "Update documentation wording and return verification evidence.",
      allowedMutationPaths: ["README.md", "STRUCTURE.md"],
      requiredEvidenceReturnIds: ["typecheck_command", "test_command"],
      requiredVerificationClaims: ["typecheck_passed", "focused_tests_passed"],
      createdAt: CREATED_AT
    };
    const first = buildProjectDevelopmentAgentWorkPacket(input);
    const second = buildProjectDevelopmentAgentWorkPacket(input);

    expect(first).toEqual(second);
    expect(validateAgentWorkPacket(first.packet).packetStatus).toBe("ready_for_agent");
    expect(validateAgentPromptProjection(first.promptProjection).packetId).toBe("agent_work_packet_a");
    expect(validateAgentWorkPacketAudit(first.audit).status).toBe("passed");
    expect(first.packet.sourceEnvelopeId).toBe("runtime_admission_envelope_a");
    expect(first.packet.sourceCommandRunId).toBe("guarded_command_run_a");
    expect(first.packet.requiredEvidenceReturnIds).toEqual(["typecheck_command", "test_command"]);
    expect(first.packet.allowedMutationPaths).toEqual(["README.md", "STRUCTURE.md"]);
    expect(first.packet.requiredVerificationClaims).toEqual(["typecheck_passed", "focused_tests_passed"]);
  });

  it("does not import runtime, engine, policy, manifest, command execution, file artifact writer, or CI APIs", async () => {
    const source = await readFile(SOURCE_PATH, "utf8");

    expect(source).not.toContain("../../runtime/");
    expect(source).not.toContain("../../engine/");
    expect(source).not.toContain("../../policy/");
    expect(source).not.toContain("../../manifest/");
    expect(source).not.toContain("child_process");
    expect(source).not.toContain("spawn(");
    expect(source).not.toContain("execFile(");
    expect(source).not.toContain("writeFile");
    expect(source).not.toContain("benchmark:cross-domain");
  });
});
