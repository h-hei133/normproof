import { mkdir, readFile, readdir, rename, rm, stat, unlink, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  createRepairControlCommittedHead,
  createRepairControlLoopDefinition,
  createRepairControlTransitionRecord,
  deriveWorkspaceDeltaContextHash,
  hasSubstantiveGateProgress,
  deriveRoundStorageId,
  restoreRepairControlLoop,
  storeRepairControlLoopDefinition,
  storeRepairControlCommittedHead,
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
import {
  createBoundRepairControlFixture,
  createReconciledRepairControlFixture,
  createRepairControlFixture
} from "./fixture.js";
import { loadStoredVerificationResults } from "../../../src/runtime/verification/verification-store.js";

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

async function storedLoop(
  runId: string,
  selectedPolicy: RepairControlPolicy = policy,
  commitTransition = true
) {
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
    sourceGateEquivalenceFingerprint: fixture.decision.equivalenceFingerprint,
    sourceSubstantiveProgressFingerprint: fixture.decision.substantiveProgressFingerprint,
    repairRoundId: null,
    repairPacketId: null,
    deliveryId: null,
    repairResultRecordId: null,
    reconciliationId: null,
    resultingGateId: null,
    resultingGateDecisionId: null,
    resultingGateEquivalenceFingerprint: null,
    resultingSubstantiveProgressFingerprint: null,
    workspaceDeltaContextHash: null,
    verificationDurationDeltaMs: 0,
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
  const initialHead = createRepairControlCommittedHead({
    loopId: definition.loopId,
    runId,
    latestCommittedSequence: 0,
    latestTransitionHash: null,
    state: initial,
    counters: EMPTY_REPAIR_CONTROL_COUNTERS,
    updatedAt: "2026-07-12T01:00:01.500Z"
  });
  const headStored = await storeRepairControlCommittedHead({
    runRoot: fixture.runRoot,
    record: initialHead,
    expectedHeadHash: null
  });
  if (headStored.status !== "ok") throw new Error(headStored.message);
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
    outcomes: transitioned.outcomes,
    counters: transitioned.counters,
    stopReason: transitioned.terminalReason,
    createdAt: "2026-07-12T01:00:02.000Z"
  });
  if (commitTransition) {
    const transitionStored = await storeRepairControlTransitionRecord({
      runRoot: fixture.runRoot,
      record: transition
    });
    if (transitionStored.status !== "ok") throw new Error(transitionStored.message);
  }
  return { fixture, definition, round, initial, initialHead, transition };
}

function transitionDirectory(input: { fixture: { runRoot: string }; definition: RepairControlLoopDefinition }) {
  return join(input.fixture.runRoot, "repair-control", input.definition.loopId, "transitions");
}

describe("repair control durable storage and restoration", () => {
  it("restores an initialized loop only from an explicit sequence-zero head", async () => {
    const stored = await storedLoop("run_control_zero_head", policy, false);
    expect(
      await restoreRepairControlLoop({
        runRoot: stored.fixture.runRoot,
        runId: stored.fixture.runId,
        loopId: stored.definition.loopId
      })
    ).toMatchObject({
      status: "ok",
      restored: {
        state: { kind: "initialized" },
        transitions: [],
        counters: EMPTY_REPAIR_CONTROL_COUNTERS
      }
    });
  });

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
    ).toMatchObject({ status: "failed", reason: "committed_head_history_mismatch" });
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
      outcomes: prepared.outcomes,
      counters: prepared.counters,
      stopReason: prepared.terminalReason,
      createdAt: "2026-07-12T02:00:01.000Z"
    });
    expect(
      await storeRepairControlTransitionRecord({
        runRoot: stored.fixture.runRoot,
        record: sequenceGap
      })
    ).toMatchObject({ status: "failed", reason: "committed_head_conflict" });

    const conflictingDuplicate = createRepairControlTransitionRecord({
      loopId: stored.transition.loopId,
      runId: stored.transition.runId,
      sequence: stored.transition.sequence,
      previousState: stored.transition.previousState,
      event: stored.transition.event,
      nextState: stored.transition.nextState,
      actionIntents: stored.transition.actionIntents,
      outcomes: stored.transition.outcomes,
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

  it("rejects an extra durable round not justified by committed history", async () => {
    const stored = await storedLoop("run_control_extra_round");
    const roundStorageId = deriveRoundStorageId(stored.definition.loopId, 2);
    const extra: RepairControlRoundRecord = {
      ...stored.round,
      roundStorageId,
      roundNumber: 2,
      createdAt: "2026-07-12T02:10:00.000Z"
    };
    await writeFile(
      join(
        stored.fixture.runRoot,
        "repair-control",
        stored.definition.loopId,
        "rounds",
        `${roundStorageId}.json`
      ),
      `${JSON.stringify(extra)}\n`
    );
    expect(
      await restoreRepairControlLoop({
        runRoot: stored.fixture.runRoot,
        runId: stored.fixture.runId,
        loopId: stored.definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "round_sequence_invalid" });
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
      sourceGateEquivalenceFingerprint: fixture.decision.equivalenceFingerprint,
      sourceSubstantiveProgressFingerprint: fixture.decision.substantiveProgressFingerprint,
      repairRoundId: null,
      repairPacketId: null,
      deliveryId: null,
      repairResultRecordId: null,
      reconciliationId: null,
      resultingGateId: null,
      resultingGateDecisionId: null,
      resultingGateEquivalenceFingerprint: null,
      resultingSubstantiveProgressFingerprint: null,
      workspaceDeltaContextHash: null,
      verificationDurationDeltaMs: 0,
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
    ).toMatchObject({ status: "failed", reason: "round_record_invalid" });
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
    const initialState: RepairControlState = {
      kind: "initialized",
      loopId: definition.loopId,
      roundStorageId,
      roundNumber: 1,
      gateId: fixture.decision.gateId,
      gateDecisionId: fixture.decision.decisionId
    };
    expect(
      await storeRepairControlCommittedHead({
        runRoot: fixture.runRoot,
        record: createRepairControlCommittedHead({
          loopId: definition.loopId,
          runId: fixture.runId,
          latestCommittedSequence: 0,
          latestTransitionHash: null,
          state: initialState,
          counters: EMPTY_REPAIR_CONTROL_COUNTERS,
          updatedAt: "2026-07-12T03:00:02.000Z"
        }),
        expectedHeadHash: null
      })
    ).toMatchObject({ status: "ok" });
    expect(
      await restoreRepairControlLoop({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        loopId: definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "round_reachability_invalid" });
    expect(
      await storeRepairControlRoundRecord({
        runRoot: fixture.runRoot,
        record: { ...bound, repairRoundId: `repair_round_${"0".repeat(64)}` }
      })
    ).toMatchObject({ status: "failed", reason: "repair_round_mismatch" });
  });

  it("restores a complete canonical round through repair, delivery, result, and reconciliation", async () => {
    const fixture = await createReconciledRepairControlFixture("run_control_complete_binding");
    roots.push(fixture.workspace);
    const definition = createRepairControlLoopDefinition({
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      initialGateDecisionId: fixture.decision.decisionId,
      policy,
      createdAt: "2026-07-12T03:10:00.000Z"
    });
    expect(
      await storeRepairControlLoopDefinition({ runRoot: fixture.runRoot, record: definition })
    ).toMatchObject({ status: "ok" });
    const firstRoundStorageId = deriveRoundStorageId(definition.loopId, 1);
    const secondRoundStorageId = deriveRoundStorageId(definition.loopId, 2);
    const verification = await loadStoredVerificationResults(
      fixture.runRoot,
      fixture.runId,
      { pointerValidation: "metadata" }
    );
    if (verification.status !== "ok") throw new Error(verification.message);
    const verificationDurationDeltaMs = fixture.reconciliation.verificationRecordIds.reduce(
      (total, recordId) =>
        total +
        (verification.records.find((entry) => entry.meta.recordId === recordId)?.packet.durationMs ??
          0),
      0
    );
    const firstRound: RepairControlRoundRecord = {
      roundStorageId: firstRoundStorageId,
      loopId: definition.loopId,
      runId: fixture.runId,
      roundNumber: 1,
      sourceGateId: fixture.decision.gateId,
      sourceGateDecisionId: fixture.decision.decisionId,
      sourceGateEquivalenceFingerprint: fixture.decision.equivalenceFingerprint,
      sourceSubstantiveProgressFingerprint: fixture.decision.substantiveProgressFingerprint,
      repairRoundId: fixture.repairRoundId,
      repairPacketId: fixture.repair.repairPacketId,
      deliveryId: fixture.delivery.deliveryId,
      repairResultRecordId: fixture.result.meta.resultRecordId,
      reconciliationId: fixture.reconciliation.reconciliationId,
      resultingGateId: fixture.resultingDecision.gateId,
      resultingGateDecisionId: fixture.resultingDecision.decisionId,
      resultingGateEquivalenceFingerprint: fixture.resultingDecision.equivalenceFingerprint,
      resultingSubstantiveProgressFingerprint:
        fixture.resultingDecision.substantiveProgressFingerprint,
      workspaceDeltaContextHash: deriveWorkspaceDeltaContextHash({
        source: fixture.decision.workspaceRevision,
        resulting: fixture.resultingDecision.workspaceRevision
      }),
      verificationDurationDeltaMs,
      createdAt: "2026-07-12T03:10:01.000Z",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    };
    const secondRound: RepairControlRoundRecord = {
      ...firstRound,
      roundStorageId: secondRoundStorageId,
      roundNumber: 2,
      sourceGateId: fixture.resultingDecision.gateId,
      sourceGateDecisionId: fixture.resultingDecision.decisionId,
      sourceGateEquivalenceFingerprint: fixture.resultingDecision.equivalenceFingerprint,
      sourceSubstantiveProgressFingerprint:
        fixture.resultingDecision.substantiveProgressFingerprint,
      repairRoundId: null,
      repairPacketId: null,
      deliveryId: null,
      repairResultRecordId: null,
      reconciliationId: null,
      resultingGateId: null,
      resultingGateDecisionId: null,
      resultingGateEquivalenceFingerprint: null,
      resultingSubstantiveProgressFingerprint: null,
      workspaceDeltaContextHash: null,
      verificationDurationDeltaMs: 0,
      createdAt: "2026-07-12T03:10:02.000Z"
    };
    const storedFirstRound = await storeRepairControlRoundRecord({ runRoot: fixture.runRoot, record: firstRound });
    if (storedFirstRound.status !== "ok") throw new Error(`${storedFirstRound.reason}: ${storedFirstRound.message}`);
    let state: RepairControlState = {
      kind: "initialized",
      loopId: definition.loopId,
      roundStorageId: firstRoundStorageId,
      roundNumber: 1,
      gateId: fixture.decision.gateId,
      gateDecisionId: fixture.decision.decisionId
    };
    expect(
      await storeRepairControlCommittedHead({
        runRoot: fixture.runRoot,
        record: createRepairControlCommittedHead({
          loopId: definition.loopId,
          runId: fixture.runId,
          latestCommittedSequence: 0,
          latestTransitionHash: null,
          state,
          counters: EMPTY_REPAIR_CONTROL_COUNTERS,
          updatedAt: "2026-07-12T03:10:03.000Z"
        }),
        expectedHeadHash: null
      })
    ).toMatchObject({ status: "ok" });
    const storedSecondRound = await storeRepairControlRoundRecord({ runRoot: fixture.runRoot, record: secondRound });
    if (storedSecondRound.status !== "ok") throw new Error(`${storedSecondRound.reason}: ${storedSecondRound.message}`);
    let counters = EMPTY_REPAIR_CONTROL_COUNTERS;
    const events = [
      { type: "loop_started", gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId },
      { type: "repair_prepared", repairPacketId: fixture.repair.repairPacketId },
      { type: "delivery_settled", deliveryId: fixture.delivery.deliveryId, repairPacketId: fixture.repair.repairPacketId, outcome: "succeeded" },
      { type: "repair_result_accepted", repairResultRecordId: fixture.result.meta.resultRecordId },
      {
        type: "reconciliation_settled",
        reconciliationId: fixture.reconciliation.reconciliationId,
        workflowOutcome: "needs_repair",
        gateId: fixture.resultingDecision.gateId,
        gateDecisionId: fixture.resultingDecision.decisionId,
        gateEquivalenceFingerprint: fixture.resultingDecision.equivalenceFingerprint,
        substantiveProgressFingerprint: fixture.resultingDecision.substantiveProgressFingerprint,
        substantiveProgress: hasSubstantiveGateProgress(
          fixture.decision.semanticSnapshot,
          fixture.resultingDecision.semanticSnapshot
        ),
        verificationDurationDeltaMs: firstRound.verificationDurationDeltaMs,
      }
    ] as const;
    const storedTransitions: RepairControlTransitionRecord[] = [];
    for (const [index, event] of events.entries()) {
      const result = transitionRepairControl({ state, event, policy, counters });
      if (result.status !== "ok") throw new Error(result.message);
      const transition = createRepairControlTransitionRecord({
        loopId: definition.loopId,
        runId: fixture.runId,
        sequence: index + 1,
        previousState: state,
        event,
        nextState: result.state,
        actionIntents: result.actionIntents,
        outcomes: result.outcomes,
        counters: result.counters,
        stopReason: result.terminalReason,
        createdAt: `2026-07-12T03:10:0${index + 2}.000Z`
      });
      expect(
        await storeRepairControlTransitionRecord({ runRoot: fixture.runRoot, record: transition })
      ).toMatchObject({ status: "ok" });
      storedTransitions.push(transition);
      state = result.state;
      counters = result.counters;
    }
    expect(
      await restoreRepairControlLoop({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        loopId: definition.loopId
      })
    ).toMatchObject({
      status: "ok",
      restored: { state: { kind: "needs_repair", roundNumber: 2 }, transitions: { length: 5 } }
    });

    const mismatches = [
      {
        sequence: 2,
        change: (record: RepairControlTransitionRecord) => ({
          event: { type: "repair_prepared" as const, repairPacketId: "repair_foreign" },
          nextState: { ...record.nextState, repairPacketId: "repair_foreign" } as RepairControlState,
          actionIntents: record.actionIntents.map((intent) =>
            intent.type === "send_repair"
              ? { ...intent, repairPacketId: "repair_foreign" }
              : intent
          )
        })
      },
      {
        sequence: 3,
        change: (record: RepairControlTransitionRecord) => ({
          event: {
            type: "delivery_settled" as const,
            deliveryId: "delivery_foreign",
            repairPacketId: fixture.repair.repairPacketId,
            outcome: "succeeded" as const
          },
          nextState: { ...record.nextState, deliveryId: "delivery_foreign" } as RepairControlState,
          actionIntents: record.actionIntents.map((intent) =>
            intent.type === "wait_for_result"
              ? { ...intent, deliveryId: "delivery_foreign" }
              : intent
          )
        })
      },
      {
        sequence: 4,
        change: (record: RepairControlTransitionRecord) => ({
          event: {
            type: "repair_result_accepted" as const,
            repairResultRecordId: "result_foreign"
          },
          nextState: {
            ...record.nextState,
            repairResultRecordId: "result_foreign"
          } as RepairControlState,
          actionIntents: record.actionIntents.map((intent) =>
            intent.type === "reconcile_result"
              ? { ...intent, repairResultRecordId: "result_foreign" }
              : intent
          )
        })
      },
      {
        sequence: 5,
        change: (record: RepairControlTransitionRecord) => ({
          event:
            record.event.type === "reconciliation_settled"
              ? { ...record.event, reconciliationId: "reconciliation_foreign" }
              : record.event,
          nextState: record.nextState,
          actionIntents: record.actionIntents
        })
      }
    ];
    for (const mismatch of mismatches) {
      const original = storedTransitions[mismatch.sequence - 1]!;
      const changedFields = mismatch.change(original);
      const changed = createRepairControlTransitionRecord({
        ...original,
        ...changedFields
      });
      const path = join(
        transitionDirectory({ fixture, definition }),
        `${String(mismatch.sequence).padStart(8, "0")}.json`
      );
      await writeFile(path, `${JSON.stringify(changed)}\n`);
      expect(
        await restoreRepairControlLoop({
          runRoot: fixture.runRoot,
          runId: fixture.runId,
          loopId: definition.loopId
        })
      ).toMatchObject({ status: "failed", reason: "transition_round_binding_invalid" });
      await writeFile(path, `${JSON.stringify(original)}\n`);
    }
  }, 20_000);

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
        name: "source semantic fingerprint",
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
              sourceGateEquivalenceFingerprint: `gate_equivalence_${"f".repeat(64)}`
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
    const wrongState: RepairControlState = {
      kind: "stopped",
      loopId: raw.nextState.loopId,
      roundStorageId: raw.nextState.roundStorageId,
      roundNumber: raw.nextState.roundNumber,
      reason: "operator_stopped"
    };
    const wrong = createRepairControlTransitionRecord({
      loopId: raw.loopId,
      runId: raw.runId,
      sequence: raw.sequence,
      previousState: raw.previousState,
      event: raw.event,
      nextState: wrongState,
      actionIntents: [{
        type: "stop",
        loopId: raw.loopId,
        roundStorageId: raw.nextState.roundStorageId,
        reason: "operator_stopped",
        proofEvidence: false
      }],
      outcomes: { ...raw.outcomes, workflow: "stopped" },
      counters: raw.counters,
      stopReason: "operator_stopped",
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

  it("rejects durable outcomes that differ from pure replay", async () => {
    const stored = await storedLoop("run_outcome_replay_mismatch");
    const path = join(transitionDirectory(stored), "00000001.json");
    const raw = JSON.parse(await readFile(path, "utf8")) as RepairControlTransitionRecord;
    const changed = createRepairControlTransitionRecord({
      loopId: raw.loopId,
      runId: raw.runId,
      sequence: raw.sequence,
      previousState: raw.previousState,
      event: raw.event,
      nextState: raw.nextState,
      actionIntents: raw.actionIntents,
      outcomes: { ...raw.outcomes, action: "succeeded" },
      counters: raw.counters,
      stopReason: raw.stopReason,
      createdAt: raw.createdAt
    });
    await writeFile(path, `${JSON.stringify(changed)}\n`);
    expect(
      await restoreRepairControlLoop({
        runRoot: stored.fixture.runRoot,
        runId: stored.fixture.runId,
        loopId: stored.definition.loopId
      })
    ).toMatchObject({ status: "failed", reason: "transition_replay_mismatch" });
  });

  it.each(["state", "event", "intent"] as const)(
    "rejects a transition whose %s identity is not bound to its durable round",
    async (kind) => {
      const stored = await storedLoop(`run_round_${kind}_binding`);
      const path = join(transitionDirectory(stored), "00000001.json");
      const raw = JSON.parse(await readFile(path, "utf8")) as RepairControlTransitionRecord;
      const nextState =
        kind === "state" && raw.nextState.kind === "needs_repair"
          ? { ...raw.nextState, gateId: "gate_foreign" }
          : raw.nextState;
      const event =
        kind === "event" && raw.event.type === "loop_started"
          ? { ...raw.event, gateId: "gate_foreign" }
          : raw.event;
      const actionIntents = raw.actionIntents.map((intent) =>
        kind === "intent" && intent.type === "prepare_repair"
          ? { ...intent, sourceGateId: "gate_foreign" }
          : intent
      );
      const changed = createRepairControlTransitionRecord({
        loopId: raw.loopId,
        runId: raw.runId,
        sequence: raw.sequence,
        previousState: raw.previousState,
        event,
        nextState,
        actionIntents,
        outcomes: raw.outcomes,
        counters: raw.counters,
        stopReason: raw.stopReason,
        createdAt: raw.createdAt
      });
      await writeFile(path, `${JSON.stringify(changed)}\n`);
      expect(
        await restoreRepairControlLoop({
          runRoot: stored.fixture.runRoot,
          runId: stored.fixture.runId,
          loopId: stored.definition.loopId
        })
      ).toMatchObject({ status: "failed", reason: "transition_round_binding_invalid" });
    }
  );

  it("rejects repair-control creation before an immutable storage budget is exceeded", async () => {
    const fixture = await createRepairControlFixture("run_storage_budget");
    roots.push(fixture.workspace);
    const definition = createRepairControlLoopDefinition({
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      initialGateDecisionId: fixture.decision.decisionId,
      policy: { ...policy, maximumStorageBytes: 1 },
      createdAt: "2026-07-12T01:00:00.000Z"
    });
    expect(await storeRepairControlLoopDefinition({ runRoot: fixture.runRoot, record: definition }))
      .toMatchObject({ status: "failed", reason: "storage_budget_reached" });
  });
});
