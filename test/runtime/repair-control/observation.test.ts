import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, readdir, rename, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS
} from "../../../src/runtime/repair-control/model.js";
import {
  commitRepairControlTransition
} from "../../../src/runtime/repair-control/store.js";
import {
  createRepairControlTransitionRecord
} from "../../../src/runtime/repair-control/records.js";
import {
  observeRepairControlLoop
} from "../../../src/runtime/repair-control/observation.js";
import {
  transitionRepairControl
} from "../../../src/runtime/repair-control/transition.js";
import {
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/policy.js";
import {
  createActiveSecondRoundRepairControlLoop,
  createInitializedRepairControlLoop
} from "./fixture.js";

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

async function currentProcessStartIdentity(): Promise<string> {
  const stat = await readFile(`/proc/${process.pid}/stat`, "utf8");
  const closing = stat.lastIndexOf(")");
  const identity = stat.slice(closing + 2).trim().split(/\s+/)[19];
  if (identity === undefined) throw new Error("process identity fixture is unavailable");
  return identity;
}

async function stopLoop(fixture: Awaited<ReturnType<typeof createInitializedRepairControlLoop>>) {
  const transitioned = transitionRepairControl({
    state: fixture.initialState,
    event: { type: "stop_requested" },
    policy,
    counters: EMPTY_REPAIR_CONTROL_COUNTERS
  });
  if (transitioned.status !== "ok") throw new Error(transitioned.message);
  const record = createRepairControlTransitionRecord({
    loopId: fixture.definition.loopId,
    runId: fixture.runId,
    sequence: 1,
    previousState: fixture.initialState,
    event: { type: "stop_requested" },
    nextState: transitioned.state,
    actionIntents: transitioned.actionIntents,
    outcomes: transitioned.outcomes,
    counters: transitioned.counters,
    stopReason: transitioned.terminalReason,
    createdAt: "2026-07-12T04:00:01.000Z"
  });
  const stored = await commitRepairControlTransition({
    runRoot: fixture.runRoot,
    record,
    expectedHeadHash: fixture.head.headHash
  });
  if (stored.status !== "ok") throw new Error(stored.message);
}

describe("read-only repair-control observation", () => {
  it("returns absent without creating a repair-control layout", async () => {
    const root = await mkdtemp(join(tmpdir(), "np-repair-observe-empty-"));
    roots.push(root);
    const runRoot = join(root, ".normproof", "runs", "run_empty");
    const before = await readdir(root);

    await expect(observeRepairControlLoop({ runRoot, runId: "run_empty" })).resolves.toEqual({
      status: "absent"
    });
    expect(await readdir(root)).toEqual(before);
  });

  it("restores exactly one active loop and exposes no mutation side effects", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_active", policy);
    roots.push(fixture.workspace);
    const before = await readdir(join(fixture.runRoot, "repair-control", fixture.definition.loopId));

    const observed = await observeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId
    });

    expect(observed).toMatchObject({
      status: "ok",
      loopId: fixture.definition.loopId,
      restored: {
        stateKind: "initialized",
        activeRoundNumber: 1,
        committedSequence: 0,
        counters: EMPTY_REPAIR_CONTROL_COUNTERS,
        admissionState: "absent"
      }
    });
    expect(await readdir(join(fixture.runRoot, "repair-control", fixture.definition.loopId))).toEqual(before);
  });

  it("reports a changed committed head instead of returning an unstable snapshot", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_head_changed", policy);
    roots.push(fixture.workspace);

    await expect(
      observeRepairControlLoop({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        onBoundary: async (boundary) => {
          if (boundary === "after_initial_snapshot") await stopLoop(fixture);
        }
      })
    ).resolves.toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
  });

  it("reports a legal committed transition during observation as a changed snapshot", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_legal_transition", policy);
    roots.push(fixture.workspace);

    const observed = await observeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      onBoundary: async (boundary) => {
        if (boundary === "after_initial_snapshot") await stopLoop(fixture);
      }
    });

    expect(observed).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
  });

  it("reports a committed transition after restoration without changing the external commit", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_after_restore_transition", policy);
    roots.push(fixture.workspace);
    const headPath = join(fixture.runRoot, "repair-control", fixture.definition.loopId, "head.json");

    const observed = await observeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      onBoundary: async (boundary) => {
        if (boundary === "after_restoration") await stopLoop(fixture);
      }
    });
    const committedHead = await readFile(headPath, "utf8");

    expect(observed).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
    expect(JSON.parse(committedHead)).toMatchObject({ latestCommittedSequence: 1 });
  });

  it("reports a writer admission marker appearing during observation", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_admission_changed", policy);
    roots.push(fixture.workspace);
    const marker = {
      loopId: fixture.definition.loopId,
      acquisitionToken: "a".repeat(64),
      holderProcessId: process.pid,
      holderProcessStartIdentity: await currentProcessStartIdentity(),
      acquiredAt: "2026-07-12T04:00:00.000Z",
      operational: true,
      recoveryRequired: false
    };

    const observed = await observeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      onBoundary: async (boundary) => {
        if (boundary === "after_initial_snapshot") {
          await writeFile(
            join(fixture.runRoot, "repair-control", fixture.definition.loopId, ".admission.json"),
            `${JSON.stringify(marker)}\n`
          );
        }
      }
    });

    expect(observed).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
    expect(JSON.parse(await readFile(join(fixture.runRoot, "repair-control", fixture.definition.loopId, ".admission.json"), "utf8"))).toEqual(marker);
  });

  it("reports an admission marker after restoration without changing the external marker", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_after_restore_admission", policy);
    roots.push(fixture.workspace);
    const admissionPath = join(fixture.runRoot, "repair-control", fixture.definition.loopId, ".admission.json");
    const marker = {
      loopId: fixture.definition.loopId,
      acquisitionToken: "b".repeat(64),
      holderProcessId: process.pid,
      holderProcessStartIdentity: await currentProcessStartIdentity(),
      acquiredAt: "2026-07-14T04:00:00.000Z",
      operational: true,
      recoveryRequired: false
    };
    const externalMarker = `${JSON.stringify(marker)}\n`;

    const observed = await observeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      onBoundary: async (boundary) => {
        if (boundary === "after_restoration") await writeFile(admissionPath, externalMarker);
      }
    });

    expect(observed).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
    expect(await readFile(admissionPath, "utf8")).toBe(externalMarker);
  });

  it("reports loop-directory contents changing during observation", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_directory_changed", policy);
    roots.push(fixture.workspace);
    const loopRoot = join(fixture.runRoot, "repair-control", fixture.definition.loopId);

    const observed = await observeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      onBoundary: async (boundary) => {
        if (boundary === "after_initial_snapshot") await writeFile(join(loopRoot, "changed.json"), "{}\n");
      }
    });

    expect(observed).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
  });

  it("reports loop identity changing during observation", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_identity_changed", policy);
    roots.push(fixture.workspace);
    const original = join(fixture.runRoot, "repair-control", fixture.definition.loopId);
    const replacement = join(fixture.runRoot, "repair-control", "repair_loop_replaced");

    const observed = await observeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      onBoundary: async (boundary) => {
        if (boundary === "after_initial_snapshot") await rename(original, replacement);
      }
    });

    expect(observed).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
  });

  it("reports the loop definition identity changing during observation", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_definition_changed", policy);
    roots.push(fixture.workspace);
    const loopPath = join(
      fixture.runRoot,
      "repair-control",
      fixture.definition.loopId,
      "loop.json"
    );

    const observed = await observeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      onBoundary: async (boundary) => {
        if (boundary === "after_initial_snapshot") {
          const definition = JSON.parse(await readFile(loopPath, "utf8")) as Record<string, unknown>;
          await writeFile(loopPath, `${JSON.stringify({ ...definition, loopId: "repair_loop_replaced" })}\n`);
        }
      }
    });

    expect(observed).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
  });

  it("reports same-size durable content changing during observation", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_content_changed", policy);
    roots.push(fixture.workspace);
    const loopPath = join(
      fixture.runRoot,
      "repair-control",
      fixture.definition.loopId,
      "loop.json"
    );

    const observed = await observeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      onBoundary: async (boundary) => {
        if (boundary === "after_initial_snapshot") {
          const definition = JSON.parse(await readFile(loopPath, "utf8")) as Record<string, unknown>;
          await writeFile(
            loopPath,
            `${JSON.stringify({ ...definition, createdAt: "2026-07-12T04:00:01.000Z" }, null, 2)}\n`
          );
        }
      }
    });

    expect(observed).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
  });

  it("reports durable content changed after restoration without changing the external record", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_after_restore_content", policy);
    roots.push(fixture.workspace);
    const loopPath = join(fixture.runRoot, "repair-control", fixture.definition.loopId, "loop.json");
    const definition = JSON.parse(await readFile(loopPath, "utf8")) as Record<string, unknown>;
    const externalRecord = `${JSON.stringify({ ...definition, createdAt: "2026-07-14T04:00:01.000Z" }, null, 2)}\n`;

    const observed = await observeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      onBoundary: async (boundary) => {
        if (boundary === "after_restoration") await writeFile(loopPath, externalRecord);
      }
    });

    expect(observed).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
    expect(await readFile(loopPath, "utf8")).toBe(externalRecord);
  });

  it("restores a terminal loop with its stop reason", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_terminal", policy);
    roots.push(fixture.workspace);
    await stopLoop(fixture);

    await expect(observeRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId })).resolves.toMatchObject({
      status: "ok",
      restored: {
        stateKind: "stopped",
        activeRoundNumber: 1,
        stopReason: "operator_stopped",
        committedSequence: 1
      }
    });
  });

  it("fails closed when more than one loop directory exists", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_ambiguous", policy);
    roots.push(fixture.workspace);
    await mkdir(join(fixture.runRoot, "repair-control", "another_loop"), { recursive: true });

    await expect(observeRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId })).resolves.toMatchObject({
      status: "failed",
      reason: "repair_control_loop_ambiguous"
    });
  });

  it("preserves run binding and restoration failure reasons", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_binding", policy);
    roots.push(fixture.workspace);
    await expect(observeRepairControlLoop({ runRoot: fixture.runRoot, runId: "other_run" })).resolves.toMatchObject({
      status: "failed",
      reason: "loop_definition_mismatch"
    });

    await writeFile(
      join(fixture.runRoot, "repair-control", fixture.definition.loopId, "head.json"),
      "{}\n"
    );
    await expect(observeRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId })).resolves.toMatchObject({
      status: "failed",
      reason: "committed_head_invalid"
    });
  });

  it("preserves the unsupported old repair-round identity failure", async () => {
    const fixture = await createActiveSecondRoundRepairControlLoop("run_observe_old_identity", policy);
    roots.push(fixture.workspace);
    const roundsDirectory = join(
      fixture.runRoot,
      "repair-control",
      fixture.state.loopId,
      "rounds"
    );
    let roundPath = "";
    type RoundCandidate = {
      runId: string;
      sourceGateId: string;
      repairPacketId: string | null;
      deliveryId: string | null;
    } & Record<string, unknown>;
    let round: RoundCandidate | undefined;
    for (const name of await readdir(roundsDirectory)) {
      const candidatePath = join(roundsDirectory, name);
      const candidate = JSON.parse(await readFile(candidatePath, "utf8")) as RoundCandidate;
      if (candidate.repairPacketId !== null && candidate.deliveryId !== null) {
        roundPath = candidatePath;
        round = candidate;
        break;
      }
    }
    if (roundPath === "" || round === undefined) throw new Error("old identity fixture did not bind a delivery");
    if (round.repairPacketId === null || round.deliveryId === null) {
      throw new Error("old identity fixture did not bind a delivery");
    }
    const digest = createHash("sha256")
      .update(JSON.stringify({
        runId: round.runId,
        sourceGateId: round.sourceGateId,
        repairPacketId: round.repairPacketId,
        sourceDeliveryId: round.deliveryId
      }))
      .digest("hex")
      .slice(0, 32);
    await writeFile(roundPath, `${JSON.stringify({ ...round, repairRoundId: `repair_round_${digest}` })}\n`);

    await expect(observeRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId })).resolves.toMatchObject({
      status: "failed",
      reason: "repair_round_delivery_identity_unsupported"
    });
  });

  it.each([
    { name: "busy marker", recoveryRequired: false, reason: "repair_control_busy" },
    { name: "recovery marker", recoveryRequired: true, reason: "repair_control_recovery_required" }
  ])("fails closed for a $name", async ({ recoveryRequired, reason }) => {
    const fixture = await createInitializedRepairControlLoop(`run_observe_${reason}`, policy);
    roots.push(fixture.workspace);
    const marker = {
      loopId: fixture.definition.loopId,
      acquisitionToken: "a".repeat(64),
      holderProcessId: process.pid,
      holderProcessStartIdentity: await currentProcessStartIdentity(),
      acquiredAt: "2026-07-12T04:00:00.000Z",
      operational: true,
      recoveryRequired
    };
    await writeFile(
      join(fixture.runRoot, "repair-control", fixture.definition.loopId, ".admission.json"),
      `${JSON.stringify(marker)}\n`
    );

    await expect(observeRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId })).resolves.toMatchObject({
      status: "failed",
      reason
    });
  });

  it("rejects invalid and physically uncontained discovery entries", async () => {
    const fixture = await createInitializedRepairControlLoop("run_observe_layout", policy);
    roots.push(fixture.workspace);
    const repairRoot = join(fixture.runRoot, "repair-control");
    await writeFile(join(repairRoot, "unexpected.json"), "{}\n");
    await expect(observeRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId })).resolves.toMatchObject({
      status: "failed",
      reason: "repair_control_layout_invalid"
    });

    const fileRoot = await mkdtemp(join(tmpdir(), "np-repair-observe-file-root-"));
    roots.push(fileRoot);
    const fileRunRoot = join(fileRoot, ".normproof", "runs", "run_file_root");
    await mkdir(fileRunRoot, { recursive: true });
    await writeFile(join(fileRunRoot, "repair-control"), "not-a-directory\n");
    await expect(observeRepairControlLoop({ runRoot: fileRunRoot, runId: "run_file_root" })).resolves.toMatchObject({
      status: "failed",
      reason: "repair_control_layout_invalid"
    });

    const invalidLoopRoot = await mkdtemp(join(tmpdir(), "np-repair-observe-invalid-loop-"));
    roots.push(invalidLoopRoot);
    const invalidRunRoot = join(invalidLoopRoot, ".normproof", "runs", "run_invalid_loop");
    await mkdir(join(invalidRunRoot, "repair-control", "repair_loop_invalid"), { recursive: true });
    await writeFile(
      join(invalidRunRoot, "repair-control", "repair_loop_invalid", "loop.json"),
      "{}\n"
    );
    await expect(observeRepairControlLoop({ runRoot: invalidRunRoot, runId: "run_invalid_loop" })).resolves.toMatchObject({
      status: "failed",
      reason: "committed_head_missing"
    });

    await rm(join(repairRoot, "unexpected.json"));
    const outside = await mkdtemp(join(tmpdir(), "np-repair-observe-outside-"));
    roots.push(outside);
    await symlink(outside, join(repairRoot, "outside_loop"), "dir");
    await expect(observeRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId })).resolves.toMatchObject({
      status: "failed",
      reason: "repair_control_layout_invalid"
    });
  });
});
