import { readFile, rm } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import { beginDeliveryAttempt, buildRepairProjection, completeDeliveryAttempt } from "../../../src/runtime/agent-delivery/index.js";
import { reconcileRepairResult, storeRepairResult } from "../../../src/runtime/agent-reconciliation/index.js";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  commitRepairControlTransition,
  initializeRepairControlLoop,
  restoreRepairControlLoop
} from "../../../src/runtime/repair-control/store.js";
import {
  createRepairControlTransitionRecord,
  type RepairControlCommittedHead
} from "../../../src/runtime/repair-control/records.js";
import {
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
import { loadStoredVerificationResults } from "../../../src/runtime/verification/verification-store.js";
import { createRepairControlFixture } from "./fixture.js";

const roots: string[] = [];

beforeEach(() => vi.useRealTimers());
const policy: RepairControlPolicy = {
  maximumRounds: 3,
  maximumElapsedMs: 600_000,
  maximumVerificationDurationMs: 600_000,
  maximumRepeatedGateDecisions: 10,
  maximumConsecutiveNoProgressRounds: 10,
  maximumStorageBytes: 2_000_000,
  approvalBoundary: "before_repair"
};
const manifestHash = "a".repeat(64);

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("repair control complete durable lifecycle", () => {
  it("commits and restores three rounds without independently storing round fields", async () => {
    const runId = "run_control_three_rounds";
    const fixture = await createRepairControlFixture(runId);
    roots.push(fixture.workspace);
    const initialized = await initializeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId,
      initialGateId: fixture.decision.gateId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    expect(initialized).toMatchObject({ status: "ok", durableMutation: "committed", releaseSettlement: "confirmed" });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    let state: RepairControlState = {
      kind: "initialized",
      loopId: initialized.record.definition.loopId,
      roundStorageId: initialized.record.round.roundStorageId,
      roundNumber: 1,
      gateId: fixture.decision.gateId,
      gateDecisionId: fixture.decision.decisionId
    };
    let counters: RepairControlCounters = {
      roundsStarted: 0,
      verificationDurationMs: 0,
      repeatedGateDecisionCount: 0,
      consecutiveNoProgressRounds: 0,
      latestGateEquivalenceFingerprint: null,
      latestSubstantiveProgressFingerprint: null
    };
    let sequence = 0;
    const commit = async (event: RepairControlEvent) => {
      const result = transitionRepairControl({ state, event, policy, counters });
      if (result.status !== "ok") throw new Error(result.message);
      sequence += 1;
      const record = createRepairControlTransitionRecord({
        loopId: state.loopId,
        runId,
        sequence,
        previousState: state,
        event,
        nextState: result.state,
        actionIntents: result.actionIntents,
        outcomes: result.outcomes,
        counters: result.counters,
        stopReason: result.terminalReason,
        createdAt: `2026-07-12T04:${String(Math.floor(sequence / 60)).padStart(2, "0")}:${String(sequence % 60).padStart(2, "0")}.000Z`
      });
      const head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${state.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
      const stored = await commitRepairControlTransition({ runRoot: fixture.runRoot, record, expectedHeadHash: head.headHash });
      if (stored.status !== "ok") throw new Error(`${stored.reason}: ${stored.message}`);
      expect(stored).toMatchObject({ status: "ok", durableMutation: "committed", releaseSettlement: "confirmed" });
      const restored = await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId, loopId: state.loopId });
      expect(restored).toMatchObject({ status: "ok", restored: { state: result.state, counters: result.counters } });
      state = result.state;
      counters = result.counters;
    };

    await commit({ type: "loop_started", gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId });
    for (let roundNumber = 1; roundNumber <= 3; roundNumber += 1) {
      if ((state as RepairControlState).kind === "needs_repair") {
        await commit({ type: "approval_requested", boundary: "before_repair" });
      }
      if ((state as RepairControlState).kind === "approval_required") {
        await commit({ type: "approval_granted" });
      }
      const activeState = state as RepairControlState;
      if (activeState.kind !== "needs_repair") throw new Error(`round ${roundNumber} is not active`);
      const source = await deriveTrustedGateDecision({ runRoot: fixture.runRoot, runId, gateId: activeState.gateId });
      if (source.status !== "ok") throw new Error(source.message);
      const repair = await buildAndStoreRepairFromLatestGate({ runId, runRoot: fixture.runRoot, workspaceRoot: fixture.workspace });
      if (repair.status !== "ok") throw new Error(repair.message);
      await commit({ type: "repair_prepared", repairPacketId: repair.packet.repairPacketId });
      const projection = buildRepairProjection(repair.packet);
      if (projection.status !== "ok") throw new Error(projection.message);
      const delivery = await beginDeliveryAttempt({
        runRoot: fixture.runRoot,
        runId,
        sessionId: `session_round_${roundNumber}`,
        childProcessId: process.pid,
        packetType: "repair",
        packetId: projection.packetId,
        packetHash: projection.packetHash,
        projectionHash: projection.projectionHash,
        projectionByteSize: projection.projectionByteSize,
        deliveryId: `delivery_round_${roundNumber}`,
        attemptedAt: `2026-07-13T${20 + roundNumber}:00:00.000Z`
      });
      if (delivery.status !== "ok") throw new Error(delivery.message);
      const deliveryResult = await completeDeliveryAttempt({
        runRoot: fixture.runRoot,
        attempt: delivery.attempt,
        status: "sent",
        completedAt: `2026-07-13T${20 + roundNumber}:01:00.000Z`
      });
      if (deliveryResult.status !== "ok") throw new Error(deliveryResult.message);
      await commit({ type: "delivery_settled", deliveryId: delivery.attempt.deliveryId, repairPacketId: repair.packet.repairPacketId, outcome: "succeeded" });
      const accepted = await storeRepairResult({
        runRoot: fixture.runRoot,
        runId,
        sessionId: `session_round_${roundNumber}`,
        deliveryId: delivery.attempt.deliveryId,
        result: {
          type: "normproof.repair_result",
          version: AGENT_PROTOCOL_VERSION,
          runId,
          repairPacketId: repair.packet.repairPacketId,
          checkpointId: repair.packet.targetCheckpointId,
          status: "applied",
          completedInstructionKinds: [repair.packet.instructions[0]!.kind]
        },
        sourceFileHash: String(roundNumber).repeat(64),
        receivedAt: `2026-07-13T${20 + roundNumber}:02:00.000Z`
      });
      if (accepted.status !== "ok") throw new Error(`round ${roundNumber}: ${accepted.message}`);
      await commit({ type: "repair_result_accepted", repairResultRecordId: accepted.record.meta.resultRecordId });
      const reconciliation = await reconcileRepairResult({
        runRoot: fixture.runRoot,
        workspaceRoot: fixture.workspace,
        runId,
        resultRecordId: accepted.record.meta.resultRecordId,
        taskManifestHash: manifestHash,
        allowlist: { commands: ["check_a", "check_b"].map((commandId) => ({ commandId, argv: ["node", "-e", "process.exit(1)"] })) },
        requiredEvidenceIds: ["check_a", "check_b"]
      });
      if (reconciliation.status !== "ok") throw new Error("message" in reconciliation ? reconciliation.message : reconciliation.status);
      const resulting = reconciliation.record.resultingGateId === null ? null : await deriveTrustedGateDecision({
        runRoot: fixture.runRoot, runId, gateId: reconciliation.record.resultingGateId
      });
      if (resulting !== null && resulting.status !== "ok") throw new Error(resulting.message);
      const verification = await loadStoredVerificationResults(fixture.runRoot, runId, { pointerValidation: "metadata" });
      if (verification.status !== "ok") throw new Error(verification.message);
      const verificationDurationDeltaMs = reconciliation.record.verificationRecordIds.reduce((total, recordId) =>
        total + (verification.records.find((entry) => entry.meta.recordId === recordId)?.packet.durationMs ?? 0), 0);
      await commit({
        type: "reconciliation_settled",
        reconciliationId: reconciliation.record.reconciliationId,
        workflowOutcome: reconciliation.record.status === "accepted_for_next_decision" ? "completion_candidate" : reconciliation.record.status,
        gateId: resulting?.decision.gateId ?? null,
        gateDecisionId: resulting?.decision.decisionId ?? null,
        gateEquivalenceFingerprint: resulting?.decision.equivalenceFingerprint ?? null,
        substantiveProgressFingerprint: resulting?.decision.substantiveProgressFingerprint ?? null,
        substantiveProgress: resulting === null ? false : hasSubstantiveGateProgress(source.decision.semanticSnapshot, resulting.decision.semanticSnapshot),
        verificationDurationDeltaMs
      });
    }
    expect(state).toMatchObject({ kind: "stopped", roundNumber: 3, reason: "maximum_rounds_reached" });
    const restored = await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId, loopId: state.loopId });
    expect(restored).toMatchObject({ status: "ok", restored: { rounds: { length: 3 }, transitions: { length: 18 }, state } });
  }, 40_000);
});
