import { describe, expect, it } from "vitest";
import {
  handleControlCommand,
  handleControlRejection
} from "../../../src/adapters/cli-supervisor/command-handler.js";
import { executeControlAction } from "../../../src/adapters/cli-supervisor/control-actions.js";
import { parseSupervisorOperation } from "../../../src/adapters/cli-supervisor/command/command-model.js";
import { classifyInputLine } from "../../../src/adapters/cli-supervisor/input-classifier.js";
import {
  createSession,
  markAttached,
  markLaunchFailed,
  projectRepairRoundAbnormalStatus,
  recordReconciliationAttempt,
  recordRepairIntake,
  recordRepairReconciliation,
  recordStoredCheckpoint,
  recordVerification
} from "../../../src/adapters/cli-supervisor/session.js";

function control(line: string) {
  const classified = classifyInputLine(line);
  if (classified.kind !== "control") {
    throw new Error("expected control classification");
  }
  return classified;
}

describe("cli-supervisor session state", () => {
  it("tracks attach status and stored checkpoints without proof writes", () => {
    let session = createSession({
      sessionId: "session_test",
      runId: "run_test",
      agentCommand: ["node", "echo-agent.js"],
      workspaceRoot: "/tmp/workspace"
    });
    expect(session.status).toBe("created");
    expect(session.proofArtifactsWritten).toBe(false);

    session = markAttached(session);
    expect(session.status).toBe("attached");

    session = recordStoredCheckpoint(session, {
      record: {
        checkpointId: "ckpt_turn_end_1",
        createdAt: "2026-07-09T00:00:00.000Z"
      },
      recordPath: "/tmp/workspace/.normproof/runs/run_test/checkpoints/ckpt_turn_end_1.json"
    });
    expect(session.checkpointCount).toBe(1);
    expect(session.lastCheckpoint).toEqual({
      id: "ckpt_turn_end_1",
      createdAt: "2026-07-09T00:00:00.000Z",
      stored: true,
      recordPath: "checkpoints/ckpt_turn_end_1.json"
    });
    expect(session.proofArtifactsWritten).toBe(false);
  });

  it("binds a verification checkpoint to its stored creation time", () => {
    const createdAt = "2026-07-10T01:02:03.000Z";
    const session = recordVerification(
      createSession({
        sessionId: "session_verification",
        runId: "run_verification",
        agentCommand: ["node", "echo-agent.js"]
      }),
      {
        capture: {
          packet: { commandId: "typecheck" },
          meta: { recordId: "verification_typecheck_1", commandId: "typecheck" }
        },
        checkpoint: {
          record: { checkpointId: "ckpt_verification_1", createdAt },
          recordPath:
            "/tmp/workspace/.normproof/runs/run_verification/checkpoints/ckpt_verification_1.json"
        }
      }
    );

    expect(session.lastCheckpoint).toMatchObject({
      id: "ckpt_verification_1",
      createdAt
    });
    expect(session.proofArtifactsWritten).toBe(false);
  });

  it("handles /np status, stored /np checkpoint result, and /np exit as control-only actions", async () => {
    let session = markAttached(
      createSession({
        sessionId: "session_test",
        runId: "run_test",
        agentCommand: ["node", "echo-agent.js"]
      })
    );

    const status = await handleControlCommand(session, { operation: "status", output: "completed" });
    expect(status.forwardToAgent).toBe(false);
    expect(status.messages.join("\n")).toContain("status=attached");
    expect(status.messages.join("\n")).toContain("proofArtifactsWritten=false");
    session = status.session;

    const checkpoint = await handleControlCommand(session, {
      operation: "checkpoint",
      output: "completed", result: {
        status: "ok",
        proofEvidence: false,
        proofTruth: false,
        recordPath: "/tmp/r/checkpoints/ckpt_turn_end_1.json",
        observationPath: "/tmp/r/observations/observation-ckpt_turn_end_1.json",
        record: {
          contract: "NormProofV2Checkpoint",
          version: "2.1",
          runId: "run_test",
          checkpointId: "ckpt_turn_end_1",
          parentCheckpointId: "root",
          kind: "turn_end",
          workspaceRevision: {
            headSha: "abcdef1",
            dirtyDiffHash: "1234567890abcdef"
          },
          taskManifestHash: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
          createdAt: "2026-07-09T00:00:00.000Z",
          changedFileSummary: { changedCount: 0, pathIds: [] },
          evidencePointerIds: ["diff_ckpt_turn_end_1"],
          stalePolicy: { bindCheckpointId: true, bindWorkspaceRevision: true }
        },
        observation: {
          checkpointId: "ckpt_turn_end_1",
          runId: "run_test",
          workspaceRevision: {
            headSha: "abcdef1",
            dirtyDiffHash: "1234567890abcdef"
          },
          changedFileSummary: { changedCount: 0, pathIds: [] },
          diffPointer: {
            path: "observations/diff-ckpt_turn_end_1.patch",
            hash: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
            byteSize: 12,
            truncated: false
          },
          allowedPathStatus: "pass",
          forbiddenPathStatus: "pass",
          pathEscapeDenied: false,
          proofEvidence: false,
          proofTruth: false
        }
      }
    });
    expect(checkpoint.forwardToAgent).toBe(false);
    expect(checkpoint.messages.join("\n")).toContain("normproof checkpoint stored");
    expect(checkpoint.session.checkpointCount).toBe(1);
    session = checkpoint.session;

    const exit = await handleControlCommand(session, { operation: "exit", output: "completed" });
    expect(exit.forwardToAgent).toBe(false);
    expect(exit.shouldStopInput).toBe(true);
    expect(exit.session.status).toBe("exiting");
    expect(exit.session.proofArtifactsWritten).toBe(false);
  });

  it("keeps an unevaluated proof preview local and leaves session state unchanged", async () => {
    const session = markAttached(createSession({
      sessionId: "session_preview",
      runId: "run_preview",
      agentCommand: ["node", "echo-agent.js"]
    }));

    const handled = await handleControlCommand(
      session,
      await executeControlAction(session, { kind: "preview" }, {})
    );

    expect(handled.forwardToAgent).toBe(false);
    expect(handled.shouldStopInput).toBe(false);
    expect(handled.session).toBe(session);
    expect(handled.messages.join("\n")).toContain("previewReason=not_configured");
  });

  it("blocks later mutation after preview discovers canonical durable corruption", async () => {
    const session = markAttached(createSession({
      sessionId: "session_preview_corrupt",
      runId: "run_preview_corrupt",
      agentCommand: ["node", "echo-agent.js"]
    }));
    const handled = await handleControlCommand(session, {
      operation: "preview",
      output: "completed",
      result: {
        operation: "proof_preview",
        status: "failed",
        reason: "durable_state_invalid",
        canonicalDurableFailureReason: "canonical_manifest_invalid",
        message: "proof preview durable state invalid",
        previewId: null,
        runId: session.runId,
        admissionSourceId: null,
        admissionAttemptId: null,
        projectedEvidenceCount: 0,
        blockedEvidenceCount: 0,
        baselineVerdictStatus: null,
        integratedVerdictStatus: null,
        newlySatisfiedObligationIds: [],
        stillOpenObligationIds: [],
        regressedObligationIds: [],
        previewAuditStatus: "not_run",
        mutationPerformed: false,
        proofArtifactsWritten: false,
        finalizationAllowed: false,
        quarantineRequired: true
      }
    } as never);

    expect(handled.session).toMatchObject({
      durableStateValid: false,
      durableStateInvalidReason: "canonical_manifest_invalid",
      mutationsBlocked: true,
      proofArtifactsWritten: false
    });
  });

  it("returns controlled errors for unknown /np commands", async () => {
    const session = markAttached(
      createSession({
        agentCommand: ["node", "echo-agent.js"]
      })
    );
    const parsed = parseSupervisorOperation(control("/np finalize"));
    if (parsed.status !== "rejected") throw new Error("expected rejected command");
    const unknown = handleControlRejection(session, parsed);
    expect(unknown.forwardToAgent).toBe(false);
    expect(unknown.messages.join("\n")).toMatch(/unknown \/np command: \/np finalize/);
    expect(unknown.messages.join("\n")).toMatch(/\/np repair/);
    for (const command of ["/np start", "/np next", "/np approve", "/np stop"]) {
      expect(unknown.messages.join("\n")).toContain(command);
    }
    expect(unknown.session.lastControlMessage).toMatch(/unknown \/np command/);

    const missingConfig = await handleControlCommand(session, {
      operation: "gate",
      verificationConfigured: false,
      output: "completed"
    });
    expect(missingConfig.forwardToAgent).toBe(false);
    expect(missingConfig.messages.join("\n")).toMatch(/verification configuration is not configured/);
  });

  it("records launch failure without claiming proof artifacts", () => {
    const session = markLaunchFailed(
      createSession({ agentCommand: ["missing-binary"] }),
      "spawn ENOENT"
    );
    expect(session.status).toBe("failed");
    expect(session.lastError).toBe("spawn ENOENT");
    expect(session.proofArtifactsWritten).toBe(false);
  });

  it("projects abnormal-round flags identically for attempt→intake and reconcil→later-attempt", () => {
    // Shared projector contract used by live mutators and restore.
    expect(
      projectRepairRoundAbnormalStatus({
        hasLatestRepairResult: false,
        hasCanonicalForLatestResult: false,
        hasAnyAttempt: true
      })
    ).toEqual({
      repairRoundAwaitingReconciliation: false,
      repairRoundStoppedBeforeReconciliation: true
    });
    expect(
      projectRepairRoundAbnormalStatus({
        hasLatestRepairResult: true,
        hasCanonicalForLatestResult: false,
        hasAnyAttempt: true
      })
    ).toEqual({
      repairRoundAwaitingReconciliation: true,
      repairRoundStoppedBeforeReconciliation: false
    });
    expect(
      projectRepairRoundAbnormalStatus({
        hasLatestRepairResult: true,
        hasCanonicalForLatestResult: true,
        hasAnyAttempt: true
      })
    ).toEqual({
      repairRoundAwaitingReconciliation: false,
      repairRoundStoppedBeforeReconciliation: false
    });

    let session = markAttached(
      createSession({
        sessionId: "session_flags",
        runId: "run_flags",
        agentCommand: ["node", "echo-agent.js"]
      })
    );

    // attempt-only
    session = recordReconciliationAttempt(session, {
      attemptId: "reconcil_attempt_early",
      status: "blocked",
      reason: "repair_result_missing",
      requestedResultRecordId: "repair_result_missing_target"
    });
    expect(session.repairRoundAwaitingReconciliation).toBe(false);
    expect(session.repairRoundStoppedBeforeReconciliation).toBe(true);
    expect(session.lastReconciliationResultRecordId).toBeNull();

    // attempt → intake: unreconnciled result wins over historical attempt
    session = recordRepairIntake(session, "repair_result_delivery_x", {
      repairRoundId: "repair_round_abc"
    });
    expect(session.lastRepairResultRecordId).toBe("repair_result_delivery_x");
    expect(session.lastReconciliationAttemptId).toBe("reconcil_attempt_early");
    expect(session.repairRoundAwaitingReconciliation).toBe(true);
    expect(session.repairRoundStoppedBeforeReconciliation).toBe(false);
    expect(session.lastRepairResultRecordId === session.lastReconciliationResultRecordId).toBe(
      false
    );

    // canonical reconcil for that result
    session = recordRepairReconciliation(session, {
      resultRecordId: "repair_result_delivery_x",
      status: "needs_repair",
      checkpointId: "ckpt_post",
      gateStatus: "repair_required",
      repairRoundId: "repair_round_abc"
    });
    expect(session.repairRoundAwaitingReconciliation).toBe(false);
    expect(session.repairRoundStoppedBeforeReconciliation).toBe(false);
    expect(session.lastRepairResultRecordId).toBe(session.lastReconciliationResultRecordId);

    // reconcil → later attempt for another request id: must not force stopped=true
    session = recordReconciliationAttempt(session, {
      attemptId: "reconcil_attempt_later",
      status: "blocked",
      reason: "repair_result_missing",
      requestedResultRecordId: "repair_result_other"
    });
    expect(session.lastReconciliationAttemptId).toBe("reconcil_attempt_later");
    expect(session.lastReconciliationResultRecordId).toBe("repair_result_delivery_x");
    expect(session.repairRoundAwaitingReconciliation).toBe(false);
    expect(session.repairRoundStoppedBeforeReconciliation).toBe(false);
  });
});
