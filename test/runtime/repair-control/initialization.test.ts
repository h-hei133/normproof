import { readFile, rm, unlink, writeFile } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import {
  createRepairControlCommittedHead,
  createRepairControlLoopDefinition,
  type RepairControlRoundRecord
} from "../../../src/runtime/repair-control/records.js";
import {
  deriveRoundStorageId
} from "../../../src/runtime/repair-control/identity.js";
import {
  initializeRepairControlLoop,
  restoreRepairControlLoop
} from "../../../src/runtime/repair-control/store.js";
import {
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/policy.js";
import {
  type RepairControlState
} from "../../../src/runtime/repair-control/model.js";
import { initializeRepairControlLoopCommit } from "../../../src/runtime/repair-control/commit.js";
import { serializedRecordByteSize, snapshotRepairControlOwnedStorage } from "../../../src/runtime/repair-control/measurements.js";
import { writeContainedJsonFileExclusive } from "../../../src/runtime/run-records/json-files.js";
import { createRepairControlFixture } from "./fixture.js";

const roots: string[] = [];
const basePolicy: RepairControlPolicy = {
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

function prospectiveBytes(input: {
  runId: string;
  gateId: string;
  decisionId: string;
  equivalenceFingerprint: string;
  progressFingerprint: string;
  policy: RepairControlPolicy;
}) {
  const createdAt = "2026-07-12T04:00:00.000Z";
  const definition = createRepairControlLoopDefinition({
    runId: input.runId,
    initialGateId: input.gateId,
    initialGateDecisionId: input.decisionId,
    policy: input.policy,
    createdAt
  });
  const roundStorageId = deriveRoundStorageId(definition.loopId, 1);
  const round: RepairControlRoundRecord = {
    roundStorageId, loopId: definition.loopId, runId: input.runId, roundNumber: 1,
    sourceGateId: input.gateId, sourceGateDecisionId: input.decisionId,
    sourceGateEquivalenceFingerprint: input.equivalenceFingerprint,
    sourceSubstantiveProgressFingerprint: input.progressFingerprint,
    repairRoundId: null, repairPacketId: null, deliveryId: null,
    repairResultRecordId: null, reconciliationId: null,
    resultingGateId: null, resultingGateDecisionId: null,
    resultingGateEquivalenceFingerprint: null, resultingSubstantiveProgressFingerprint: null,
    workspaceDeltaContextHash: null, verificationDurationDeltaMs: 0, createdAt,
    proofEvidence: false, proofTruth: false, finalizationAllowed: false
  };
  const state: RepairControlState = {
    kind: "initialized", loopId: definition.loopId, roundStorageId, roundNumber: 1,
    gateId: input.gateId, gateDecisionId: input.decisionId
  };
  const head = createRepairControlCommittedHead({
    loopId: definition.loopId, runId: input.runId, latestCommittedSequence: 0,
    latestTransitionHash: null, state,
    counters: {
      roundsStarted: 0, verificationDurationMs: 0, repeatedGateDecisionCount: 0,
      consecutiveNoProgressRounds: 0, latestGateEquivalenceFingerprint: null,
      latestSubstantiveProgressFingerprint: null
    },
    updatedAt: createdAt
  });
  return serializedRecordByteSize(definition) + serializedRecordByteSize(round) + serializedRecordByteSize(head);
}

describe("repair control composite initialization", () => {
  it("commits the complete sequence-zero layout and restores immediately", async () => {
    const fixture = await createRepairControlFixture("run_initialize_complete");
    roots.push(fixture.workspace);
    const result = await initializeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z"
    });
    expect(result).toMatchObject({ status: "ok", durableMutation: "committed", releaseSettlement: "confirmed", recoveryRequired: false });
    if (result.status !== "ok") throw new Error(result.message);
    const restored = await restoreRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      loopId: result.record.definition.loopId
    });
    expect(restored).toMatchObject({
      status: "ok",
      restored: {
        definition: result.record.definition,
        rounds: [result.record.round],
        transitions: [],
        state: { kind: "initialized" },
        counters: {
          roundsStarted: 0,
          repeatedGateDecisionCount: 0,
          consecutiveNoProgressRounds: 0,
          verificationDurationMs: 0,
          latestGateEquivalenceFingerprint: null,
          latestSubstantiveProgressFingerprint: null
        }
      }
    });
    await expect(readFile(
      `${fixture.runRoot}/repair-control/${result.record.definition.loopId}/.admission.json`,
      "utf8"
    )).rejects.toMatchObject({ code: "ENOENT" });
    const storage = await snapshotRepairControlOwnedStorage({
      runRoot: fixture.runRoot,
      loopId: result.record.definition.loopId
    });
    expect(storage.totalBytes).toBeLessThanOrEqual(basePolicy.maximumStorageBytes);
    expect(await initializeRepairControlLoop({
      runRoot: fixture.runRoot, runId: fixture.runId, initialGateId: fixture.decision.gateId,
      policy: basePolicy, createdAt: "2026-07-12T04:00:00.000Z"
    })).toMatchObject({ status: "failed", reason: "repair_control_initialization_conflict", durableMutation: "not_committed" });
  });

  it("accepts the exact complete budget and rejects one byte less before writing", async () => {
    for (const offset of [0, -1] as const) {
      const fixture = await createRepairControlFixture(`run_initialize_boundary_${offset === 0 ? "exact" : "over"}`);
      roots.push(fixture.workspace);
      let budget = 2_000;
      for (let index = 0; index < 8; index += 1) {
        budget = prospectiveBytes({
          runId: fixture.runId,
          gateId: fixture.decision.gateId,
          decisionId: fixture.decision.decisionId,
          equivalenceFingerprint: fixture.decision.equivalenceFingerprint,
          progressFingerprint: fixture.decision.substantiveProgressFingerprint,
          policy: { ...basePolicy, maximumStorageBytes: budget }
        });
      }
      const policy = { ...basePolicy, maximumStorageBytes: budget + offset };
      const result = await initializeRepairControlLoop({
        runRoot: fixture.runRoot, runId: fixture.runId, initialGateId: fixture.decision.gateId,
        policy, createdAt: "2026-07-12T04:00:00.000Z"
      });
      if (offset === 0) {
        expect(result).toMatchObject({ status: "ok" });
        if (result.status !== "ok") throw new Error(result.message);
        expect((await snapshotRepairControlOwnedStorage({ runRoot: fixture.runRoot, loopId: result.record.definition.loopId })).totalBytes).toBe(budget);
      } else {
        expect(result).toMatchObject({ status: "failed", reason: "storage_budget_reached", durableMutation: "not_committed", releaseSettlement: "confirmed" });
        const definition = createRepairControlLoopDefinition({
          runId: fixture.runId, initialGateId: fixture.decision.gateId,
          initialGateDecisionId: fixture.decision.decisionId, policy,
          createdAt: "2026-07-12T04:00:00.000Z"
        });
        expect((await snapshotRepairControlOwnedStorage({ runRoot: fixture.runRoot, loopId: definition.loopId })).totalBytes).toBe(0);
      }
    }
  });

  it("reports unknown and retains admission after the first initialization write", async () => {
    const fixture = await createRepairControlFixture("run_initialize_partial");
    roots.push(fixture.workspace);
    let writes = 0;
    let acquisitionToken = "";
    const result = await initializeRepairControlLoopCommit({
      runRoot: fixture.runRoot, runId: fixture.runId, initialGateId: fixture.decision.gateId,
      policy: basePolicy, createdAt: "2026-07-12T04:00:00.000Z",
      io: {
        writeExclusive: async (...args) => {
          writes += 1;
          if (writes === 2) throw new Error("forced initialization write failure");
          return writeContainedJsonFileExclusive(...args);
        },
        admission: {
          writeExclusive: async (...args) => {
            acquisitionToken = (args[2] as { acquisitionToken: string }).acquisitionToken;
            return writeContainedJsonFileExclusive(...args);
          }
        }
      }
    });
    expect(result).toMatchObject({ status: "failed", durableMutation: "unknown", releaseSettlement: "retained_for_recovery", recoveryRequired: true });
    const loopId = createRepairControlLoopDefinition({
      runId: fixture.runId, initialGateId: fixture.decision.gateId,
      initialGateDecisionId: fixture.decision.decisionId, policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z"
    }).loopId;
    const markerPath = `${fixture.runRoot}/repair-control/${loopId}/.admission.json`;
    const retained = JSON.parse(await readFile(markerPath, "utf8"));
    expect(retained).toMatchObject({
      loopId,
      acquisitionToken,
      recoveryRequired: true
    });
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId }))
      .toMatchObject({ status: "failed", reason: "repair_control_recovery_required" });
    expect(await initializeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z"
    })).toMatchObject({
      status: "failed",
      reason: "repair_control_recovery_required",
      durableMutation: "not_committed",
      releaseSettlement: "existing_recovery_retained",
      recoveryRequired: true
    });
    expect(JSON.parse(await readFile(markerPath, "utf8"))).toEqual(retained);
  });

  it("reports unconfirmed recovery when the marker disappears during initialization retention", async () => {
    const fixture = await createRepairControlFixture("run_initialize_marker_missing");
    roots.push(fixture.workspace);
    const loopId = createRepairControlLoopDefinition({
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      initialGateDecisionId: fixture.decision.decisionId,
      policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z"
    }).loopId;
    let writes = 0;
    const result = await initializeRepairControlLoopCommit({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z",
      io: {
        writeExclusive: async (...args) => {
          writes += 1;
          if (writes === 2) {
            await unlink(`${fixture.runRoot}/repair-control/${loopId}/.admission.json`);
            throw new Error("forced initialization failure after marker removal");
          }
          return writeContainedJsonFileExclusive(...args);
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      durableMutation: "unknown",
      releaseSettlement: "unconfirmed",
      recoveryRequired: true,
      settlementError: "repair control admission marker is missing during retention"
    });
    expect(await initializeRepairControlLoop({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z"
    })).toMatchObject({
      status: "failed",
      reason: "repair_control_initialization_conflict",
      recoveryRequired: false
    });
  });

  it("preserves a retention write failure as structured initialization settlement", async () => {
    const fixture = await createRepairControlFixture("run_initialize_retention_write_failure");
    roots.push(fixture.workspace);
    let writes = 0;
    const result = await initializeRepairControlLoopCommit({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z",
      io: {
        writeExclusive: async (...args) => {
          writes += 1;
          if (writes === 2) throw new Error("forced semantic initialization failure");
          return writeContainedJsonFileExclusive(...args);
        },
        admission: {
          writeAtomic: async () => { throw new Error("forced retention marker write failure"); }
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      durableMutation: "unknown",
      releaseSettlement: "unconfirmed",
      recoveryRequired: true,
      settlementError: "Error: forced retention marker write failure"
    });
  });

  it("does not overwrite another marker owner during initialization retention", async () => {
    const fixture = await createRepairControlFixture("run_initialize_retention_owner_change");
    roots.push(fixture.workspace);
    const loopId = createRepairControlLoopDefinition({
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      initialGateDecisionId: fixture.decision.decisionId,
      policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z"
    }).loopId;
    const otherMarker = {
      loopId,
      acquisitionToken: "b".repeat(64),
      holderProcessId: process.pid,
      holderProcessStartIdentity: null,
      acquiredAt: "2026-07-12T04:00:01.000Z",
      operational: true,
      recoveryRequired: false
    };
    const markerPath = `${fixture.runRoot}/repair-control/${loopId}/.admission.json`;
    let writes = 0;
    const result = await initializeRepairControlLoopCommit({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z",
      io: {
        writeExclusive: async (...args) => {
          writes += 1;
          if (writes === 2) {
            await writeFile(markerPath, `${JSON.stringify(otherMarker)}\n`);
            throw new Error("forced initialization failure after ownership change");
          }
          return writeContainedJsonFileExclusive(...args);
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      durableMutation: "unknown",
      releaseSettlement: "ownership_lost",
      recoveryRequired: true
    });
    expect(JSON.parse(await readFile(markerPath, "utf8"))).toEqual(otherMarker);
  });

  it("creates no durable records when admission creation fails", async () => {
    const fixture = await createRepairControlFixture("run_initialize_admission_failure");
    roots.push(fixture.workspace);
    const loopId = createRepairControlLoopDefinition({
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      initialGateDecisionId: fixture.decision.decisionId,
      policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z"
    }).loopId;
    const result = await initializeRepairControlLoopCommit({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z",
      io: {
        admission: {
          writeExclusive: async () => { throw new Error("forced initialization admission failure"); }
        }
      }
    });
    expect(result).toMatchObject({
      status: "failed",
      reason: "repair_control_admission_failed",
      message: "Error: forced initialization admission failure",
      durableMutation: "not_committed",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    });
    expect(await snapshotRepairControlOwnedStorage({ runRoot: fixture.runRoot, loopId })).toMatchObject({
      paths: [],
      totalBytes: 0
    });
  });

  it("admits at most one composite initialization writer", async () => {
    const fixture = await createRepairControlFixture("run_initialize_race");
    roots.push(fixture.workspace);
    const input = {
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      initialGateId: fixture.decision.gateId,
      policy: basePolicy,
      createdAt: "2026-07-12T04:00:00.000Z"
    };
    const results = await Promise.all([initializeRepairControlLoop(input), initializeRepairControlLoop(input)]);
    expect(results.filter((result) => result.status === "ok")).toHaveLength(1);
    expect(results.filter((result) => result.status === "failed")).toHaveLength(1);
    const committed = results.find((result) => result.status === "ok");
    if (!committed || committed.status !== "ok") throw new Error("initialization race did not commit");
    expect(await restoreRepairControlLoop({ runRoot: fixture.runRoot, runId: fixture.runId, loopId: committed.record.definition.loopId }))
      .toMatchObject({ status: "ok" });
  });
});
