import { readFile, rm, writeFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { beginDeliveryAttempt, buildRepairProjection, completeDeliveryAttempt } from "../../../src/runtime/agent-delivery/index.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import { reconcileRepairResult, storeRepairResult } from "../../../src/runtime/agent-reconciliation/index.js";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  commitRepairControlTransition,
  initializeRepairControlLoop,
  restoreRepairControlLoop
} from "../../../src/runtime/repair-control/store.js";
import {
  createRepairControlTransitionRecord,
  type RepairControlCommittedHead,
  type RepairControlRoundRecord
} from "../../../src/runtime/repair-control/records.js";
import {
  deriveRoundStorageId,
  deriveTrustedGateDecision,
  hasSubstantiveGateProgress
} from "../../../src/runtime/repair-control/identity.js";
import {
  transitionRepairControl
} from "../../../src/runtime/repair-control/transition.js";
import {
  type RepairControlCounters,
  type RepairControlEvent,
  type RepairControlState
} from "../../../src/runtime/repair-control/model.js";
import {
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/policy.js";
import { commitRepairControlTransitionCommit } from "../../../src/runtime/repair-control/commit.js";
import { advanceRepairControlAt } from "../../../src/runtime/repair-control/advancement/advance.js";
import { loadStoredVerificationResults } from "../../../src/runtime/verification/verification-store.js";
import { createActiveSecondRoundRepairControlLoop, createRepairControlFixture } from "./fixture.js";

const roots: string[] = [];
const policy: RepairControlPolicy = {
  maximumRounds: 4,
  maximumElapsedMs: 600_000,
  maximumVerificationDurationMs: 600_000,
  maximumRepeatedGateDecisions: 10,
  maximumConsecutiveNoProgressRounds: 10,
  maximumStorageBytes: 2_000_000,
  approvalBoundary: "never"
};

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("repair control later-round durable outcomes", () => {
  it.each([
    { scenario: "blocked", workflowOutcome: "blocked", expectedKind: "stopped", expectedReason: "blocked", command: "mapped", policyChange: {} },
    { scenario: "failed", workflowOutcome: "failed", expectedKind: "stopped", expectedReason: "failed", command: "missing", policyChange: {} },
    { scenario: "completion_candidate", workflowOutcome: "completion_candidate", expectedKind: "completion_candidate", expectedReason: null, command: "passing", policyChange: {} },
    { scenario: "verification_duration_stop", workflowOutcome: "needs_repair", expectedKind: "stopped", expectedReason: "maximum_verification_time_reached", command: "failing", policyChange: { maximumVerificationDurationMs: 3 } },
    { scenario: "repeated_gate_stop", workflowOutcome: "needs_repair", expectedKind: "stopped", expectedReason: "repeated_gate_decision", command: "failing", policyChange: { maximumRepeatedGateDecisions: 2 } },
    { scenario: "no_progress_stop", workflowOutcome: "needs_repair", expectedKind: "stopped", expectedReason: "no_progress", command: "failing", policyChange: { maximumConsecutiveNoProgressRounds: 2 } },
    { scenario: "future_round", workflowOutcome: "needs_repair", expectedKind: "needs_repair", expectedReason: null, command: "failing", policyChange: {} },
    { scenario: "maximum_round_stop", workflowOutcome: "needs_repair", expectedKind: "stopped", expectedReason: "maximum_rounds_reached", command: "failing", policyChange: { maximumRounds: 2 } },
    { scenario: "next_round_partial", workflowOutcome: "needs_repair", expectedKind: "needs_repair", expectedReason: null, command: "failing", policyChange: {} },
    { scenario: "reconciliation_concurrent", workflowOutcome: "needs_repair", expectedKind: "needs_repair", expectedReason: null, command: "failing", policyChange: {} }
  ] as const)("commits $scenario reconciliation in active round two", async ({ scenario, workflowOutcome, expectedKind, expectedReason, command, policyChange }) => {
    const runId = `run_round_two_${scenario}`;
    let selectedPolicy: RepairControlPolicy = { ...policy, ...policyChange };
    const fixture = await createActiveSecondRoundRepairControlLoop(
      runId,
      scenario === "verification_duration_stop"
        ? (firstDuration) => ({ ...selectedPolicy, maximumVerificationDurationMs: firstDuration + 1 })
        : selectedPolicy
    );
    selectedPolicy = fixture.policy;
    roots.push(fixture.workspace);
    let state: RepairControlState = fixture.state;
    let counters = fixture.counters;
    let sequence = fixture.sequence;
    const commit = async (event: RepairControlEvent) => {
      const result = transitionRepairControl({ state, event, policy: selectedPolicy, counters });
      if (result.status !== "ok") throw new Error(result.message);
      sequence += 1;
      const record = createRepairControlTransitionRecord({
        loopId: state.loopId, runId, sequence, previousState: state, event,
        nextState: result.state, actionIntents: result.actionIntents, outcomes: result.outcomes,
        counters: result.counters, stopReason: result.terminalReason,
        createdAt: `2026-07-12T04:00:${String(sequence).padStart(2, "0")}.000Z`
      });
      const head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${state.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
      const stored = await commitRepairControlTransition({ runRoot: fixture.runRoot, record, expectedHeadHash: head.headHash });
      if (stored.status !== "ok") throw new Error(`${stored.reason}: ${stored.message}`);
      state = result.state;
      counters = result.counters;
    };
    const sourceState = state;
    if (sourceState.kind !== "needs_repair") throw new Error("round two is not active");
    const source = await deriveTrustedGateDecision({ runRoot: fixture.runRoot, runId, gateId: sourceState.gateId });
    if (source.status !== "ok") throw new Error(source.message);
    const firstRepairMetaPath = `${fixture.runRoot}/repair/${fixture.repair.repairPacketId}.meta.json`;
    const firstRepairMeta = JSON.parse(await readFile(firstRepairMetaPath, "utf8")) as Record<string, unknown>;
    await writeFile(firstRepairMetaPath, `${JSON.stringify({
      ...firstRepairMeta,
      createdAt: "2026-07-12T00:01:30.000Z"
    }, null, 2)}\n`);
    const repair = await buildAndStoreRepairFromLatestGate({ runId, runRoot: fixture.runRoot, workspaceRoot: fixture.workspace });
    if (repair.status !== "ok") throw new Error(repair.message);
    await commit({ type: "repair_prepared", repairPacketId: repair.packet.repairPacketId });
    const projection = buildRepairProjection(repair.packet);
    if (projection.status !== "ok") throw new Error(projection.message);
    const delivery = await beginDeliveryAttempt({
      runRoot: fixture.runRoot, runId, sessionId: `session_${scenario}`, childProcessId: process.pid,
      packetType: "repair", packetId: projection.packetId, packetHash: projection.packetHash,
      projectionHash: projection.projectionHash, projectionByteSize: projection.projectionByteSize,
      deliveryId: `delivery_${scenario}`, attemptedAt: "2026-07-13T20:00:00.000Z"
    });
    if (delivery.status !== "ok") throw new Error(delivery.message);
    const settled = await completeDeliveryAttempt({ runRoot: fixture.runRoot, attempt: delivery.attempt, status: "sent", completedAt: "2026-07-13T20:01:00.000Z" });
    if (settled.status !== "ok") throw new Error(settled.message);
    await commit({ type: "delivery_settled", deliveryId: delivery.attempt.deliveryId, repairPacketId: repair.packet.repairPacketId, outcome: "succeeded" });
    const accepted = await storeRepairResult({
      runRoot: fixture.runRoot, runId, sessionId: `session_${scenario}`, deliveryId: delivery.attempt.deliveryId,
      result: {
        type: "normproof.repair_result", version: AGENT_PROTOCOL_VERSION, runId,
        repairPacketId: repair.packet.repairPacketId, checkpointId: repair.packet.targetCheckpointId,
        status: "applied", completedInstructionKinds: [repair.packet.instructions[0]!.kind]
      },
      sourceFileHash: "d".repeat(64), receivedAt: "2026-07-13T20:02:00.000Z"
    });
    if (accepted.status !== "ok") throw new Error(accepted.message);
    await commit({ type: "repair_result_accepted", repairResultRecordId: accepted.record.meta.resultRecordId });
    const commands = command === "mapped"
      ? [{ commandId: "unmapped_command", argv: ["node", "-e", "process.exit(0)"] }]
      : ["check_a", "check_b"].map((commandId) => ({
          commandId,
          argv: command === "missing"
            ? ["normproof-command-does-not-exist"]
            : ["node", "-e", command === "failing" ? "process.exit(1)" : "process.exit(0)"]
        }));
    const reconciliation = await reconcileRepairResult({
      runRoot: fixture.runRoot, workspaceRoot: fixture.workspace, runId,
      resultRecordId: accepted.record.meta.resultRecordId,
      taskManifestHash: "a".repeat(64), allowlist: { commands }, requiredEvidenceIds: ["check_a", "check_b"]
    });
    if (reconciliation.status !== "ok") throw new Error("message" in reconciliation ? reconciliation.message : reconciliation.status);
    expect(reconciliation.record.status).toBe(workflowOutcome === "completion_candidate" ? "accepted_for_next_decision" : workflowOutcome);
    const resulting = reconciliation.record.resultingGateId === null ? null : await deriveTrustedGateDecision({
      runRoot: fixture.runRoot, runId, gateId: reconciliation.record.resultingGateId
    });
    if (resulting !== null && resulting.status !== "ok") throw new Error(resulting.message);
    const verification = await loadStoredVerificationResults(fixture.runRoot, runId, { pointerValidation: "metadata" });
    if (verification.status !== "ok") throw new Error(verification.message);
    const verificationDurationDeltaMs = reconciliation.record.verificationRecordIds.reduce((total, recordId) =>
      total + (verification.records.find((entry) => entry.meta.recordId === recordId)?.packet.durationMs ?? 0), 0);
    const reconciliationEvent: RepairControlEvent = {
      type: "reconciliation_settled",
      reconciliationId: reconciliation.record.reconciliationId,
      workflowOutcome,
      gateId: resulting?.decision.gateId ?? null,
      gateDecisionId: resulting?.decision.decisionId ?? null,
      gateEquivalenceFingerprint: resulting?.decision.equivalenceFingerprint ?? null,
      substantiveProgressFingerprint: resulting?.decision.substantiveProgressFingerprint ?? null,
      substantiveProgress: resulting === null ? false : hasSubstantiveGateProgress(source.decision.semanticSnapshot, resulting.decision.semanticSnapshot),
      verificationDurationDeltaMs
    };
    if (scenario === "next_round_partial" || scenario === "reconciliation_concurrent") {
      const result = transitionRepairControl({ state, event: reconciliationEvent, policy: selectedPolicy, counters });
      if (result.status !== "ok") throw new Error(result.message);
      const record = createRepairControlTransitionRecord({
        loopId: state.loopId, runId, sequence: sequence + 1, previousState: state,
        event: reconciliationEvent, nextState: result.state, actionIntents: result.actionIntents,
        outcomes: result.outcomes, counters: result.counters, stopReason: result.terminalReason,
        createdAt: "2026-07-12T04:00:20.000Z"
      });
      const headPath = `${fixture.runRoot}/repair-control/${state.loopId}/head.json`;
      const head = JSON.parse(await readFile(headPath, "utf8")) as RepairControlCommittedHead;
      if (scenario === "reconciliation_concurrent") {
        let releaseAdmission: (() => void) | undefined;
        let admissionReached: (() => void) | undefined;
        const held = new Promise<void>((resolve) => { releaseAdmission = resolve; });
        const reached = new Promise<void>((resolve) => { admissionReached = resolve; });
        const winner = commitRepairControlTransitionCommit({
          runRoot: fixture.runRoot,
          record,
          expectedHeadHash: head.headHash,
          io: {
            admission: {
              writeExclusive: async (...args) => {
                const { writeContainedJsonFileExclusive } = await import("../../../src/runtime/run-records/json-files.js");
                await writeContainedJsonFileExclusive(...args);
                admissionReached?.();
                await held;
              }
            }
          }
        });
        await reached;
        const competitors = [
          commitRepairControlTransitionCommit({ runRoot: fixture.runRoot, record, expectedHeadHash: head.headHash }),
          commitRepairControlTransitionCommit({
            runRoot: fixture.runRoot,
            record: fixture.transitions[4]!,
            expectedHeadHash: fixture.expectedHeadHashes[4]!
          })
        ];
        releaseAdmission?.();
        const results = await Promise.all([
          winner,
          ...competitors
        ]);
        expect(results.filter((entry) => entry.status === "ok")).toHaveLength(1);
        expect(results.filter((entry) => entry.status === "failed")).toHaveLength(2);
        expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId, loopId: state.loopId }))
          .toMatchObject({ status: "ok", restored: { state: { kind: "needs_repair", roundNumber: 3 }, rounds: { length: 3 } } });
        const roundsRoot = `${fixture.runRoot}/repair-control/${state.loopId}/rounds`;
        const firstPath = `${roundsRoot}/${deriveRoundStorageId(state.loopId, 1)}.json`;
        const secondPath = `${roundsRoot}/${deriveRoundStorageId(state.loopId, 2)}.json`;
        const firstRound = JSON.parse(await readFile(firstPath, "utf8")) as RepairControlRoundRecord;
        const secondRound = JSON.parse(await readFile(secondPath, "utf8")) as RepairControlRoundRecord;
        const transpositions: Array<{
          name: string;
          change: Partial<RepairControlRoundRecord>;
        }> = [
          { name: "later-round repair identity removal", change: { repairRoundId: null } },
          {
            name: "repair packet identity",
            change: {
              repairPacketId: firstRound.repairPacketId,
              repairRoundId: firstRound.repairRoundId
            }
          },
          { name: "delivery identity", change: { deliveryId: firstRound.deliveryId } },
          { name: "result identity", change: { repairResultRecordId: firstRound.repairResultRecordId } },
          { name: "reconciliation identity", change: { reconciliationId: firstRound.reconciliationId } },
          {
            name: "resulting Gate identity",
            change: {
              resultingGateId: firstRound.resultingGateId,
              resultingGateDecisionId: firstRound.resultingGateDecisionId,
              resultingGateEquivalenceFingerprint: firstRound.resultingGateEquivalenceFingerprint,
              resultingSubstantiveProgressFingerprint: firstRound.resultingSubstantiveProgressFingerprint
            }
          },
          {
            name: "workspace context",
            change: {
              workspaceDeltaContextHash:
                firstRound.workspaceDeltaContextHash === secondRound.workspaceDeltaContextHash
                  ? "f".repeat(64)
                  : firstRound.workspaceDeltaContextHash
            }
          },
          {
            name: "verification duration",
            change: {
              verificationDurationDeltaMs:
                firstRound.verificationDurationDeltaMs === secondRound.verificationDurationDeltaMs
                  ? secondRound.verificationDurationDeltaMs + 1
                  : firstRound.verificationDurationDeltaMs
            }
          }
        ];
        for (const transposition of transpositions) {
          await writeFile(secondPath, `${JSON.stringify({ ...secondRound, ...transposition.change })}\n`);
          expect(
            await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId, loopId: state.loopId }),
            transposition.name
          ).toMatchObject({ status: "failed" });
          await writeFile(secondPath, `${JSON.stringify(secondRound)}\n`);
        }
        return;
      }
      let creations = 0;
      const stored = await commitRepairControlTransitionCommit({
        runRoot: fixture.runRoot, record, expectedHeadHash: head.headHash,
        io: {
          writeExclusive: async (...args) => {
            creations += 1;
            if (creations === 2) throw new Error("forced transition creation after next round");
            const { writeContainedJsonFileExclusive } = await import("../../../src/runtime/run-records/json-files.js");
            return writeContainedJsonFileExclusive(...args);
          }
        }
      });
      expect(stored).toMatchObject({ status: "failed", durableMutation: "unknown", releaseSettlement: "retained_for_recovery", recoveryRequired: true });
      expect(JSON.parse(await readFile(headPath, "utf8"))).toMatchObject({ headHash: head.headHash });
      const nextRoundId = deriveRoundStorageId(state.loopId, 3);
      expect(JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${state.loopId}/rounds/${nextRoundId}.json`, "utf8")))
        .toMatchObject({ roundNumber: 3 });
      expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId, loopId: state.loopId }))
        .toMatchObject({ status: "failed", reason: "repair_control_recovery_required" });
      return;
    }
    const expectedTransition = transitionRepairControl({
      state,
      event: reconciliationEvent,
      policy: selectedPolicy,
      counters
    });
    if (expectedTransition.status !== "ok") throw new Error(expectedTransition.message);
    expect(expectedTransition.state).toMatchObject(expectedReason === null ? {} : { reason: expectedReason });
    const advanced = await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId },
      "2026-07-12T04:00:20.000Z"
    );
    expect(advanced).toMatchObject({
      status: "committed",
      previousStateKind: "reconciliation_required",
      nextStateKind: expectedKind
    });
    const restored = await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId, loopId: state.loopId });
    expect(restored).toMatchObject({
      status: "ok",
      restored: {
        state: expectedTransition.state,
        counters: expectedTransition.counters,
        rounds: { length: expectedKind === "needs_repair" ? 3 : 2 }
      }
    });
    if (restored.status !== "ok") throw new Error(restored.message);
    state = restored.restored.state;
    counters = restored.restored.counters;
    sequence = restored.restored.committedSequence;

    if (workflowOutcome === "completion_candidate") {
      const head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${state.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
      const terminalEvents: RepairControlEvent[] = [
        { type: "repair_prepared", repairPacketId: "repair_terminal" },
        { type: "approval_requested", boundary: "before_repair" },
        { type: "approval_granted" },
        { type: "delivery_settled", deliveryId: "delivery_terminal", repairPacketId: "repair_terminal", outcome: "succeeded" },
        { type: "repair_result_accepted", repairResultRecordId: "result_terminal" },
        {
          type: "reconciliation_settled", reconciliationId: "reconciliation_terminal",
          workflowOutcome: "needs_repair", gateId: "gate_terminal", gateDecisionId: "decision_terminal",
          gateEquivalenceFingerprint: "a".repeat(64), substantiveProgressFingerprint: "b".repeat(64),
          substantiveProgress: false, verificationDurationDeltaMs: 0
        }
      ];
      for (const event of terminalEvents) {
        const invalid = createRepairControlTransitionRecord({
          loopId: state.loopId, runId, sequence: sequence + 1, previousState: state,
          event, nextState: state, actionIntents: [],
          outcomes: { action: "succeeded", workflow: "completion_candidate", durableValidation: "valid" },
          counters, stopReason: null, createdAt: "2026-07-12T04:00:20.000Z"
        });
        expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record: invalid, expectedHeadHash: head.headHash }))
          .toMatchObject({ status: "failed", reason: "terminal_state", durableMutation: "not_committed" });
      }
    }
  }, 30_000);

  it("commits an elapsed-limit stop in the active second round", async () => {
    const runId = "run_round_two_elapsed_stop";
    const fixture = await createActiveSecondRoundRepairControlLoop(runId, policy);
    roots.push(fixture.workspace);
    const event = { type: "elapsed_limit_reached" as const };
    const result = transitionRepairControl({
      state: fixture.state,
      event,
      policy,
      counters: fixture.counters,
      elapsedLimitReached: true
    });
    if (result.status !== "ok") throw new Error(result.message);
    const record = createRepairControlTransitionRecord({
      loopId: fixture.state.loopId,
      runId,
      sequence: fixture.sequence + 1,
      previousState: fixture.state,
      event,
      nextState: result.state,
      actionIntents: result.actionIntents,
      outcomes: result.outcomes,
      counters: result.counters,
      stopReason: result.terminalReason,
      createdAt: "2026-07-12T04:10:00.000Z"
    });
    const head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.state.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record, expectedHeadHash: head.headHash }))
      .toMatchObject({ status: "ok", durableMutation: "committed", releaseSettlement: "confirmed" });
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId, loopId: fixture.state.loopId }))
      .toMatchObject({ status: "ok", restored: { state: { kind: "stopped", reason: "maximum_elapsed_time_reached", roundNumber: 2 }, rounds: { length: 2 } } });
  }, 20_000);

  it("binds a failed delivery outcome and rejects a conflicting caller outcome before mutation", async () => {
    const runId = "run_delivery_failed_binding";
    const fixture = await createRepairControlFixture(runId);
    roots.push(fixture.workspace);
    const repair = await buildAndStoreRepairFromLatestGate({ runId, runRoot: fixture.runRoot, workspaceRoot: fixture.workspace });
    if (repair.status !== "ok") throw new Error(repair.message);
    const projection = buildRepairProjection(repair.packet);
    if (projection.status !== "ok") throw new Error(projection.message);
    const delivery = await beginDeliveryAttempt({
      runRoot: fixture.runRoot, runId, sessionId: "session_failed_delivery", childProcessId: process.pid,
      packetType: "repair", packetId: projection.packetId, packetHash: projection.packetHash,
      projectionHash: projection.projectionHash, projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_failed_binding", attemptedAt: "2026-07-13T20:00:00.000Z"
    });
    if (delivery.status !== "ok") throw new Error(delivery.message);
    const failed = await completeDeliveryAttempt({
      runRoot: fixture.runRoot, attempt: delivery.attempt, status: "failed",
      errorCode: "child_input_closed", completedAt: "2026-07-13T20:01:00.000Z"
    });
    if (failed.status !== "ok") throw new Error(failed.message);
    const initialized = await initializeRepairControlLoop({
      runRoot: fixture.runRoot, runId, initialGateId: fixture.decision.gateId,
      policy, createdAt: "2026-07-12T04:00:00.000Z"
    });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    let state: RepairControlState = {
      kind: "initialized", loopId: initialized.record.definition.loopId,
      roundStorageId: initialized.record.round.roundStorageId, roundNumber: 1,
      gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId
    };
    let counters: RepairControlCounters = { roundsStarted: 0, verificationDurationMs: 0, repeatedGateDecisionCount: 0, consecutiveNoProgressRounds: 0, latestGateEquivalenceFingerprint: null, latestSubstantiveProgressFingerprint: null };
    let sequence = 0;
    const recordFor = (event: RepairControlEvent) => {
      const result = transitionRepairControl({ state, event, policy, counters });
      if (result.status !== "ok") throw new Error(result.message);
      return { result, record: createRepairControlTransitionRecord({
        loopId: state.loopId, runId, sequence: sequence + 1, previousState: state, event,
        nextState: result.state, actionIntents: result.actionIntents, outcomes: result.outcomes,
        counters: result.counters, stopReason: result.terminalReason,
        createdAt: `2026-07-12T04:00:0${sequence + 1}.000Z`
      }) };
    };
    const commit = async (event: RepairControlEvent) => {
      const next = recordFor(event);
      const head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${state.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
      const stored = await commitRepairControlTransition({ runRoot: fixture.runRoot, record: next.record, expectedHeadHash: head.headHash });
      if (stored.status !== "ok") throw new Error(stored.message);
      sequence += 1;
      state = next.result.state;
      counters = next.result.counters;
    };
    await commit({ type: "loop_started", gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId });
    await commit({ type: "repair_prepared", repairPacketId: repair.packet.repairPacketId });
    const headPath = `${fixture.runRoot}/repair-control/${state.loopId}/head.json`;
    const headBefore = JSON.parse(await readFile(headPath, "utf8")) as RepairControlCommittedHead;
    const conflicting = recordFor({ type: "delivery_settled", deliveryId: delivery.attempt.deliveryId, repairPacketId: repair.packet.repairPacketId, outcome: "succeeded" });
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record: conflicting.record, expectedHeadHash: headBefore.headHash }))
      .toMatchObject({ status: "failed", reason: "round_delivery_binding_invalid", durableMutation: "not_committed" });
    expect(JSON.parse(await readFile(headPath, "utf8"))).toMatchObject({ headHash: headBefore.headHash });
    await commit({ type: "delivery_settled", deliveryId: delivery.attempt.deliveryId, repairPacketId: repair.packet.repairPacketId, outcome: "failed" });
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId, loopId: state.loopId }))
      .toMatchObject({ status: "ok", restored: { state: { kind: "stopped", reason: "failed", roundNumber: 1 }, rounds: [{ deliveryId: delivery.attempt.deliveryId }] } });
  });

  it("restores a before-delivery approval lifecycle after later delivery fields are committed", async () => {
    const runId = "run_before_delivery_approval";
    const fixture = await createActiveSecondRoundRepairControlLoop(runId, { ...policy, approvalBoundary: "before_delivery" });
    roots.push(fixture.workspace);
    expect(fixture.sequence).toBe(6);
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId, loopId: fixture.state.loopId }))
      .toMatchObject({ status: "ok", restored: { state: { kind: "needs_repair", roundNumber: 2 }, rounds: { length: 2 }, transitions: { length: 6 } } });
  }, 20_000);
});
