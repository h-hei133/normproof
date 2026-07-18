import { afterEach, describe, expect, it, vi } from "vitest";

const counters = vi.hoisted(() => ({
  repairControlObservations: 0,
  repairControlConfirmations: 0,
  completionLoads: 0,
  finalObservationLoads: 0,
  contextLoads: 0,
  fingerprintObservations: 0,
  fingerprintEvents: [] as string[]
}));

vi.mock("../../../src/runtime/final-candidate-observation/store.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../src/runtime/final-candidate-observation/store.js")>();
  return {
    ...original,
    loadFinalCandidateObservations: async (
      ...args: Parameters<typeof original.loadFinalCandidateObservations>
    ) => {
      counters.finalObservationLoads += 1;
      counters.fingerprintEvents.push("final_observation_loader");
      return original.loadFinalCandidateObservations(...args);
    }
  };
});

vi.mock("../../../src/runtime/run-norm-context/store.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../src/runtime/run-norm-context/store.js")>();
  return {
    ...original,
    loadStoredRunNormContext: async (
      ...args: Parameters<typeof original.loadStoredRunNormContext>
    ) => {
      counters.contextLoads += 1;
      counters.fingerprintEvents.push("context_loader");
      return original.loadStoredRunNormContext(...args);
    }
  };
});

vi.mock("../../../src/runtime/repair-control/index.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../src/runtime/repair-control/index.js")>();
  return {
    ...original,
    confirmRepairControlDurableSnapshot: async (
      ...args: Parameters<typeof original.confirmRepairControlDurableSnapshot>
    ) => {
      const result = await original.confirmRepairControlDurableSnapshot(...args);
      counters.fingerprintObservations += 1;
      counters.fingerprintEvents.push(`fingerprint_${counters.fingerprintObservations}`);
      return result;
    },
    observeRepairControlDurableSnapshot: async (
      ...args: Parameters<typeof original.observeRepairControlDurableSnapshot>
    ) => {
      if ("fingerprintOnly" in args[0] && args[0].fingerprintOnly === true) {
        counters.fingerprintObservations += 1;
        counters.fingerprintEvents.push(`fingerprint_${counters.fingerprintObservations}`);
      }
      return original.observeRepairControlDurableSnapshot(...args);
    }
  };
});

vi.mock("../../../src/runtime/agent-completion/index.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../src/runtime/agent-completion/index.js")>();
  return {
    ...original,
    loadCompletionClaimRecordFiles: async (
      ...args: Parameters<typeof original.loadCompletionClaimRecordFiles>
    ) => {
      counters.completionLoads += 1;
      counters.fingerprintEvents.push("completion_loader");
      return original.loadCompletionClaimRecordFiles(...args);
    }
  };
});

vi.mock("../../../src/runtime/repair-control/observation.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../src/runtime/repair-control/observation.js")>();
  return {
    ...original,
    confirmRepairControlObservation: async (
      ...args: Parameters<typeof original.confirmRepairControlObservation>
    ) => {
      const result = await original.confirmRepairControlObservation(...args);
      counters.repairControlConfirmations += 1;
      counters.fingerprintEvents.push("repair_control_confirmation");
      return result;
    },
    observeRepairControlLoop: async (...args: Parameters<typeof original.observeRepairControlLoop>) => {
      counters.repairControlObservations += 1;
      counters.fingerprintEvents.push("repair_control_loader");
      return original.observeRepairControlLoop(...args);
    }
  };
});

import { copyFile, mkdir, readFile, readdir, rename, rm, unlink, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildDurableProcessProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import { AGENT_PROTOCOL_VERSION, type CompletionClaim } from "../../../src/contracts/v2/agent-protocol/index.js";
import { storeCompletionClaim } from "../../../src/runtime/agent-completion/index.js";
import { beginDeliveryAttempt, completeDeliveryAttempt } from "../../../src/runtime/agent-delivery/index.js";
import { buildTaskProjection } from "../../../src/runtime/agent-delivery/packet-projection.js";
import { initializeStoredTaskRecord, taskRecordPaths } from "../../../src/runtime/agent-task/index.js";
import { createCompletionCandidateFixture } from "../../runtime/agent-completion/fixture.js";
import { createFinalObservationFixture } from "../../runtime/final-candidate-observation/fixture.js";
import { boundProjectionFields, createBoundRunFixture } from "./active-run-fixture.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("canonical durable snapshot", () => {
  type StoreLoadBoundary =
    | "after_checkpoints"
    | "after_norm_context"
    | "after_gate"
    | "after_repairs"
    | "after_delivery"
    | "after_completion";

  it("restores repair control once and scans completion records once per projection", async () => {
    const fixture = await createFinalObservationFixture("run_single_durable_snapshot");
    roots.push(fixture.workspace);
    counters.repairControlObservations = 0;
    counters.repairControlConfirmations = 0;
    counters.completionLoads = 0;
    counters.finalObservationLoads = 0;
    counters.contextLoads = 0;
    counters.fingerprintObservations = 0;
    counters.fingerprintEvents = [];

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId: fixture.input.runId,
      durableStateRestored: false,
      activeRunBinding: createActiveRunBinding({
        runId: fixture.input.runId,
        manifestHash: fixture.input.manifestHash,
        normContext: fixture.input.expectedNormContext
      }),
      profileResourceRoot: fixture.input.profileResourceRoot,
      onStoreLoadBoundary: (boundary) => {
        counters.fingerprintEvents.push(boundary);
      }
    });

    expect(projection.status).toBe("ok");
    expect(counters.repairControlObservations).toBe(1);
    expect(counters.repairControlConfirmations).toBe(1);
    expect(counters.completionLoads).toBe(1);
    expect(counters.finalObservationLoads).toBe(1);
    expect(counters.contextLoads).toBe(1);
    expect(counters.fingerprintObservations).toBe(2);
    expect(counters.fingerprintEvents).toEqual([
      "fingerprint_1",
      "context_loader",
      "after_norm_context",
      "after_checkpoints",
      "after_gate",
      "repair_control_loader",
      "after_repairs",
      "after_delivery",
      "final_observation_loader",
      "after_final_observations",
      "completion_loader",
      "after_completion",
      "repair_control_confirmation",
      "fingerprint_2"
    ]);
  }, 30_000);

  it("fails closed when context changes at the canonical projection boundary", async () => {
    const fixture = await createFinalObservationFixture("run_context_boundary_change");
    roots.push(fixture.workspace);
    const bound = boundProjectionFields(fixture.input);
    const path = join(fixture.input.runRoot, "run-norm-context", "context.json");
    const projection = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId: fixture.input.runId,
      durableStateRestored: false,
      ...bound,
      expectedNormContext: fixture.input.expectedNormContext,
      onContextBoundary: async () => {
        const stored = JSON.parse(await readFile(path, "utf8"));
        stored.manifestHash = "b".repeat(64);
        await writeFile(path, `${JSON.stringify(stored)}\n`);
      }
    } as Parameters<typeof buildDurableProcessProjection>[0] & {
      expectedNormContext: typeof fixture.input.expectedNormContext;
      onContextBoundary: () => Promise<void>;
    });

    expect(projection).toMatchObject({
      status: "failed",
      reason: "repair_control_snapshot_changed"
    });
  }, 30_000);

  it("fails closed when context changes after its canonical load", async () => {
    const fixture = await createFinalObservationFixture("run_context_after_load_change");
    roots.push(fixture.workspace);
    const bound = boundProjectionFields(fixture.input);
    const path = join(fixture.input.runRoot, "run-norm-context", "context.json");
    const projection = await buildDurableProcessProjection({
      runRoot: fixture.input.runRoot,
      runId: fixture.input.runId,
      durableStateRestored: false,
      ...bound,
      expectedNormContext: fixture.input.expectedNormContext,
      onStoreLoadBoundary: async (boundary) => {
        if (boundary !== "after_norm_context") return;
        await changedFile(path);
      }
    });

    expect(projection).toMatchObject({
      status: "failed",
      reason: "repair_control_snapshot_changed"
    });
  }, 30_000);

  async function addTaskDelivery(runRoot: string, runId: string): Promise<void> {
    const task = await initializeStoredTaskRecord({
      runRoot,
      manifest: {
        version: "0.5",
        taskId: runId,
        mode: "software-dev",
        goal: "Exercise durable task delivery binding.",
        workspace: ".",
        allowsMutation: true,
        verification: { required: true, commands: [["npm", "test"]] },
        constraints: { allowedPaths: ["src/**"], forbiddenPaths: [] }
      },
      manifestHash: "a".repeat(64),
      createdAt: "2026-07-17T00:00:00.000Z"
    });
    if (task.status !== "ok") throw new Error(task.message);
    const projection = buildTaskProjection(task.packet);
    if (projection.status !== "ok") throw new Error(projection.message);
    const attempt = await beginDeliveryAttempt({
      runRoot,
      runId,
      sessionId: "session_task_snapshot",
      childProcessId: process.pid,
      packetType: "task",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_task_snapshot",
      attemptedAt: "2026-07-17T00:00:01.000Z"
    });
    if (attempt.status !== "ok") throw new Error(attempt.message);
    const completed = await completeDeliveryAttempt({
      runRoot,
      attempt: attempt.attempt,
      status: "sent",
      completedAt: "2026-07-17T00:00:02.000Z"
    });
    if (completed.status !== "ok") throw new Error(completed.message);
  }

  async function changedFile(path: string): Promise<void> {
    const original = await readFile(path, "utf8");
    await writeFile(path, `${original} `, "utf8");
  }

  for (const boundary of ["after_checkpoints", "after_gate", "after_repairs"] as const) {
    it(`fails closed when ${boundary} storage changes after its loader returns`, async () => {
      const fixture = await createCompletionCandidateFixture(`run_timing_${boundary}`);
      roots.push(fixture.workspace);
      const area = boundary === "after_checkpoints"
        ? "checkpoints"
        : boundary === "after_gate"
          ? "gate"
          : "repair";
      const file = (await readdir(join(fixture.runRoot, area))).find(
        (name) => name.endsWith(".json") && !name.endsWith(".meta.json")
      );
      if (file === undefined) throw new Error(`${area} fixture is missing`);
      const bound = await createBoundRunFixture(fixture);
      counters.fingerprintObservations = 0;
      counters.fingerprintEvents = [];

      const projection = await buildDurableProcessProjection({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        durableStateRestored: false,
        ...bound,
        onStoreLoadBoundary: async (current: StoreLoadBoundary) => {
          if (current !== boundary) return;
          counters.fingerprintEvents.push(current);
          await changedFile(join(fixture.runRoot, area, file));
        }
      } as Parameters<typeof buildDurableProcessProjection>[0] & {
        onStoreLoadBoundary: (current: StoreLoadBoundary) => Promise<void>;
      });

      expect(projection).toMatchObject({
        status: "failed",
        reason: "repair_control_snapshot_changed"
      });
      expect(counters.fingerprintObservations).toBe(2);
      expect(counters.fingerprintEvents[0]).toBe("fingerprint_1");
      expect(counters.fingerprintEvents).toContain(boundary);
      expect(counters.fingerprintEvents.at(-1)).toBe("fingerprint_2");
    }, 45_000);
  }

  it("fails closed when a completion pair changes after its loader returns", async () => {
    const fixture = await createCompletionCandidateFixture("run_timing_after_completion");
    roots.push(fixture.workspace);
    const stored = await storeCompletionClaim({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      sessionId: "session_timing",
      claim: claim(fixture.runId),
      sourceFileHash: "b".repeat(64)
    });
    if (stored.status !== "stored") throw new Error(stored.message);
    const directory = join(fixture.runRoot, "completion-claim");
    const claimFile = (await readdir(directory)).find(
      (name) => name.endsWith(".json") && !name.endsWith(".meta.json")
    );
    if (claimFile === undefined) throw new Error("completion claim fixture is missing");
    const bound = await createBoundRunFixture(fixture);
    counters.fingerprintObservations = 0;
    counters.fingerprintEvents = [];

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false,
      ...bound,
      onStoreLoadBoundary: async (current: StoreLoadBoundary) => {
        if (current !== "after_completion") return;
        counters.fingerprintEvents.push(current);
        await changedFile(join(directory, claimFile));
      }
    } as Parameters<typeof buildDurableProcessProjection>[0] & {
      onStoreLoadBoundary: (current: StoreLoadBoundary) => Promise<void>;
    });

    expect(projection).toMatchObject({
      status: "failed",
      reason: "repair_control_snapshot_changed"
    });
    expect(counters.fingerprintObservations).toBe(2);
    expect(counters.fingerprintEvents[0]).toBe("fingerprint_1");
    expect(counters.fingerprintEvents).toContain("after_completion");
    expect(counters.fingerprintEvents.at(-1)).toBe("fingerprint_2");
  }, 45_000);

  for (const taskFile of ["packet", "meta"] as const) {
    it(`fails closed when task delivery binding ${taskFile} changes after its loader returns`, async () => {
      const fixture = await createCompletionCandidateFixture(`run_task_${taskFile}_snapshot`);
      roots.push(fixture.workspace);
      const bound = await createBoundRunFixture(fixture);
      await addTaskDelivery(fixture.runRoot, fixture.runId);
      const paths = taskRecordPaths(fixture.runRoot);
      const path = taskFile === "packet" ? paths.packetPath : paths.metaPath;
      counters.fingerprintObservations = 0;
      counters.fingerprintEvents = [];

      const projection = await buildDurableProcessProjection({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        durableStateRestored: false,
        ...bound,
        onStoreLoadBoundary: async (current: StoreLoadBoundary) => {
          if (current !== "after_delivery") return;
          counters.fingerprintEvents.push(current);
          await changedFile(path);
        }
      } as Parameters<typeof buildDurableProcessProjection>[0] & {
        onStoreLoadBoundary: (current: StoreLoadBoundary) => Promise<void>;
      });

      expect(projection).toMatchObject({
        status: "failed",
        reason: "repair_control_snapshot_changed"
      });
      expect(counters.fingerprintObservations).toBe(2);
      expect(counters.fingerprintEvents[0]).toBe("fingerprint_1");
      expect(counters.fingerprintEvents).toContain("after_delivery");
      expect(counters.fingerprintEvents.at(-1)).toBe("fingerprint_2");
    }, 45_000);
  }

  for (const change of ["content_restored", "file_restored", "member_removed"] as const) {
    it(`fails closed for deterministic ${change} ABA change`, async () => {
      const fixture = await createCompletionCandidateFixture(`run_${change}_snapshot`);
      roots.push(fixture.workspace);
      const directory = join(fixture.runRoot, "gate");
      const file = (await readdir(directory)).find(
        (name) => name.endsWith(".json") && !name.endsWith(".meta.json")
      );
      if (file === undefined) throw new Error("trusted Gate fixture is missing");
      const path = join(directory, file);
      const original = await readFile(path);
      const bound = await createBoundRunFixture(fixture);

      const projection = await buildDurableProcessProjection({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        durableStateRestored: false,
        ...bound,
        onSnapshotBoundary: async () => {
          if (change === "content_restored") {
            await writeFile(path, Buffer.concat([original, Buffer.from(" ")]));
            await writeFile(path, original);
            await utimes(path, new Date(1_700_000_000_000), new Date(1_700_000_000_000));
          } else if (change === "file_restored") {
            const saved = `${path}.saved`;
            await rename(path, saved);
            await writeFile(path, original);
            await unlink(path);
            await rename(saved, path);
          } else {
            const transient = join(directory, "transient.json");
            await writeFile(transient, "{}\n");
            await unlink(transient);
            await utimes(directory, new Date(1_700_000_000_000), new Date(1_700_000_000_000));
          }
        }
      });

      expect(projection).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
    }, 45_000);
  }

  it("fails closed when repair control changes after canonical records are loaded", async () => {
    const fixture = await createCompletionCandidateFixture("run_changed_durable_snapshot");
    roots.push(fixture.workspace);
    const [loopId] = await readdir(`${fixture.runRoot}/repair-control`);
    const bound = await createBoundRunFixture(fixture);
    counters.repairControlObservations = 0;

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false,
      ...bound,
      onSnapshotBoundary: async () => {
        await unlink(`${fixture.runRoot}/repair-control/${loopId}/head.json`);
      }
    } as Parameters<typeof buildDurableProcessProjection>[0] & {
      onSnapshotBoundary: () => Promise<void>;
    });

    expect(projection).toMatchObject({
      status: "failed",
      reason: "repair_control_snapshot_changed"
    });
    expect(counters.repairControlObservations).toBe(1);
  }, 30_000);

  it("fails closed when a trusted Gate changes after canonical records are loaded", async () => {
    const fixture = await createCompletionCandidateFixture("run_changed_gate_snapshot");
    roots.push(fixture.workspace);
    const gateFile = (await readdir(`${fixture.runRoot}/gate`)).find(
      (name) => name.endsWith(".json") && !name.endsWith(".meta.json")
    );
    if (gateFile === undefined) throw new Error("trusted Gate fixture is missing");
    const bound = await createBoundRunFixture(fixture);
    counters.repairControlObservations = 0;

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false,
      ...bound,
      onSnapshotBoundary: async () => {
        await unlink(`${fixture.runRoot}/gate/${gateFile}`);
      }
    });

    expect(projection).toMatchObject({
      status: "failed",
      reason: "repair_control_snapshot_changed"
    });
    expect(counters.repairControlObservations).toBe(1);
  }, 30_000);

  for (const change of ["added", "deleted"] as const) {
    it(`fails closed when a checkpoint is ${change} after canonical records are loaded`, async () => {
      const fixture = await createCompletionCandidateFixture(`run_checkpoint_${change}_snapshot`);
      roots.push(fixture.workspace);
      const directory = join(fixture.runRoot, "checkpoints");
      const [checkpointFile] = await readdir(directory);
      if (checkpointFile === undefined) throw new Error("checkpoint fixture is missing");
      const bound = await createBoundRunFixture(fixture);

      const projection = await buildDurableProcessProjection({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        durableStateRestored: false,
        ...bound,
        onSnapshotBoundary: async () => {
          if (change === "added") {
            await copyFile(join(directory, checkpointFile), join(directory, "checkpoint_added.json"));
          } else {
            await unlink(join(directory, checkpointFile));
          }
        }
      });

      expect(projection).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
    }, 30_000);
  }

  it("fails closed when the latest trusted Gate is replaced after canonical records are loaded", async () => {
    const fixture = await createCompletionCandidateFixture("run_replaced_gate_snapshot");
    roots.push(fixture.workspace);
    const gateFile = (await readdir(join(fixture.runRoot, "gate"))).find(
      (name) => name.endsWith(".json") && !name.endsWith(".meta.json")
    );
    if (gateFile === undefined) throw new Error("trusted Gate fixture is missing");
    const path = join(fixture.runRoot, "gate", gateFile);
    const original = await readFile(path, "utf8");
    const bound = await createBoundRunFixture(fixture);

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false,
      ...bound,
      onSnapshotBoundary: async () => {
        await writeFile(path, `${original} `, "utf8");
      }
    });

    expect(projection).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
  }, 30_000);

  function claim(runId: string): CompletionClaim {
    return {
      type: "normproof.completion_claim",
      version: AGENT_PROTOCOL_VERSION,
      runId,
      claimId: "claim_snapshot",
      summary: "work completed",
      isProof: false,
      proofEvidence: false
    };
  }

  for (const change of ["added", "deleted", "replaced", "partial"] as const) {
    it(`fails closed when a completion claim pair is ${change} after canonical records are loaded`, async () => {
      const fixture = await createCompletionCandidateFixture(`run_completion_${change}_snapshot`);
      roots.push(fixture.workspace);
      const stored = await storeCompletionClaim({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        sessionId: "session_snapshot",
        claim: claim(fixture.runId),
        sourceFileHash: "a".repeat(64)
      });
      if (stored.status !== "stored") throw new Error(stored.message);
      const directory = join(fixture.runRoot, "completion-claim");
      const entries = await readdir(directory);
      const claimFile = entries.find((name) => name.endsWith(".json") && !name.endsWith(".meta.json"));
      const metaFile = entries.find((name) => name.endsWith(".meta.json"));
      if (claimFile === undefined || metaFile === undefined) throw new Error("completion claim fixture is missing");
      const bound = await createBoundRunFixture(fixture);

      const projection = await buildDurableProcessProjection({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        durableStateRestored: false,
        ...bound,
        onSnapshotBoundary: async () => {
          if (change === "added") {
            await copyFile(join(directory, claimFile), join(directory, "completion_claim_added.json"));
            await copyFile(join(directory, metaFile), join(directory, "completion_claim_added.meta.json"));
          } else if (change === "deleted") {
            await unlink(join(directory, claimFile));
            await unlink(join(directory, metaFile));
          } else if (change === "replaced") {
            const original = await readFile(join(directory, claimFile), "utf8");
            await writeFile(join(directory, claimFile), `${original} `, "utf8");
          } else {
            await unlink(join(directory, metaFile));
          }
        }
      });

      expect(projection).toMatchObject({ status: "failed", reason: "repair_control_snapshot_changed" });
    }, 45_000);
  }

  it("keeps confirmation file observation bounded for a wider completion directory", async () => {
    const fixture = await createCompletionCandidateFixture("run_bounded_snapshot_confirmation");
    roots.push(fixture.workspace);
    const directory = join(fixture.runRoot, "completion-claim");
    await mkdir(directory, { recursive: true });
    await Promise.all(Array.from({ length: 260 }, async (_, index) => {
      const id = `unbound_${String(index).padStart(3, "0")}`;
      await writeFile(join(directory, `${id}.json`), "{}\n");
      await writeFile(join(directory, `${id}.meta.json`), "{}\n");
    }));
    const bound = await createBoundRunFixture(fixture);
    let boundaryCalls = 0;
    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false,
      ...bound,
      onSnapshotBoundary: () => { boundaryCalls += 1; }
    });
    expect(projection).toMatchObject({
      status: "failed",
      reason: "repair_control_snapshot_changed",
      message: "canonical durable file observation changed or exceeded its bound"
    });
    expect(boundaryCalls).toBe(0);
  }, 30_000);

  it("keeps confirmation directory observation bounded", async () => {
    const fixture = await createCompletionCandidateFixture("run_bounded_snapshot_directories");
    roots.push(fixture.workspace);
    const nested = Array.from({ length: 17 }, (_, index) => `nested_${index}`).join("/");
    await mkdir(join(fixture.runRoot, "completion-claim", nested), { recursive: true });
    const bound = await createBoundRunFixture(fixture);
    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false,
      ...bound
    });
    expect(projection).toMatchObject({
      status: "failed",
      reason: "repair_control_snapshot_changed",
      message: "canonical durable file observation changed or exceeded its bound"
    });
  }, 30_000);
});
