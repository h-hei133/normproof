import { mkdir, readFile, readdir, rename, rm, unlink, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  createRepairControlLoopDefinition,
  createRepairControlTransitionRecord,
  deriveNoProgressFingerprint,
  deriveRoundStorageId,
  restoreRepairControlLoop,
  storeRepairControlLoopDefinition,
  storeRepairControlRoundRecord,
  storeRepairControlTransitionRecord,
  transitionRepairControl,
  validateRepairControlLoopDefinition,
  validateRepairControlRoundRecord,
  validateRepairControlTransitionRecord,
  type RepairControlLoopDefinition,
  type RepairControlPolicy,
  type RepairControlRoundRecord,
  type RepairControlState,
  type RepairControlTransitionRecord
} from "../../../src/runtime/repair-control/index.js";
import { createBoundRepairControlFixture, createRepairControlFixture } from "./fixture.js";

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

async function storedLoop(runId: string, selectedPolicy: RepairControlPolicy = policy) {
  const fixture = await createRepairControlFixture(runId);
  roots.push(fixture.workspace);
  const definition = createRepairControlLoopDefinition({
    runId,
    initialGateId: fixture.decision.gateId,
    initialGateDecisionId: fixture.decision.decisionId,
    policy: selectedPolicy,
    createdAt: "2026-07-12T01:00:00.000Z"
  });
  const loopStored = await storeRepairControlLoopDefinition({
    runRoot: fixture.runRoot,
    record: definition
  });
  if (loopStored.status !== "ok") throw new Error(loopStored.message);
  const roundStorageId = deriveRoundStorageId(definition.loopId, 1);
  const round: RepairControlRoundRecord = {
    roundStorageId,
    loopId: definition.loopId,
    runId,
    roundNumber: 1,
    sourceGateId: fixture.decision.gateId,
    sourceGateDecisionId: fixture.decision.decisionId,
    repairRoundId: null,
    repairPacketId: null,
    deliveryId: null,
    repairResultRecordId: null,
    reconciliationId: null,
    resultingGateId: null,
    resultingGateDecisionId: null,
    noProgressInput: null,
    noProgressFingerprint: null,
    createdAt: "2026-07-12T01:00:01.000Z",
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
  const roundStored = await storeRepairControlRoundRecord({
    runRoot: fixture.runRoot,
    record: round
  });
  if (roundStored.status !== "ok") throw new Error(roundStored.message);
  const initial: RepairControlState = {
    kind: "initialized",
    loopId: definition.loopId,
    roundStorageId,
    roundNumber: 1,
    gateId: fixture.decision.gateId,
    gateDecisionId: fixture.decision.decisionId
  };
  const event = {
    type: "loop_started" as const,
    gateId: fixture.decision.gateId,
    gateDecisionId: fixture.decision.decisionId
  };
  const transitioned = transitionRepairControl({
    state: initial,
    event,
    policy: selectedPolicy,
    counters: EMPTY_REPAIR_CONTROL_COUNTERS
  });
  if (transitioned.status !== "ok") throw new Error(transitioned.message);
  const transition = createRepairControlTransitionRecord({
    loopId: definition.loopId,
    runId,
    sequence: 1,
    previousState: initial,
    event,
    nextState: transitioned.state,
    actionIntents: transitioned.actionIntents,
    counters: transitioned.counters,
    stopReason: transitioned.terminalReason,
    createdAt: "2026-07-12T01:00:02.000Z"
  });
  const transitionStored = await storeRepairControlTransitionRecord({
    runRoot: fixture.runRoot,
    record: transition
  });
  if (transitionStored.status !== "ok") throw new Error(transitionStored.message);
  return { fixture, definition, round, initial, transition };
}

function transitionDirectory(input: { fixture: { runRoot: string }; definition: RepairControlLoopDefinition }) {
  return join(input.fixture.runRoot, "repair-control", input.definition.loopId, "transitions");
}

describe("repair control durable storage and restoration", () => {
  it("strictly rejects unknown, raw, and proof-authoritative record fields", async () => {
    const stored = await storedLoop("run_control_strict_records");
    for (const validate of [
      () => validateRepairControlLoopDefinition({ ...stored.definition, unexpected: true }),
      () => validateRepairControlRoundRecord({ ...stored.round, stdout: "raw" }),
      () => validateRepairControlTransitionRecord({ ...stored.transition, proofTruth: true })
    ]) {
      expect(validate).toThrow();
    }
  });

  it("stores idempotently, replays append-only history, and remains non-proof", async () => {
    const stored = await storedLoop("run_control_restore");
    const loopAgain = await storeRepairControlLoopDefinition({
      runRoot: stored.fixture.runRoot,
      record: stored.definition
    });
    expect(loopAgain).toMatchObject({ status: "ok", reused: true });
    expect(
      await storeRepairControlRoundRecord({
        runRoot: stored.fixture.runRoot,
        record: stored.round
      })
    ).toMatchObject({ status: "ok", reused: true });
    expect(
      await storeRepairControlTransitionRecord({
        runRoot: stored.fixture.runRoot,
        record: stored.transition
      })
    ).toMatchObject({ status: "ok", reused: true });

    const restored = await restoreRepairControlLoop({
      runRoot: stored.fixture.runRoot,
      runId: stored.fixture.runId,
      loopId: stored.definition.loopId
    });
    expect(restored).toMatchObject({
      status: "ok",
      restored: {
        state: { kind: "needs_repair" },
        rounds: [{ proofEvidence: false, proofTruth: false, finalizationAllowed: false }],
        transitions: [{ proofEvidence: false, proofTruth: false, finalizationAllowed: false }]
      }
    });
    expect(existsSync(join(stored.fixture.runRoot, "repair"))).toBe(false);
    expect(existsSync(join(stored.fixture.runRoot, "delivery"))).toBe(false);
    expect(existsSync(join(stored.fixture.runRoot, "reconciliation"))).toBe(false);
    expect((await readdir(join(stored.fixture.runRoot, "verification"))).sort()).toEqual([
      "check_a",
      "check_b"
    ]);
    expect(existsSync(join(stored.fixture.runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(stored.fixture.runRoot, "ledger.json"))).toBe(false);

    await unlink(join(transitionDirectory(stored), "00000001.json"));
    expect(
      await restoreRepairControlLoop({
        runRoot: stored.fixture.runRoot,
        runId: stored.fixture.runId,
        loopId: stored.definition.loopId
      })
    ).toMatchObject({
      status: "ok",
      restored: {
        state: { kind: "initialized", gateId: stored.fixture.decision.gateId },
        transitions: [],
        counters: EMPTY_REPAIR_CONTROL_COUNTERS
      }
    });
  });

  it("rejects conflicting definitions, round bindings, and transition sequence gaps", async () => {
    const stored = await storedLoop("run_control_conflicts");
    expect(
      await storeRepairControlLoopDefinition({
        runRoot: stored.fixture.runRoot,
        record: { ...stored.definition, createdAt: "2026-07-12T02:00:00.000Z" }
      })
    ).toMatchObject({ status: "failed", reason: "loop_definition_conflict" });
    expect(
      await storeRepairControlRoundRecord({
        runRoot: stored.fixture.runRoot,
        record: {
          ...stored.round,
          repairRoundId: `repair_round_${"f".repeat(64)}`
        }
      })
    ).toMatchObject({ status: "failed" });
    expect(
      await storeRepairControlRoundRecord({
        runRoot: stored.fixture.runRoot,
        record: {
          ...stored.round,
          roundNumber: 3,
          roundStorageId: deriveRoundStorageId(stored.definition.loopId, 3)
        }
      })
    ).toMatchObject({ status: "failed", reason: "round_sequence_invalid" });

    const prepared = transitionRepairControl({
      state: stored.transition.nextState,
      event: { type: "repair_prepared", repairPacketId: "repair_gap" },
      policy,
      counters: stored.transition.counters
    });
    if (prepared.status !== "ok") throw new Error(prepared.message);
    const sequenceGap = createRepairControlTransitionRecord({
      loopId: stored.definition.loopId,
      runId: stored.fixture.runId,
      sequence: 3,
      previousState: stored.transition.nextState,
      event: { type: "repair_prepared", repairPacketId: "repair_gap" },
      nextState: prepared.state,
      actionIntents: prepared.actionIntents,
      counters: prepared.counters,
      stopReason: prepared.terminalReason,
      createdAt: "2026-07-12T02:00:01.000Z"
    });
    expect(
      await storeRepairControlTransitionRecord({
        runRoot: stored.fixture.runRoot,
        record: sequenceGap
      })
    ).toMatchObject({ status: "failed", reason: "transition_sequence_invalid" });

    const conflictingDuplicate = createRepairControlTransitionRecord({
      loopId: stored.transition.loopId,
      runId: stored.transition.runId,
      sequence: stored.transition.sequence,
      previousState: stored.transition.previousState,
      event: stored.transition.event,
      nextState: stored.transition.nextState,
      actionIntents: stored.transition.actionIntents,
      counters: stored.transition.counters,
      stopReason: stored.transition.stopReason,
      createdAt: "2026-07-12T02:00:03.000Z"
    });
    expect(
      await storeRepairControlTransitionRecord({
        runRoot: stored.fixture.runRoot,
        record: conflictingDuplicate
      })
    ).toMatchObject({ status: "failed", reason: "transition_record_conflict" });

    await unlink(
      join(
        stored.fixture.runRoot,
        "repair-control",
        stored.definition.loopId,
        "rounds",
        `${stored.round.roundStorageId}.json`
      )
    );
    expect(
      await storeRepairControlTransitionRecord({
        runRoot: stored.fixture.runRoot,
        record: stored.transition
      })
    ).toMatchObject({ status: "failed", reason: "transition_round_binding_invalid" });
  });

  it("binds the existing canonical repair round identity and rejects conflicts", async () => {
    const fixture = await createBoundRepairControlFixture("run_control_round_binding");
    roots.push(fixture.workspace);
    const definition = createRepairControlLoopDefinition({
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      initialGateDecisionId: fixture.decision.decisionId,
      policy,
      createdAt: "2026-07-12T03:00:00.000Z"
    });
    expect(await storeRepairControlLoopDefinition({ runRoot: fixture.runRoot, record: definition })).toMatchObject({ status: "ok" });
    const roundStorageId = deriveRoundStorageId(definition.loopId, 1);
    const initialRound: RepairControlRoundRecord = {
      roundStorageId,
      loopId: definition.loopId,
      runId: fixture.runId,
      roundNumber: 1,
      sourceGateId: fixture.decision.gateId,
      sourceGateDecisionId: fixture.decision.decisionId,
      repairRoundId: null,
      repairPacketId: null,
      deliveryId: null,
      repairResultRecordId: null,
      reconciliationId: null,
      resultingGateId: null,
      resultingGateDecisionId: null,
      noProgressInput: null,
      noProgressFingerprint: null,
      createdAt: "2026-07-12T03:00:01.000Z",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    };
    expect(await storeRepairControlRoundRecord({ runRoot: fixture.runRoot, record: initialRound })).toMatchObject({ status: "ok" });
    expect(
      await storeRepairControlRoundRecord({
        runRoot: fixture.runRoot,
        record: {
          ...initialRound,
          resultingGateId: fixture.decision.gateId,
          resultingGateDecisionId: fixture.decision.decisionId
        }
      })
    ).toMatchObject({ status: "failed", reason: "round_binding_incomplete" });
    expect(
      await storeRepairControlRoundRecord({
        runRoot: fixture.runRoot,
        record: {
          ...initialRound,
          repairPacketId: fixture.repair.repairPacketId,
          repairResultRecordId: fixture.result.meta.resultRecordId
        }
      })
    ).toMatchObject({ status: "failed", reason: "round_binding_incomplete" });
    const bound = {
      ...initialRound,
      repairRoundId: fixture.repairRoundId,
      repairPacketId: fixture.repair.repairPacketId,
      deliveryId: fixture.delivery.deliveryId,
      repairResultRecordId: fixture.result.meta.resultRecordId
    };
    expect(
      await storeRepairControlRoundRecord({
        runRoot: fixture.runRoot,
        record: { ...bound, repairRoundId: null }
      })
    ).toMatchObject({ status: "failed", reason: "repair_round_binding_required" });
    expect(await storeRepairControlRoundRecord({ runRoot: fixture.runRoot, record: bound })).toMatchObject({ status: "ok", reused: false });
    expect(
      await storeRepairControlRoundRecord({
        runRoot: fixture.runRoot,
        record: { ...bound, repairRoundId: `repair_round_${"0".repeat(64)}` }
      })
    ).toMatchObject({ status: "failed", reason: "repair_round_mismatch" });
  });

  it("fails closed for missing, reordered, tampered, partial, and cross-run records", async () => {
    const mutations: Array<{
      name: string;
      mutate: (stored: Awaited<ReturnType<typeof storedLoop>>) => Promise<void>;
    }> = [
      {
        name: "missing transition",
        mutate: async (stored) => {
          await unlink(join(transitionDirectory(stored), "00000001.json"));
          await writeFile(join(transitionDirectory(stored), "00000002.json"), JSON.stringify(stored.transition));
        }
      },
      {
        name: "missing round",
        mutate: async (stored) => {
          await unlink(
            join(
              stored.fixture.runRoot,
              "repair-control",
              stored.definition.loopId,
              "rounds",
              `${stored.round.roundStorageId}.json`
            )
          );
        }
      },
      {
        name: "reordered transition",
        mutate: async (stored) => {
          await rename(
            join(transitionDirectory(stored), "00000001.json"),
            join(transitionDirectory(stored), "00000002.json")
          );
        }
      },
      {
        name: "tampered transition hash",
        mutate: async (stored) => {
          const path = join(transitionDirectory(stored), "00000001.json");
          const raw = JSON.parse(await readFile(path, "utf8")) as RepairControlTransitionRecord;
          await writeFile(path, `${JSON.stringify({ ...raw, transitionHash: "f".repeat(64) })}\n`);
        }
      },
      {
        name: "policy mutation",
        mutate: async (stored) => {
          const path = join(
            stored.fixture.runRoot,
            "repair-control",
            stored.definition.loopId,
            "loop.json"
          );
          const raw = JSON.parse(await readFile(path, "utf8")) as RepairControlLoopDefinition;
          await writeFile(path, `${JSON.stringify({ ...raw, policy: { ...raw.policy, maximumRounds: 4 } })}\n`);
        }
      },
      {
        name: "gate decision tampering",
        mutate: async (stored) => {
          const raw = JSON.parse(await readFile(stored.fixture.gate.metaPath, "utf8")) as Record<string, unknown>;
          await writeFile(
            stored.fixture.gate.metaPath,
            `${JSON.stringify({ ...raw, openObligationIds: ["obligation_tampered"] })}\n`
          );
        }
      },
      {
        name: "round number discontinuity",
        mutate: async (stored) => {
          const directory = join(stored.fixture.runRoot, "repair-control", stored.definition.loopId, "rounds");
          await unlink(join(directory, `${stored.round.roundStorageId}.json`));
          const roundStorageId = deriveRoundStorageId(stored.definition.loopId, 2);
          await writeFile(
            join(directory, `${roundStorageId}.json`),
            `${JSON.stringify({ ...stored.round, roundStorageId, roundNumber: 2 })}\n`
          );
        }
      },
      {
        name: "partial layout",
        mutate: async (stored) => {
          await writeFile(
            join(stored.fixture.runRoot, "repair-control", stored.definition.loopId, "partial.txt"),
            "partial\n"
          );
        }
      },
      {
        name: "cross-run round",
        mutate: async (stored) => {
          const path = join(
            stored.fixture.runRoot,
            "repair-control",
            stored.definition.loopId,
            "rounds",
            `${stored.round.roundStorageId}.json`
          );
          const raw = JSON.parse(await readFile(path, "utf8")) as RepairControlRoundRecord;
          await writeFile(path, `${JSON.stringify({ ...raw, runId: "run_foreign" })}\n`);
        }
      },
      {
        name: "no-progress fingerprint",
        mutate: async (stored) => {
          const path = join(
            stored.fixture.runRoot,
            "repair-control",
            stored.definition.loopId,
            "rounds",
            `${stored.round.roundStorageId}.json`
          );
          const raw = JSON.parse(await readFile(path, "utf8")) as RepairControlRoundRecord;
          await writeFile(
            path,
            `${JSON.stringify({
              ...raw,
              noProgressInput: {
                openObligationIds: [],
                missingEvidenceIds: [],
                failedVerificationCommandIds: [],
                gateStatus: "repair_required",
                gateDecisionId: stored.fixture.decision.decisionId,
                changedPathIds: [],
                workspaceRevisionDelta: "a".repeat(64),
                proofGapCategories: []
              },
              noProgressFingerprint: `no_progress_${"f".repeat(64)}`
            })}\n`
          );
        }
      },
      {
        name: "no-progress Gate binding",
        mutate: async (stored) => {
          const path = join(
            stored.fixture.runRoot,
            "repair-control",
            stored.definition.loopId,
            "rounds",
            `${stored.round.roundStorageId}.json`
          );
          const raw = JSON.parse(await readFile(path, "utf8")) as RepairControlRoundRecord;
          const noProgressInput = {
            openObligationIds: [],
            missingEvidenceIds: [],
            failedVerificationCommandIds: [],
            gateStatus: "repair_required",
            gateDecisionId: stored.fixture.decision.decisionId,
            changedPathIds: [],
            workspaceRevisionDelta: "a".repeat(64),
            proofGapCategories: []
          };
          await writeFile(
            path,
            `${JSON.stringify({
              ...raw,
              noProgressInput,
              noProgressFingerprint: deriveNoProgressFingerprint(noProgressInput)
            })}\n`
          );
        }
      }
    ];

    for (const mutation of mutations) {
      const stored = await storedLoop(`run_${mutation.name.replaceAll(" ", "_").toLowerCase()}`);
      await mutation.mutate(stored);
      const restored = await restoreRepairControlLoop({
        runRoot: stored.fixture.runRoot,
        runId: stored.fixture.runId,
        loopId: stored.definition.loopId
      });
      expect(restored.status, mutation.name).toBe("failed");
    }
  }, 15_000);

  it("rejects stored next state that differs from pure replay", async () => {
    const stored = await storedLoop("run_replay_mismatch");
    const path = join(transitionDirectory(stored), "00000001.json");
    const raw = JSON.parse(await readFile(path, "utf8")) as RepairControlTransitionRecord;
    if (stored.transition.nextState.kind !== "needs_repair") {
      throw new Error("stored transition fixture must require repair");
    }
    const wrongState: RepairControlState = {
      ...stored.transition.nextState,
      kind: "needs_repair",
      repairPacketId: "repair_wrong"
    };
    const wrong = createRepairControlTransitionRecord({
      loopId: raw.loopId,
      runId: raw.runId,
      sequence: raw.sequence,
      previousState: raw.previousState,
      event: raw.event,
      nextState: wrongState,
      actionIntents: [],
      counters: raw.counters,
      stopReason: null,
      createdAt: raw.createdAt
    });
    await writeFile(path, `${JSON.stringify(wrong)}\n`);
    expect(
      await restoreRepairControlLoop({
        runRoot: stored.fixture.runRoot,
        runId: stored.fixture.runId,
        loopId: stored.definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "transition_replay_mismatch" });
  });

  it("fails restoration when durable control records exceed the immutable storage budget", async () => {
    const stored = await storedLoop("run_storage_budget", { ...policy, maximumStorageBytes: 1 });
    expect(
      await restoreRepairControlLoop({
        runRoot: stored.fixture.runRoot,
        runId: stored.fixture.runId,
        loopId: stored.definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "storage_budget_reached" });
  });
});
