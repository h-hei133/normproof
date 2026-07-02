import { describe, expect, it } from "vitest";
import type { ArtifactRequirement } from "../../../src/contracts/proof/artifact-requirement-contracts.js";
import type { GateRunRecordV0 } from "../../../src/contracts/proof/gate-run-record-contracts.js";
import { buildTaskWorkspace, buildContextSelection } from "../../../src/engine/artifacts/context-selection-builder.js";

function artifact(artifactId: string, status: ArtifactRequirement["status"]): ArtifactRequirement {
  return {
    artifactId,
    kind: "evidence",
    requiredEvidenceId: artifactId,
    requiredAuthority: "A0",
    relatedGateIds: [],
    relatedObligationIds: [],
    status,
    reason: `${artifactId} is ${status}`
  };
}

function gateRunRecord(): GateRunRecordV0 {
  return {
    contract: "normproof.gate-run-record",
    version: "0",
    runId: "run-1",
    gateSetId: "software-completion-v0",
    gateEngineVersion: "gate-engine-v0",
    summary: { total: 1, pass: 0, fail: 1, warn: 0, notApplicable: 0, blockingFail: 1 },
    results: [{
      gateId: "gate-command",
      gateType: "command_passed",
      status: "fail",
      blocking: true,
      reasonCode: "command_failed",
      message: "Command exited with code 1",
      evidencePointerIds: ["verification_exit_code"]
    }]
  };
}

describe("v0.40 - context selection builder", () => {
  it("builds task workspace metadata from compact artifact requirements", () => {
    const workspace = buildTaskWorkspace({
      workspaceId: "workspace-run-1",
      profileId: "software-completion-v0",
      artifactRequirements: [artifact("verification_output", "missing")]
    });

    expect(workspace.artifactIndex[0]).toMatchObject({
      artifactId: "verification_output",
      kind: "evidence",
      relativePath: "evidence/verification_output",
      required: true,
      present: false,
      status: "missing"
    });
  });

  it("selects deterministic cards by priority and estimated-byte budget", () => {
    const workspace = buildTaskWorkspace({
      workspaceId: "workspace-run-1",
      profileId: "software-completion-v0",
      artifactRequirements: [
        artifact("alpha_missing", "missing"),
        artifact("verification_output", "missing"),
        artifact("changed_files", "present")
      ]
    });
    const selection = buildContextSelection({
      selectionId: "selection-run-1",
      workspace,
      strategyId: "terminal-gap-first-v0",
      budgetMaxBytes: 270,
      proofGaps: [{
        obligationId: "verification_passed",
        kind: "verification_failed",
        reason: "Verification failed",
        requiredEvidenceIds: ["verification_output"],
        terminalBlocking: true
      }],
      repairEvidenceIds: ["changed_files"],
      gateRunRecord: gateRunRecord()
    });

    expect(selection.selectedCards.map((card) => [card.sourceArtifactId, card.reasonCode])).toEqual([
      ["verification_output", "terminal_blocking_gap"],
      ["changed_files", "repair_evidence"]
    ]);
    expect(selection.omittedCards.map((card) => [card.sourceArtifactId, card.reasonCode])).toEqual([
      ["alpha_missing", "budget_exceeded"],
      ["gate-command", "budget_exceeded"]
    ]);
    expect(selection.summary).toEqual({
      totalCards: 4,
      selectedCount: 2,
      omittedCount: 2,
      selectedBytes: 256,
      omittedBytes: 224
    });
  });

  it("keeps output metadata-only and independent from raw evidence content", () => {
    const workspace = buildTaskWorkspace({
      workspaceId: "workspace-run-1",
      profileId: "software-completion-v0",
      artifactRequirements: [artifact("verification_output", "missing")]
    });
    const selection = buildContextSelection({
      selectionId: "selection-run-1",
      workspace,
      strategyId: "terminal-gap-first-v0",
      budgetMaxBytes: 512,
      proofGaps: [],
      repairEvidenceIds: [],
      gateRunRecord: undefined
    });

    const json = JSON.stringify({ workspace, selection });
    expect(json).not.toContain("diff --git");
    expect(json).not.toContain("Host final answer");
    expect(json).not.toContain("All tests passed");
  });
});
