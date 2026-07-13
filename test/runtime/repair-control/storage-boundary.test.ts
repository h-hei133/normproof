import { readFile, rm, stat, writeFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  commitRepairControlTransition,
  createRepairControlCommittedHead,
  createRepairControlLoopDefinition,
  createRepairControlTransitionRecord,
  deriveRoundStorageId,
  deriveWorkspaceDeltaContextHash,
  hasSubstantiveGateProgress,
  initializeRepairControlLoop,
  restoreRepairControlLoop,
  transitionRepairControl,
  type RepairControlPolicy,
  type RepairControlRoundRecord,
  type RepairControlState
} from "../../../src/runtime/repair-control/index.js";
import { storeRepairControlLoopDefinition } from "../../../src/runtime/repair-control/persistence.js";
import { serializedRecordByteSize, snapshotRepairControlOwnedStorage } from "../../../src/runtime/repair-control/measurements.js";
import { loadStoredVerificationResults } from "../../../src/runtime/verification/verification-store.js";
import { createBoundRepairControlFixture, createReconciledRepairControlFixture, createRepairControlFixture } from "./fixture.js";

const roots: string[] = [];
const basePolicy: Omit<RepairControlPolicy, "maximumStorageBytes"> = {
  maximumRounds: 3,
  maximumElapsedMs: 60_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 3,
  maximumConsecutiveNoProgressRounds: 3,
  approvalBoundary: "never"
};

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function definitionAtBoundary(runId: string, adjustment: number) {
  const fixture = await createRepairControlFixture(runId);
  roots.push(fixture.workspace);
  let maximumStorageBytes = 1;
  let record;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    record = createRepairControlLoopDefinition({
      runId,
      initialGateId: fixture.decision.gateId,
      initialGateDecisionId: fixture.decision.decisionId,
      policy: { ...basePolicy, maximumStorageBytes },
      createdAt: "2026-07-13T00:00:00.000Z"
    });
    const next = serializedRecordByteSize(record) + adjustment;
    if (next === maximumStorageBytes) return { fixture, record };
    maximumStorageBytes = next;
  }
  throw new Error("storage boundary did not converge");
}

async function preparedRoundAtBoundary(runId: string, adjustment: number) {
  const fixture = await createBoundRepairControlFixture(runId);
  roots.push(fixture.workspace);
  const createdAt = "2026-07-12T04:00:00.000Z";
  let maximumStorageBytes = 5_000;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const policy: RepairControlPolicy = { ...basePolicy, maximumStorageBytes };
    const definition = createRepairControlLoopDefinition({
      runId, initialGateId: fixture.decision.gateId,
      initialGateDecisionId: fixture.decision.decisionId, policy, createdAt
    });
    const roundStorageId = deriveRoundStorageId(definition.loopId, 1);
    const round: RepairControlRoundRecord = {
      roundStorageId, loopId: definition.loopId, runId, roundNumber: 1,
      sourceGateId: fixture.decision.gateId, sourceGateDecisionId: fixture.decision.decisionId,
      sourceGateEquivalenceFingerprint: fixture.decision.equivalenceFingerprint,
      sourceSubstantiveProgressFingerprint: fixture.decision.substantiveProgressFingerprint,
      repairRoundId: null, repairPacketId: null, deliveryId: null, repairResultRecordId: null,
      reconciliationId: null, resultingGateId: null, resultingGateDecisionId: null,
      resultingGateEquivalenceFingerprint: null, resultingSubstantiveProgressFingerprint: null,
      workspaceDeltaContextHash: null, verificationDurationDeltaMs: 0, createdAt,
      proofEvidence: false, proofTruth: false, finalizationAllowed: false
    };
    const initialState: RepairControlState = {
      kind: "initialized", loopId: definition.loopId, roundStorageId, roundNumber: 1,
      gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId
    };
    const startedEvent = { type: "loop_started" as const, gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId };
    const startedResult = transitionRepairControl({ state: initialState, event: startedEvent, policy, counters: EMPTY_REPAIR_CONTROL_COUNTERS });
    if (startedResult.status !== "ok") throw new Error(startedResult.message);
    const started = createRepairControlTransitionRecord({
      loopId: definition.loopId, runId, sequence: 1, previousState: initialState,
      event: startedEvent, nextState: startedResult.state, actionIntents: startedResult.actionIntents,
      outcomes: startedResult.outcomes, counters: startedResult.counters,
      stopReason: startedResult.terminalReason, createdAt: "2026-07-12T04:00:01.000Z"
    });
    const preparedEvent = { type: "repair_prepared" as const, repairPacketId: fixture.repair.repairPacketId };
    const preparedResult = transitionRepairControl({ state: started.nextState, event: preparedEvent, policy, counters: started.counters });
    if (preparedResult.status !== "ok") throw new Error(preparedResult.message);
    const prepared = createRepairControlTransitionRecord({
      loopId: definition.loopId, runId, sequence: 2, previousState: started.nextState,
      event: preparedEvent, nextState: preparedResult.state, actionIntents: preparedResult.actionIntents,
      outcomes: preparedResult.outcomes, counters: preparedResult.counters,
      stopReason: preparedResult.terminalReason, createdAt: "2026-07-12T04:00:02.000Z"
    });
    const updatedRound: RepairControlRoundRecord = {
      ...round,
      repairRoundId: fixture.repairRoundId,
      repairPacketId: fixture.repair.repairPacketId
    };
    const finalHead = createRepairControlCommittedHead({
      loopId: definition.loopId, runId, latestCommittedSequence: 2,
      latestTransitionHash: prepared.transitionHash, state: prepared.nextState,
      counters: prepared.counters, updatedAt: prepared.createdAt
    });
    const total = [definition, updatedRound, started, prepared, finalHead]
      .reduce((sum, record) => sum + serializedRecordByteSize(record), 0);
    const next = total + adjustment;
    if (next === maximumStorageBytes) {
      return { fixture, policy, definition, round, started, prepared };
    }
    maximumStorageBytes = next;
  }
  throw new Error("prepared round storage boundary did not converge");
}

async function reconciliationAtBoundary(runId: string, adjustment: number) {
  const fixture = await createReconciledRepairControlFixture(runId);
  roots.push(fixture.workspace);
  const verification = await loadStoredVerificationResults(fixture.runRoot, runId, { pointerValidation: "metadata" });
  if (verification.status !== "ok") throw new Error(verification.message);
  const verificationDurationDeltaMs = fixture.reconciliation.verificationRecordIds.reduce(
    (total, recordId) => total + (verification.records.find((entry) => entry.meta.recordId === recordId)?.packet.durationMs ?? 0), 0
  );
  const createdAt = "2026-07-12T04:00:00.000Z";
  let maximumStorageBytes = 12_000;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const policy: RepairControlPolicy = { ...basePolicy, maximumStorageBytes };
    const definition = createRepairControlLoopDefinition({
      runId, initialGateId: fixture.decision.gateId,
      initialGateDecisionId: fixture.decision.decisionId, policy, createdAt
    });
    const firstRoundId = deriveRoundStorageId(definition.loopId, 1);
    const secondRoundId = deriveRoundStorageId(definition.loopId, 2);
    const firstRound: RepairControlRoundRecord = {
      roundStorageId: firstRoundId, loopId: definition.loopId, runId, roundNumber: 1,
      sourceGateId: fixture.decision.gateId, sourceGateDecisionId: fixture.decision.decisionId,
      sourceGateEquivalenceFingerprint: fixture.decision.equivalenceFingerprint,
      sourceSubstantiveProgressFingerprint: fixture.decision.substantiveProgressFingerprint,
      repairRoundId: null, repairPacketId: null, deliveryId: null, repairResultRecordId: null,
      reconciliationId: null, resultingGateId: null, resultingGateDecisionId: null,
      resultingGateEquivalenceFingerprint: null, resultingSubstantiveProgressFingerprint: null,
      workspaceDeltaContextHash: null, verificationDurationDeltaMs: 0, createdAt,
      proofEvidence: false, proofTruth: false, finalizationAllowed: false
    };
    let state: RepairControlState = {
      kind: "initialized", loopId: definition.loopId, roundStorageId: firstRoundId, roundNumber: 1,
      gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId
    };
    let counters = { ...EMPTY_REPAIR_CONTROL_COUNTERS };
    const events = [
      { type: "loop_started", gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId },
      { type: "repair_prepared", repairPacketId: fixture.repair.repairPacketId },
      { type: "delivery_settled", deliveryId: fixture.delivery.deliveryId, repairPacketId: fixture.repair.repairPacketId, outcome: "succeeded" },
      { type: "repair_result_accepted", repairResultRecordId: fixture.result.meta.resultRecordId },
      {
        type: "reconciliation_settled", reconciliationId: fixture.reconciliation.reconciliationId,
        workflowOutcome: "needs_repair", gateId: fixture.resultingDecision.gateId,
        gateDecisionId: fixture.resultingDecision.decisionId,
        gateEquivalenceFingerprint: fixture.resultingDecision.equivalenceFingerprint,
        substantiveProgressFingerprint: fixture.resultingDecision.substantiveProgressFingerprint,
        substantiveProgress: hasSubstantiveGateProgress(fixture.decision.semanticSnapshot, fixture.resultingDecision.semanticSnapshot),
        verificationDurationDeltaMs
      }
    ] as const;
    const transitions = [];
    for (const [index, event] of events.entries()) {
      const result = transitionRepairControl({ state, event, policy, counters });
      if (result.status !== "ok") throw new Error(result.message);
      const record = createRepairControlTransitionRecord({
        loopId: definition.loopId, runId, sequence: index + 1, previousState: state, event,
        nextState: result.state, actionIntents: result.actionIntents, outcomes: result.outcomes,
        counters: result.counters, stopReason: result.terminalReason,
        createdAt: `2026-07-12T04:00:0${index + 1}.000Z`
      });
      transitions.push(record);
      state = result.state;
      counters = result.counters;
    }
    const updatedFirstRound: RepairControlRoundRecord = {
      ...firstRound,
      repairRoundId: fixture.repairRoundId,
      repairPacketId: fixture.repair.repairPacketId,
      deliveryId: fixture.delivery.deliveryId,
      repairResultRecordId: fixture.result.meta.resultRecordId,
      reconciliationId: fixture.reconciliation.reconciliationId,
      resultingGateId: fixture.resultingDecision.gateId,
      resultingGateDecisionId: fixture.resultingDecision.decisionId,
      resultingGateEquivalenceFingerprint: fixture.resultingDecision.equivalenceFingerprint,
      resultingSubstantiveProgressFingerprint: fixture.resultingDecision.substantiveProgressFingerprint,
      workspaceDeltaContextHash: deriveWorkspaceDeltaContextHash({ source: fixture.decision.workspaceRevision, resulting: fixture.resultingDecision.workspaceRevision }),
      verificationDurationDeltaMs
    };
    const nextRound: RepairControlRoundRecord = {
      ...firstRound,
      roundStorageId: secondRoundId,
      roundNumber: 2,
      sourceGateId: fixture.resultingDecision.gateId,
      sourceGateDecisionId: fixture.resultingDecision.decisionId,
      sourceGateEquivalenceFingerprint: fixture.resultingDecision.equivalenceFingerprint,
      sourceSubstantiveProgressFingerprint: fixture.resultingDecision.substantiveProgressFingerprint,
      createdAt: transitions[4]!.createdAt
    };
    const finalTransition = transitions[4]!;
    const finalHead = createRepairControlCommittedHead({
      loopId: definition.loopId, runId, latestCommittedSequence: 5,
      latestTransitionHash: finalTransition.transitionHash, state: finalTransition.nextState,
      counters: finalTransition.counters, updatedAt: finalTransition.createdAt
    });
    const total = [definition, updatedFirstRound, nextRound, ...transitions, finalHead]
      .reduce((sum, record) => sum + serializedRecordByteSize(record), 0);
    const next = total + adjustment;
    if (next === maximumStorageBytes) {
      return { fixture, policy, definition, firstRound, transitions };
    }
    maximumStorageBytes = next;
  }
  throw new Error("reconciliation storage boundary did not converge");
}

describe("repair control exact storage boundaries", () => {
  it("admits a loop definition exactly at its serialized budget", async () => {
    const { fixture, record } = await definitionAtBoundary("run_storage_exact", 0);
    expect(await storeRepairControlLoopDefinition({ runRoot: fixture.runRoot, record }))
      .toMatchObject({ status: "ok", reused: false });
  });

  it("rejects a loop definition one byte over its serialized budget without writing it", async () => {
    const { fixture, record } = await definitionAtBoundary("run_storage_over", -1);
    expect(await storeRepairControlLoopDefinition({ runRoot: fixture.runRoot, record }))
      .toMatchObject({ status: "failed", reason: "storage_budget_reached" });
  });

  it.each([
    { name: "exactly", adjustment: 0, expected: "ok" },
    { name: "one byte over", adjustment: -1, expected: "failed" }
  ] as const)("commits a complete transition $name the total owned budget", async ({ adjustment, expected }) => {
    const runId = `run_transition_storage_${expected}`;
    const fixture = await createRepairControlFixture(runId);
    roots.push(fixture.workspace);
    const createdAt = "2026-07-12T04:00:00.000Z";
    let maximumStorageBytes = 3_000;
    let records: {
      definition: ReturnType<typeof createRepairControlLoopDefinition>;
      round: RepairControlRoundRecord;
      initialState: RepairControlState;
      head: ReturnType<typeof createRepairControlCommittedHead>;
      transition: ReturnType<typeof createRepairControlTransitionRecord>;
      nextHead: ReturnType<typeof createRepairControlCommittedHead>;
    } | undefined;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const policy: RepairControlPolicy = { ...basePolicy, maximumStorageBytes };
      const definition = createRepairControlLoopDefinition({
        runId, initialGateId: fixture.decision.gateId,
        initialGateDecisionId: fixture.decision.decisionId, policy, createdAt
      });
      const roundStorageId = deriveRoundStorageId(definition.loopId, 1);
      const round: RepairControlRoundRecord = {
        roundStorageId, loopId: definition.loopId, runId, roundNumber: 1,
        sourceGateId: fixture.decision.gateId, sourceGateDecisionId: fixture.decision.decisionId,
        sourceGateEquivalenceFingerprint: fixture.decision.equivalenceFingerprint,
        sourceSubstantiveProgressFingerprint: fixture.decision.substantiveProgressFingerprint,
        repairRoundId: null, repairPacketId: null, deliveryId: null, repairResultRecordId: null,
        reconciliationId: null, resultingGateId: null, resultingGateDecisionId: null,
        resultingGateEquivalenceFingerprint: null, resultingSubstantiveProgressFingerprint: null,
        workspaceDeltaContextHash: null, verificationDurationDeltaMs: 0, createdAt,
        proofEvidence: false, proofTruth: false, finalizationAllowed: false
      };
      const initialState: RepairControlState = {
        kind: "initialized", loopId: definition.loopId, roundStorageId, roundNumber: 1,
        gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId
      };
      const head = createRepairControlCommittedHead({
        loopId: definition.loopId, runId, latestCommittedSequence: 0,
        latestTransitionHash: null, state: initialState, counters: EMPTY_REPAIR_CONTROL_COUNTERS,
        updatedAt: createdAt
      });
      const event = { type: "loop_started" as const, gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId };
      const result = transitionRepairControl({ state: initialState, event, policy, counters: EMPTY_REPAIR_CONTROL_COUNTERS });
      if (result.status !== "ok") throw new Error(result.message);
      const transition = createRepairControlTransitionRecord({
        loopId: definition.loopId, runId, sequence: 1, previousState: initialState, event,
        nextState: result.state, actionIntents: result.actionIntents, outcomes: result.outcomes,
        counters: result.counters, stopReason: result.terminalReason,
        createdAt: "2026-07-12T04:00:01.000Z"
      });
      const nextHead = createRepairControlCommittedHead({
        loopId: definition.loopId, runId, latestCommittedSequence: 1,
        latestTransitionHash: transition.transitionHash, state: transition.nextState,
        counters: transition.counters, updatedAt: transition.createdAt
      });
      records = { definition, round, initialState, head, transition, nextHead };
      const next = [definition, round, transition, nextHead].reduce((total, record) => total + serializedRecordByteSize(record), 0) + adjustment;
      if (next === maximumStorageBytes) break;
      maximumStorageBytes = next;
    }
    if (!records) throw new Error("transition storage boundary did not converge");
    const initialized = await initializeRepairControlLoop({
      runRoot: fixture.runRoot, runId, initialGateId: fixture.decision.gateId,
      policy: records.definition.policy, createdAt
    });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    const headBefore = await readFile(`${fixture.runRoot}/repair-control/${records.definition.loopId}/head.json`, "utf8");
    const roundBefore = await readFile(`${fixture.runRoot}/repair-control/${records.definition.loopId}/rounds/${records.round.roundStorageId}.json`, "utf8");
    const stored = await commitRepairControlTransition({
      runRoot: fixture.runRoot, record: records.transition, expectedHeadHash: initialized.record.head.headHash
    });
    expect(stored.status).toBe(expected);
    if (expected === "failed") {
      expect(stored).toMatchObject({ reason: "storage_budget_reached", durableMutation: "not_committed", releaseSettlement: "confirmed" });
      expect(await readFile(`${fixture.runRoot}/repair-control/${records.definition.loopId}/head.json`, "utf8")).toBe(headBefore);
      expect(await readFile(`${fixture.runRoot}/repair-control/${records.definition.loopId}/rounds/${records.round.roundStorageId}.json`, "utf8")).toBe(roundBefore);
      await expect(readFile(`${fixture.runRoot}/repair-control/${records.definition.loopId}/transitions/00000001.json`, "utf8"))
        .rejects.toMatchObject({ code: "ENOENT" });
    }
  });

  it.each([
    { name: "exactly", adjustment: 0, expected: "ok" },
    { name: "one byte over", adjustment: -1, expected: "failed" }
  ] as const)("settles current-round replacement and transition $name the total budget", async ({ adjustment, expected }) => {
    const boundary = await preparedRoundAtBoundary(`run_prepared_storage_${expected}`, adjustment);
    const initialized = await initializeRepairControlLoop({
      runRoot: boundary.fixture.runRoot, runId: boundary.fixture.runId,
      initialGateId: boundary.fixture.decision.gateId, policy: boundary.policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    expect(await commitRepairControlTransition({
      runRoot: boundary.fixture.runRoot, record: boundary.started,
      expectedHeadHash: initialized.record.head.headHash
    })).toMatchObject({ status: "ok" });
    const headPath = `${boundary.fixture.runRoot}/repair-control/${boundary.definition.loopId}/head.json`;
    const head = JSON.parse(await readFile(headPath, "utf8"));
    const roundPath = `${boundary.fixture.runRoot}/repair-control/${boundary.definition.loopId}/rounds/${boundary.round.roundStorageId}.json`;
    const roundBefore = await readFile(roundPath, "utf8");
    const stored = await commitRepairControlTransition({
      runRoot: boundary.fixture.runRoot, record: boundary.prepared,
      expectedHeadHash: head.headHash
    });
    expect(stored.status).toBe(expected);
    if (expected === "failed") {
      expect(stored).toMatchObject({ reason: "storage_budget_reached", durableMutation: "not_committed" });
      expect(await readFile(roundPath, "utf8")).toBe(roundBefore);
      expect(JSON.parse(await readFile(headPath, "utf8"))).toMatchObject({ headHash: head.headHash });
      await expect(readFile(`${boundary.fixture.runRoot}/repair-control/${boundary.definition.loopId}/transitions/00000002.json`, "utf8"))
        .rejects.toMatchObject({ code: "ENOENT" });
    }
  });

  it.each([
    { name: "exactly", adjustment: 0, expected: "ok" },
    { name: "one byte over", adjustment: -1, expected: "failed" }
  ] as const)("settles reconciliation with current and next rounds $name the total budget", async ({ adjustment, expected }) => {
    const boundary = await reconciliationAtBoundary(`run_reconciliation_storage_${expected}`, adjustment);
    const initialized = await initializeRepairControlLoop({
      runRoot: boundary.fixture.runRoot, runId: boundary.fixture.runId,
      initialGateId: boundary.fixture.decision.gateId, policy: boundary.policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    for (const record of boundary.transitions.slice(0, 4)) {
      const head = JSON.parse(await readFile(`${boundary.fixture.runRoot}/repair-control/${boundary.definition.loopId}/head.json`, "utf8"));
      const stored = await commitRepairControlTransition({ runRoot: boundary.fixture.runRoot, record, expectedHeadHash: head.headHash });
      if (stored.status !== "ok") throw new Error(stored.message);
    }
    const headPath = `${boundary.fixture.runRoot}/repair-control/${boundary.definition.loopId}/head.json`;
    const head = JSON.parse(await readFile(headPath, "utf8"));
    const roundPath = `${boundary.fixture.runRoot}/repair-control/${boundary.definition.loopId}/rounds/${boundary.firstRound.roundStorageId}.json`;
    const roundBefore = await readFile(roundPath, "utf8");
    const stored = await commitRepairControlTransition({
      runRoot: boundary.fixture.runRoot, record: boundary.transitions[4]!, expectedHeadHash: head.headHash
    });
    expect(stored.status).toBe(expected);
    if (expected === "failed") {
      expect(stored).toMatchObject({ reason: "storage_budget_reached", durableMutation: "not_committed" });
      expect(await readFile(roundPath, "utf8")).toBe(roundBefore);
      expect(JSON.parse(await readFile(headPath, "utf8"))).toMatchObject({ headHash: head.headHash });
      const nextRoundId = deriveRoundStorageId(boundary.definition.loopId, 2);
      await expect(readFile(`${boundary.fixture.runRoot}/repair-control/${boundary.definition.loopId}/rounds/${nextRoundId}.json`, "utf8"))
        .rejects.toMatchObject({ code: "ENOENT" });
      await expect(readFile(`${boundary.fixture.runRoot}/repair-control/${boundary.definition.loopId}/transitions/00000005.json`, "utf8"))
        .rejects.toMatchObject({ code: "ENOENT" });
    }
  }, 20_000);

  it("measures actual owned bytes while excluding markers, atomic files, and external records", async () => {
    const fixture = await createReconciledRepairControlFixture("run_storage_snapshot_scope");
    roots.push(fixture.workspace);
    const initialized = await initializeRepairControlLoop({
      runRoot: fixture.runRoot, runId: fixture.runId, initialGateId: fixture.decision.gateId,
      policy: { ...basePolicy, maximumStorageBytes: 1_000_000 }, createdAt: "2026-07-12T04:00:00.000Z"
    });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    const loopId = initialized.record.definition.loopId;
    const before = await snapshotRepairControlOwnedStorage({ runRoot: fixture.runRoot, loopId });
    expect(before.totalBytes).toBe((await Promise.all(before.paths.map(async (path) => (await stat(path)).size))).reduce((sum, size) => sum + size, 0));
    expect(before.paths.every((path) => path.includes(`/repair-control/${loopId}/`))).toBe(true);
    const root = `${fixture.runRoot}/repair-control/${loopId}`;
    await writeFile(`${root}/.admission.json`, "{}\n");
    await writeFile(`${root}/.head.json.123.abc.tmp`, "ignored\n");
    const excluded = await snapshotRepairControlOwnedStorage({ runRoot: fixture.runRoot, loopId });
    expect(excluded.totalBytes).toBe(before.totalBytes);
    const loopPath = `${root}/loop.json`;
    await writeFile(loopPath, `${await readFile(loopPath, "utf8")}   `);
    const withWhitespace = await snapshotRepairControlOwnedStorage({ runRoot: fixture.runRoot, loopId });
    expect(withWhitespace.totalBytes).toBe(before.totalBytes + 3);
  });

  it("charges physical whitespace when reusing an identical committed transition", async () => {
    const boundary = await preparedRoundAtBoundary("run_storage_reuse_whitespace", 0);
    const initialized = await initializeRepairControlLoop({
      runRoot: boundary.fixture.runRoot, runId: boundary.fixture.runId,
      initialGateId: boundary.fixture.decision.gateId, policy: boundary.policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    expect(await commitRepairControlTransition({ runRoot: boundary.fixture.runRoot, record: boundary.started, expectedHeadHash: initialized.record.head.headHash }))
      .toMatchObject({ status: "ok" });
    const headPath = `${boundary.fixture.runRoot}/repair-control/${boundary.definition.loopId}/head.json`;
    let head = JSON.parse(await readFile(headPath, "utf8"));
    expect(await commitRepairControlTransition({ runRoot: boundary.fixture.runRoot, record: boundary.prepared, expectedHeadHash: head.headHash }))
      .toMatchObject({ status: "ok" });
    const transitionPath = `${boundary.fixture.runRoot}/repair-control/${boundary.definition.loopId}/transitions/00000002.json`;
    await writeFile(transitionPath, `${await readFile(transitionPath, "utf8")} `);
    head = JSON.parse(await readFile(headPath, "utf8"));
    expect(await commitRepairControlTransition({ runRoot: boundary.fixture.runRoot, record: boundary.prepared, expectedHeadHash: head.headHash }))
      .toMatchObject({ status: "failed", reason: "storage_budget_reached", durableMutation: "not_committed" });
  });

  it("serializes concurrent individually fitting writers at the exact storage limit", async () => {
    const boundary = await preparedRoundAtBoundary("run_storage_concurrent_exact", 0);
    const initialized = await initializeRepairControlLoop({
      runRoot: boundary.fixture.runRoot, runId: boundary.fixture.runId,
      initialGateId: boundary.fixture.decision.gateId, policy: boundary.policy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    if (initialized.status !== "ok") throw new Error(initialized.message);
    expect(await commitRepairControlTransition({ runRoot: boundary.fixture.runRoot, record: boundary.started, expectedHeadHash: initialized.record.head.headHash }))
      .toMatchObject({ status: "ok" });
    const stopped = transitionRepairControl({ state: boundary.started.nextState, event: { type: "stop_requested" }, policy: boundary.policy, counters: boundary.started.counters });
    if (stopped.status !== "ok") throw new Error(stopped.message);
    const stopRecord = createRepairControlTransitionRecord({
      loopId: boundary.definition.loopId, runId: boundary.fixture.runId, sequence: 2,
      previousState: boundary.started.nextState, event: { type: "stop_requested" },
      nextState: stopped.state, actionIntents: stopped.actionIntents, outcomes: stopped.outcomes,
      counters: stopped.counters, stopReason: stopped.terminalReason,
      createdAt: "2026-07-12T04:00:02.000Z"
    });
    const headPath = `${boundary.fixture.runRoot}/repair-control/${boundary.definition.loopId}/head.json`;
    const head = JSON.parse(await readFile(headPath, "utf8"));
    const results = await Promise.all([
      commitRepairControlTransition({ runRoot: boundary.fixture.runRoot, record: boundary.prepared, expectedHeadHash: head.headHash }),
      commitRepairControlTransition({ runRoot: boundary.fixture.runRoot, record: stopRecord, expectedHeadHash: head.headHash })
    ]);
    expect(results.filter((result) => result.status === "ok")).toHaveLength(1);
    expect(results.filter((result) => result.status === "failed")).toHaveLength(1);
    expect((await snapshotRepairControlOwnedStorage({ runRoot: boundary.fixture.runRoot, loopId: boundary.definition.loopId })).totalBytes)
      .toBeLessThanOrEqual(boundary.policy.maximumStorageBytes);
    expect(await restoreRepairControlLoop({ runRoot: boundary.fixture.runRoot, runId: boundary.fixture.runId, loopId: boundary.definition.loopId }))
      .toMatchObject({ status: "ok" });
  });
});
