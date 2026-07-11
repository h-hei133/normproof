import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import {
  validateRepairPacket,
  validateTaskPacket
} from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  beginDeliveryAttempt,
  bindLoadedDeliveryRecords,
  buildRepairProjection,
  buildTaskProjection,
  completeDeliveryAttempt,
  loadBoundDeliveryRecords,
  loadDeliveryRecords
} from "../../../src/runtime/agent-delivery/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import {
  deriveVerificationCommandMappings,
  hashTaskPacket
} from "../../../src/runtime/agent-task/task-packet-builder.js";
import { buildAndStoreGateResult } from "../../../src/runtime/agent-gate/index.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/index.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/index.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];
const manifestHash = "c".repeat(64);
const FIXTURE_DIR = join(process.cwd(), "test", "fixtures", "agent-delivery");

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function createGitWorkspace(): Promise<string> {
  const workspace = await mkdtemp(join(tmpdir(), "np-delivery-bind-"));
  roots.push(workspace);
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "a.ts"), "export {}\n", "utf8");
  await execFileAsync("git", ["add", "a.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  return workspace;
}

async function setupTask() {
  const workspaceRoot = await createGitWorkspace();
  const runRoot = join(workspaceRoot, ".normproof", "runs", "run_bind");
  await mkdir(runRoot, { recursive: true });
  const manifest: TaskManifest = {
    version: "0.5",
    taskId: "run_bind",
    mode: "software-dev",
    goal: "Bind delivery history.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: true, commands: [["node", "-e", "process.exit(0)"]] },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: ["src/contracts/**"] }
  };
  const stored = await initializeStoredTaskRecord({ runRoot, manifest, manifestHash });
  expect(stored.status).toBe("ok");
  if (stored.status !== "ok") throw new Error("task setup failed");
  const projection = buildTaskProjection(stored.packet);
  expect(projection.status).toBe("ok");
  if (projection.status !== "ok") throw new Error("projection failed");
  return { workspaceRoot, runRoot, packet: stored.packet, projection };
}

async function loadFixture(name: string): Promise<unknown> {
  return JSON.parse(await readFile(join(FIXTURE_DIR, name), "utf8"));
}

async function setupFixtureCanonicalTask() {
  const root = await mkdtemp(join(tmpdir(), "np-delivery-fixture-bind-"));
  roots.push(root);
  const runRoot = join(root, "run");
  const task = validateTaskPacket(await loadFixture("task-packet.json"));
  const commandMappings = deriveVerificationCommandMappings([["npm", "run", "typecheck"]]);
  await mkdir(join(runRoot, "task"), { recursive: true });
  await writeFile(join(runRoot, "task", "task-packet.json"), `${JSON.stringify(task, null, 2)}\n`);
  await writeFile(join(runRoot, "task", "meta.json"), `${JSON.stringify({
    runId: task.runId,
    manifestHash,
    taskPacketHash: hashTaskPacket(task),
    commandMappings,
    createdAt: "2026-07-11T00:00:00.000Z",
    proofEvidence: false,
    proofTruth: false
  }, null, 2)}\n`);
  return { runRoot, task };
}

describe("canonical delivery history binding", () => {
  it("binds committed task and repair fixtures through stored canonical records", async () => {
    const { runRoot, task } = await setupFixtureCanonicalTask();
    const hashes = (await loadFixture("projection-hashes.json")) as {
      task: { packetHash: string; projectionHash: string; projectionByteSize: number };
      repair: { packetHash: string; projectionHash: string; projectionByteSize: number };
    };
    const taskAttempt = await beginDeliveryAttempt({
      runRoot,
      runId: task.runId,
      sessionId: "session_fixture",
      childProcessId: 12345,
      packetType: "task",
      packetId: task.runId,
      ...hashes.task,
      deliveryId: "delivery_fixture_task"
    });
    expect(taskAttempt.status).toBe("ok");
    if (taskAttempt.status !== "ok") return;
    expect(await loadBoundDeliveryRecords(runRoot, task.runId)).toMatchObject({
      status: "ok",
      records: [{ outcome: "unknown", attempt: { packetType: "task" } }]
    });

    const repair = validateRepairPacket(await loadFixture("repair-packet.json"));
    await mkdir(join(runRoot, "repair"), { recursive: true });
    await writeFile(join(runRoot, "repair", `${repair.repairPacketId}.json`), `${JSON.stringify(repair, null, 2)}\n`);
    await writeFile(join(runRoot, "repair", `${repair.repairPacketId}.meta.json`), `${JSON.stringify({
      repairPacketId: repair.repairPacketId,
      resultPath: `repair/${repair.repairPacketId}.json`,
      runId: repair.runId,
      gateCheckpointId: repair.targetCheckpointId,
      openObligationIds: [],
      missingEvidenceIds: [],
      failedEvidenceIds: [],
      createdAt: "2026-07-11T00:00:00.000Z",
      proofEvidence: false,
      proofTruth: false
    }, null, 2)}\n`);
    const repairAttempt = await beginDeliveryAttempt({
      runRoot,
      runId: repair.runId,
      sessionId: "session_fixture",
      childProcessId: 12345,
      packetType: "repair",
      packetId: repair.repairPacketId,
      ...hashes.repair,
      deliveryId: "delivery_fixture_repair"
    });
    expect(repairAttempt.status).toBe("ok");
    if (repairAttempt.status !== "ok") return;
    await completeDeliveryAttempt({ runRoot, attempt: repairAttempt.attempt, status: "sent" });
    expect(await loadBoundDeliveryRecords(runRoot, task.runId)).toMatchObject({
      status: "ok",
      records: [
        { outcome: "unknown", attempt: { packetType: "task" } },
        { outcome: "sent", attempt: { packetType: "repair" } }
      ]
    });

    const taskAttemptJson = JSON.parse(await readFile(taskAttempt.attemptPath, "utf8")) as Record<string, unknown>;
    await writeFile(taskAttempt.attemptPath, `${JSON.stringify({
      ...taskAttemptJson,
      projectionHash: "a".repeat(64)
    }, null, 2)}\n`);
    expect(await loadBoundDeliveryRecords(runRoot, task.runId)).toMatchObject({
      status: "failed",
      reason: "delivery_projection_hash_mismatch"
    });
    await writeFile(taskAttempt.attemptPath, `${JSON.stringify({
      ...taskAttemptJson,
      projectionByteSize: hashes.task.projectionByteSize + 1
    }, null, 2)}\n`);
    expect(await loadBoundDeliveryRecords(runRoot, task.runId)).toMatchObject({
      status: "failed",
      reason: "delivery_projection_size_mismatch"
    });
  });

  it("binds valid task delivery history and keeps attempt-only as unknown", async () => {
    const { runRoot, projection } = await setupTask();
    const begun = await beginDeliveryAttempt({
      runRoot,
      runId: "run_bind",
      sessionId: "session_bind",
      childProcessId: 12345,
      packetType: "task",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_task_1"
    });
    expect(begun.status).toBe("ok");
    if (begun.status !== "ok") return;

    const bound = await loadBoundDeliveryRecords(runRoot, "run_bind");
    expect(bound.status).toBe("ok");
    if (bound.status !== "ok") return;
    expect(bound.records).toHaveLength(1);
    expect(bound.records[0]!.outcome).toBe("unknown");
    expect(bound.records[0]!.result).toBeNull();

    const before = await readFile(begun.attemptPath, "utf8");
    const loaded = await loadDeliveryRecords(runRoot, "run_bind");
    expect(loaded.status).toBe("ok");
    if (loaded.status !== "ok") return;
    const rebound = await bindLoadedDeliveryRecords({
      runRoot,
      expectedRunId: "run_bind",
      records: loaded.records
    });
    expect(rebound.status).toBe("ok");
    expect(await readFile(begun.attemptPath, "utf8")).toBe(before);
  });

  it("binds valid repair delivery history", async () => {
    const { workspaceRoot, runRoot } = await setupTask();
    const checkpoint = await createStoredCheckpoint({
      runId: "run_bind",
      workspaceRoot,
      runRoot,
      taskManifestHash: manifestHash,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await buildAndStoreGateResult({
      runId: "run_bind",
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot
    });
    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_bind",
      runRoot,
      workspaceRoot
    });
    expect(repair.status).toBe("ok");
    if (repair.status !== "ok") return;
    const projection = buildRepairProjection(repair.packet);
    expect(projection.status).toBe("ok");
    if (projection.status !== "ok") return;

    const begun = await beginDeliveryAttempt({
      runRoot,
      runId: "run_bind",
      sessionId: "session_bind",
      childProcessId: 12345,
      packetType: "repair",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_repair_1"
    });
    expect(begun.status).toBe("ok");
    if (begun.status !== "ok") return;
    await completeDeliveryAttempt({
      runRoot,
      attempt: begun.attempt,
      status: "sent"
    });

    const bound = await loadBoundDeliveryRecords(runRoot, "run_bind");
    expect(bound.status).toBe("ok");
    if (bound.status !== "ok") return;
    expect(bound.records.at(-1)).toMatchObject({
      outcome: "sent",
      attempt: { packetType: "repair", packetId: repair.packet.repairPacketId }
    });
  });

  it("fails closed for changed packet hash, projection hash, size, and missing canonical packet", async () => {
    const { runRoot, projection } = await setupTask();
    const begun = await beginDeliveryAttempt({
      runRoot,
      runId: "run_bind",
      sessionId: "session_bind",
      childProcessId: 12345,
      packetType: "task",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_task_bad"
    });
    expect(begun.status).toBe("ok");
    if (begun.status !== "ok") return;

    const attempt = JSON.parse(await readFile(begun.attemptPath, "utf8")) as Record<string, unknown>;
    await writeFile(
      begun.attemptPath,
      `${JSON.stringify({ ...attempt, packetHash: "a".repeat(64) }, null, 2)}\n`
    );
    expect(await loadBoundDeliveryRecords(runRoot, "run_bind")).toMatchObject({
      status: "failed",
      reason: "delivery_packet_hash_mismatch"
    });

    await writeFile(
      begun.attemptPath,
      `${JSON.stringify({
        ...attempt,
        packetHash: projection.packetHash,
        projectionHash: "b".repeat(64)
      }, null, 2)}\n`
    );
    expect(await loadBoundDeliveryRecords(runRoot, "run_bind")).toMatchObject({
      status: "failed",
      reason: "delivery_projection_hash_mismatch"
    });

    await writeFile(
      begun.attemptPath,
      `${JSON.stringify({
        ...attempt,
        packetHash: projection.packetHash,
        projectionHash: projection.projectionHash,
        projectionByteSize: projection.projectionByteSize + 1
      }, null, 2)}\n`
    );
    expect(await loadBoundDeliveryRecords(runRoot, "run_bind")).toMatchObject({
      status: "failed",
      reason: "delivery_projection_size_mismatch"
    });

    await writeFile(
      begun.attemptPath,
      `${JSON.stringify(attempt, null, 2)}\n`
    );
    await rm(join(runRoot, "task"), { recursive: true, force: true });
    expect(await loadBoundDeliveryRecords(runRoot, "run_bind")).toMatchObject({
      status: "failed",
      reason: "delivery_canonical_missing"
    });
  });

  it("fails closed for cross-run repair binding", async () => {
    const { workspaceRoot, runRoot } = await setupTask();
    const checkpoint = await createStoredCheckpoint({
      runId: "run_bind",
      workspaceRoot,
      runRoot,
      taskManifestHash: manifestHash,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await buildAndStoreGateResult({
      runId: "run_bind",
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot
    });
    const repair = await buildAndStoreRepairFromLatestGate({
      runId: "run_bind",
      runRoot,
      workspaceRoot
    });
    expect(repair.status).toBe("ok");
    if (repair.status !== "ok") return;
    const projection = buildRepairProjection(repair.packet);
    expect(projection.status).toBe("ok");
    if (projection.status !== "ok") return;

    const begun = await beginDeliveryAttempt({
      runRoot,
      runId: "run_bind",
      sessionId: "session_bind",
      childProcessId: 12345,
      packetType: "repair",
      packetId: projection.packetId,
      packetHash: projection.packetHash,
      projectionHash: projection.projectionHash,
      projectionByteSize: projection.projectionByteSize,
      deliveryId: "delivery_repair_cross"
    });
    expect(begun.status).toBe("ok");
    if (begun.status !== "ok") return;

    // Mutate stored repair packet run id to another run after recording delivery hashes.
    const packetPath = repair.resultPath;
    const packet = JSON.parse(await readFile(packetPath, "utf8")) as Record<string, unknown>;
    await writeFile(packetPath, `${JSON.stringify({ ...packet, runId: "run_other" }, null, 2)}\n`);
    // Meta also has runId; binding loads full repair record which checks packet/meta consistency.
    // Force packet-only mismatch via meta if needed.
    const metaPath = packetPath.replace(/\.json$/, ".meta.json");
    const meta = JSON.parse(await readFile(metaPath, "utf8")) as Record<string, unknown>;
    await writeFile(metaPath, `${JSON.stringify({ ...meta, runId: "run_other" }, null, 2)}\n`);

    expect(await loadBoundDeliveryRecords(runRoot, "run_bind")).toMatchObject({
      status: "failed",
      reason: "delivery_canonical_mismatch"
    });
  });
});
