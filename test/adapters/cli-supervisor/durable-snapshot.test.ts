import { afterEach, describe, expect, it, vi } from "vitest";

const counters = vi.hoisted(() => ({
  repairControlObservations: 0,
  completionLoads: 0,
  fingerprintObservations: 0,
  fingerprintEvents: [] as string[]
}));

vi.mock("../../../src/runtime/repair-control/index.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../src/runtime/repair-control/index.js")>();
  return {
    ...original,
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
      return original.loadCompletionClaimRecordFiles(...args);
    }
  };
});

vi.mock("../../../src/runtime/repair-control/observation.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../src/runtime/repair-control/observation.js")>();
  return {
    ...original,
    observeRepairControlLoop: async (...args: Parameters<typeof original.observeRepairControlLoop>) => {
      counters.repairControlObservations += 1;
      return original.observeRepairControlLoop(...args);
    }
  };
});

import { copyFile, mkdir, readFile, readdir, rm, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { buildDurableProcessProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";
import { AGENT_PROTOCOL_VERSION, type CompletionClaim } from "../../../src/contracts/v2/agent-protocol/index.js";
import { storeCompletionClaim } from "../../../src/runtime/agent-completion/index.js";
import { createCompletionCandidateFixture } from "../../runtime/agent-completion/fixture.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("canonical durable snapshot", () => {
  it("restores repair control once and scans completion records once per projection", async () => {
    const fixture = await createCompletionCandidateFixture("run_single_durable_snapshot");
    roots.push(fixture.workspace);
    counters.repairControlObservations = 0;
    counters.completionLoads = 0;
    counters.fingerprintObservations = 0;
    counters.fingerprintEvents = [];

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false
    });

    expect(projection.status).toBe("ok");
    expect(counters.repairControlObservations).toBe(1);
    expect(counters.completionLoads).toBe(1);
    expect(counters.fingerprintObservations).toBe(2);
    expect(counters.fingerprintEvents).toEqual(["fingerprint_1", "fingerprint_2"]);
  }, 30_000);

  type StoreLoadBoundary =
    | "after_checkpoints"
    | "after_gate"
    | "after_repairs"
    | "after_completion";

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
      counters.fingerprintObservations = 0;
      counters.fingerprintEvents = [];

      const projection = await buildDurableProcessProjection({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        durableStateRestored: false,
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
    counters.fingerprintObservations = 0;
    counters.fingerprintEvents = [];

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false,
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
    expect(counters.fingerprintEvents).toEqual([
      "fingerprint_1",
      "after_completion",
      "fingerprint_2"
    ]);
  }, 45_000);

  it("fails closed when repair control changes after canonical records are loaded", async () => {
    const fixture = await createCompletionCandidateFixture("run_changed_durable_snapshot");
    roots.push(fixture.workspace);
    const [loopId] = await readdir(`${fixture.runRoot}/repair-control`);
    counters.repairControlObservations = 0;

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false,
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
    counters.repairControlObservations = 0;

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false,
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

      const projection = await buildDurableProcessProjection({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        durableStateRestored: false,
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

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false,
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

      const projection = await buildDurableProcessProjection({
        runRoot: fixture.runRoot,
        runId: fixture.runId,
        durableStateRestored: false,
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
    let boundaryCalls = 0;
    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false,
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
    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false
    });
    expect(projection).toMatchObject({
      status: "failed",
      reason: "repair_control_snapshot_changed",
      message: "canonical durable file observation changed or exceeded its bound"
    });
  }, 30_000);
});
