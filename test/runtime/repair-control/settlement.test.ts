import { readFile, rm } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  type RepairControlEvent,
  type RepairControlState
} from "../../../src/runtime/repair-control/model.js";
import {
  createRepairControlTransitionRecord,
  type RepairControlCommittedHead,
  type RepairControlTransitionRecord
} from "../../../src/runtime/repair-control/records.js";
import {
  restoreRepairControlLoop
} from "../../../src/runtime/repair-control/store.js";
import {
  transitionRepairControl
} from "../../../src/runtime/repair-control/transition.js";
import {
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/policy.js";
import { commitRepairControlTransitionCommit } from "../../../src/runtime/repair-control/commit.js";
import type { AdmissionResult } from "../../../src/runtime/repair-control/admission.js";
import {
  settleRepairControlMutation,
  type StoreResult
} from "../../../src/runtime/repair-control/settlement.js";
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
  it("maps every valid admission settlement combination", () => {
    const committed: StoreResult<string> = {
      status: "ok",
      record: "record",
      path: "/record.json",
      reused: false,
      durableMutation: "committed"
    };
    const cases: Array<{
      name: string;
      input: AdmissionResult<StoreResult<string>>;
      expected: Record<string, unknown>;
    }> = [
      {
        name: "ordinary committed release",
        input: { status: "settled", value: committed, releaseSettlement: "confirmed", recoveryRequired: false },
        expected: { status: "ok", durableMutation: "committed", releaseSettlement: "confirmed", recoveryRequired: false }
      },
      {
        name: "proven active holder",
        input: { status: "failed", reason: "repair_control_busy", message: "busy", durableMutation: "not_committed", releaseSettlement: "not_acquired", recoveryRequired: false },
        expected: { reason: "repair_control_busy", durableMutation: "not_committed", releaseSettlement: "not_acquired", recoveryRequired: false }
      },
      {
        name: "existing recovery marker",
        input: { status: "failed", reason: "repair_control_recovery_required", message: "recovery", durableMutation: "not_committed", releaseSettlement: "existing_recovery_retained", recoveryRequired: true },
        expected: { reason: "repair_control_recovery_required", durableMutation: "not_committed", releaseSettlement: "existing_recovery_retained", recoveryRequired: true }
      },
      {
        name: "admission I/O failure",
        input: { status: "failed", reason: "repair_control_admission_failed", message: "I/O", durableMutation: "not_committed", releaseSettlement: "not_acquired", recoveryRequired: false },
        expected: { reason: "repair_control_admission_failed", durableMutation: "not_committed", releaseSettlement: "not_acquired", recoveryRequired: false }
      },
      {
        name: "confirmed same-token acquisition recovery",
        input: { status: "failed", reason: "repair_control_admission_failed", message: "retained", durableMutation: "not_committed", releaseSettlement: "acquisition_recovery_retained", recoveryRequired: true },
        expected: { reason: "repair_control_admission_failed", durableMutation: "not_committed", releaseSettlement: "acquisition_recovery_retained", recoveryRequired: true }
      },
      {
        name: "unconfirmed same-token acquisition recovery",
        input: { status: "failed", reason: "repair_control_admission_failed", message: "unconfirmed", durableMutation: "not_committed", releaseSettlement: "acquisition_recovery_unconfirmed", recoveryRequired: true },
        expected: { reason: "repair_control_admission_failed", durableMutation: "not_committed", releaseSettlement: "acquisition_recovery_unconfirmed", recoveryRequired: true }
      },
      {
        name: "same-token acquisition ownership loss",
        input: { status: "failed", reason: "repair_control_admission_ownership_lost", message: "lost", durableMutation: "not_committed", releaseSettlement: "ownership_lost", recoveryRequired: true },
        expected: { reason: "repair_control_admission_ownership_lost", durableMutation: "not_committed", releaseSettlement: "ownership_lost", recoveryRequired: true }
      },
      {
        name: "confirmed recovery retention",
        input: { status: "retained", durableMutation: "unknown", releaseSettlement: "retained_for_recovery", recoveryRequired: true, message: "retained" },
        expected: { reason: "repair_control_recovery_required", durableMutation: "unknown", releaseSettlement: "retained_for_recovery", recoveryRequired: true }
      },
      {
        name: "confirmed retention after committed mutation",
        input: { status: "retained", durableMutation: "committed", releaseSettlement: "retained_for_recovery", recoveryRequired: true, message: "retained" },
        expected: { reason: "repair_control_recovery_required", durableMutation: "committed", releaseSettlement: "retained_for_recovery", recoveryRequired: true }
      },
      {
        name: "confirmed retention after non-committed mutation",
        input: { status: "retained", durableMutation: "not_committed", releaseSettlement: "retained_for_recovery", recoveryRequired: true, message: "retained" },
        expected: { reason: "repair_control_recovery_required", durableMutation: "not_committed", releaseSettlement: "retained_for_recovery", recoveryRequired: true }
      },
      {
        name: "unconfirmed recovery retention",
        input: { status: "retention_unconfirmed", durableMutation: "unknown", releaseSettlement: "unconfirmed", recoveryRequired: true, message: "unconfirmed" },
        expected: { reason: "repair_control_recovery_retention_unconfirmed", durableMutation: "unknown", releaseSettlement: "unconfirmed", recoveryRequired: true }
      },
      {
        name: "unconfirmed retention after committed mutation",
        input: { status: "retention_unconfirmed", durableMutation: "committed", releaseSettlement: "unconfirmed", recoveryRequired: true, message: "unconfirmed" },
        expected: { reason: "repair_control_recovery_retention_unconfirmed", durableMutation: "committed", releaseSettlement: "unconfirmed", recoveryRequired: true }
      },
      {
        name: "unconfirmed retention after non-committed mutation",
        input: { status: "retention_unconfirmed", durableMutation: "not_committed", releaseSettlement: "unconfirmed", recoveryRequired: true, message: "unconfirmed" },
        expected: { reason: "repair_control_recovery_retention_unconfirmed", durableMutation: "not_committed", releaseSettlement: "unconfirmed", recoveryRequired: true }
      },
      {
        name: "retention ownership loss",
        input: { status: "ownership_lost", durableMutation: "unknown", releaseSettlement: "ownership_lost", recoveryRequired: true, message: "lost" },
        expected: { reason: "repair_control_admission_ownership_lost", durableMutation: "unknown", releaseSettlement: "ownership_lost", recoveryRequired: true }
      },
      {
        name: "ownership loss after committed mutation",
        input: { status: "ownership_lost", durableMutation: "committed", releaseSettlement: "ownership_lost", recoveryRequired: true, message: "lost" },
        expected: { reason: "repair_control_admission_ownership_lost", durableMutation: "committed", releaseSettlement: "ownership_lost", recoveryRequired: true }
      },
      {
        name: "ownership loss after non-committed mutation",
        input: { status: "ownership_lost", durableMutation: "not_committed", releaseSettlement: "ownership_lost", recoveryRequired: true, message: "lost" },
        expected: { reason: "repair_control_admission_ownership_lost", durableMutation: "not_committed", releaseSettlement: "ownership_lost", recoveryRequired: true }
      },
      {
        name: "committed mutation with unconfirmed release",
        input: { status: "release_unconfirmed", durableMutation: "committed", releaseSettlement: "unconfirmed", recoveryRequired: true, message: "release" },
        expected: { reason: "repair_control_release_unconfirmed", durableMutation: "committed", releaseSettlement: "unconfirmed", recoveryRequired: true }
      },
      {
        name: "non-committed mutation with unconfirmed release",
        input: { status: "release_unconfirmed", durableMutation: "not_committed", releaseSettlement: "unconfirmed", recoveryRequired: true, message: "release" },
        expected: { reason: "repair_control_release_unconfirmed", durableMutation: "not_committed", releaseSettlement: "unconfirmed", recoveryRequired: true }
      },
      {
        name: "committed failed mutation with confirmed release",
        input: {
          status: "settled",
          value: { status: "failed", reason: "stored_failure", message: "failed", durableMutation: "committed" },
          releaseSettlement: "confirmed",
          recoveryRequired: false
        },
        expected: { reason: "stored_failure", durableMutation: "committed", releaseSettlement: "confirmed", recoveryRequired: false }
      },
      {
        name: "non-committed failed mutation with confirmed release",
        input: {
          status: "settled",
          value: { status: "failed", reason: "stored_failure", message: "failed", durableMutation: "not_committed" },
          releaseSettlement: "confirmed",
          recoveryRequired: false
        },
        expected: { reason: "stored_failure", durableMutation: "not_committed", releaseSettlement: "confirmed", recoveryRequired: false }
      }
    ];
    for (const entry of cases) {
      expect(settleRepairControlMutation(entry.input), entry.name).toMatchObject(entry.expected);
    }
  });

  it("preserves admission error provenance through settlement translation", () => {
    const settled = settleRepairControlMutation<string>({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "Error: creation",
      creationError: "Error: creation",
      inspectionError: "Error: inspection",
      retentionError: "Error: retention",
      durableMutation: "not_committed",
      releaseSettlement: "acquisition_recovery_unconfirmed",
      recoveryRequired: true
    });
    expect(settled).toMatchObject({
      reason: "repair_control_admission_failed",
      creationError: "Error: creation",
      inspectionError: "Error: inspection",
      retentionError: "Error: retention",
      settlementError: "Error: retention"
    });
  });

  it("rejects contradictory admission settlement combinations", () => {
    const invalid = [
      { status: "failed", reason: "repair_control_busy", message: "invalid", releaseSettlement: "not_acquired", recoveryRequired: true },
      { status: "failed", reason: "repair_control_recovery_required", message: "invalid", releaseSettlement: "existing_recovery_retained", recoveryRequired: false },
      { status: "failed", reason: "repair_control_admission_failed", message: "invalid", releaseSettlement: "existing_recovery_retained", recoveryRequired: true },
      { status: "failed", reason: "repair_control_admission_failed", message: "invalid", durableMutation: "unknown", releaseSettlement: "not_acquired", recoveryRequired: false },
      { status: "failed", reason: "repair_control_admission_failed", message: "invalid", durableMutation: "not_committed", releaseSettlement: "acquisition_recovery_retained", recoveryRequired: false },
      { status: "failed", reason: "repair_control_admission_failed", message: "invalid", durableMutation: "not_committed", releaseSettlement: "acquisition_recovery_unconfirmed", recoveryRequired: false },
      { status: "failed", reason: "repair_control_admission_ownership_lost", message: "invalid", durableMutation: "not_committed", releaseSettlement: "retained_for_recovery", recoveryRequired: true },
      { status: "retained", durableMutation: "unknown", releaseSettlement: "unconfirmed", recoveryRequired: true, message: "invalid" },
      { status: "ownership_lost", durableMutation: "unknown", releaseSettlement: "retained_for_recovery", recoveryRequired: true, message: "invalid" },
      { status: "retention_unconfirmed", durableMutation: "unknown", releaseSettlement: "confirmed", recoveryRequired: true, message: "invalid" },
      { status: "release_unconfirmed", durableMutation: "committed", releaseSettlement: "unconfirmed", recoveryRequired: false, message: "invalid" },
      { status: "release_unconfirmed", durableMutation: "unknown", releaseSettlement: "unconfirmed", recoveryRequired: true, message: "invalid" },
      {
        status: "settled",
        value: { status: "failed", reason: "invalid", message: "invalid", durableMutation: "unknown" },
        releaseSettlement: "confirmed",
        recoveryRequired: false
      },
      {
        status: "settled",
        value: { status: "failed", reason: "invalid", message: "invalid", durableMutation: "committed", recoveryRequired: true },
        releaseSettlement: "confirmed",
        recoveryRequired: false
      },
      {
        status: "settled",
        value: { status: "ok", record: "record", path: "/record.json", reused: false, durableMutation: "committed" },
        releaseSettlement: "confirmed",
        recoveryRequired: true
      }
    ];
    for (const input of invalid) {
      expect(settleRepairControlMutation(
        input as unknown as AdmissionResult<StoreResult<string>>
      )).toMatchObject({
        status: "failed",
        reason: "repair_control_settlement_invalid",
        releaseSettlement: "unconfirmed",
        recoveryRequired: true
      });
    }
  });

  it("does not convert an unknown mutation into not committed", () => {
    const failed = settleRepairControlMutation({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "contradictory",
      durableMutation: "unknown",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    } as unknown as AdmissionResult<StoreResult<string>>);
    expect(failed).toMatchObject({
      status: "failed",
      reason: "repair_control_settlement_invalid",
      durableMutation: "unknown",
      releaseSettlement: "unconfirmed",
      recoveryRequired: true
    });

    const successful = settleRepairControlMutation({
      status: "settled",
      value: {
        status: "ok",
        record: "record",
        path: "/record.json",
        reused: false,
        durableMutation: "unknown"
      },
      releaseSettlement: "confirmed",
      recoveryRequired: false
    } as unknown as AdmissionResult<StoreResult<string>>);
    expect(successful).toMatchObject({
      status: "failed",
      reason: "repair_control_settlement_invalid",
      durableMutation: "unknown",
      releaseSettlement: "unconfirmed",
      recoveryRequired: true
    });
  });

  it("translates acquisition retention errors without losing the failure tuple", () => {
    expect(settleRepairControlMutation({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "creation failed",
      durableMutation: "not_committed",
      releaseSettlement: "acquisition_recovery_unconfirmed",
      recoveryRequired: true,
      retentionError: "residual marker was invalid"
    })).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "creation failed",
      durableMutation: "not_committed",
      releaseSettlement: "acquisition_recovery_unconfirmed",
      recoveryRequired: true,
      settlementError: "residual marker was invalid"
    });
  });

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
