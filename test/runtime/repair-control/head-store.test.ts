import { mkdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  createRepairControlCommittedHead,
  createRepairControlTransitionRecord,
  restoreRepairControlLoop,
  storeRepairControlCommittedHead,
  storeRepairControlTransitionRecord,
  transitionRepairControl,
  type RepairControlCommittedHead,
  type RepairControlPolicy,
  type RepairControlTransitionRecord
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

async function initialized(runId: string, selectedPolicy = policy) {
  const fixture = await createInitializedRepairControlLoop(runId, selectedPolicy);
  roots.push(fixture.workspace);
  const event = {
    type: "loop_started" as const,
    gateId: fixture.decision.gateId,
    gateDecisionId: fixture.decision.decisionId
  };
  const result = transitionRepairControl({
    state: fixture.initialState,
    event,
    policy: selectedPolicy,
    counters: EMPTY_REPAIR_CONTROL_COUNTERS
  });
  if (result.status !== "ok") throw new Error(result.message);
  const transition = createRepairControlTransitionRecord({
    loopId: fixture.definition.loopId,
    runId,
    sequence: 1,
    previousState: fixture.initialState,
    event,
    nextState: result.state,
    actionIntents: result.actionIntents,
    outcomes: result.outcomes,
    counters: result.counters,
    stopReason: result.terminalReason,
    createdAt: "2026-07-12T04:00:03.000Z"
  });
  const root = join(fixture.runRoot, "repair-control", fixture.definition.loopId);
  return {
    ...fixture,
    transition,
    headPath: join(root, "head.json"),
    transitionPath: join(root, "transitions", "00000001.json")
  };
}

async function appendTransition(
  fixture: Awaited<ReturnType<typeof initialized>>,
  previous: RepairControlTransitionRecord,
  event: Parameters<typeof transitionRepairControl>[0]["event"],
  sequence: number,
  selectedPolicy: RepairControlPolicy
) {
  const result = transitionRepairControl({
    state: previous.nextState,
    event,
    policy: selectedPolicy,
    counters: previous.counters
  });
  if (result.status !== "ok") throw new Error(result.message);
  const transition = createRepairControlTransitionRecord({
    loopId: fixture.definition.loopId,
    runId: fixture.runId,
    sequence,
    previousState: previous.nextState,
    event,
    nextState: result.state,
    actionIntents: result.actionIntents,
    outcomes: result.outcomes,
    counters: result.counters,
    stopReason: result.terminalReason,
    createdAt: `2026-07-12T04:00:0${sequence + 2}.000Z`
  });
  return transition;
}

async function appendFirst(runId: string) {
  const fixture = await initialized(runId);
  const stored = await storeRepairControlTransitionRecord({
    runRoot: fixture.runRoot,
    record: fixture.transition
  });
  if (stored.status !== "ok") throw new Error(stored.message);
  const head = JSON.parse(await readFile(fixture.headPath, "utf8")) as RepairControlCommittedHead;
  return { ...fixture, head };
}

describe("repair control committed transition head", () => {
  it("requires an explicit sequence-zero head for initialized restoration", async () => {
    const fixture = await initialized("run_head_zero");
    expect(
      await restoreRepairControlLoop({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        loopId: fixture.definition.loopId
      })
    ).toMatchObject({ status: "ok", restored: { state: { kind: "initialized" } } });

    await unlink(fixture.headPath);
    expect(
      await restoreRepairControlLoop({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        loopId: fixture.definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "committed_head_missing" });
  });

  it("rejects a partial committed head", async () => {
    const fixture = await initialized("run_head_partial");
    await writeFile(fixture.headPath, '{"loopId":"partial"}\n');
    expect(
      await restoreRepairControlLoop({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        loopId: fixture.definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "committed_head_invalid" });
  });

  it("rejects an unexpected additional head-like file", async () => {
    const fixture = await initialized("run_head_extra_file");
    await writeFile(join(fixture.headPath, "..", "head-copy.json"), "{}\n");
    expect(
      await restoreRepairControlLoop({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        loopId: fixture.definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "repair_control_layout_invalid" });
  });

  it("rejects a head update before its transition is durable", async () => {
    const fixture = await initialized("run_head_before_transition");
    const initialHead = JSON.parse(
      await readFile(fixture.headPath, "utf8")
    ) as RepairControlCommittedHead;
    const nextHead = createRepairControlCommittedHead({
      loopId: fixture.definition.loopId,
      runId: fixture.runId,
      latestCommittedSequence: 1,
      latestTransitionHash: fixture.transition.transitionHash,
      state: fixture.transition.nextState,
      counters: fixture.transition.counters,
      updatedAt: fixture.transition.createdAt
    });
    expect(
      await storeRepairControlCommittedHead({
        runRoot: fixture.runRoot,
        record: nextHead,
        expectedHeadHash: initialHead.headHash
      })
    ).toMatchObject({ status: "failed", reason: "committed_head_binding_invalid" });
  });

  it.each([
    "ahead",
    "behind",
    "transition hash",
    "state id",
    "counters hash"
  ] as const)("rejects a committed head with %s mismatch", async (kind) => {
    const fixture = await appendFirst(`run_head_${kind.replaceAll(" ", "_")}`);
    let changed: RepairControlCommittedHead;
    if (kind === "behind") {
      changed = fixture.head;
      changed = createRepairControlCommittedHead({
        loopId: fixture.definition.loopId,
        runId: fixture.runId,
        latestCommittedSequence: 0,
        latestTransitionHash: null,
        state: fixture.initialState,
        counters: EMPTY_REPAIR_CONTROL_COUNTERS,
        updatedAt: "2026-07-12T04:01:00.000Z"
      });
    } else {
      changed = createRepairControlCommittedHead({
        loopId: fixture.definition.loopId,
        runId: fixture.runId,
        latestCommittedSequence: kind === "ahead" ? 2 : 1,
        latestTransitionHash:
          kind === "transition hash" || kind === "ahead"
            ? "f".repeat(64)
            : fixture.transition.transitionHash,
        state: kind === "state id" ? fixture.initialState : fixture.transition.nextState,
        counters:
          kind === "counters hash"
            ? { ...fixture.transition.counters, elapsedMs: 1 }
            : fixture.transition.counters,
        updatedAt: "2026-07-12T04:01:00.000Z"
      });
    }
    await writeFile(fixture.headPath, `${JSON.stringify(changed)}\n`);
    expect(
      await restoreRepairControlLoop({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        loopId: fixture.definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "committed_head_history_mismatch" });
  });

  it("rejects final-transition deletion and an uncommitted transition suffix", async () => {
    const committed = await appendFirst("run_head_deleted_suffix");
    await unlink(committed.transitionPath);
    expect(
      await restoreRepairControlLoop({
        runRoot: committed.runRoot,
        runId: committed.runId,
        loopId: committed.definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "committed_head_history_mismatch" });

    const uncommitted = await initialized("run_head_uncommitted_suffix");
    await mkdir(join(uncommitted.transitionPath, ".."), { recursive: true });
    await writeFile(uncommitted.transitionPath, `${JSON.stringify(uncommitted.transition)}\n`);
    expect(
      await restoreRepairControlLoop({
        runRoot: uncommitted.runRoot,
        runId: uncommitted.runId,
        loopId: uncommitted.definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "committed_head_history_mismatch" });
  });

  it("detects deletion of multiple committed trailing transitions", async () => {
    const selectedPolicy = { ...policy, approvalBoundary: "before_repair" as const };
    const fixture = await initialized("run_head_multiple_suffix", selectedPolicy);
    expect(
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: fixture.transition })
    ).toMatchObject({ status: "ok" });
    const second = await appendTransition(
      fixture,
      fixture.transition,
      { type: "approval_granted" },
      2,
      selectedPolicy
    );
    expect(
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: second })
    ).toMatchObject({ status: "ok" });
    const third = await appendTransition(
      fixture,
      second,
      { type: "stop_requested" },
      3,
      selectedPolicy
    );
    expect(
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: third })
    ).toMatchObject({ status: "ok" });

    await unlink(join(fixture.transitionPath, "..", "00000002.json"));
    await unlink(join(fixture.transitionPath, "..", "00000003.json"));
    expect(
      await restoreRepairControlLoop({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        loopId: fixture.definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "committed_head_history_mismatch" });
  });

  it("rejects a competing append created from a stale committed head", async () => {
    const fixture = await appendFirst("run_head_stale_writer");
    const firstWriter = await appendTransition(
      fixture,
      fixture.transition,
      { type: "stop_requested" },
      2,
      policy
    );
    const staleWriter = await appendTransition(
      fixture,
      fixture.transition,
      { type: "ownership_unconfirmed" },
      2,
      policy
    );
    expect(
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: firstWriter })
    ).toMatchObject({ status: "ok" });
    expect(
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: staleWriter })
    ).toMatchObject({ status: "failed", reason: "transition_record_conflict" });
  });

  it("recomputes elapsed measurement from durable timestamps and rejects invented values", async () => {
    const fixture = await appendFirst("run_head_counter_rollback");
    const invented = await appendTransition(
      fixture,
      fixture.transition,
      { type: "elapsed_bound_reached", elapsedMs: 10 },
      2,
      policy
    );
    expect(
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: invented })
    ).toMatchObject({ status: "failed", reason: "elapsed_measurement_invalid" });
    const measured = await appendTransition(
      fixture,
      fixture.transition,
      { type: "elapsed_bound_reached", elapsedMs: 4_000 },
      2,
      policy
    );
    expect(await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: measured }))
      .toMatchObject({ status: "ok" });
    const rollback = createRepairControlTransitionRecord({
      loopId: fixture.definition.loopId,
      runId: fixture.runId,
      sequence: 3,
      previousState: measured.nextState,
      event: { type: "elapsed_bound_reached", elapsedMs: 3_999 },
      nextState: measured.nextState,
      actionIntents: [],
      outcomes: { action: "not_started", workflow: measured.nextState.kind, durableValidation: "valid" },
      counters: { ...measured.counters, elapsedMs: 3_999 },
      stopReason: null,
      createdAt: "2026-07-12T04:05:00.000Z"
    });
    expect(
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: rollback })
    ).toMatchObject({ status: "failed", reason: "elapsed_measurement_invalid" });
  });

  it("reuses an identical append and rejects conflicting or stale updates", async () => {
    const fixture = await appendFirst("run_head_append_conflict");
    expect(
      await storeRepairControlTransitionRecord({
        runRoot: fixture.runRoot,
        record: fixture.transition
      })
    ).toMatchObject({ status: "ok", reused: true });

    const conflict: RepairControlTransitionRecord = {
      ...fixture.transition,
      createdAt: "2026-07-12T04:02:00.000Z"
    };
    expect(
      await storeRepairControlTransitionRecord({
        runRoot: fixture.runRoot,
        record: conflict
      })
    ).toMatchObject({ status: "failed" });

    expect(
      await storeRepairControlCommittedHead({
        runRoot: fixture.runRoot,
        record: fixture.head,
        expectedHeadHash: fixture.head.headHash
      })
    ).toMatchObject({ status: "ok", reused: true });
    expect(
      await storeRepairControlCommittedHead({
        runRoot: fixture.runRoot,
        record: fixture.head,
        expectedHeadHash: "0".repeat(64)
      })
    ).toMatchObject({ status: "ok", reused: true });
  });
});
