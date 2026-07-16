import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import { buildAndStoreGateResult } from "../../../src/runtime/agent-gate/index.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/index.js";
import { checkRepairDeliveryEligibility } from "../../../src/runtime/agent-delivery/index.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];
const runId = "run_repair_delivery";
const manifestHash = "3".repeat(64);

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function manifest(): TaskManifest {
  return {
    version: "0.5",
    taskId: runId,
    mode: "software-dev",
    goal: "Check repair delivery eligibility.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: true, commands: [["npm", "run", "typecheck"]] },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: ["src/contracts/**"] }
  };
}

async function setupRepair() {
  const workspaceRoot = await mkdtemp(join(tmpdir(), "normproof-repair-delivery-"));
  roots.push(workspaceRoot);
  await execFileAsync("git", ["init", "-q"], { cwd: workspaceRoot });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspaceRoot });
  await execFileAsync("git", ["config", "user.name", "NormProof Test"], { cwd: workspaceRoot });
  await writeFile(join(workspaceRoot, "README.md"), "delivery fixture\n");
  await execFileAsync("git", ["add", "README.md"], { cwd: workspaceRoot });
  await execFileAsync("git", ["commit", "-qm", "fixture"], { cwd: workspaceRoot });

  const runRoot = join(workspaceRoot, ".normproof", "runs", runId);
  await mkdir(runRoot, { recursive: true });
  const task = await initializeStoredTaskRecord({ runRoot, manifest: manifest(), manifestHash });
  expect(task.status).toBe("ok");
  const checkpoint = await createStoredCheckpoint({
    runId,
    workspaceRoot,
    runRoot,
    taskManifestHash: manifestHash,
    checkpointId: "checkpoint_repair_delivery_1",
    createdAt: "2026-07-11T00:00:00.000Z",
    pathPolicy: { allowedPathPatterns: ["src/**"], forbiddenPathPatterns: ["src/contracts/**"] }
  });
  expect(checkpoint.status).toBe("ok");
  if (checkpoint.status !== "ok") throw new Error("checkpoint setup failed");
  const gate = await buildAndStoreGateResult({
    runId,
    checkpointId: checkpoint.record.checkpointId,
    requiredEvidenceIds: ["verify_missing"],
    runRoot,
    workspaceRoot,
    gateId: "gate_repair_delivery_1",
    createdAt: "2026-07-11T00:01:00.000Z"
  });
  expect(gate.status).toBe("ok");
  if (gate.status !== "ok") throw new Error("gate setup failed");
  expect(gate.built.status).toBe("repair_required");
  const repair = await buildAndStoreRepairFromLatestGate({ runId, runRoot, workspaceRoot });
  expect(repair.status).toBe("ok");
  if (repair.status !== "ok") throw new Error("repair setup failed");
  const session = {
    runId,
    sessionId: "session_repair_delivery",
    manifestHash,
    ownedLease: {
      runId,
      sessionId: "session_repair_delivery",
      leaseToken: "b".repeat(64),
      childProcessId: 12345
    },
    childSettlementStarted: false,
    childInputAvailable: true
  };
  return { workspaceRoot, runRoot, checkpoint, gate, repair, session };
}

describe("repair delivery eligibility", () => {
  it("rejects a ready packet that differs from the expected repair packet", async () => {
    const fixture = await setupRepair();

    const result = await checkRepairDeliveryEligibility({
      ...fixture,
      expectedRepairPacketId: "repair_other"
    });

    expect(result).toMatchObject({
      status: "rejected",
      reason: "repair_packet_identity_mismatch"
    });
  });

  it("accepts the latest ready repair bound to the current gate, checkpoint, and workspace", async () => {
    const fixture = await setupRepair();

    const result = await checkRepairDeliveryEligibility(fixture);

    expect(result).toMatchObject({
      status: "eligible",
      packetType: "repair",
      proofEvidence: false,
      proofTruth: false
    });
  });

  it("fails closed when the gate or repair record is missing", async () => {
    const noGate = await setupRepair();
    await rm(join(noGate.runRoot, "gate"), { recursive: true, force: true });
    expect(await checkRepairDeliveryEligibility(noGate)).toMatchObject({
      status: "rejected",
      reason: "gate_missing"
    });

    const noRepair = await setupRepair();
    await rm(join(noRepair.runRoot, "repair"), { recursive: true, force: true });
    expect(await checkRepairDeliveryEligibility(noRepair)).toMatchObject({
      status: "rejected",
      reason: "repair_missing"
    });
  });

  it("rejects non-repair gates and stale, blocked, or failed repair packets", async () => {
    for (const status of ["continue_allowed", "blocked", "failed"] as const) {
      const fixture = await setupRepair();
      const gateMeta = JSON.parse(await readFile(fixture.gate.metaPath, "utf8")) as Record<string, unknown>;
      await writeFile(fixture.gate.resultPath, `${JSON.stringify({ ...fixture.gate.built.packet, status }, null, 2)}\n`);
      await writeFile(fixture.gate.metaPath, `${JSON.stringify({ ...gateMeta, status }, null, 2)}\n`);
      expect(await checkRepairDeliveryEligibility(fixture)).toMatchObject({
        status: "rejected",
        reason: "gate_not_repair_required"
      });
    }
    for (const status of ["stale", "blocked", "failed"] as const) {
      const fixture = await setupRepair();
      await writeFile(fixture.repair.resultPath, `${JSON.stringify({ ...fixture.repair.packet, status }, null, 2)}\n`);
      expect(await checkRepairDeliveryEligibility(fixture)).toMatchObject({
        status: "rejected",
        reason: status === "stale" ? "repair_stale" : "repair_not_ready"
      });
    }
  });

  it("rejects cross-run and cross-checkpoint repair records", async () => {
    const crossRun = await setupRepair();
    const crossRunMeta = JSON.parse(await readFile(crossRun.repair.metaPath, "utf8")) as Record<string, unknown>;
    await writeFile(crossRun.repair.resultPath, `${JSON.stringify({ ...crossRun.repair.packet, runId: "other_run" }, null, 2)}\n`);
    await writeFile(crossRun.repair.metaPath, `${JSON.stringify({ ...crossRunMeta, runId: "other_run" }, null, 2)}\n`);
    expect(await checkRepairDeliveryEligibility(crossRun)).toMatchObject({
      status: "rejected",
      reason: "repair_invalid"
    });

    const crossCheckpoint = await setupRepair();
    const crossCheckpointMeta = JSON.parse(await readFile(crossCheckpoint.repair.metaPath, "utf8")) as Record<string, unknown>;
    await writeFile(
      crossCheckpoint.repair.resultPath,
      `${JSON.stringify({ ...crossCheckpoint.repair.packet, targetCheckpointId: "checkpoint_other" }, null, 2)}\n`
    );
    await writeFile(
      crossCheckpoint.repair.metaPath,
      `${JSON.stringify({ ...crossCheckpointMeta, gateCheckpointId: "checkpoint_other" }, null, 2)}\n`
    );
    expect(await checkRepairDeliveryEligibility(crossCheckpoint)).toMatchObject({
      status: "rejected",
      reason: "checkpoint_mismatch"
    });
  });

  it("rejects workspace changes and newer checkpoint or gate records", async () => {
    const changed = await setupRepair();
    await writeFile(join(changed.workspaceRoot, "changed.txt"), "changed\n");
    expect(await checkRepairDeliveryEligibility(changed)).toMatchObject({
      status: "rejected",
      reason: "workspace_revision_stale"
    });

    const newerCheckpoint = await setupRepair();
    const stored = await createStoredCheckpoint({
      runId,
      workspaceRoot: newerCheckpoint.workspaceRoot,
      runRoot: newerCheckpoint.runRoot,
      taskManifestHash: manifestHash,
      checkpointId: "checkpoint_repair_delivery_2",
      createdAt: "2026-07-11T00:03:00.000Z",
      pathPolicy: { allowedPathPatterns: ["src/**"], forbiddenPathPatterns: ["src/contracts/**"] }
    });
    expect(stored.status).toBe("ok");
    expect(await checkRepairDeliveryEligibility(newerCheckpoint)).toMatchObject({
      status: "rejected",
      reason: "repair_superseded"
    });

    const newerGate = await setupRepair();
    const gate = await buildAndStoreGateResult({
      runId,
      checkpointId: newerGate.checkpoint.record.checkpointId,
      requiredEvidenceIds: ["verify_missing"],
      runRoot: newerGate.runRoot,
      workspaceRoot: newerGate.workspaceRoot,
      gateId: "gate_repair_delivery_2",
      createdAt: "2026-07-11T00:04:00.000Z"
    });
    expect(gate.status).toBe("ok");
    expect(await checkRepairDeliveryEligibility(newerGate)).toMatchObject({
      status: "rejected",
      reason: "repair_superseded"
    });
  });
});
