import { readFile, rm } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import {
  commitRepairControlTransition,
  type RepairControlCommittedHead,
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/index.js";
import { storeRepairControlInitialRoundRecord, storeRepairControlRoundRecord, storeRepairControlTransitionRecord } from "../../../src/runtime/repair-control/persistence.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import { createActiveSecondRoundRepairControlLoop, createInitializedRepairControlLoop } from "./fixture.js";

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

async function headHash(input: { head: RepairControlCommittedHead }) {
  return input.head.headHash;
}

describe("repair control committed generation", () => {
  it("rejects initial round creation after sequence-zero initialization", async () => {
    const fixture = await createInitializedRepairControlLoop("run_generation_initial", policy);
    roots.push(fixture.workspace);
    expect(await storeRepairControlInitialRoundRecord({ runRoot: fixture.runRoot, record: fixture.round }))
      .toMatchObject({ status: "failed", reason: "round_initialization_invalid" });
  });

  it("rejects identical current-round reuse from a stale generation", async () => {
    const fixture = await createInitializedRepairControlLoop("run_generation_round_reuse", policy);
    roots.push(fixture.workspace);
    const initialHash = await headHash(fixture);
    const { transitionRepairControl, createRepairControlTransitionRecord, EMPTY_REPAIR_CONTROL_COUNTERS } = await import("../../../src/runtime/repair-control/index.js");
    const event = { type: "loop_started" as const, gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId };
    const result = transitionRepairControl({ state: fixture.initialState, event, policy, counters: EMPTY_REPAIR_CONTROL_COUNTERS });
    if (result.status !== "ok") throw new Error(result.message);
    const record = createRepairControlTransitionRecord({
      loopId: fixture.definition.loopId, runId: fixture.runId, sequence: 1,
      previousState: fixture.initialState, event, nextState: result.state,
      actionIntents: result.actionIntents, outcomes: result.outcomes,
      counters: result.counters, stopReason: result.terminalReason,
      createdAt: "2026-07-12T04:00:03.000Z"
    });
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record, expectedHeadHash: initialHash }))
      .toMatchObject({ status: "ok" });
    expect(await storeRepairControlRoundRecord({ runRoot: fixture.runRoot, record: fixture.round, expectedHeadHash: initialHash }))
      .toMatchObject({ status: "failed", reason: "committed_head_conflict" });
  });

  it("requires the current committed generation for transition reuse", async () => {
    const fixture = await createInitializedRepairControlLoop("run_generation_transition", policy);
    roots.push(fixture.workspace);
    const transition = {
      ...fixture,
      event: { type: "loop_started" as const, gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId }
    };
    const { transitionRepairControl, createRepairControlTransitionRecord, EMPTY_REPAIR_CONTROL_COUNTERS } = await import("../../../src/runtime/repair-control/index.js");
    const result = transitionRepairControl({ state: fixture.initialState, event: transition.event, policy: fixture.definition.policy, counters: EMPTY_REPAIR_CONTROL_COUNTERS });
    if (result.status !== "ok") throw new Error(result.message);
    const record = createRepairControlTransitionRecord({
      loopId: fixture.definition.loopId,
      runId: fixture.runId,
      sequence: 1,
      previousState: fixture.initialState,
      event: transition.event,
      nextState: result.state,
      actionIntents: result.actionIntents,
      outcomes: result.outcomes,
      counters: result.counters,
      stopReason: result.terminalReason,
      createdAt: "2026-07-12T04:00:03.000Z"
    });
    const current = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.definition.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    expect(await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record, expectedHeadHash: current.headHash }))
      .toMatchObject({ status: "ok" });
    expect(await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record, expectedHeadHash: current.headHash }))
      .toMatchObject({ status: "failed", reason: "committed_head_conflict" });
  });

  it("makes expected generation a required stable commit input", () => {
    type Input = Parameters<typeof commitRepairControlTransition>[0];
    // @ts-expect-error expectedHeadHash is intentionally mandatory.
    const missing: Input = { runRoot: "run", record: null as never };
    expect(missing.runRoot).toBe("run");
  });

  it("rejects stale writers after future-round creation and after round-two advancement", async () => {
    const fixture = await createActiveSecondRoundRepairControlLoop("run_generation_later_round", policy);
    roots.push(fixture.workspace);
    expect(await storeRepairControlTransitionRecord({
      runRoot: fixture.runRoot,
      record: fixture.transitions[4]!,
      expectedHeadHash: fixture.expectedHeadHashes[4]!
    })).toMatchObject({ status: "failed", reason: "committed_head_conflict", durableMutation: "not_committed" });

    const repair = await buildAndStoreRepairFromLatestGate({
      runId: fixture.runId,
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace
    });
    if (repair.status !== "ok") throw new Error(repair.message);
    const { transitionRepairControl, createRepairControlTransitionRecord } = await import("../../../src/runtime/repair-control/index.js");
    const event = { type: "repair_prepared" as const, repairPacketId: repair.packet.repairPacketId };
    const result = transitionRepairControl({ state: fixture.state, event, policy, counters: fixture.counters });
    if (result.status !== "ok") throw new Error(result.message);
    const record = createRepairControlTransitionRecord({
      loopId: fixture.state.loopId, runId: fixture.runId, sequence: fixture.sequence + 1,
      previousState: fixture.state, event, nextState: result.state,
      actionIntents: result.actionIntents, outcomes: result.outcomes,
      counters: result.counters, stopReason: result.terminalReason,
      createdAt: "2026-07-12T04:00:06.000Z"
    });
    const current = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.state.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record, expectedHeadHash: current.headHash }))
      .toMatchObject({ status: "ok" });
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record, expectedHeadHash: current.headHash }))
      .toMatchObject({ status: "failed", reason: "committed_head_conflict", durableMutation: "not_committed" });
  }, 20_000);
});
