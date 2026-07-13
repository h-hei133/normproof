import { readFile, rm } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  createRepairControlTransitionRecord,
  restoreRepairControlLoop,
  transitionRepairControl,
  type RepairControlCommittedHead,
  type RepairControlEvent,
  type RepairControlPolicy,
  type RepairControlState,
  type RepairControlTransitionRecord
} from "../../../src/runtime/repair-control/index.js";
import { commitRepairControlTransitionCommit } from "../../../src/runtime/repair-control/commit.js";
import { writeContainedJsonFileAtomic } from "../../../src/runtime/run-records/json-files.js";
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

function transition(input: {
  loopId: string;
  runId: string;
  sequence: number;
  state: RepairControlState;
  counters: RepairControlTransitionRecord["counters"];
  event: RepairControlEvent;
}) {
  const result = transitionRepairControl({ state: input.state, event: input.event, policy, counters: input.counters });
  if (result.status !== "ok") throw new Error(result.message);
  return createRepairControlTransitionRecord({
    loopId: input.loopId,
    runId: input.runId,
    sequence: input.sequence,
    previousState: input.state,
    event: input.event,
    nextState: result.state,
    actionIntents: result.actionIntents,
    outcomes: result.outcomes,
    counters: result.counters,
    stopReason: result.terminalReason,
    createdAt: `2026-07-12T04:00:0${input.sequence}.000Z`
  });
}

describe("repair control mutation settlement", () => {
  it("retains admission when transition creation succeeds and head replacement fails", async () => {
    const fixture = await createInitializedRepairControlLoop("run_transition_head_partial", policy);
    roots.push(fixture.workspace);
    const record = transition({
      loopId: fixture.definition.loopId,
      runId: fixture.runId,
      sequence: 1,
      state: fixture.initialState,
      counters: EMPTY_REPAIR_CONTROL_COUNTERS,
      event: { type: "loop_started", gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId }
    });
    const stored = await commitRepairControlTransitionCommit({
      runRoot: fixture.runRoot,
      record,
      expectedHeadHash: fixture.head.headHash,
      io: { writeAtomic: async () => { throw new Error("forced head replacement failure"); } }
    });
    expect(stored).toMatchObject({ status: "failed", durableMutation: "unknown", releaseSettlement: "retained_for_recovery", recoveryRequired: true });
    const head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.definition.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    expect(head.latestCommittedSequence).toBe(0);
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId: fixture.definition.loopId }))
      .toMatchObject({ status: "failed", reason: "repair_control_recovery_required" });
  });

  it("reports committed separately when marker release cannot be confirmed", async () => {
    const fixture = await createInitializedRepairControlLoop("run_transition_release_partial", policy);
    roots.push(fixture.workspace);
    const record = transition({
      loopId: fixture.definition.loopId,
      runId: fixture.runId,
      sequence: 1,
      state: fixture.initialState,
      counters: EMPTY_REPAIR_CONTROL_COUNTERS,
      event: { type: "loop_started", gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId }
    });
    const stored = await commitRepairControlTransitionCommit({
      runRoot: fixture.runRoot,
      record,
      expectedHeadHash: fixture.head.headHash,
      io: { admission: { remove: async () => { throw new Error("forced marker release failure"); } } }
    });
    expect(stored).toMatchObject({
      status: "failed",
      durableMutation: "committed",
      releaseSettlement: "unconfirmed",
      recoveryRequired: true
    });
    const head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.definition.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    expect(head.latestCommittedSequence).toBe(1);
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId: fixture.definition.loopId }))
      .toMatchObject({ status: "failed", reason: "repair_control_recovery_required" });
  });

  it("retains admission when current-round replacement precedes transition creation failure", async () => {
    const fixture = await createInitializedRepairControlLoop("run_round_transition_partial", policy);
    roots.push(fixture.workspace);
    const started = transition({
      loopId: fixture.definition.loopId,
      runId: fixture.runId,
      sequence: 1,
      state: fixture.initialState,
      counters: EMPTY_REPAIR_CONTROL_COUNTERS,
      event: { type: "loop_started", gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId }
    });
    expect(await commitRepairControlTransitionCommit({ runRoot: fixture.runRoot, record: started, expectedHeadHash: fixture.head.headHash }))
      .toMatchObject({ status: "ok" });
    const repair = await buildAndStoreRepairFromLatestGate({ runId: fixture.runId, runRoot: fixture.runRoot, workspaceRoot: fixture.workspace });
    if (repair.status !== "ok") throw new Error(repair.message);
    const prepared = transition({
      loopId: fixture.definition.loopId,
      runId: fixture.runId,
      sequence: 2,
      state: started.nextState,
      counters: started.counters,
      event: { type: "repair_prepared", repairPacketId: repair.packet.repairPacketId }
    });
    const head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.definition.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    const stored = await commitRepairControlTransitionCommit({
      runRoot: fixture.runRoot,
      record: prepared,
      expectedHeadHash: head.headHash,
      io: {
        writeAtomic: writeContainedJsonFileAtomic,
        writeExclusive: async () => { throw new Error("forced transition creation failure"); }
      }
    });
    expect(stored).toMatchObject({ status: "failed", durableMutation: "unknown", releaseSettlement: "retained_for_recovery", recoveryRequired: true });
    const round = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.definition.loopId}/rounds/${fixture.round.roundStorageId}.json`, "utf8"));
    expect(round).toMatchObject({ repairPacketId: repair.packet.repairPacketId, repairRoundId: expect.stringMatching(/^repair_round_/) });
    const unchangedHead = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.definition.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    expect(unchangedHead.latestCommittedSequence).toBe(1);
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId: fixture.definition.loopId }))
      .toMatchObject({ status: "failed", reason: "repair_control_recovery_required" });
  });

  it("allows at most one concurrent repair preparation from one committed head", async () => {
    const fixture = await createInitializedRepairControlLoop("run_round_concurrent_prepare", policy);
    roots.push(fixture.workspace);
    const started = transition({
      loopId: fixture.definition.loopId,
      runId: fixture.runId,
      sequence: 1,
      state: fixture.initialState,
      counters: EMPTY_REPAIR_CONTROL_COUNTERS,
      event: { type: "loop_started", gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId }
    });
    expect(await commitRepairControlTransitionCommit({ runRoot: fixture.runRoot, record: started, expectedHeadHash: fixture.head.headHash }))
      .toMatchObject({ status: "ok" });
    const repair = await buildAndStoreRepairFromLatestGate({ runId: fixture.runId, runRoot: fixture.runRoot, workspaceRoot: fixture.workspace });
    if (repair.status !== "ok") throw new Error(repair.message);
    const prepared = transition({
      loopId: fixture.definition.loopId,
      runId: fixture.runId,
      sequence: 2,
      state: started.nextState,
      counters: started.counters,
      event: { type: "repair_prepared", repairPacketId: repair.packet.repairPacketId }
    });
    const head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.definition.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    const results = await Promise.all([
      commitRepairControlTransitionCommit({ runRoot: fixture.runRoot, record: prepared, expectedHeadHash: head.headHash }),
      commitRepairControlTransitionCommit({ runRoot: fixture.runRoot, record: prepared, expectedHeadHash: head.headHash })
    ]);
    expect(results.filter((result) => result.status === "ok")).toHaveLength(1);
    expect(results.filter((result) => result.status === "failed")).toHaveLength(1);
    expect(results.find((result) => result.status === "failed")).toMatchObject({
      reason: expect.stringMatching(/repair_control_busy|committed_head_conflict/),
      durableMutation: "not_committed"
    });
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId: fixture.definition.loopId }))
      .toMatchObject({ status: "ok", restored: { transitions: { length: 2 } } });
  });

  it("allows at most one concurrent repair preparation in round two", async () => {
    const fixture = await createActiveSecondRoundRepairControlLoop("run_round_two_concurrent_prepare", policy);
    roots.push(fixture.workspace);
    const repair = await buildAndStoreRepairFromLatestGate({ runId: fixture.runId, runRoot: fixture.runRoot, workspaceRoot: fixture.workspace });
    if (repair.status !== "ok") throw new Error(repair.message);
    const prepared = transition({
      loopId: fixture.state.loopId,
      runId: fixture.runId,
      sequence: fixture.sequence + 1,
      state: fixture.state,
      counters: fixture.counters,
      event: { type: "repair_prepared", repairPacketId: repair.packet.repairPacketId }
    });
    const head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${fixture.state.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    const results = await Promise.all([
      commitRepairControlTransitionCommit({ runRoot: fixture.runRoot, record: prepared, expectedHeadHash: head.headHash }),
      commitRepairControlTransitionCommit({ runRoot: fixture.runRoot, record: prepared, expectedHeadHash: head.headHash })
    ]);
    expect(results.filter((result) => result.status === "ok")).toHaveLength(1);
    expect(results.filter((result) => result.status === "failed")).toHaveLength(1);
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId: fixture.state.loopId }))
      .toMatchObject({ status: "ok", restored: { state: { roundNumber: 2 }, transitions: { length: 6 } } });
  }, 20_000);
});
