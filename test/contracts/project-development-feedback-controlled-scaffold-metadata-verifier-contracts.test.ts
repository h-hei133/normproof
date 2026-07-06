import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import {
  PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION,
  parseProjectDevelopmentControlledScaffoldMetadataVerifierInputText,
  parseProjectDevelopmentControlledScaffoldMetadataVerifierResultText,
  validateProjectDevelopmentControlledScaffoldMetadataVerifierInput,
  validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue,
  validateProjectDevelopmentControlledScaffoldMetadataVerifierResult,
  verifyProjectDevelopmentControlledScaffoldMetadata,
  type ProjectDevelopmentControlledScaffoldMetadataVerifierInput,
  type ProjectDevelopmentControlledScaffoldMetadataVerifierIssue,
  type ProjectDevelopmentControlledScaffoldMetadataVerifierResult
} from "../../src/contracts/proof/project-development-feedback/controlled-scaffold-metadata-verifier-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION,
  type ProjectDevelopmentEvidenceAdapterBridgeAuditResult,
  type ProjectDevelopmentEvidenceAdapterBridgeItem,
  type ProjectDevelopmentEvidenceAdapterBridgePlanResult,
  type ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor,
  type ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult
} from "../../src/contracts/proof/project-development-feedback/evidence-adapter-bridge-plan-contracts/index.js";
import {
  HOST_OBSERVATION_INTAKE_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_CONSISTENCY_AUDIT_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION,
  type HostObservationIntakeConsistencyAuditResult,
  type HostObservationIntakeEnvelope,
  type HostObservationItem,
  type HostObservationLinkAuditResult
} from "../../src/contracts/proof/project-development-feedback/host-observation-intake-contracts/index.js";
import {
  HOST_RESUME_PROTOCOL_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION,
  PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_RESPONSE_CONSISTENCY_AUDIT_VERSION,
  type HostResumeResponseConsistencyAuditResult,
  type HostResumeResponseEnvelope,
  type HostResumeSessionEnvelope
} from "../../src/contracts/proof/project-development-feedback/host-resume-protocol-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
  WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
  type WorkspaceObservationDryRunResult,
  type WorkspaceObservationInventoryItem
} from "../../src/contracts/proof/project-development-feedback/workspace-observation-design-contracts/index.js";
import { expectFeedbackMetadataExcluded } from "./proof-surface-fixture.js";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function rawContentSentinel(): string {
  return String.fromCodePoint(
    82,
    65,
    87,
    95,
    67,
    79,
    77,
    77,
    65,
    78,
    68,
    95,
    79,
    85,
    84,
    80,
    85,
    84,
    95,
    83,
    69,
    78,
    84,
    73,
    78,
    69,
    76
  );
}

function verifierInput(
  overrides: Partial<ProjectDevelopmentControlledScaffoldMetadataVerifierInput> = {}
): ProjectDevelopmentControlledScaffoldMetadataVerifierInput {
  return {
    contract: PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION,
    verifierInputId: "metadata_verifier_input_v076",
    runId: "run_alpha",
    sessionId: "session_alpha",
    loopId: "loop_alpha",
    sourceResultId: "host_feedback_step_result_v076",
    sourcePacketId: "gate_feedback_packet_v076",
    resumeSessionId: "resume_session_v076",
    resumeResponseId: "resume_response_v076",
    observationIntakeId: "host_observation_intake_v076",
    workspaceDryRunResultId: "workspace_dry_run_v076",
    bridgePlanId: "bridge_plan_v076",
    bridgeAuditStatus: "passed",
    pointerDescriptorAuditStatus: "passed",
    createdAt: "2026-07-06T00:04:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function verifierIssue(
  overrides: Partial<ProjectDevelopmentControlledScaffoldMetadataVerifierIssue> = {}
): ProjectDevelopmentControlledScaffoldMetadataVerifierIssue {
  return {
    issueId: "issue_link_check",
    issueKind: "missing_link",
    relatedId: "resume_session_v076",
    severity: "warning",
    message: "Compact metadata link is missing.",
    rawContentAllowed: false,
    ...overrides
  };
}

function verifierResult(
  overrides: Partial<ProjectDevelopmentControlledScaffoldMetadataVerifierResult> = {}
): ProjectDevelopmentControlledScaffoldMetadataVerifierResult {
  return {
    contract: PROJECT_DEVELOPMENT_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION,
    verifierResultId: "metadata_verifier_result_v076",
    verifierInputId: "metadata_verifier_input_v076",
    status: "verified",
    verifiedLinkIds: ["run_id", "session_id", "loop_id"],
    missingLinkIds: [],
    inconsistentLinkIds: [],
    unsafeMetadataIds: [],
    issues: [],
    finalCanFinalize: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function resumeSession(overrides: Partial<HostResumeSessionEnvelope> = {}): HostResumeSessionEnvelope {
  return {
    contract: HOST_RESUME_PROTOCOL_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION,
    resumeSessionId: "resume_session_v076",
    sessionId: "session_alpha",
    runId: "run_alpha",
    loopId: "loop_alpha",
    sourceResultId: "host_feedback_step_result_v076",
    sourcePacketId: "gate_feedback_packet_v076",
    sourceSummaryId: "controlled_scaffold_review_summary_v076",
    instructionIds: ["resume_typecheck"],
    createdAt: "2026-07-06T00:00:00.000Z",
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function resumeResponse(overrides: Partial<HostResumeResponseEnvelope> = {}): HostResumeResponseEnvelope {
  return {
    contract: HOST_RESUME_PROTOCOL_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION,
    responseId: "resume_response_v076",
    resumeSessionId: "resume_session_v076",
    sessionId: "session_alpha",
    runId: "run_alpha",
    loopId: "loop_alpha",
    respondedInstructionIds: ["resume_typecheck"],
    responseStatus: "completed",
    items: [
      {
        instructionId: "resume_typecheck",
        itemStatus: "satisfied",
        declaredEvidenceIds: ["typecheck_command"],
        note: "compact metadata supplied",
        rawContentAllowed: false
      }
    ],
    createdAt: "2026-07-06T00:01:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function resumeConsistencyAudit(
  overrides: Partial<HostResumeResponseConsistencyAuditResult> = {}
): HostResumeResponseConsistencyAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_RESPONSE_CONSISTENCY_AUDIT_VERSION,
    status: "passed",
    responseId: "resume_response_v076",
    resumeSessionId: "resume_session_v076",
    responseStatus: "completed",
    observedItemStatuses: ["satisfied"],
    inconsistentInstructionIds: [],
    notes: [],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function observation(overrides: Partial<HostObservationItem> = {}): HostObservationItem {
  return {
    observationId: "obs_typecheck_command",
    instructionId: "resume_typecheck",
    observationKind: "verification_command_declared",
    declaredEvidenceIds: ["typecheck_command"],
    authority: "A0",
    status: "present",
    pointer: "item_typecheck_command",
    summary: "typecheck command compact metadata",
    rawContentAllowed: false,
    ...overrides
  };
}

function intake(overrides: Partial<HostObservationIntakeEnvelope> = {}): HostObservationIntakeEnvelope {
  return {
    contract: HOST_OBSERVATION_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION,
    intakeId: "host_observation_intake_v076",
    resumeSessionId: "resume_session_v076",
    responseId: "resume_response_v076",
    sessionId: "session_alpha",
    runId: "run_alpha",
    loopId: "loop_alpha",
    observationStatus: "submitted",
    observations: [observation()],
    createdAt: "2026-07-06T00:02:00.000Z",
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function linkAudit(overrides: Partial<HostObservationLinkAuditResult> = {}): HostObservationLinkAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION,
    status: "passed",
    intakeId: "host_observation_intake_v076",
    resumeSessionId: "resume_session_v076",
    satisfiedInstructionIds: ["resume_typecheck"],
    missingInstructionIds: [],
    declinedInstructionIds: [],
    blockedInstructionIds: [],
    observationIds: ["obs_typecheck_command"],
    evidenceIds: ["typecheck_command"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function intakeConsistencyAudit(
  overrides: Partial<HostObservationIntakeConsistencyAuditResult> = {}
): HostObservationIntakeConsistencyAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_CONSISTENCY_AUDIT_VERSION,
    status: "passed",
    intakeId: "host_observation_intake_v076",
    resumeSessionId: "resume_session_v076",
    observationStatus: "submitted",
    observedItemStatuses: ["present"],
    inconsistentObservationIds: [],
    notes: [],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function inventory(
  itemId = "item_typecheck_command",
  overrides: Partial<WorkspaceObservationInventoryItem> = {}
): WorkspaceObservationInventoryItem {
  return {
    itemId,
    requestedPath: `metadata/${itemId}.json`,
    normalizedPath: `metadata/${itemId}.json`,
    itemKind: "file",
    exists: true,
    declaredSizeBytes: 128,
    hash: `${itemId}_hash`,
    status: "accepted",
    deniedReason: "none",
    rawContentAllowed: false,
    ...overrides
  };
}

function dryRun(overrides: Partial<WorkspaceObservationDryRunResult> = {}): WorkspaceObservationDryRunResult {
  return {
    contract: WORKSPACE_OBSERVATION_DESIGN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_WORKSPACE_OBSERVATION_DESIGN_VERSION,
    resultId: "workspace_dry_run_v076",
    requestId: "workspace_request_v076",
    policyId: "workspace_policy_v076",
    status: "passed",
    acceptedItemIds: ["item_typecheck_command"],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    unknownItemIds: [],
    inventoryItemIds: ["item_typecheck_command"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function bridgeItem(overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgeItem> = {}): ProjectDevelopmentEvidenceAdapterBridgeItem {
  return {
    bridgeItemId: "bridge_item_typecheck_command",
    sourceObservationId: "obs_typecheck_command",
    sourceInventoryItemId: "item_typecheck_command",
    proposedEvidenceId: "typecheck_command",
    evidencePointerKind: "verification_command_status",
    expectedAuthority: "A0",
    readinessStatus: "ready",
    blockedReason: "none",
    proofBindingPolicy: "future_sidecar_evidence_required",
    note: "Pointer plan is ready; future sidecar evidence is still required before proof binding.",
    rawContentAllowed: false,
    ...overrides
  };
}

function bridgePlan(overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgePlanResult> = {}): ProjectDevelopmentEvidenceAdapterBridgePlanResult {
  return {
    contract: PROJECT_DEVELOPMENT_EVIDENCE_ADAPTER_BRIDGE_PLAN_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_VERSION,
    bridgePlanId: "bridge_plan_v076",
    bridgeInputId: "bridge_input_v076",
    status: "ready",
    items: [bridgeItem()],
    readyEvidenceIds: ["typecheck_command"],
    waitingEvidenceIds: [],
    blockedEvidenceIds: [],
    failedEvidenceIds: [],
    sourceObservationIds: ["obs_typecheck_command"],
    sourceInventoryItemIds: ["item_typecheck_command"],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function bridgeAudit(overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgeAuditResult> = {}): ProjectDevelopmentEvidenceAdapterBridgeAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_PLAN_AUDIT_VERSION,
    status: "passed",
    bridgePlanId: "bridge_plan_v076",
    checkedBridgeItemIds: ["bridge_item_typecheck_command"],
    checkedEvidenceIds: ["typecheck_command"],
    duplicateEvidenceIds: [],
    unlinkedObservationIds: [],
    unacceptedInventoryItemIds: [],
    authorityMismatchItemIds: [],
    invalidProofBindingItemIds: [],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function pointerDescriptor(
  overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor> = {}
): ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor {
  return {
    descriptorId: "descriptor_typecheck_command",
    bridgeItemId: "bridge_item_typecheck_command",
    sourceObservationId: "obs_typecheck_command",
    pointerKind: "verification_command_status",
    pointerRole: "not_applicable",
    pointerId: "item_typecheck_command",
    targetInventoryItemId: "",
    targetArtifactId: "",
    targetExternalStatusId: "",
    targetHumanApprovalId: "",
    rawContentAllowed: false,
    ...overrides
  };
}

function pointerDescriptorAudit(
  overrides: Partial<ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult> = {}
): ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_ADAPTER_BRIDGE_POINTER_DESCRIPTOR_AUDIT_VERSION,
    status: "passed",
    checkedDescriptorIds: ["descriptor_typecheck_command"],
    missingDescriptorBridgeItemIds: [],
    mismatchedPointerKindIds: [],
    invalidPointerRoleIds: [],
    unlinkedTargetIds: [],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function verify(
  overrides: {
    input?: Partial<ProjectDevelopmentControlledScaffoldMetadataVerifierInput>;
    session?: Partial<HostResumeSessionEnvelope>;
    response?: Partial<HostResumeResponseEnvelope>;
    resumeAudit?: Partial<HostResumeResponseConsistencyAuditResult>;
    intake?: Partial<HostObservationIntakeEnvelope>;
    linkAudit?: Partial<HostObservationLinkAuditResult>;
    intakeAudit?: Partial<HostObservationIntakeConsistencyAuditResult>;
    dryRun?: Partial<WorkspaceObservationDryRunResult>;
    bridgePlan?: Partial<ProjectDevelopmentEvidenceAdapterBridgePlanResult>;
    bridgeAudit?: Partial<ProjectDevelopmentEvidenceAdapterBridgeAuditResult>;
    descriptors?: ProjectDevelopmentEvidenceAdapterBridgePointerDescriptor[];
    pointerAudit?: Partial<ProjectDevelopmentEvidenceAdapterBridgePointerDescriptorAuditResult>;
  } = {}
): ProjectDevelopmentControlledScaffoldMetadataVerifierResult {
  return verifyProjectDevelopmentControlledScaffoldMetadata(
    verifierInput(overrides.input),
    resumeSession(overrides.session),
    resumeResponse(overrides.response),
    resumeConsistencyAudit(overrides.resumeAudit),
    intake(overrides.intake),
    linkAudit(overrides.linkAudit),
    intakeConsistencyAudit(overrides.intakeAudit),
    dryRun(overrides.dryRun),
    [inventory()],
    bridgePlan(overrides.bridgePlan),
    bridgeAudit(overrides.bridgeAudit),
    clone(overrides.descriptors ?? [pointerDescriptor()]),
    pointerDescriptorAudit(overrides.pointerAudit)
  );
}

describe("v0.76 - project development feedback controlled scaffold metadata verifier contracts", () => {
  it("does not import or run benchmark runners as fallback setup", async () => {
    const source = await readFile(
      resolve("test/contracts/project-development-feedback-controlled-scaffold-metadata-verifier-contracts.test.ts"),
      "utf8"
    );
    const generatedPath = ["test", "benchmark", "generated"].join("/");
    const runnerPath = ["benchmark", "runners"].join("/");
    const crossDomainRunner = ["run", "Cross", "Domain", "Benchmark"].join("");
    const softwareRunner = ["run", "Software", "Sidecar", "Benchmark"].join("");
    expect(source).not.toContain(generatedPath);
    expect(source).not.toContain(runnerPath);
    expect(source).not.toContain(crossDomainRunner);
    expect(source).not.toContain(softwareRunner);
  });

  it("exports the metadata verifier version and central contract surface", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION).toBe("0.76");
    expect(centralContracts.PROJECT_DEVELOPMENT_FEEDBACK_CONTROLLED_SCAFFOLD_METADATA_VERIFIER_VERSION).toBe("0.76");
    expect(centralContracts.validateProjectDevelopmentControlledScaffoldMetadataVerifierInput).toBe(
      validateProjectDevelopmentControlledScaffoldMetadataVerifierInput
    );
    expect(centralContracts.validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue).toBe(
      validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue
    );
    expect(centralContracts.validateProjectDevelopmentControlledScaffoldMetadataVerifierResult).toBe(
      validateProjectDevelopmentControlledScaffoldMetadataVerifierResult
    );
    expect(centralContracts.verifyProjectDevelopmentControlledScaffoldMetadata).toBe(verifyProjectDevelopmentControlledScaffoldMetadata);
  });

  it("validates verifier input, issue, and result as compact metadata", () => {
    expect(validateProjectDevelopmentControlledScaffoldMetadataVerifierInput(verifierInput()).verifierInputId).toBe(
      "metadata_verifier_input_v076"
    );
    expect(validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue(verifierIssue()).issueId).toBe("issue_link_check");
    expect(validateProjectDevelopmentControlledScaffoldMetadataVerifierResult(verifierResult()).finalCanFinalize).toBe(false);
  });

  it("parses verifier JSON text through validators", () => {
    expect(parseProjectDevelopmentControlledScaffoldMetadataVerifierInputText(JSON.stringify(verifierInput())).verifierInputId).toBe(
      "metadata_verifier_input_v076"
    );
    expect(parseProjectDevelopmentControlledScaffoldMetadataVerifierResultText(JSON.stringify(verifierResult())).verifierResultId).toBe(
      "metadata_verifier_result_v076"
    );
  });

  it.each([
    {
      name: "unknown fields",
      validate: () => validateProjectDevelopmentControlledScaffoldMetadataVerifierInput(Object.assign(verifierInput(), { extra: true })),
      message: "unknown field"
    },
    {
      name: "duplicate ids",
      validate: () =>
        validateProjectDevelopmentControlledScaffoldMetadataVerifierResult(
          verifierResult({ verifiedLinkIds: ["run_id", "run_id"] })
        ),
      message: "duplicate"
    },
    {
      name: "invalid compact ids",
      validate: () => validateProjectDevelopmentControlledScaffoldMetadataVerifierInput(verifierInput({ verifierInputId: "Invalid Input" })),
      message: "compact identifier"
    },
    {
      name: "invalid issueKind values",
      validate: () =>
        validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue(
          verifierIssue({ issueKind: "broken" as ProjectDevelopmentControlledScaffoldMetadataVerifierIssue["issueKind"] })
        ),
      message: "issueKind"
    },
    {
      name: "invalid severity values",
      validate: () =>
        validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue(
          verifierIssue({ severity: "fatal" as ProjectDevelopmentControlledScaffoldMetadataVerifierIssue["severity"] })
        ),
      message: "severity"
    },
    {
      name: "rawContentAllowed true",
      validate: () => validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue({ ...verifierIssue(), rawContentAllowed: true }),
      message: "rawContentAllowed"
    },
    {
      name: "false currentBehaviorUnchanged",
      validate: () =>
        validateProjectDevelopmentControlledScaffoldMetadataVerifierInput({ ...verifierInput(), currentBehaviorUnchanged: false }),
      message: "currentBehaviorUnchanged"
    },
    {
      name: "false proofSurfaceBehaviorUnchanged",
      validate: () =>
        validateProjectDevelopmentControlledScaffoldMetadataVerifierInput({ ...verifierInput(), proofSurfaceBehaviorUnchanged: false }),
      message: "proofSurfaceBehaviorUnchanged"
    },
    {
      name: "false noRuntimeProofBehavior",
      validate: () => validateProjectDevelopmentControlledScaffoldMetadataVerifierInput({ ...verifierInput(), noRuntimeProofBehavior: false }),
      message: "noRuntimeProofBehavior"
    },
    {
      name: "finalCanFinalize true",
      validate: () => validateProjectDevelopmentControlledScaffoldMetadataVerifierResult({ ...verifierResult(), finalCanFinalize: true }),
      message: "finalCanFinalize"
    },
    {
      name: "raw content carrier field names",
      validate: () => validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue(Object.assign(verifierIssue(), { commandOutput: "hidden" })),
      message: "raw content carrier"
    },
    {
      name: "raw content sentinels",
      validate: () => validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue(verifierIssue({ message: rawContentSentinel() })),
      message: "raw content sentinel"
    },
    {
      name: "metadata proof evidence claim",
      validate: () =>
        validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue(
          verifierIssue({ message: "metadata is proof evidence for the obligation" })
        ),
      message: "proof evidence"
    },
    {
      name: "obligation closure claim",
      validate: () =>
        validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue(verifierIssue({ message: "obligations are closed by metadata" })),
      message: "obligations"
    },
    {
      name: "real task completion claim",
      validate: () =>
        validateProjectDevelopmentControlledScaffoldMetadataVerifierIssue(verifierIssue({ message: "real task complete from metadata" })),
      message: "real task"
    }
  ])("rejects $name", ({ validate, message }) => {
    expect(validate).toThrow(message);
  });

  it("verifies a passed compact metadata chain without allowing finalization", () => {
    const result = verify();

    expect(result).toMatchObject({
      status: "verified",
      verifierInputId: "metadata_verifier_input_v076",
      finalCanFinalize: false,
      missingLinkIds: [],
      inconsistentLinkIds: [],
      unsafeMetadataIds: [],
      issues: []
    });
    expect(result.verifiedLinkIds).toContain("bridge_plan");
    expect(result.verifiedLinkIds).toContain("pointer_descriptors");
  });

  it("returns partial when compact audits are partial but links are safe", () => {
    const result = verify({
      input: { bridgeAuditStatus: "partial", pointerDescriptorAuditStatus: "partial" },
      bridgeAudit: { status: "partial" },
      pointerAudit: { status: "partial", missingDescriptorBridgeItemIds: ["bridge_item_waiting"] }
    });

    expect(result.status).toBe("partial");
    expect(result.issues.map((issue) => issue.issueKind)).toContain("audit_partial");
    expect(result.finalCanFinalize).toBe(false);
  });

  it("returns blocked when a compact audit is blocked", () => {
    const result = verify({
      input: { bridgeAuditStatus: "blocked" },
      bridgeAudit: { status: "blocked" }
    });

    expect(result.status).toBe("blocked");
    expect(result.issues).toContainEqual(expect.objectContaining({ issueKind: "audit_blocked", severity: "blocking" }));
    expect(result.finalCanFinalize).toBe(false);
  });

  it("returns failed for id mismatch, failed audits, pointer descriptor failure, and unsafe metadata", () => {
    const idMismatch = verify({ input: { runId: "run_beta" } });
    const failedBridgeAudit = verify({
      input: { bridgeAuditStatus: "failed" },
      bridgeAudit: { status: "failed", invalidProofBindingItemIds: ["bridge_item_typecheck_command"] }
    });
    const failedPointerAudit = verify({
      input: { pointerDescriptorAuditStatus: "failed" },
      pointerAudit: { status: "failed", mismatchedPointerKindIds: ["descriptor_typecheck_command"] }
    });
    const unsafe = verify({
      bridgePlan: {
        items: [bridgeItem({ note: "metadata is proof evidence for the obligation" })]
      }
    });

    expect(idMismatch).toMatchObject({
      status: "failed",
      inconsistentLinkIds: ["run_id"]
    });
    expect(failedBridgeAudit).toMatchObject({
      status: "failed"
    });
    expect(failedBridgeAudit.issues.map((issue) => issue.issueKind)).toContain("audit_failed");
    expect(failedPointerAudit).toMatchObject({
      status: "failed"
    });
    expect(failedPointerAudit.issues.map((issue) => issue.issueKind)).toContain("audit_failed");
    expect(unsafe).toMatchObject({
      status: "failed"
    });
    expect(unsafe.unsafeMetadataIds.length).toBeGreaterThan(0);
  });

  it("keeps metadata verifier and pointer descriptor metadata out of proof evidence surfaces", async () => {
    await expectFeedbackMetadataExcluded([
      "metadata_verifier_input_v076",
      "metadata_verifier_result_v076",
      "descriptor_typecheck_command",
      "bridge_plan_v076",
      "resume_session_v076",
      "host_observation_intake_v076"
    ]);
  });
});
