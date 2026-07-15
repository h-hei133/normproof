import { readFile, rm } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import {
  commitRepairControlTransition,
  initializeRepairControlLoop
} from "../../../src/runtime/repair-control/store.js";
import {
  type RepairControlCommittedHead
} from "../../../src/runtime/repair-control/records.js";
import {
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/policy.js";
import { EMPTY_REPAIR_CONTROL_COUNTERS } from "../../../src/runtime/repair-control/model.js";
import { createRepairControlTransitionRecord } from "../../../src/runtime/repair-control/records.js";
import { transitionRepairControl } from "../../../src/runtime/repair-control/transition.js";
import { restoreRepairControlLoop } from "../../../src/runtime/repair-control/restoration.js";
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
  it("returns the validated committed head hash from restoration", async () => {
    const fixture = await createInitializedRepairControlLoop("run_restored_generation", policy);
    roots.push(fixture.workspace);

    const restored = await restoreRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      loopId: fixture.definition.loopId
    });

    expect(restored).toMatchObject({
      status: "ok",
      restored: { expectedCommittedHeadHash: fixture.head.headHash }
    });
  });

  it("rejects repeated complete initialization after sequence-zero initialization", async () => {
    const fixture = await createInitializedRepairControlLoop("run_generation_initial", policy);
    roots.push(fixture.workspace);
    expect(await initializeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    })).toMatchObject({ status: "failed", reason: "repair_control_initialization_conflict" });
  });

  it("rejects identical current-round reuse from a stale generation", async () => {
    const fixture = await createInitializedRepairControlLoop("run_generation_round_reuse", policy);
    roots.push(fixture.workspace);
    const initialHash = await headHash(fixture);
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
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record, expectedHeadHash: initialHash }))
      .toMatchObject({ status: "failed", reason: "committed_head_conflict" });
  });

  it("requires the current committed generation for transition reuse", async () => {
    const fixture = await createInitializedRepairControlLoop("run_generation_transition", policy);
    roots.push(fixture.workspace);
    const transition = {
      ...fixture,
      event: { type: "loop_started" as const, gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId }
    };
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
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record, expectedHeadHash: current.headHash }))
      .toMatchObject({ status: "ok" });
    expect(await commitRepairControlTransition({ runRoot: fixture.runRoot, record, expectedHeadHash: current.headHash }))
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
    expect(await commitRepairControlTransition({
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
