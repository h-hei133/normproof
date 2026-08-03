import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  MAX_HANDOFF_RECORD_BYTE_LIMIT,
  observeHandoffPacket
} from "../../../src/runtime/operator-handoff/index.js";
import {
  validateRepairPacket,
  validateTaskPacket
} from "../../../src/contracts/v2/agent-protocol/index.js";
import { hashRepairPacket } from "../../../src/runtime/agent-repair/repair-packet-builder.js";
import { hashTaskPacket } from "../../../src/runtime/agent-task/index.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function newRunRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "normproof-handoff-observation-"));
  roots.push(root);
  const runRoot = join(root, ".normproof", "runs", "run_observation");
  await mkdir(runRoot, { recursive: true });
  return runRoot;
}

function taskPacket() {
  return validateTaskPacket({
    type: "normproof.task_packet",
    version: "2.1",
    runId: "run_observation",
    task: {
      goal: "Observe a canonical task packet.",
      domain: "software-dev",
      allowedMutationPaths: ["src/**"],
      forbiddenMutationPaths: ["package.json"]
    },
    requiredEvidenceIds: [],
    allowedVerificationCommands: [],
    completionRule: "Do not claim completion until proof passes."
  });
}

function repairPacket() {
  return validateRepairPacket({
    type: "normproof.repair_packet",
    version: "2.1",
    runId: "run_observation",
    repairPacketId: "repair_observation",
    targetCheckpointId: "checkpoint_observation",
    targetWorkspaceRevision: {
      headSha: "abcdef1",
      dirtyDiffHash: "1234567890abcdef"
    },
    status: "ready",
    instructions: [{ kind: "run_verification_command", target: "typecheck" }],
    requiredEvidenceIds: ["typecheck"],
    constraints: ["explicit_delivery_only"],
    completionRule: "Do not claim completion until proof passes."
  });
}

async function writePacket(runRoot: string, packetPath: string, packet: unknown): Promise<string> {
  const absolutePath = join(runRoot, packetPath);
  await mkdir(join(absolutePath, ".."), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(packet)}\n`, "utf8");
  return absolutePath;
}

describe("operator handoff packet observation", () => {
  it("returns bounded validated task and repair packets with exact byte hashes", async () => {
    const runRoot = await newRunRoot();
    const task = taskPacket();
    const repair = repairPacket();

    const taskResult = await observeHandoffPacket({
      runRoot,
      packetPath: "task/task-packet.json",
      handoffKind: "task",
      packetId: task.runId,
      packetHash: hashTaskPacket(task)
    });
    const repairResult = await observeHandoffPacket({
      runRoot,
      packetPath: "repair/repair_observation.json",
      handoffKind: "repair",
      packetId: repair.repairPacketId,
      packetHash: hashRepairPacket(repair)
    });

    expect(taskResult.status).toBe("missing");
    expect(repairResult.status).toBe("missing");

    await writePacket(runRoot, "task/task-packet.json", task);
    await writePacket(runRoot, "repair/repair_observation.json", repair);
    const beforeObservationEntries = await readdir(runRoot);

    const observedTask = await observeHandoffPacket({
      runRoot,
      packetPath: "task/task-packet.json",
      handoffKind: "task",
      packetId: task.runId,
      packetHash: hashTaskPacket(task)
    });
    const observedRepair = await observeHandoffPacket({
      runRoot,
      packetPath: "repair/repair_observation.json",
      handoffKind: "repair",
      packetId: repair.repairPacketId,
      packetHash: hashRepairPacket(repair)
    });

    expect(observedTask).toMatchObject({
      status: "ok",
      packet: task,
      packetBytesHash: expect.stringMatching(/^[a-f0-9]{64}$/u)
    });
    expect(observedRepair).toMatchObject({
      status: "ok",
      packet: repair,
      packetBytesHash: expect.stringMatching(/^[a-f0-9]{64}$/u)
    });
    expect(await readdir(runRoot)).toEqual(beforeObservationEntries);
  });

  it("rejects unsafe, oversized, malformed, wrong-contract, and mismatched packets", async () => {
    const runRoot = await newRunRoot();
    const task = taskPacket();
    const packetPath = await writePacket(runRoot, "task/task-packet.json", task);
    const outside = join(runRoot, "..", "outside-packet.json");
    await writeFile(outside, "outside\n", "utf8");
    roots.push(join(runRoot, "..", ".."));

    await expect(observeHandoffPacket({
      runRoot,
      packetPath: "../outside-packet.json",
      handoffKind: "task",
      packetId: task.runId,
      packetHash: hashTaskPacket(task)
    })).resolves.toMatchObject({ status: "unsafe" });

    await symlink(outside, join(runRoot, "task", "packet-link.json"));
    await expect(observeHandoffPacket({
      runRoot,
      packetPath: "task/packet-link.json",
      handoffKind: "task",
      packetId: task.runId,
      packetHash: hashTaskPacket(task)
    })).resolves.toMatchObject({ status: "unsafe" });

    await writeFile(packetPath, "x".repeat(MAX_HANDOFF_RECORD_BYTE_LIMIT + 1), "utf8");
    await expect(observeHandoffPacket({
      runRoot,
      packetPath: "task/task-packet.json",
      handoffKind: "task",
      packetId: task.runId,
      packetHash: hashTaskPacket(task)
    })).resolves.toMatchObject({ status: "invalid" });

    await writeFile(packetPath, Buffer.from([0xc3, 0x28]));
    await expect(observeHandoffPacket({
      runRoot,
      packetPath: "task/task-packet.json",
      handoffKind: "task",
      packetId: task.runId,
      packetHash: hashTaskPacket(task)
    })).resolves.toMatchObject({ status: "invalid" });

    await writeFile(packetPath, "not-json\n", "utf8");
    await expect(observeHandoffPacket({
      runRoot,
      packetPath: "task/task-packet.json",
      handoffKind: "task",
      packetId: task.runId,
      packetHash: hashTaskPacket(task)
    })).resolves.toMatchObject({ status: "invalid" });

    await writePacket(runRoot, "task/task-packet.json", { ...task, type: "normproof.repair_packet" });
    await expect(observeHandoffPacket({
      runRoot,
      packetPath: "task/task-packet.json",
      handoffKind: "task",
      packetId: task.runId,
      packetHash: hashTaskPacket(task)
    })).resolves.toMatchObject({ status: "invalid" });

    await writePacket(runRoot, "task/task-packet.json", task);
    await expect(observeHandoffPacket({
      runRoot,
      packetPath: "task/task-packet.json",
      handoffKind: "task",
      packetId: "run_other",
      packetHash: hashTaskPacket(task)
    })).resolves.toMatchObject({ status: "invalid" });
    await expect(observeHandoffPacket({
      runRoot,
      packetPath: "task/task-packet.json",
      handoffKind: "task",
      packetId: task.runId,
      packetHash: "d".repeat(64)
    })).resolves.toMatchObject({ status: "invalid" });
  });
});
