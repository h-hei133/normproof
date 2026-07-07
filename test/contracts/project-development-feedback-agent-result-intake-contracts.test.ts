import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import * as centralContracts from "../../src/contracts/index.js";
import * as domainContracts from "../../src/contracts/proof/project-development-feedback/index.js";
import {
  AGENT_WORK_PACKET_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
  agentWorkPacketProofBoundaryFlags,
  buildAgentPromptProjection,
  type AgentWorkPacket
} from "../../src/contracts/proof/project-development-feedback/agent-work-packet-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
  PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
  buildAgentResultIntake,
  buildPostWorkReconciliationResult,
  auditPostWorkReconciliation,
  defaultAgentResultIntakePolicy,
  parseAgentResultIntakeInputText,
  parseAgentResultIntakeText,
  parseAgentStructuredResultText,
  parsePostWorkReconciliationResultText,
  validateAgentResultIntake,
  validateAgentResultIntakeInput,
  validateAgentResultIntakePolicy,
  validateAgentStructuredResult,
  validatePostWorkReconciliationAudit,
  validatePostWorkReconciliationResult,
  type AgentResultIntakeInput,
  type AgentStructuredResult
} from "../../src/contracts/proof/project-development-feedback/agent-result-intake-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
  READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
  type ReadOnlyWorkspaceInventoryAdapterResult
} from "../../src/contracts/proof/project-development-feedback/read-only-workspace-inventory-adapter-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
  SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
  type SelectedEvidenceReaderResultShape
} from "../../src/contracts/proof/project-development-feedback/proof-owned-evidence-binding-candidate-contracts/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";

function packet(overrides: Partial<AgentWorkPacket> = {}): AgentWorkPacket {
  return {
    contract: AGENT_WORK_PACKET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
    packetId: "agent_work_packet_a",
    sourceEnvelopeId: "runtime_envelope_a",
    sourceCommandRunId: "guarded_command_run_a",
    admissionStatus: "continue",
    nextAction: "continue",
    packetStatus: "ready_for_agent",
    taskSummary: "Update documentation wording and return verification metadata.",
    allowedScope: ["Use the listed mutation paths."],
    forbiddenScope: ["Do not write proof artifacts."],
    repairInstructions: [],
    expectedResultContract: {
      contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
      version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION
    },
    requiredResultFields: [
      "contract",
      "version",
      "resultId",
      "packetId",
      "status",
      "summary",
      "changedPaths",
      "evidenceReturns",
      "verificationClaims",
      "blockedReasons",
      "repairRequests",
      "createdAt",
      "currentBehaviorUnchanged",
      "proofSurfaceBehaviorUnchanged",
      "noRuntimeProofBehavior"
    ],
    allowedResultStatuses: ["completed", "partially_completed", "needs_repair", "blocked", "failed"],
    requiredEvidenceReturnIds: ["typecheck_command", "test_command"],
    allowedMutationPaths: ["README.md", "docs/architecture/current-implementation-system-map.md"],
    requiredVerificationClaims: ["typecheck_passed", "focused_tests_passed"],
    proofBoundary: agentWorkPacketProofBoundaryFlags(),
    promptProjectionId: "agent_work_packet_a_prompt_projection",
    createdAt: CREATED_AT,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function agentResult(overrides: Partial<AgentStructuredResult> = {}): AgentStructuredResult {
  return {
    contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    resultId: "agent_result_a",
    packetId: "agent_work_packet_a",
    status: "completed",
    summary: "Documentation metadata returned.",
    changedPaths: [
      {
        changedPathId: "changed_readme",
        path: "README.md",
        claimStatus: "changed"
      }
    ],
    evidenceReturns: [
      {
        evidenceReturnId: "return_typecheck",
        requiredEvidenceReturnId: "typecheck_command",
        targetEvidenceId: "evidence_typecheck",
        observedEvidenceId: "selected_typecheck",
        claimedPath: "README.md",
        claimStatus: "returned"
      },
      {
        evidenceReturnId: "return_test",
        requiredEvidenceReturnId: "test_command",
        targetEvidenceId: "evidence_test",
        observedEvidenceId: "selected_test",
        claimedPath: "docs/architecture/current-implementation-system-map.md",
        claimStatus: "returned"
      }
    ],
    verificationClaims: [
      {
        verificationClaimId: "claim_typecheck",
        requiredVerificationClaimId: "typecheck_passed",
        claimStatus: "passed",
        commandStatusPointerId: "return_typecheck",
        notes: []
      },
      {
        verificationClaimId: "claim_focused_tests",
        requiredVerificationClaimId: "focused_tests_passed",
        claimStatus: "passed",
        commandStatusPointerId: "return_test",
        notes: []
      }
    ],
    blockedReasons: [],
    repairRequests: [],
    createdAt: CREATED_AT,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function inventoryResult(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterResult> = {}): ReadOnlyWorkspaceInventoryAdapterResult {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    resultId: "inventory_result_a",
    requestId: "inventory_request_a",
    policyId: "inventory_policy_a",
    status: "passed",
    items: [
      {
        itemId: "inventory_readme",
        requestedPath: "README.md",
        normalizedPath: "README.md",
        itemKind: "file",
        exists: true,
        declaredSizeBytes: 10,
        hashStrategy: "declared_sha256",
        hashValue: "abc",
        status: "accepted",
        deniedReason: "none",
        rawContentAllowed: false
      },
      {
        itemId: "inventory_system_map",
        requestedPath: "docs/architecture/current-implementation-system-map.md",
        normalizedPath: "docs/architecture/current-implementation-system-map.md",
        itemKind: "file",
        exists: true,
        declaredSizeBytes: 10,
        hashStrategy: "declared_sha256",
        hashValue: "def",
        status: "accepted",
        deniedReason: "none",
        rawContentAllowed: false
      }
    ],
    acceptedItemIds: ["inventory_readme", "inventory_system_map"],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    unknownItemIds: [],
    metadataByteEstimate: 200,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function selectedReadResult(overrides: Partial<SelectedEvidenceReaderResultShape> = {}): SelectedEvidenceReaderResultShape {
  return {
    contract: SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
    resultId: "selected_read_result_a",
    adapterRunId: "selected_reader_run_a",
    policyId: "selected_reader_policy_a",
    inventoryResultId: "inventory_result_a",
    status: "passed",
    items: [
      {
        itemId: "selected_typecheck",
        selectedEvidenceRequestId: "select_typecheck",
        sourceInventoryItemId: "inventory_readme",
        targetEvidenceId: "evidence_typecheck",
        requestedPath: "README.md",
        normalizedPath: "README.md",
        evidenceKind: "verification_status_file",
        expectedAuthority: "A0",
        exists: true,
        itemKind: "file",
        declaredSizeBytes: 10,
        readStatus: "accepted",
        deniedReason: "none",
        contentHashStrategy: "sha256",
        contentHashValue: "abc",
        metadataByteEstimate: 100,
        rawContentReturned: false,
        rawContentAllowed: false
      },
      {
        itemId: "selected_test",
        selectedEvidenceRequestId: "select_test",
        sourceInventoryItemId: "inventory_system_map",
        targetEvidenceId: "evidence_test",
        requestedPath: "docs/architecture/current-implementation-system-map.md",
        normalizedPath: "docs/architecture/current-implementation-system-map.md",
        evidenceKind: "verification_status_file",
        expectedAuthority: "A0",
        exists: true,
        itemKind: "file",
        declaredSizeBytes: 10,
        readStatus: "accepted",
        deniedReason: "none",
        contentHashStrategy: "sha256",
        contentHashValue: "def",
        metadataByteEstimate: 100,
        rawContentReturned: false,
        rawContentAllowed: false
      }
    ],
    acceptedItemIds: ["selected_typecheck", "selected_test"],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    hashMismatchItemIds: [],
    unsupportedKindItemIds: [],
    metadataByteEstimate: 200,
    totalReadBytes: 20,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function intakeInput(overrides: Partial<AgentResultIntakeInput> = {}): AgentResultIntakeInput {
  const workPacket = packet();
  return {
    contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    intakeId: "agent_result_intake_a",
    packet: workPacket,
    promptProjection: buildAgentPromptProjection(workPacket),
    agentResult: agentResult(),
    postWorkInventoryResult: inventoryResult(),
    postWorkSelectedReadResult: selectedReadResult(),
    createdAt: CREATED_AT,
    ...overrides
  };
}

describe("v0.96 - agent result intake and post-work reconciliation contracts", () => {
  it("exports the v0.96 contract surface from module, domain barrel, and central contracts", () => {
    expect(PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION).toBe("0.96");
    expect(PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME).toBe("ProjectDevelopmentAgentResultIntake");
    expect(domainContracts.buildAgentResultIntake).toBe(buildAgentResultIntake);
    expect(centralContracts.buildAgentResultIntake).toBe(buildAgentResultIntake);
  });

  it("validates policy, structured result, intake, reconciliation, audit, and parsers", () => {
    const policy = defaultAgentResultIntakePolicy();
    const input = intakeInput();
    const intake = buildAgentResultIntake(input);
    const reconciliation = buildPostWorkReconciliationResult(policy, intake, "post_work_reconciliation_a", CREATED_AT);
    const audit = auditPostWorkReconciliation(policy, reconciliation);

    expect(validateAgentResultIntakePolicy(policy).requiresPromptHashMatch).toBe(true);
    expect(validateAgentStructuredResult(input.agentResult).status).toBe("completed");
    expect(validateAgentResultIntakeInput(input).promptProjection.promptHashValue).toBe(
      createHash("sha256").update(input.promptProjection.promptText, "utf8").digest("hex")
    );
    expect(validateAgentResultIntake(intake).agentResult.resultId).toBe("agent_result_a");
    expect(validatePostWorkReconciliationResult(reconciliation).status).toBe("accepted_for_review");
    expect(validatePostWorkReconciliationAudit(audit).status).toBe("passed");
    expect(parseAgentStructuredResultText(JSON.stringify(input.agentResult)).resultId).toBe("agent_result_a");
    expect(parseAgentResultIntakeInputText(JSON.stringify(input)).intakeId).toBe("agent_result_intake_a");
    expect(parseAgentResultIntakeText(JSON.stringify(intake)).packet.packetId).toBe("agent_work_packet_a");
    expect(parsePostWorkReconciliationResultText(JSON.stringify(reconciliation)).proofAdmissionReady).toBe(true);
  });

  it("keeps agent result and observed metadata outside proof evidence", () => {
    const reconciliation = buildPostWorkReconciliationResult(
      defaultAgentResultIntakePolicy(),
      buildAgentResultIntake(intakeInput()),
      "post_work_reconciliation_a",
      CREATED_AT
    );

    expect(reconciliation.agentClaimAcceptedAsMetadata).toBe(true);
    expect(reconciliation.proofAdmissionReady).toBe(true);
    expect(Object.values(reconciliation.proofBoundary).every((value) => value === false)).toBe(true);
    expect(reconciliation.currentBehaviorUnchanged).toBe(true);
    expect(reconciliation.proofSurfaceBehaviorUnchanged).toBe(true);
    expect(reconciliation.noRuntimeProofBehavior).toBe(true);
  });

  it("rejects prompt projection hash mismatch before intake is accepted", () => {
    const input = intakeInput();
    expect(() =>
      buildAgentResultIntake({
        ...input,
        promptProjection: {
          ...input.promptProjection,
          promptHashValue: "0".repeat(64)
        }
      })
    ).toThrow("promptHashValue must match promptText");
  });

  it("marks missing post-work observation as not ready for admission", () => {
    const reconciliation = buildPostWorkReconciliationResult(
      defaultAgentResultIntakePolicy(),
      buildAgentResultIntake(intakeInput({ postWorkSelectedReadResult: null })),
      "post_work_reconciliation_a",
      CREATED_AT
    );

    expect(reconciliation.status).toBe("needs_observation");
    expect(reconciliation.observedEvidenceAvailable).toBe(false);
    expect(reconciliation.proofAdmissionReady).toBe(false);
    expect(reconciliation.missingObservationIds).toEqual(["post_work_selected_read_result"]);
  });

  it("keeps blocked post-work selected-read metadata out of admission readiness", () => {
    const reconciliation = buildPostWorkReconciliationResult(
      defaultAgentResultIntakePolicy(),
      buildAgentResultIntake(intakeInput({
        postWorkSelectedReadResult: selectedReadResult({ status: "blocked" })
      })),
      "post_work_reconciliation_a",
      CREATED_AT
    );

    expect(reconciliation.status).toBe("needs_observation");
    expect(reconciliation.observedEvidenceAvailable).toBe(false);
    expect(reconciliation.proofAdmissionReady).toBe(false);
    expect(reconciliation.missingObservationIds).toEqual(["post_work_selected_read_result_not_passed"]);
  });

  it("requires returned evidence ids and verification claims to match the packet", () => {
    const input = intakeInput({
      agentResult: agentResult({
        evidenceReturns: [agentResult().evidenceReturns[0]],
        verificationClaims: [agentResult().verificationClaims[0]]
      })
    });
    const reconciliation = buildPostWorkReconciliationResult(
      defaultAgentResultIntakePolicy(),
      buildAgentResultIntake(input),
      "post_work_reconciliation_a",
      CREATED_AT
    );

    expect(reconciliation.status).toBe("needs_repair");
    expect(reconciliation.unmatchedEvidenceReturnIds).toEqual(["test_command"]);
    expect(reconciliation.claimOnlyCommandIds).toEqual(["focused_tests_passed"]);
    expect(reconciliation.proofAdmissionReady).toBe(false);
  });

  it("requires evidence returns to match one observed selected-read item by item id, target id, and path", () => {
    const input = intakeInput({
      agentResult: agentResult({
        evidenceReturns: [
          {
            ...agentResult().evidenceReturns[0],
            targetEvidenceId: "evidence_test"
          },
          agentResult().evidenceReturns[1]
        ]
      })
    });
    const reconciliation = buildPostWorkReconciliationResult(
      defaultAgentResultIntakePolicy(),
      buildAgentResultIntake(input),
      "post_work_reconciliation_a",
      CREATED_AT
    );

    expect(reconciliation.status).toBe("needs_repair");
    expect(reconciliation.acceptedEvidenceReturnIds).toEqual(["return_test"]);
    expect(reconciliation.unmatchedEvidenceReturnIds).toEqual(["typecheck_command"]);
    expect(reconciliation.proofAdmissionReady).toBe(false);
  });

  it("requires verification command pointers to reference accepted evidence returns", () => {
    const input = intakeInput({
      agentResult: agentResult({
        verificationClaims: [
          {
            ...agentResult().verificationClaims[0],
            commandStatusPointerId: "missing_pointer"
          },
          agentResult().verificationClaims[1]
        ]
      })
    });
    const reconciliation = buildPostWorkReconciliationResult(
      defaultAgentResultIntakePolicy(),
      buildAgentResultIntake(input),
      "post_work_reconciliation_a",
      CREATED_AT
    );

    expect(reconciliation.status).toBe("needs_repair");
    expect(reconciliation.claimOnlyCommandIds).toEqual(["typecheck_passed"]);
    expect(reconciliation.proofAdmissionReady).toBe(false);
  });

  it("blocks changed path claims outside packet allowed mutation paths", () => {
    const reconciliation = buildPostWorkReconciliationResult(
      defaultAgentResultIntakePolicy(),
      buildAgentResultIntake(intakeInput({
        agentResult: agentResult({
          changedPaths: [
            {
              changedPathId: "changed_package",
              path: "package.json",
              claimStatus: "changed"
            }
          ]
        })
      })),
      "post_work_reconciliation_a",
      CREATED_AT
    );

    expect(reconciliation.status).toBe("blocked");
    expect(reconciliation.unmatchedChangedPathIds).toEqual(["changed_package"]);
    expect(reconciliation.blockedReasonIds).toContain("changed_path_outside_allowed_mutation_paths");
  });
});
