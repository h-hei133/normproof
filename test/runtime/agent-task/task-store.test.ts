import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import {
  buildTaskPacket,
  deriveVerificationCommandMappings,
  hashTaskPacket
} from "../../../src/runtime/agent-task/task-packet-builder.js";
import { buildTaskMeta } from "../../../src/runtime/agent-task/task-meta.js";
import {
  initializeStoredTaskRecord,
  loadStoredTaskRecord,
  taskRecordPaths
} from "../../../src/runtime/agent-task/task-store.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function newRunRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "normproof-agent-task-"));
  roots.push(root);
  return join(root, ".normproof", "runs", "run_v26_task");
}

function manifest(overrides: Partial<TaskManifest> = {}): TaskManifest {
  return {
    version: "0.5",
    taskId: "run_v26_task",
    mode: "software-dev",
    goal: "Exercise the v2 supervisor.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: true, commands: [["npm", "run", "typecheck"]] },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: ["src/contracts/v2/**"] },
    ...overrides
  };
}

const manifestHash = "a".repeat(64);
const createdAt = "2026-07-10T08:00:00.000Z";

describe("v2 task record store", () => {
  it("stores validated packet and meta without raw manifest text", async () => {
    const runRoot = await newRunRoot();
    const result = await initializeStoredTaskRecord({
      runRoot,
      manifest: manifest(),
      manifestHash,
      createdAt
    });

    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(result.reused).toBe(false);
    expect(result.meta).toMatchObject({
      runId: "run_v26_task",
      manifestHash,
      createdAt,
      proofEvidence: false,
      proofTruth: false
    });
    const packetText = await readFile(result.packetPath, "utf8");
    const metaText = await readFile(result.metaPath, "utf8");
    expect(packetText).not.toContain("allowsMutation");
    expect(metaText).not.toContain("Exercise the v2 supervisor.");
  });

  it("rejects invalid task ids and hashes before creating the run root", async () => {
    const invalidIdRoot = await newRunRoot();
    const invalidId = await initializeStoredTaskRecord({
      runRoot: invalidIdRoot,
      manifest: manifest({ taskId: "Invalid Task" }),
      manifestHash,
      createdAt
    });
    expect(invalidId).toMatchObject({ status: "failed", reason: "invalid_run_id" });
    expect(existsSync(invalidIdRoot)).toBe(false);

    const invalidHashRoot = await newRunRoot();
    const invalidHash = await initializeStoredTaskRecord({
      runRoot: invalidHashRoot,
      manifest: manifest(),
      manifestHash: "not-a-hash",
      createdAt
    });
    expect(invalidHash).toMatchObject({ status: "failed", reason: "invalid_manifest_hash" });
    expect(existsSync(invalidHashRoot)).toBe(false);
  });

  it("reuses an identical record and rejects a changed manifest hash", async () => {
    const runRoot = await newRunRoot();
    const input = { runRoot, manifest: manifest(), manifestHash, createdAt };
    const first = await initializeStoredTaskRecord(input);
    const second = await initializeStoredTaskRecord(input);
    const conflict = await initializeStoredTaskRecord({
      ...input,
      manifestHash: "b".repeat(64)
    });

    expect(first).toMatchObject({ status: "ok", reused: false });
    expect(second).toMatchObject({ status: "ok", reused: true });
    expect(conflict).toMatchObject({ status: "failed", reason: "task_conflict" });
  });

  it("fails closed for packet-only and meta-only partial records", async () => {
    const packetOnlyRoot = await newRunRoot();
    const packetOnlyPaths = taskRecordPaths(packetOnlyRoot);
    await mkdir(packetOnlyPaths.taskDir, { recursive: true });
    const mappings = deriveVerificationCommandMappings(manifest().verification.commands);
    const packet = buildTaskPacket(manifest(), mappings);
    await writeFile(
      packetOnlyPaths.packetPath,
      `${JSON.stringify(packet, null, 2)}\n`
    );
    expect(await loadStoredTaskRecord(packetOnlyRoot)).toMatchObject({
      status: "failed",
      reason: "task_record_partial"
    });

    const metaOnlyRoot = await newRunRoot();
    const metaOnlyPaths = taskRecordPaths(metaOnlyRoot);
    await mkdir(metaOnlyPaths.taskDir, { recursive: true });
    await writeFile(
      metaOnlyPaths.metaPath,
      `${JSON.stringify(
        buildTaskMeta({
          runId: "run_v26_task",
          manifestHash,
          taskPacketHash: hashTaskPacket(packet),
          commandMappings: mappings,
          createdAt
        }),
        null,
        2
      )}\n`
    );
    expect(await loadStoredTaskRecord(metaOnlyRoot)).toMatchObject({
      status: "failed",
      reason: "task_record_partial"
    });
  });

  it("fails closed when packet command ids disagree with task meta", async () => {
    const runRoot = await newRunRoot();
    const initialized = await initializeStoredTaskRecord({
      runRoot,
      manifest: manifest(),
      manifestHash,
      createdAt
    });
    expect(initialized.status).toBe("ok");
    if (initialized.status !== "ok") return;
    await writeFile(
      initialized.packetPath,
      `${JSON.stringify(
        {
          ...initialized.packet,
          allowedVerificationCommands: ["verify_other"]
        },
        null,
        2
      )}\n`
    );

    expect(await loadStoredTaskRecord(runRoot)).toMatchObject({
      status: "failed",
      reason: "task_record_mismatch"
    });
  });

  it("fails closed when a valid stored packet body no longer matches task meta", async () => {
    const runRoot = await newRunRoot();
    const initialized = await initializeStoredTaskRecord({
      runRoot,
      manifest: manifest(),
      manifestHash,
      createdAt
    });
    expect(initialized.status).toBe("ok");
    if (initialized.status !== "ok") return;
    await writeFile(
      initialized.packetPath,
      `${JSON.stringify(
        {
          ...initialized.packet,
          task: { ...initialized.packet.task, goal: "Tampered but contract-valid goal." }
        },
        null,
        2
      )}\n`
    );

    expect(await loadStoredTaskRecord(runRoot)).toMatchObject({
      status: "failed",
      reason: "task_record_mismatch"
    });
  });
});
