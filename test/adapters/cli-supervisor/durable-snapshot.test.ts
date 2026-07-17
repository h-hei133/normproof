import { afterEach, describe, expect, it, vi } from "vitest";

const counters = vi.hoisted(() => ({ repairControlObservations: 0, completionScans: 0 }));

vi.mock("node:fs/promises", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...original,
    readdir: async (...args: Parameters<typeof original.readdir>) => {
      if (String(args[0]).replaceAll("\\", "/").endsWith("/completion-claim")) {
        counters.completionScans += 1;
      }
      return Reflect.apply(original.readdir, original, args);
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

import { readdir, rm, unlink } from "node:fs/promises";
import { buildDurableProcessProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";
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
    counters.completionScans = 0;

    const projection = await buildDurableProcessProjection({
      runRoot: fixture.runRoot,
      runId: fixture.runId,
      durableStateRestored: false
    });

    expect(projection.status).toBe("ok");
    expect(counters.repairControlObservations).toBe(1);
    expect(counters.completionScans).toBe(1);
  }, 30_000);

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
});
