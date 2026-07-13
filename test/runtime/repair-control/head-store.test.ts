import { mkdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  createRepairControlCommittedHead,
  createRepairControlTransitionRecord,
  restoreRepairControlLoop,
  transitionRepairControl,
  type RepairControlCommittedHead,
  type RepairControlPolicy,
  type RepairControlTransitionRecord
} from "../../../src/runtime/repair-control/index.js";
import { storeRepairControlCommittedHead, storeRepairControlTransitionRecord } from "../../../src/runtime/repair-control/persistence.js";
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
    record: fixture.transition,
    expectedHeadHash: fixture.head.headHash
  });
  if (stored.status !== "ok") throw new Error(stored.message);
  const head = JSON.parse(await readFile(fixture.headPath, "utf8")) as RepairControlCommittedHead;
  return { ...fixture, head };
}

async function currentHeadHash(input: { headPath: string }): Promise<string> {
  return (JSON.parse(await readFile(input.headPath, "utf8")) as RepairControlCommittedHead).headHash;
}

function elapsedTransition(input: {
  fixture: Awaited<ReturnType<typeof initialized>>;
  createdAt: string;
  event: Parameters<typeof transitionRepairControl>[0]["event"];
  elapsedLimitReached: boolean;
}) {
  const result = transitionRepairControl({
    state: input.fixture.initialState,
    event: input.event,
    policy: input.fixture.definition.policy,
    counters: EMPTY_REPAIR_CONTROL_COUNTERS,
    elapsedLimitReached: input.elapsedLimitReached
  });
  if (result.status !== "ok") throw new Error(result.message);
  return createRepairControlTransitionRecord({
    loopId: input.fixture.definition.loopId,
    runId: input.fixture.runId,
    sequence: 1,
    previousState: input.fixture.initialState,
    event: input.event,
    nextState: result.state,
    actionIntents: result.actionIntents,
    outcomes: result.outcomes,
    counters: result.counters,
    stopReason: result.terminalReason,
    createdAt: input.createdAt
  });
}

async function injectCommittedTransition(input: {
  fixture: Awaited<ReturnType<typeof initialized>>;
  transition: RepairControlTransitionRecord;
}) {
  await mkdir(join(input.fixture.transitionPath, ".."), { recursive: true });
  await writeFile(input.fixture.transitionPath, `${JSON.stringify(input.transition, null, 2)}\n`);
  const head = createRepairControlCommittedHead({
    loopId: input.fixture.definition.loopId,
    runId: input.fixture.runId,
    latestCommittedSequence: input.transition.sequence,
    latestTransitionHash: input.transition.transitionHash,
    state: input.transition.nextState,
    counters: input.transition.counters,
    updatedAt: input.transition.createdAt
  });
  await writeFile(input.fixture.headPath, `${JSON.stringify(head, null, 2)}\n`);
}

describe("repair control committed transition head", () => {
  it("persists elapsed authorization from durable timestamps", async () => {
    const bounded = { ...policy, maximumElapsedMs: 3_000 };
    const before = await initialized("run_elapsed_before", bounded);
    const ordinary = elapsedTransition({
      fixture: before,
      createdAt: "2026-07-12T04:00:02.999Z",
      event: { type: "loop_started", gateId: before.decision.gateId, gateDecisionId: before.decision.decisionId },
      elapsedLimitReached: false
    });
    expect(await storeRepairControlTransitionRecord({ runRoot: before.runRoot, record: ordinary, expectedHeadHash: await currentHeadHash(before) })).toMatchObject({ status: "ok" });

    const exact = await initialized("run_elapsed_exact", bounded);
    const lateOrdinary = elapsedTransition({
      fixture: exact,
      createdAt: "2026-07-12T04:00:03.000Z",
      event: { type: "loop_started", gateId: exact.decision.gateId, gateDecisionId: exact.decision.decisionId },
      elapsedLimitReached: false
    });
    expect(await storeRepairControlTransitionRecord({ runRoot: exact.runRoot, record: lateOrdinary, expectedHeadHash: await currentHeadHash(exact) }))
      .toMatchObject({ status: "failed", reason: "transition_replay_mismatch" });

    const stop = elapsedTransition({
      fixture: exact,
      createdAt: "2026-07-12T04:00:03.001Z",
      event: { type: "elapsed_limit_reached" },
      elapsedLimitReached: true
    });
    expect(await storeRepairControlTransitionRecord({ runRoot: exact.runRoot, record: stop, expectedHeadHash: await currentHeadHash(exact) }))
      .toMatchObject({ status: "ok", record: { nextState: { kind: "stopped", roundNumber: 1 } } });
  });

  it("rejects a durably early elapsed-limit stop", async () => {
    const bounded = { ...policy, maximumElapsedMs: 3_000 };
    const fixture = await initialized("run_elapsed_early", bounded);
    const early = elapsedTransition({
      fixture,
      createdAt: "2026-07-12T04:00:02.999Z",
      event: { type: "elapsed_limit_reached" },
      elapsedLimitReached: true
    });
    expect(await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: early, expectedHeadHash: await currentHeadHash(fixture) }))
      .toMatchObject({ status: "failed", reason: "transition_replay_mismatch" });
  });

  it("rejects manually injected late ordinary and early elapsed transitions during restoration", async () => {
    const bounded = { ...policy, maximumElapsedMs: 3_000 };
    const late = await initialized("run_elapsed_restore_late", bounded);
    const lateTransition = elapsedTransition({
      fixture: late,
      createdAt: "2026-07-12T04:00:03.000Z",
      event: { type: "loop_started", gateId: late.decision.gateId, gateDecisionId: late.decision.decisionId },
      elapsedLimitReached: false
    });
    await injectCommittedTransition({ fixture: late, transition: lateTransition });
    expect(await restoreRepairControlLoop({ runRoot: late.runRoot, runId: late.runId, loopId: late.definition.loopId }))
      .toMatchObject({ status: "failed", reason: "transition_replay_mismatch" });

    const early = await initialized("run_elapsed_restore_early", bounded);
    const earlyTransition = elapsedTransition({
      fixture: early,
      createdAt: "2026-07-12T04:00:02.999Z",
      event: { type: "elapsed_limit_reached" },
      elapsedLimitReached: true
    });
    await injectCommittedTransition({ fixture: early, transition: earlyTransition });
    expect(await restoreRepairControlLoop({ runRoot: early.runRoot, runId: early.runId, loopId: early.definition.loopId }))
      .toMatchObject({ status: "failed", reason: "transition_replay_mismatch" });
  });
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
            ? { ...fixture.transition.counters, verificationDurationMs: 1 }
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
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: fixture.transition, expectedHeadHash: await currentHeadHash(fixture) })
    ).toMatchObject({ status: "ok" });
    const second = await appendTransition(
      fixture,
      fixture.transition,
      { type: "approval_granted" },
      2,
      selectedPolicy
    );
    expect(
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: second, expectedHeadHash: await currentHeadHash(fixture) })
    ).toMatchObject({ status: "ok" });
    const third = await appendTransition(
      fixture,
      second,
      { type: "stop_requested" },
      3,
      selectedPolicy
    );
    expect(
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: third, expectedHeadHash: await currentHeadHash(fixture) })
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
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: firstWriter, expectedHeadHash: fixture.head.headHash })
    ).toMatchObject({ status: "ok" });
    expect(
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: staleWriter, expectedHeadHash: fixture.head.headHash })
    ).toMatchObject({ status: "failed", reason: "committed_head_conflict" });
  });

  it("rejects an obsolete expected head before creating a transition record", async () => {
    const fixture = await appendFirst("run_head_generation_rejected");
    const next = await appendTransition(
      fixture,
      fixture.transition,
      { type: "ownership_unconfirmed" },
      2,
      policy
    );
    const path = join(fixture.headPath, "..", "transitions", "00000002.json");
    expect(
      await storeRepairControlTransitionRecord({
        runRoot: fixture.runRoot,
        record: next,
        expectedHeadHash: "0".repeat(64)
      })
    ).toMatchObject({ status: "failed", reason: "committed_head_conflict" });
    expect(existsSync(path)).toBe(false);
  });

  it("serializes real concurrent appends through a loop admission marker", async () => {
    const fixture = await initialized("run_head_concurrent_append");
    const [first, second] = await Promise.all([
      storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: fixture.transition, expectedHeadHash: fixture.head.headHash }),
      storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: fixture.transition, expectedHeadHash: fixture.head.headHash })
    ]);
    expect([first.status, second.status].filter((status) => status === "ok")).toHaveLength(1);
    expect([first, second].some((result) => result.status === "failed" &&
      ["repair_control_busy", "repair_control_recovery_required"].includes(result.reason))).toBe(true);
    expect(await readFile(fixture.transitionPath, "utf8")).toContain('"sequence": 1');
  });

  it("accepts at most one of two different transitions from one head", async () => {
    const fixture = await appendFirst("run_head_concurrent_conflict");
    const [stop, ownership] = await Promise.all([
      appendTransition(fixture, fixture.transition, { type: "stop_requested" }, 2, policy),
      appendTransition(fixture, fixture.transition, { type: "ownership_unconfirmed" }, 2, policy)
    ]);
    const results = await Promise.all([
      storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: stop, expectedHeadHash: fixture.head.headHash }),
      storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: ownership, expectedHeadHash: fixture.head.headHash })
    ]);
    expect(results.filter((result) => result.status === "ok")).toHaveLength(1);
    expect(results.filter((result) => result.status === "failed")).toHaveLength(1);
    expect(results.find((result) => result.status === "failed")).toMatchObject({
      reason: expect.stringMatching(/repair_control_busy|committed_head_conflict/)
    });
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId: fixture.definition.loopId }))
      .toMatchObject({ status: "ok", restored: { transitions: { length: 2 }, state: { kind: "stopped" } } });
  });

  it("fails closed on an abandoned admission marker and releases its own marker after failure", async () => {
    const fixture = await initialized("run_head_admission_marker");
    const marker = join(fixture.headPath, "..", ".admission.json");
    await writeFile(marker, "{}\n");
    expect(
      await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: fixture.transition, expectedHeadHash: fixture.head.headHash })
    ).toMatchObject({ status: "failed", reason: "repair_control_recovery_required" });
    expect(existsSync(fixture.transitionPath)).toBe(false);
    await unlink(marker);
    const invalid = await storeRepairControlTransitionRecord({
      runRoot: fixture.runRoot,
      record: { ...fixture.transition, sequence: 0 },
      expectedHeadHash: fixture.head.headHash
    });
    expect(invalid.status).toBe("failed");
    expect(existsSync(marker)).toBe(false);
  });

  it("reuses an identical append and rejects conflicting or stale updates", async () => {
    const fixture = await appendFirst("run_head_append_conflict");
    expect(
      await storeRepairControlTransitionRecord({
        runRoot: fixture.runRoot,
        record: fixture.transition,
        expectedHeadHash: fixture.head.headHash
      })
    ).toMatchObject({ status: "ok", reused: true });

    const conflict: RepairControlTransitionRecord = {
      ...fixture.transition,
      createdAt: "2026-07-12T04:02:00.000Z"
    };
    expect(
      await storeRepairControlTransitionRecord({
        runRoot: fixture.runRoot,
        record: conflict,
        expectedHeadHash: fixture.head.headHash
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
    ).toMatchObject({ status: "failed", reason: "committed_head_conflict" });
  });
});
