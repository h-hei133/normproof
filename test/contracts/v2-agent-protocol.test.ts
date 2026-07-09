import { describe, expect, it } from "vitest";
import {
  AGENT_PROTOCOL_VERSION,
  parseCheckpointPacketText,
  parseCompletionClaimText,
  parseFinalProofSummaryText,
  parseGateResultText,
  parseRepairPacketText,
  parseTaskPacketText,
  validateCheckpointPacket,
  validateCompletionClaim,
  validateFinalProofSummary,
  validateGateResult,
  validateObservationPacket,
  validateRepairPacket,
  validateRepairResult,
  validateTaskPacket,
  validateVerificationResult
} from "../../src/contracts/v2/agent-protocol/index.js";
import { CHECKPOINT_KINDS } from "../../src/contracts/v2/checkpoint/index.js";
import { V2ContractError } from "../../src/contracts/v2/common.js";

const REVISION = {
  headSha: "abcdef1",
  dirtyDiffHash: "1234567890abcdef"
};

function baseTaskPacket() {
  return {
    type: "normproof.task_packet",
    version: AGENT_PROTOCOL_VERSION,
    runId: "run_1",
    task: {
      goal: "add v2 contracts",
      domain: "project-development",
      allowedMutationPaths: ["src/**", "test/**"],
      forbiddenMutationPaths: ["package.json"]
    },
    requiredEvidenceIds: ["changed_files", "typecheck_exit_code"],
    allowedVerificationCommands: ["npm run typecheck"],
    completionRule: "do_not_claim_complete_until_gate_passes"
  };
}

describe("v2 agent protocol contracts", () => {
  it("accepts all required packet shapes through real validators and parsers", () => {
    const task = validateTaskPacket(baseTaskPacket());
    expect(task.type).toBe("normproof.task_packet");
    expect(parseTaskPacketText(JSON.stringify(baseTaskPacket())).runId).toBe("run_1");

    expect(
      validateCheckpointPacket({
        type: "normproof.checkpoint_packet",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        checkpointId: "ckpt_1",
        kind: "turn_end",
        workspaceRevision: REVISION,
        evidencePointerIds: ["changed_files"],
        createdAt: "2026-07-09T00:00:00.000Z"
      }).checkpointId
    ).toBe("ckpt_1");

    expect(
      validateObservationPacket({
        type: "normproof.observation_packet",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        checkpointId: "ckpt_1",
        workspaceRevision: REVISION,
        observationPointers: [{ id: "obs_1", path: "observations/changed-files-ckpt_1.json", kind: "changed_files" }]
      }).observationPointers
    ).toHaveLength(1);

    expect(
      validateVerificationResult({
        type: "normproof.verification_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        checkpointId: "ckpt_1",
        commandId: "typecheck",
        commandText: "npm run typecheck",
        exitCode: 0,
        stdoutPointer: "verification/typecheck/stdout.txt",
        stderrPointer: "verification/typecheck/stderr.txt",
        truncated: false,
        durationMs: 120
      }).exitCode
    ).toBe(0);

    const gate = validateGateResult({
      type: "normproof.gate_result",
      version: AGENT_PROTOCOL_VERSION,
      runId: "run_1",
      checkpointId: "ckpt_1",
      status: "repair_required",
      openObligationIds: ["ob_typecheck"],
      missingEvidenceIds: ["typecheck_exit_code"]
    });
    expect(gate.status).toBe("repair_required");
    expect(parseGateResultText(JSON.stringify(gate)).status).toBe("repair_required");

    const repair = validateRepairPacket({
      type: "normproof.repair_packet",
      version: AGENT_PROTOCOL_VERSION,
      runId: "run_1",
      repairPacketId: "repair_1",
      targetCheckpointId: "ckpt_1",
      targetWorkspaceRevision: REVISION,
      status: "ready",
      instructions: [{ kind: "run_verification_command", target: "typecheck" }],
      requiredEvidenceIds: ["typecheck_exit_code"],
      constraints: ["no_raw_content"],
      completionRule: "do_not_claim_complete_until_gate_passes"
    });
    expect(repair.targetCheckpointId).toBe("ckpt_1");
    expect(repair.targetWorkspaceRevision).toEqual(REVISION);
    expect(parseRepairPacketText(JSON.stringify(repair)).repairPacketId).toBe("repair_1");

    expect(
      validateRepairResult({
        type: "normproof.repair_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        repairPacketId: "repair_1",
        checkpointId: "ckpt_2",
        status: "applied",
        completedInstructionKinds: ["run_verification_command"]
      }).status
    ).toBe("applied");

    const claim = validateCompletionClaim({
      type: "normproof.completion_claim",
      version: AGENT_PROTOCOL_VERSION,
      runId: "run_1",
      claimId: "claim_1",
      summary: "work finished",
      isProof: false,
      proofEvidence: false
    });
    expect(claim.isProof).toBe(false);
    expect(parseCompletionClaimText(JSON.stringify(claim)).proofEvidence).toBe(false);

    const summary = validateFinalProofSummary({
      type: "normproof.final_proof_summary",
      version: AGENT_PROTOCOL_VERSION,
      runId: "run_1",
      checkpointId: "ckpt_final",
      verdictPath: "verdict.json",
      ledgerPath: "ledger.json",
      verdictStatus: "proven"
    });
    expect(summary.verdictPath).toBe("verdict.json");
    expect(summary.ledgerPath).toBe("ledger.json");
    expect(parseFinalProofSummaryText(JSON.stringify(summary)).verdictStatus).toBe("proven");
  });

  it("rejects unknown fields on real validators", () => {
    expect(() =>
      validateTaskPacket({
        ...baseTaskPacket(),
        extraField: true
      })
    ).toThrow(/unknown keys: extraField/);

    expect(() =>
      validateGateResult({
        type: "normproof.gate_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        checkpointId: "ckpt_1",
        status: "continue_allowed",
        openObligationIds: [],
        missingEvidenceIds: [],
        unexpected: 1
      })
    ).toThrow(/unknown keys: unexpected/);
  });

  it("rejects raw-content and secret-like carriers", () => {
    expect(() =>
      validateObservationPacket({
        type: "normproof.observation_packet",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        checkpointId: "ckpt_1",
        workspaceRevision: REVISION,
        observationPointers: [],
        rawContent: "file body"
      })
    ).toThrow(/forbidden carriers/);

    expect(() =>
      validateVerificationResult({
        type: "normproof.verification_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        checkpointId: "ckpt_1",
        commandId: "typecheck",
        commandText: "npm run typecheck",
        exitCode: 0,
        stdoutPointer: "verification/typecheck/stdout.txt",
        stderrPointer: "verification/typecheck/stderr.txt",
        truncated: false,
        durationMs: 1,
        commandOutput: "lots of text"
      })
    ).toThrow(/forbidden carriers/);

    expect(() =>
      validateRepairPacket({
        type: "normproof.repair_packet",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        repairPacketId: "repair_1",
        targetCheckpointId: "ckpt_1",
        targetWorkspaceRevision: REVISION,
        status: "ready",
        instructions: [{ kind: "run_verification_command" }],
        requiredEvidenceIds: [],
        constraints: [],
        completionRule: "rule",
        token: "secret-value"
      })
    ).toThrow(/forbidden carriers/);
  });

  it("rejects completion claims that declare themselves as proof", () => {
    expect(() =>
      validateCompletionClaim({
        type: "normproof.completion_claim",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        claimId: "claim_1",
        summary: "done",
        isProof: true,
        proofEvidence: false
      })
    ).toThrow(/isProof must be false/);

    expect(() =>
      validateCompletionClaim({
        type: "normproof.completion_claim",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        claimId: "claim_1",
        summary: "done",
        isProof: false,
        proofEvidence: true
      })
    ).toThrow(/proofEvidence must be false/);
  });

  it("requires repair packet checkpoint and workspace revision binding", () => {
    expect(() =>
      validateRepairPacket({
        type: "normproof.repair_packet",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        repairPacketId: "repair_1",
        status: "ready",
        instructions: [],
        requiredEvidenceIds: [],
        constraints: [],
        completionRule: "rule",
        targetWorkspaceRevision: REVISION
      })
    ).toThrow(/targetCheckpointId/);

    expect(() =>
      validateRepairPacket({
        type: "normproof.repair_packet",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        repairPacketId: "repair_1",
        targetCheckpointId: "ckpt_1",
        status: "ready",
        instructions: [],
        requiredEvidenceIds: [],
        constraints: [],
        completionRule: "rule"
      })
    ).toThrow(/targetWorkspaceRevision/);
  });

  it("requires final proof summary pointers to verdict.json and ledger.json", () => {
    expect(() =>
      validateFinalProofSummary({
        type: "normproof.final_proof_summary",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        checkpointId: "ckpt_final",
        verdictPath: "report.md",
        ledgerPath: "ledger.json",
        verdictStatus: "proven"
      })
    ).toThrow(/verdictPath must be verdict\.json/);

    expect(() =>
      validateFinalProofSummary({
        type: "normproof.final_proof_summary",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        checkpointId: "ckpt_final",
        verdictPath: "verdict.json",
        ledgerPath: "notes.md",
        verdictStatus: "proven"
      })
    ).toThrow(/ledgerPath must be ledger\.json/);
  });

  it("accepts only shared checkpoint kinds on checkpoint packets", () => {
    for (const kind of CHECKPOINT_KINDS) {
      const packet = validateCheckpointPacket({
        type: "normproof.checkpoint_packet",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        checkpointId: "ckpt_1",
        kind,
        workspaceRevision: REVISION,
        evidencePointerIds: [],
        createdAt: "2026-07-09T00:00:00.000Z"
      });
      expect(packet.kind).toBe(kind);
    }

    expect(() =>
      validateCheckpointPacket({
        type: "normproof.checkpoint_packet",
        version: AGENT_PROTOCOL_VERSION,
        runId: "run_1",
        checkpointId: "ckpt_1",
        kind: "middle",
        workspaceRevision: REVISION,
        evidencePointerIds: [],
        createdAt: "2026-07-09T00:00:00.000Z"
      })
    ).toThrow(/CheckpointPacket\.kind must be one of/);
  });

  it("returns a controlled contract error for invalid JSON on parse entry points", () => {
    expect(() => parseTaskPacketText("{not-json")).toThrow(V2ContractError);
    expect(() => parseTaskPacketText("{not-json")).toThrow(/TaskPacket contains invalid JSON/);
    expect(() => parseCheckpointPacketText("")).toThrow(/CheckpointPacket contains invalid JSON/);
    expect(() => parseGateResultText("null")).toThrow();
  });
});
