import { rm } from "node:fs/promises";
import { afterEach, describe, expect, it } from "vitest";
import { createRepairControlLoopDefinition, storeRepairControlLoopDefinition, type RepairControlPolicy } from "../../../src/runtime/repair-control/index.js";
import { serializedRecordByteSize } from "../../../src/runtime/repair-control/measurements.js";
import { createRepairControlFixture } from "./fixture.js";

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
});
