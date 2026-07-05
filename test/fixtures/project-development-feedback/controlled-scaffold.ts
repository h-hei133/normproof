import { HOST_FEEDBACK_CONTRACT_VERSION } from "../../../src/contracts/proof/host-feedback-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
  type ProjectDevelopmentFeedbackProfile
} from "../../../src/contracts/proof/project-development-feedback-profile-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
  type HostFeedbackSession,
  type HostFeedbackStepSubmission
} from "../../../src/contracts/proof/project-development-feedback/adapter-boundary-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
  type EvidenceHandoffBundle
} from "../../../src/contracts/proof/project-development-feedback/evidence-handoff-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION
} from "../../../src/contracts/proof/project-development-feedback/active-integration-decision-gate.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
  type ProjectDevelopmentActiveIntegrationDesignProposalResult
} from "../../../src/contracts/proof/project-development-feedback/active-integration-design-proposal/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
  type ActiveIntegrationReplayEvent,
  type ActiveIntegrationReplayEventKind,
  type ProjectDevelopmentActiveIntegrationReplayInput
} from "../../../src/contracts/proof/project-development-feedback/active-integration-replay-harness/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
  type ControlledScaffoldObservation
} from "../../../src/contracts/proof/project-development-feedback/controlled-active-integration-scaffold/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
  type ProjectDevelopmentHostAdapterInvocationInput
} from "../../../src/contracts/proof/project-development-feedback/host-adapter-invocation-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
  type ProjectDevelopmentRuntimeSafetyReadinessResult
} from "../../../src/contracts/proof/project-development-feedback/runtime-safety-readiness-gate/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
  type ProjectDevelopmentDogfoodScenarioInput
} from "../../../src/contracts/proof/project-development-feedback/self-development-dogfood-scenario.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
  type ControlledScaffoldIntakeInput
} from "../../../src/contracts/proof/project-development-feedback/controlled-scaffold-intake-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
  type ControlledScaffoldRuntimeRunResult
} from "../../../src/contracts/proof/project-development-feedback/controlled-scaffold-runtime-run-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
  type ControlledScaffoldResumeInput
} from "../../../src/contracts/proof/project-development-feedback/controlled-scaffold-resume-contracts/index.js";

const expectedEventKinds: ActiveIntegrationReplayEventKind[] = [
  "design_proposal_ready",
  "adapter_invocation_ready",
  "observation_batch_ready",
  "submission_mapping_ready",
  "dogfood_initial_repair",
  "dogfood_after_typecheck_repair",
  "dogfood_final_continue",
  "decision_ready"
];

type IntakeFixtureKind = "intake" | "runtime";
type RuntimeResultFixtureKind = "resume" | "dryRun" | "reviewSummary";

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function controlledScaffoldFeedbackProfile(): ProjectDevelopmentFeedbackProfile {
  return {
    profileVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
    profileId: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
    domain: "project-development",
    status: "profile_only",
    hostFeedbackContractVersion: HOST_FEEDBACK_CONTRACT_VERSION,
    noRuntimeProofBehavior: true,
    currentBenchmarkTotalsUnchanged: true,
    obligations: [
      {
        id: "typecheck_evidence_present",
        severity: "blocking",
        description: "Typecheck command and exit code evidence are present as compact metadata.",
        evidenceRequirementIds: ["typecheck_command", "typecheck_exit_code"],
        feedbackTemplateIds: ["missing_typecheck_evidence"],
        machineCheckCandidate: true,
        humanReviewRequired: false,
        currentEnforcement: "none"
      },
      {
        id: "test_evidence_present",
        severity: "blocking",
        description: "Test command and exit code evidence are present as compact metadata.",
        evidenceRequirementIds: ["test_command", "test_exit_code"],
        feedbackTemplateIds: ["missing_test_evidence"],
        machineCheckCandidate: true,
        humanReviewRequired: false,
        currentEnforcement: "none"
      },
      {
        id: "benchmark_evidence_present",
        severity: "blocking",
        description: "Benchmark command and exit code evidence are present as compact metadata.",
        evidenceRequirementIds: ["benchmark_command", "benchmark_exit_code"],
        feedbackTemplateIds: ["missing_benchmark_evidence"],
        machineCheckCandidate: true,
        humanReviewRequired: false,
        currentEnforcement: "none"
      }
    ],
    evidenceRequirements: [
      {
        id: "typecheck_command",
        evidenceKind: "command",
        authority: "A0",
        compactOnly: true,
        rawContentAllowed: false,
        description: "Command name used for typecheck evidence."
      },
      {
        id: "typecheck_exit_code",
        evidenceKind: "exit_code",
        authority: "A0",
        compactOnly: true,
        rawContentAllowed: false,
        description: "Exit code summary for typecheck evidence."
      },
      {
        id: "test_command",
        evidenceKind: "command",
        authority: "A0",
        compactOnly: true,
        rawContentAllowed: false,
        description: "Command name used for test evidence."
      },
      {
        id: "test_exit_code",
        evidenceKind: "exit_code",
        authority: "A0",
        compactOnly: true,
        rawContentAllowed: false,
        description: "Exit code summary for test evidence."
      },
      {
        id: "benchmark_command",
        evidenceKind: "command",
        authority: "A0",
        compactOnly: true,
        rawContentAllowed: false,
        description: "Command name used for benchmark evidence."
      },
      {
        id: "benchmark_exit_code",
        evidenceKind: "exit_code",
        authority: "A0",
        compactOnly: true,
        rawContentAllowed: false,
        description: "Exit code summary for benchmark evidence."
      }
    ],
    feedbackTemplates: [
      {
        id: "missing_typecheck_evidence",
        obligationId: "typecheck_evidence_present",
        severity: "blocking",
        reasonCode: "missing_typecheck_evidence",
        message: "Typecheck command or exit code evidence is missing.",
        missingEvidenceIds: ["typecheck_command", "typecheck_exit_code"],
        repairInstruction: "Attach compact typecheck command and exit code metadata.",
        resumeHint: "Retry after compact typecheck evidence is present.",
        requiresHumanApproval: false
      },
      {
        id: "missing_test_evidence",
        obligationId: "test_evidence_present",
        severity: "blocking",
        reasonCode: "missing_test_evidence",
        message: "Test command or exit code evidence is missing.",
        missingEvidenceIds: ["test_command", "test_exit_code"],
        repairInstruction: "Attach compact test command and exit code metadata.",
        resumeHint: "Retry after compact test evidence is present.",
        requiresHumanApproval: false
      },
      {
        id: "missing_benchmark_evidence",
        obligationId: "benchmark_evidence_present",
        severity: "blocking",
        reasonCode: "missing_benchmark_evidence",
        message: "Benchmark command or exit code evidence is missing.",
        missingEvidenceIds: ["benchmark_command", "benchmark_exit_code"],
        repairInstruction: "Attach compact benchmark command and exit code metadata.",
        resumeHint: "Retry after compact benchmark evidence is present.",
        requiresHumanApproval: false
      }
    ],
    activationPolicy: {
      metadataOnly: true,
      activeProjectDevelopmentEnforcement: false,
      futureHostFeedbackLoopIntegrationRequired: true,
      compactEvidencePointersOnly: true,
      currentBenchmarkTotalsUnchanged: true,
      note: "Profile fixture is compact metadata for controlled scaffold tests."
    }
  };
}

export function controlledScaffoldHostFeedbackSession(): HostFeedbackSession {
  return {
    boundaryVersion: PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
    sessionId: "project-development-session-1",
    runId: "project-development-run-1",
    loopId: "project-development-loop-1",
    profileId: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
    profileVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
    hostFeedbackContractVersion: HOST_FEEDBACK_CONTRACT_VERSION,
    status: "open",
    createdAt: "2026-07-03T00:00:00.000Z",
    noRuntimeProofBehavior: true
  };
}

export function controlledScaffoldInitialSubmission(): HostFeedbackStepSubmission {
  return {
    boundaryVersion: PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION,
    submissionId: "project-development-dogfood-submission-1",
    sessionId: "project-development-session-1",
    submissionIndex: 0,
    request: {
      contract: "normproof.host-feedback-loop",
      version: HOST_FEEDBACK_CONTRACT_VERSION,
      requestId: "project-development-dogfood-request-1",
      runId: "project-development-run-1",
      loopId: "project-development-loop-1",
      stepIndex: 1,
      intent: "repair_attempt",
      taskText: "Add a focused NormProof contract change.",
      allowsMutation: true,
      evidenceSummary: [
        { evidenceId: "changed_files", present: true, authority: "A0", sourceKind: "filesystem", status: "present", estimatedBytes: 128 },
        { evidenceId: "typecheck_command", present: false, authority: "A0", sourceKind: "command", status: "missing", estimatedBytes: 0 },
        { evidenceId: "typecheck_exit_code", present: false, authority: "A0", sourceKind: "command", status: "missing", estimatedBytes: 0 },
        { evidenceId: "test_command", present: false, authority: "A0", sourceKind: "command", status: "missing", estimatedBytes: 0 },
        { evidenceId: "test_exit_code", present: false, authority: "A0", sourceKind: "command", status: "missing", estimatedBytes: 0 },
        { evidenceId: "benchmark_command", present: false, authority: "A0", sourceKind: "command", status: "missing", estimatedBytes: 0 },
        { evidenceId: "benchmark_exit_code", present: false, authority: "A0", sourceKind: "command", status: "missing", estimatedBytes: 0 }
      ],
      openObligationIds: [
        "typecheck_evidence_present",
        "test_evidence_present",
        "benchmark_evidence_present"
      ],
      hostClaim: {
        completionClaimed: false,
        claimStatus: "partial",
        summary: "Changed files are present, but compact verification evidence is missing."
      },
      createdAt: "2026-07-04T00:00:00.000Z"
    },
    evidencePointers: [
      {
        evidenceId: "changed_files",
        kind: "filesystem",
        authority: "A0",
        present: true,
        status: "present",
        compactSummary: "changed_files compact pointer",
        rawContentAllowed: false
      },
      {
        evidenceId: "typecheck_command",
        kind: "command",
        authority: "A0",
        present: false,
        status: "missing",
        compactSummary: "typecheck_command compact pointer",
        rawContentAllowed: false
      },
      {
        evidenceId: "typecheck_exit_code",
        kind: "command",
        authority: "A0",
        present: false,
        status: "missing",
        compactSummary: "typecheck_exit_code compact pointer",
        rawContentAllowed: false
      },
      {
        evidenceId: "test_command",
        kind: "command",
        authority: "A0",
        present: false,
        status: "missing",
        compactSummary: "test_command compact pointer",
        rawContentAllowed: false
      },
      {
        evidenceId: "test_exit_code",
        kind: "command",
        authority: "A0",
        present: false,
        status: "missing",
        compactSummary: "test_exit_code compact pointer",
        rawContentAllowed: false
      },
      {
        evidenceId: "benchmark_command",
        kind: "command",
        authority: "A0",
        present: false,
        status: "missing",
        compactSummary: "benchmark_command compact pointer",
        rawContentAllowed: false
      },
      {
        evidenceId: "benchmark_exit_code",
        kind: "command",
        authority: "A0",
        present: false,
        status: "missing",
        compactSummary: "benchmark_exit_code compact pointer",
        rawContentAllowed: false
      }
    ],
    createdAt: "2026-07-04T00:00:10.000Z",
    noRuntimeProofBehavior: true
  };
}

export function controlledScaffoldTypecheckHandoffBundle(): EvidenceHandoffBundle {
  return {
    handoffVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
    bundleId: "project-development-dogfood-handoff-typecheck",
    sessionId: "project-development-session-1",
    runId: "project-development-run-1",
    loopId: "project-development-loop-1",
    sourceResultId: "project-development-dogfood-result-1",
    sourcePacketId: "project-development-dogfood-packet-1",
    items: [
      {
        evidenceId: "typecheck_command",
        authority: "A0",
        kind: "command",
        present: true,
        status: "present",
        compactSummary: "typecheck command metadata present",
        pointer: "dogfood-typecheck-command",
        rawContentAllowed: false,
        satisfiesRepairInstructionIds: ["repair-missing-typecheck-evidence"]
      },
      {
        evidenceId: "typecheck_exit_code",
        authority: "A0",
        kind: "command",
        present: true,
        status: "present",
        compactSummary: "typecheck exit code metadata present",
        pointer: "dogfood-typecheck-exit-code",
        rawContentAllowed: false,
        satisfiesRepairInstructionIds: ["repair-missing-typecheck-evidence"]
      }
    ],
    createdAt: "2026-07-04T00:00:30.000Z",
    noRuntimeProofBehavior: true
  };
}

export function controlledScaffoldFinalHandoffBundle(): EvidenceHandoffBundle {
  return {
    handoffVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
    bundleId: "project-development-dogfood-handoff-final",
    sessionId: "project-development-session-1",
    runId: "project-development-run-1",
    loopId: "project-development-loop-1",
    sourceResultId: "project-development-dogfood-result-2",
    sourcePacketId: "project-development-dogfood-packet-2",
    items: [
      {
        evidenceId: "test_command",
        authority: "A0",
        kind: "command",
        present: true,
        status: "present",
        compactSummary: "test command metadata present",
        pointer: "dogfood-test-command",
        rawContentAllowed: false,
        satisfiesRepairInstructionIds: ["repair-missing-test-evidence"]
      },
      {
        evidenceId: "test_exit_code",
        authority: "A0",
        kind: "command",
        present: true,
        status: "present",
        compactSummary: "test exit code metadata present",
        pointer: "dogfood-test-exit-code",
        rawContentAllowed: false,
        satisfiesRepairInstructionIds: ["repair-missing-test-evidence"]
      },
      {
        evidenceId: "benchmark_command",
        authority: "A0",
        kind: "command",
        present: true,
        status: "present",
        compactSummary: "benchmark command metadata present",
        pointer: "dogfood-benchmark-command",
        rawContentAllowed: false,
        satisfiesRepairInstructionIds: ["repair-missing-benchmark-evidence"]
      },
      {
        evidenceId: "benchmark_exit_code",
        authority: "A0",
        kind: "command",
        present: true,
        status: "present",
        compactSummary: "benchmark exit code metadata present",
        pointer: "dogfood-benchmark-exit-code",
        rawContentAllowed: false,
        satisfiesRepairInstructionIds: ["repair-missing-benchmark-evidence"]
      }
    ],
    createdAt: "2026-07-04T00:01:30.000Z",
    noRuntimeProofBehavior: true
  };
}

export function controlledScaffoldDesignReadyProposal(): ProjectDevelopmentActiveIntegrationDesignProposalResult {
  return {
    proposalVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DESIGN_PROPOSAL_VERSION,
    status: "design_ready",
    proposalId: "project-development-active-integration-design-proposal-v056",
    acceptedDecisionVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_DECISION_VERSION,
    designGateIds: [
      "ready_decision_accepted",
      "scope_design_only",
      "adapter_io_compact",
      "runtime_actions_forbidden",
      "proof_surface_policy_declared",
      "human_approval_policy_declared",
      "implementation_stages_ordered"
    ],
    openDesignIssueIds: [],
    requiredBeforeImplementation: [
      "complete_design_stage",
      "complete_replay_stage",
      "complete_readiness_stage",
      "record_explicit_human_approval_before_controlled_scaffold"
    ],
    noRuntimeProofBehavior: true
  };
}

export function controlledScaffoldDogfoodScenarioInput(): ProjectDevelopmentDogfoodScenarioInput {
  return {
    scenarioVersion: PROJECT_DEVELOPMENT_FEEDBACK_DOGFOOD_SCENARIO_VERSION,
    profile: controlledScaffoldFeedbackProfile(),
    session: controlledScaffoldHostFeedbackSession(),
    initialSubmission: controlledScaffoldInitialSubmission(),
    typecheckHandoffBundle: controlledScaffoldTypecheckHandoffBundle(),
    finalHandoffBundle: controlledScaffoldFinalHandoffBundle(),
    packetIdPrefix: "project-development-dogfood-packet-",
    resultIdPrefix: "project-development-dogfood-result-",
    firstIteration: 1,
    maxRetryHint: 2
  };
}

export function controlledScaffoldHostAdapterInvocationInput(
  designProposalResult = controlledScaffoldDesignReadyProposal(),
  dogfoodScenarioInput = controlledScaffoldDogfoodScenarioInput()
): ProjectDevelopmentHostAdapterInvocationInput {
  return {
    invocationVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
    designProposalResult,
    capabilityDeclaration: {
      capabilityVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
      adapterId: "compact_host_adapter",
      supportedObservationKinds: [
        "command_metadata",
        "file_metadata",
        "diff_metadata",
        "handoff_metadata",
        "decision_metadata"
      ],
      canExecuteCommands: false,
      canScanFiles: false,
      canReadFiles: false,
      canWriteFiles: false,
      canValidateRealDiff: false,
      canWriteLedgerProof: false,
      canCallNetworkService: false,
      rawContentAllowed: false,
      noRuntimeProofBehavior: true
    },
    invocation: {
      invocationId: "host_adapter_invocation_v057",
      sessionId: dogfoodScenarioInput.session.sessionId,
      runId: dogfoodScenarioInput.session.runId,
      loopId: dogfoodScenarioInput.session.loopId,
      requestedObservationKinds: ["command_metadata", "file_metadata", "handoff_metadata"],
      purpose: "submit compact host adapter observations for feedback contracts",
      consentRequired: true,
      createdAt: "2026-07-04T00:04:00.000Z",
      noRuntimeProofBehavior: true
    },
    observationBatch: {
      batchId: "host_adapter_observation_batch_v057",
      invocationId: "host_adapter_invocation_v057",
      sessionId: dogfoodScenarioInput.session.sessionId,
      runId: dogfoodScenarioInput.session.runId,
      loopId: dogfoodScenarioInput.session.loopId,
      observations: [
        {
          observationId: "command_metadata_observation",
          kind: "command_metadata",
          authority: "A0",
          present: true,
          status: "present",
          compactSummary: "command status metadata only",
          pointer: "command_metadata_pointer",
          rawContentAllowed: false,
          estimatedBytes: 96,
          createdAt: "2026-07-04T00:04:01.000Z",
          noRuntimeProofBehavior: true
        },
        {
          observationId: "file_metadata_observation",
          kind: "file_metadata",
          authority: "A0",
          present: false,
          status: "missing",
          compactSummary: "file metadata pointer missing",
          pointer: "file_metadata_pointer",
          rawContentAllowed: false,
          estimatedBytes: 64,
          createdAt: "2026-07-04T00:04:02.000Z",
          noRuntimeProofBehavior: true
        },
        {
          observationId: "handoff_metadata_observation",
          kind: "handoff_metadata",
          authority: "A1",
          present: true,
          status: "present",
          compactSummary: "handoff metadata pointer present",
          pointer: "handoff_metadata_pointer",
          rawContentAllowed: false,
          estimatedBytes: 128,
          createdAt: "2026-07-04T00:04:03.000Z",
          noRuntimeProofBehavior: true
        }
      ],
      createdAt: "2026-07-04T00:04:04.000Z",
      noRuntimeProofBehavior: true
    },
    submissionMapping: {
      mappingId: "host_adapter_submission_mapping_v057",
      invocationId: "host_adapter_invocation_v057",
      batchId: "host_adapter_observation_batch_v057",
      target: "HostFeedbackStepSubmission",
      observationIds: ["command_metadata_observation", "handoff_metadata_observation"],
      outputSummary: "compact host feedback submission mapping",
      rawContentAllowed: false,
      noRuntimeProofBehavior: true
    },
    createdAt: "2026-07-04T00:04:05.000Z",
    noRuntimeProofBehavior: true
  };
}

export function controlledScaffoldReplayEvents(input: ProjectDevelopmentHostAdapterInvocationInput): ActiveIntegrationReplayEvent[] {
  return expectedEventKinds.map((kind, index) => ({
    eventId: `${kind}_event`,
    order: index + 1,
    kind,
    sessionId: input.invocation.sessionId,
    runId: input.invocation.runId,
    loopId: input.invocation.loopId,
    relatedId: index === 0 ? input.designProposalResult.proposalId : input.invocation.invocationId,
    compactSummary: `${kind} compact replay metadata`,
    rawContentAllowed: false,
    createdAt: `2026-07-04T00:05:0${index}.000Z`,
    noRuntimeProofBehavior: true
  }));
}

export function controlledScaffoldReplayInput(): ProjectDevelopmentActiveIntegrationReplayInput {
  const designProposalResult = controlledScaffoldDesignReadyProposal();
  const dogfoodScenarioInput = controlledScaffoldDogfoodScenarioInput();
  const invocationInput = controlledScaffoldHostAdapterInvocationInput(designProposalResult, dogfoodScenarioInput);
  return {
    replayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
    designProposalResult,
    invocationInput,
    dogfoodScenarioInput,
    replayEvents: controlledScaffoldReplayEvents(invocationInput),
    expectedStatuses: ["repair_required", "repair_required", "continue_allowed"],
    createdAt: "2026-07-04T00:05:10.000Z",
    noRuntimeProofBehavior: true
  };
}

export function controlledScaffoldReadyReadinessResult(): ProjectDevelopmentRuntimeSafetyReadinessResult {
  return {
    readinessVersion: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
    status: "ready_for_controlled_scaffold_design",
    acceptedReplayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
    readinessGateIds: [
      "replay_ready",
      "runtime_boundary_closed",
      "human_approval_policy_ready",
      "scaffold_plan_ready",
      "benchmark_totals_stable",
      "proof_surface_checked",
      "documentation_checked",
      "no_runtime_proof_behavior"
    ],
    openReadinessIssueIds: [],
    blockingReasons: [],
    deferredReasons: [],
    requiredBeforeControlledScaffold: [],
    noRuntimeProofBehavior: true
  };
}

export function controlledScaffoldObservations(
  input: ProjectDevelopmentHostAdapterInvocationInput,
  prefix: IntakeFixtureKind
): ControlledScaffoldObservation[] {
  return input.observationBatch.observations.map((observation) => ({
    observationId: `${prefix}_${observation.observationId}`,
    kind: observation.kind,
    authority: observation.authority,
    present: observation.present,
    status: observation.status,
    compactSummary: `${prefix} ${observation.compactSummary}`,
    pointer: `${prefix}_${observation.pointer}`,
    rawContentAllowed: false,
    createdAt: observation.createdAt,
    noRuntimeProofBehavior: true
  }));
}

export function controlledScaffoldIntakeInput(kind: IntakeFixtureKind = "intake"): ControlledScaffoldIntakeInput {
  const replay = controlledScaffoldReplayInput();
  const observations = controlledScaffoldObservations(replay.invocationInput, kind);
  const versionSuffix = kind === "intake" ? "v061" : "v062";
  const hour = kind === "intake" ? "01" : "02";
  const noun = kind === "intake" ? "intake" : "runtime";
  return {
    intakeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
    hostEnvelope: {
      envelopeId: `controlled_scaffold_${noun}_envelope_${versionSuffix}`,
      readinessResult: controlledScaffoldReadyReadinessResult(),
      invocationInput: replay.invocationInput,
      replayInput: replay,
      scaffoldMode: "controlled_metadata_only",
      observationBatch: {
        batchId: `controlled_scaffold_${noun}_observation_batch_${versionSuffix}`,
        invocationId: replay.invocationInput.invocation.invocationId,
        sessionId: replay.invocationInput.invocation.sessionId,
        runId: replay.invocationInput.invocation.runId,
        loopId: replay.invocationInput.invocation.loopId,
        observations,
        rawContentAllowed: false,
        createdAt: `2026-07-05T${hour}:01:00.000Z`,
        noRuntimeProofBehavior: true
      },
      scaffoldMapping: {
        mappingId: `controlled_scaffold_${noun}_mapping_${versionSuffix}`,
        batchId: `controlled_scaffold_${noun}_observation_batch_${versionSuffix}`,
        target: "ReplayInput",
        observationIds: observations.map((observation) => observation.observationId),
        outputSummary: `controlled scaffold ${noun} compact mapping`,
        rawContentAllowed: false,
        noRuntimeProofBehavior: true
      },
      createdAt: `2026-07-05T${hour}:01:01.000Z`,
      noRuntimeProofBehavior: true
    },
    createdAt: `2026-07-05T${hour}:01:02.000Z`,
    noRuntimeProofBehavior: true
  };
}

export function controlledScaffoldRuntimeRunInput() {
  return {
    runtimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    intakeInput: controlledScaffoldIntakeInput("runtime"),
    createdAt: "2026-07-05T02:01:03.000Z",
    noRuntimeProofBehavior: true
  };
}

function runtimeFixtureIds(kind: RuntimeResultFixtureKind): {
  envelopeId: string;
  sessionId: string;
  runId: string;
  loopId: string;
  batchId: string;
  mappingId: string;
  observationIds: string[];
  outputSummary: string;
  hour: string;
} {
  if (kind === "dryRun") {
    return {
      envelopeId: "controlled_scaffold_dry_run_envelope_v064",
      sessionId: "host_feedback_session_v064",
      runId: "host_feedback_run_v064",
      loopId: "host_feedback_loop_v064",
      batchId: "controlled_scaffold_dry_run_observation_batch_v064",
      mappingId: "controlled_scaffold_dry_run_mapping_v064",
      observationIds: ["controlled_scaffold_dry_run_observation_v064"],
      outputSummary: "controlled scaffold dry run compact mapping",
      hour: "04"
    };
  }
  if (kind === "reviewSummary") {
    return {
      envelopeId: "controlled_scaffold_review_summary_envelope_v065",
      sessionId: "host_feedback_session_v065",
      runId: "host_feedback_run_v065",
      loopId: "host_feedback_loop_v065",
      batchId: "controlled_scaffold_review_summary_batch_v065",
      mappingId: "controlled_scaffold_review_summary_mapping_v065",
      observationIds: ["controlled_scaffold_review_summary_observation_v065"],
      outputSummary: "controlled scaffold review summary compact mapping",
      hour: "05"
    };
  }
  return {
    envelopeId: "controlled_scaffold_resume_envelope_v063",
    sessionId: "host_feedback_session_v063",
    runId: "host_feedback_run_v063",
    loopId: "host_feedback_loop_v063",
    batchId: "controlled_scaffold_resume_observation_batch_v063",
    mappingId: "controlled_scaffold_resume_mapping_v063",
    observationIds: [],
    outputSummary: "controlled scaffold resume compact mapping",
    hour: "03"
  };
}

export function controlledScaffoldRuntimeRunResult(
  overrides: Partial<ControlledScaffoldRuntimeRunResult> = {},
  kind: RuntimeResultFixtureKind = "resume"
): ControlledScaffoldRuntimeRunResult {
  const ids = runtimeFixtureIds(kind);
  return {
    runtimeRunVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RUNTIME_RUN_VERSION,
    status: "runtime_scaffold_ready",
    acceptedIntakeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
    acceptedScaffoldVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
    intakeResult: {
      intakeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_INTAKE_VERSION,
      status: "intake_ready",
      envelopeId: ids.envelopeId,
      scaffoldInput: {
        scaffoldVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
        readinessResult: {} as ControlledScaffoldRuntimeRunResult["intakeResult"]["scaffoldInput"]["readinessResult"],
        invocationInput: {
          invocation: {
            invocationId: "host_adapter_invocation_v057",
            sessionId: ids.sessionId,
            runId: ids.runId,
            loopId: ids.loopId
          }
        } as ControlledScaffoldRuntimeRunResult["intakeResult"]["scaffoldInput"]["invocationInput"],
        replayInput: {} as ControlledScaffoldRuntimeRunResult["intakeResult"]["scaffoldInput"]["replayInput"],
        scaffoldMode: "controlled_metadata_only",
        observationBatch: {
          batchId: ids.batchId,
          invocationId: "host_adapter_invocation_v057",
          sessionId: ids.sessionId,
          runId: ids.runId,
          loopId: ids.loopId,
          observations: ids.observationIds.map((observationId) => ({ observationId })),
          rawContentAllowed: false,
          createdAt: `2026-07-05T${ids.hour}:01:00.000Z`,
          noRuntimeProofBehavior: true
        },
        scaffoldMapping: {
          mappingId: ids.mappingId,
          batchId: ids.batchId,
          target: "ReplayInput",
          observationIds: [...ids.observationIds],
          outputSummary: ids.outputSummary,
          rawContentAllowed: false,
          noRuntimeProofBehavior: true
        },
        createdAt: `2026-07-05T${ids.hour}:01:01.000Z`,
        noRuntimeProofBehavior: true
      },
      intakeGateIds: ["intake_ready"],
      openIntakeIssueIds: [],
      blockingReasons: [],
      noRuntimeProofBehavior: true
    },
    scaffoldResult: {
      scaffoldVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_ACTIVE_INTEGRATION_SCAFFOLD_VERSION,
      status: "scaffold_ready",
      acceptedReadinessVersion: PROJECT_DEVELOPMENT_FEEDBACK_RUNTIME_SAFETY_READINESS_VERSION,
      acceptedInvocationVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_ADAPTER_INVOCATION_VERSION,
      acceptedReplayVersion: PROJECT_DEVELOPMENT_FEEDBACK_ACTIVE_INTEGRATION_REPLAY_HARNESS_VERSION,
      scaffoldGateIds: ["scaffold_ready"],
      openScaffoldIssueIds: [],
      blockingReasons: [],
      observationIds: [...ids.observationIds],
      mappingId: ids.mappingId,
      noRuntimeProofBehavior: true
    },
    runtimeGateIds: ["runtime_run_version", "runtime_created_at", "runtime_no_runtime_proof_behavior"],
    openRuntimeIssueIds: [],
    blockingReasons: [],
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

export function controlledScaffoldBlockedRuntimeRunResult(): ControlledScaffoldRuntimeRunResult {
  return controlledScaffoldRuntimeRunResult({
    status: "blocked",
    openRuntimeIssueIds: ["runtime_run_version"],
    blockingReasons: ["runtime_run_version"]
  });
}

export function controlledScaffoldResumeInput(overrides: Partial<ControlledScaffoldResumeInput> = {}): ControlledScaffoldResumeInput {
  return {
    resumeVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_RESUME_VERSION,
    runtimeRunResult: controlledScaffoldRuntimeRunResult(),
    createdAt: "2026-07-05T03:01:02.000Z",
    noRuntimeProofBehavior: true,
    ...overrides
  };
}
