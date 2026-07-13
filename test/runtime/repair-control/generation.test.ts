import { readFile, rm } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import {
  storeRepairControlInitialRoundRecord,
  storeRepairControlRoundRecord,
  storeRepairControlTransitionRecord,
  type RepairControlCommittedHead,
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/index.js";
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
    const transition = fixture.head;
    expect(await storeRepairControlRoundRecord({
      runRoot: fixture.runRoot,
      record: fixture.round,
      expectedHeadHash: initialHash
    })).toMatchObject({ status: "ok", reused: true });
    expect(transition.latestCommittedSequence).toBe(0);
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
});
