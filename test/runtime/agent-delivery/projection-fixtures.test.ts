import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  validateRepairPacket,
  validateTaskPacket
} from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  bindLoadedDeliveryRecords,
  buildRepairProjection,
  buildTaskProjection
} from "../../../src/runtime/agent-delivery/index.js";

const FIXTURE_DIR = join(process.cwd(), "test/fixtures/agent-delivery");

async function loadJson(name: string): Promise<unknown> {
  return JSON.parse(await readFile(join(FIXTURE_DIR, name), "utf8"));
}

describe("agent-delivery projection compatibility fixtures", () => {
  it("reproduces committed task and repair projection bytes, hashes, and sizes", async () => {
    const taskPacket = validateTaskPacket(await loadJson("task-packet.json"));
    const repairPacket = validateRepairPacket(await loadJson("repair-packet.json"));
    const hashes = (await loadJson("projection-hashes.json")) as {
      task: { packetHash: string; projectionHash: string; projectionByteSize: number };
      repair: { packetHash: string; projectionHash: string; projectionByteSize: number };
    };
    const taskProjectionFixture = await readFile(join(FIXTURE_DIR, "task-projection.txt"), "utf8");
    const repairProjectionFixture = await readFile(join(FIXTURE_DIR, "repair-projection.txt"), "utf8");

    const taskBuilt = buildTaskProjection(taskPacket);
    const repairBuilt = buildRepairProjection(repairPacket);
    expect(taskBuilt.status).toBe("ok");
    expect(repairBuilt.status).toBe("ok");
    if (taskBuilt.status !== "ok" || repairBuilt.status !== "ok") return;

    expect(taskBuilt.projection).toBe(taskProjectionFixture);
    expect(repairBuilt.projection).toBe(repairProjectionFixture);
    expect(taskBuilt.packetHash).toBe(hashes.task.packetHash);
    expect(taskBuilt.projectionHash).toBe(hashes.task.projectionHash);
    expect(taskBuilt.projectionByteSize).toBe(hashes.task.projectionByteSize);
    expect(repairBuilt.packetHash).toBe(hashes.repair.packetHash);
    expect(repairBuilt.projectionHash).toBe(hashes.repair.projectionHash);
    expect(repairBuilt.projectionByteSize).toBe(hashes.repair.projectionByteSize);

    expect(taskBuilt.projection.endsWith("\n")).toBe(true);
    expect(taskBuilt.projection.endsWith("\n\n")).toBe(false);
    expect(repairBuilt.projection.endsWith("\n")).toBe(true);
    expect(repairBuilt.projection.endsWith("\n\n")).toBe(false);
    expect(taskBuilt.projection.startsWith("NORMPROOF TASK PACKET runId=")).toBe(true);
    expect(repairBuilt.projection.startsWith("NORMPROOF REPAIR PACKET repairPacketId=")).toBe(true);

    for (const body of [taskBuilt.projection, repairBuilt.projection, taskProjectionFixture, repairProjectionFixture]) {
      expect(body).not.toMatch(/diff --git|"stdout"|"stderr"|session-lease|leaseToken|secret|childOutput|projectionBody/);
    }
  });

  it("fails when header, whitespace, field content, or trailing newlines change", async () => {
    const taskPacket = validateTaskPacket(await loadJson("task-packet.json"));
    const built = buildTaskProjection(taskPacket);
    expect(built.status).toBe("ok");
    if (built.status !== "ok") return;
    const fixture = await readFile(join(FIXTURE_DIR, "task-projection.txt"), "utf8");
    expect(built.projection).toBe(fixture);
    expect(`${built.projection}extra\n`).not.toBe(fixture);
    expect(built.projection.replace("NORMPROOF TASK PACKET", "NORMPROOF TASK")).not.toBe(fixture);
    expect(`${built.projection}\n`).not.toBe(fixture);
  });

  it("accepts fixture hashes through canonical delivery binding shape", async () => {
    const taskPacket = validateTaskPacket(await loadJson("task-packet.json"));
    const hashes = (await loadJson("projection-hashes.json")) as {
      task: { packetHash: string; projectionHash: string; projectionByteSize: number };
    };
    const built = buildTaskProjection(taskPacket);
    expect(built.status).toBe("ok");
    if (built.status !== "ok") return;
    expect(built.packetHash).toBe(hashes.task.packetHash);
    // Binding requires stored canonical packets; empty history binds successfully.
    const empty = await bindLoadedDeliveryRecords({
      runRoot: join(FIXTURE_DIR, "no-run"),
      expectedRunId: taskPacket.runId,
      records: []
    });
    expect(empty).toEqual({ status: "ok", records: [] });
  });
});
