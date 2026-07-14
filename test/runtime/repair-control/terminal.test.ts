import { readFile, rm } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import {
  commitRepairControlTransition
} from "../../../src/runtime/repair-control/store.js";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  type RepairControlEvent
} from "../../../src/runtime/repair-control/model.js";
import {
  createRepairControlTransitionRecord,
  type RepairControlCommittedHead,
  type RepairControlTransitionRecord
} from "../../../src/runtime/repair-control/records.js";
import {
  transitionRepairControl
} from "../../../src/runtime/repair-control/transition.js";
import {
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/policy.js";
import { createInitializedRepairControlLoop } from "./fixture.js";

const roots: string[] = [];
const policy: RepairControlPolicy = {
  maximumRounds: 3,
  maximumElapsedMs: 60_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 3,
  maximumConsecutiveNoProgressRounds: 3,
  maximumStorageBytes: 1_000_000,
  approvalBoundary: "never"
};

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("repair control terminal immutability", () => {
  it.each([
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
  ] as RepairControlEvent[])("rejects $type after a committed stop without changing head or round", async (event) => {
    const fixture = await createInitializedRepairControlLoop(`run_terminal_${event.type}`, policy);
    roots.push(fixture.workspace);
    const startedResult = transitionRepairControl({
      state: fixture.initialState,
      event: { type: "loop_started", gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId },
      policy,
      counters: EMPTY_REPAIR_CONTROL_COUNTERS
    });
    if (startedResult.status !== "ok") throw new Error(startedResult.message);
    const started = createRepairControlTransitionRecord({
      loopId: fixture.definition.loopId, runId: fixture.runId, sequence: 1,
      previousState: fixture.initialState,
      event: { type: "loop_started", gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId },
      nextState: startedResult.state, actionIntents: startedResult.actionIntents,
      outcomes: startedResult.outcomes, counters: startedResult.counters,
      stopReason: startedResult.terminalReason, createdAt: "2026-07-12T04:00:01.000Z"
    });
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record: started, expectedHeadHash: fixture.head.headHash }))
      .toMatchObject({ status: "ok" });
    const stoppedResult = transitionRepairControl({ state: started.nextState, event: { type: "stop_requested" }, policy, counters: started.counters });
    if (stoppedResult.status !== "ok") throw new Error(stoppedResult.message);
    const stopped = createRepairControlTransitionRecord({
      loopId: fixture.definition.loopId, runId: fixture.runId, sequence: 2,
      previousState: started.nextState, event: { type: "stop_requested" },
      nextState: stoppedResult.state, actionIntents: stoppedResult.actionIntents,
      outcomes: stoppedResult.outcomes, counters: stoppedResult.counters,
      stopReason: stoppedResult.terminalReason, createdAt: "2026-07-12T04:00:02.000Z"
    });
    let head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.definition.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record: stopped, expectedHeadHash: head.headHash }))
      .toMatchObject({ status: "ok" });
    head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.definition.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record: stopped, expectedHeadHash: head.headHash }))
      .toMatchObject({ status: "ok", reused: true, durableMutation: "committed" });
    const roundPath = `${fixture.runRoot}/repair-control/${fixture.definition.loopId}/rounds/${fixture.round.roundStorageId}.json`;
    const roundBefore = await readFile(roundPath, "utf8");
    const invalid: RepairControlTransitionRecord = createRepairControlTransitionRecord({
      loopId: fixture.definition.loopId, runId: fixture.runId, sequence: 3,
      previousState: stopped.nextState, event,
      nextState: stopped.nextState, actionIntents: stopped.actionIntents, outcomes: stopped.outcomes,
      counters: stopped.counters, stopReason: stopped.stopReason,
      createdAt: "2026-07-12T04:00:03.000Z"
    });
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record: invalid, expectedHeadHash: head.headHash }))
      .toMatchObject({ status: "failed", reason: "terminal_state", durableMutation: "not_committed" });
    expect(await readFile(roundPath, "utf8")).toBe(roundBefore);
    expect(JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.definition.loopId}/head.json`, "utf8")))
      .toMatchObject({ headHash: head.headHash, latestCommittedSequence: 2 });
  });
});
