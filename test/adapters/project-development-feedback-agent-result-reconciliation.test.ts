import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import {
  AGENT_WORK_PACKET_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
  agentWorkPacketProofBoundaryFlags,
  buildAgentPromptProjection,
  type AgentWorkPacket
} from "../../src/contracts/proof/project-development-feedback/agent-work-packet-contracts/index.js";
import {
  PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
  PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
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
import {
  runProjectDevelopmentAgentResultReconciliation
} from "../../src/adapters/project-development-feedback/agent-result-reconciliation/index.js";

const CREATED_AT = "2026-07-07T00:00:00.000Z";
const SOURCE_PATH = "src/adapters/project-development-feedback/agent-result-reconciliation/index.ts";

function packet(): AgentWorkPacket {
  return {
    contract: AGENT_WORK_PACKET_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_WORK_PACKET_VERSION,
    packetId: "agent_work_packet_a",
    sourceEnvelopeId: "runtime_envelope_a",
    sourceCommandRunId: "guarded_command_run_a",
    admissionStatus: "continue",
    nextAction: "continue",
    packetStatus: "ready_for_agent",
    taskSummary: "Return post-work observation metadata.",
    allowedScope: ["Use packet fields."],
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
    requiredEvidenceReturnIds: ["typecheck_command"],
    allowedMutationPaths: ["README.md"],
    requiredVerificationClaims: ["typecheck_passed"],
    proofBoundary: agentWorkPacketProofBoundaryFlags(),
    promptProjectionId: "agent_work_packet_a_prompt_projection",
    createdAt: CREATED_AT,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

function result(overrides: Partial<AgentStructuredResult> = {}): AgentStructuredResult {
  return {
    contract: PROJECT_DEVELOPMENT_AGENT_RESULT_INTAKE_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_AGENT_RESULT_INTAKE_VERSION,
    resultId: "agent_result_a",
    packetId: "agent_work_packet_a",
    status: "completed",
    summary: "Metadata returned.",
    changedPaths: [{ changedPathId: "changed_readme", path: "README.md", claimStatus: "changed" }],
    evidenceReturns: [{
      evidenceReturnId: "return_typecheck",
      requiredEvidenceReturnId: "typecheck_command",
      targetEvidenceId: "evidence_typecheck",
      observedEvidenceId: "selected_typecheck",
      claimedPath: "README.md",
      claimStatus: "returned"
    }],
    verificationClaims: [{
      verificationClaimId: "claim_typecheck",
      requiredVerificationClaimId: "typecheck_passed",
      claimStatus: "passed",
      commandStatusPointerId: "return_typecheck",
      notes: []
    }],
    blockedReasons: [],
    repairRequests: [],
    createdAt: CREATED_AT,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function inventory(overrides: Partial<ReadOnlyWorkspaceInventoryAdapterResult> = {}): ReadOnlyWorkspaceInventoryAdapterResult {
  return {
    contract: READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_READ_ONLY_WORKSPACE_INVENTORY_ADAPTER_VERSION,
    resultId: "inventory_result_a",
    requestId: "inventory_request_a",
    policyId: "inventory_policy_a",
    status: "passed",
    items: [{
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
    }],
    acceptedItemIds: ["inventory_readme"],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    unknownItemIds: [],
    metadataByteEstimate: 100,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function selected(overrides: Partial<SelectedEvidenceReaderResultShape> = {}): SelectedEvidenceReaderResultShape {
  return {
    contract: SELECTED_EVIDENCE_READER_ADAPTER_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_SELECTED_EVIDENCE_READER_ADAPTER_VERSION,
    resultId: "selected_read_result_a",
    adapterRunId: "selected_reader_run_a",
    policyId: "selected_reader_policy_a",
    inventoryResultId: "inventory_result_a",
    status: "passed",
    items: [{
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
    }],
    acceptedItemIds: ["selected_typecheck"],
    deniedItemIds: [],
    missingItemIds: [],
    oversizedItemIds: [],
    hashMismatchItemIds: [],
    unsupportedKindItemIds: [],
    metadataByteEstimate: 100,
    totalReadBytes: 10,
    canBindToProof: false,
    canWriteLedger: false,
    canCloseObligations: false,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true,
    ...overrides
  };
}

function run(overrides: Partial<Parameters<typeof runProjectDevelopmentAgentResultReconciliation>[0]> = {}) {
  const workPacket = packet();
  return runProjectDevelopmentAgentResultReconciliation({
    packet: workPacket,
    promptProjection: buildAgentPromptProjection(workPacket),
    agentResult: result(),
    postWorkInventoryResult: inventory(),
    postWorkSelectedReadResult: selected(),
    intakeId: "agent_result_intake_a",
    reconciliationId: "post_work_reconciliation_a",
    createdAt: CREATED_AT,
    ...overrides
  });
}

describe("project-development agent result reconciliation adapter", () => {
  it("returns intake, reconciliation result, and audit from packet, result, and observed metadata", () => {
    const output = run();

    expect(output.intake.packet.packetId).toBe("agent_work_packet_a");
    expect(output.reconciliation.status).toBe("accepted_for_review");
    expect(output.reconciliation.proofAdmissionReady).toBe(true);
    expect(output.audit.status).toBe("passed");
  });

  it("rejects prompt projection hash mismatch before intake output", () => {
    const workPacket = packet();
    const projection = buildAgentPromptProjection(workPacket);

    expect(() =>
      run({
        packet: workPacket,
        promptProjection: { ...projection, promptHashValue: "0".repeat(64) }
      })
    ).toThrow("promptHashValue must match promptText");
  });

  it("keeps missing observation out of admission readiness", () => {
    const output = run({ postWorkInventoryResult: null });

    expect(output.reconciliation.status).toBe("needs_observation");
    expect(output.reconciliation.proofAdmissionReady).toBe(false);
    expect(output.audit.status).toBe("failed");
  });

  it("blocks changed paths outside packet allowed mutation paths", () => {
    const output = run({
      agentResult: result({
        changedPaths: [{ changedPathId: "changed_package", path: "package.json", claimStatus: "changed" }]
      })
    });

    expect(output.reconciliation.status).toBe("blocked");
    expect(output.reconciliation.blockedReasonIds).toContain("changed_path_outside_allowed_mutation_paths");
  });

  it("does not import runtime, command execution, file writers, or benchmark APIs", async () => {
    const source = await readFile(SOURCE_PATH, "utf8");

    expect(source).not.toContain("../../runtime/");
    expect(source).not.toContain("child_process");
    expect(source).not.toContain("spawn(");
    expect(source).not.toContain("execFile(");
    expect(source).not.toContain("writeFile");
    expect(source).not.toContain("benchmark:cross-domain");
  });
});
