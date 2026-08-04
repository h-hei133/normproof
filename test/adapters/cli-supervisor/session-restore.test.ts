import { existsSync } from "node:fs";
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  stat,
  unlink,
  writeFile
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";

const restoreCounters = vi.hoisted(() => ({ contextLoads: 0 }));

vi.mock("../../../src/runtime/run-norm-context/store.js", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../src/runtime/run-norm-context/store.js")>();
  return {
    ...original,
    loadStoredRunNormContext: async (
      ...args: Parameters<typeof original.loadStoredRunNormContext>
    ) => {
      restoreCounters.contextLoads += 1;
      return original.loadStoredRunNormContext(...args);
    }
  };
});
import { buildAndStoreGateResult } from "../../../src/runtime/agent-gate/gate-store.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";
import { compareVerificationRecordOrder } from "../../../src/runtime/verification/verification-meta.js";
import { startInternalAttach } from "../../../src/adapters/cli-supervisor/internal-attach/session-start.js";
import {
  initializeInternalTaskInput,
  preflightInternalTaskInput
} from "../../../src/adapters/cli-supervisor/internal-attach/task-input.js";
import { restoreSessionProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/restore.js";
import {
  buildDurableProcessProjection,
  diffDurableProjections,
  durableProjectionFromSession,
  toSessionProcessProjection
} from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import { deriveOperatorGuidance } from "../../../src/adapters/cli-supervisor/operator-guidance/projection.js";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS
} from "../../../src/runtime/repair-control/model.js";
import {
  initializeRepairControlLoop
} from "../../../src/runtime/repair-control/store.js";
import {
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/policy.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];
const repairControlPolicy: RepairControlPolicy = {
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

async function fixture(suffix: string) {
  const workspace = await mkdtemp(join(tmpdir(), `normproof-session-restore-${suffix}-`));
  roots.push(workspace);
  await execFileAsync("git", ["init", "-q"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "tracked.ts"), "export const tracked = true;\n");
  await execFileAsync("git", ["add", "tracked.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-qm", "init"], { cwd: workspace });

  const manifestPath = join(workspace, "config", "task.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(
    manifestPath,
    `${JSON.stringify({
      version: "0.5",
      taskId: `run_restore_${suffix}`,
      mode: "software-dev",
      goal: "Restore durable supervisor process state.",
      workspace: "..",
      allowsMutation: true,
      verification: {
        required: true,
        commands: [
          ["node", "-e", "process.exit(0)"],
          ["node", "-e", "process.exit(2)"]
        ]
      },
      constraints: { allowedPaths: ["**"], forbiddenPaths: [] }
    }, null, 2)}\n`
  );
  const preflight = await preflightInternalTaskInput(manifestPath);
  if (preflight.status !== "ok") throw new Error(preflight.message);
  const loaded = await initializeInternalTaskInput(preflight.value);
  if (loaded.status !== "ok") throw new Error(loaded.message);
  return { workspace, manifestPath, task: loaded.value };
}

async function storeHistory(f: Awaited<ReturnType<typeof fixture>>) {
  const first = await createStoredCheckpoint({
    runId: f.task.runId,
    workspaceRoot: f.workspace,
    runRoot: f.task.runRoot,
    taskManifestHash: f.task.manifestHash,
    checkpointId: "ckpt_before_1",
    createdAt: "2026-07-10T00:00:00.000Z",
    kind: "before"
  });
  if (first.status !== "ok") throw new Error(first.message);
  const second = await createStoredCheckpoint({
    runId: f.task.runId,
    workspaceRoot: f.workspace,
    runRoot: f.task.runRoot,
    taskManifestHash: f.task.manifestHash,
    checkpointId: "ckpt_turn_end_2",
    createdAt: "2026-07-10T00:00:01.000Z",
    kind: "turn_end"
  });
  if (second.status !== "ok") throw new Error(second.message);

  const captures = [];
  for (let index = 0; index < f.task.allowlist.commands.length; index += 1) {
    const mapping = f.task.allowlist.commands[index]!;
    const capture = await runAndStoreVerification({
      runId: f.task.runId,
      workspaceRoot: f.workspace,
      runRoot: f.task.runRoot,
      checkpointId: second.record.checkpointId,
      commandId: mapping.commandId,
      recordId: `verification_${mapping.commandId}_${index === 0 ? "a" : "b"}`,
      createdAt: "2026-07-10T00:00:02.000Z",
      taskManifestHash: f.task.manifestHash,
      allowlist: f.task.allowlist,
      runner: async () => ({
        exitCode: index === 0 ? 0 : 2,
        stdout: Buffer.from(`out-${index}`),
        stderr: Buffer.from(`err-${index}`),
        durationMs: 1
      })
    });
    if (capture.status !== "ok") throw new Error(capture.message);
    captures.push(capture);
  }

  const gate = await buildAndStoreGateResult({
    runId: f.task.runId,
    checkpointId: second.record.checkpointId,
    requiredEvidenceIds: f.task.requiredEvidenceIds,
    runRoot: f.task.runRoot,
    workspaceRoot: f.workspace,
    gateId: "gate_ckpt_turn_end_2_restore",
    createdAt: "2026-07-10T00:00:03.000Z"
  });
  if (gate.status !== "ok") throw new Error(gate.message);
  const repair = await buildAndStoreRepairFromLatestGate({
    runId: f.task.runId,
    runRoot: f.task.runRoot,
    workspaceRoot: f.workspace
  });
  if (repair.status !== "ok") throw new Error(repair.message);
  return { first, second, captures, gate, repair };
}

async function fileSnapshot(root: string): Promise<string[]> {
  const result: string[] = [];
  async function visit(path: string, relative: string): Promise<void> {
    for (const entry of (await readdir(path, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const child = join(path, entry.name);
      const childRelative = join(relative, entry.name);
      if (entry.isDirectory()) await visit(child, childRelative);
      else {
        const info = await stat(child);
        result.push(`${childRelative}:${info.size}:${info.mtimeMs}`);
      }
    }
  }
  await visit(root, "");
  return result;
}

describe("durable supervisor session projection", () => {
  it("restores an empty fresh run without writing files", async () => {
    const f = await fixture("fresh");
    const before = await fileSnapshot(f.task.runRoot);
    const restored = await restoreSessionProjection({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      taskManifestHash: f.task.manifestHash,
      allowedCommandIds: f.task.allowlist.commands.map(({ commandId }) => commandId),
      activeRunBinding: f.task.activeRunBinding,
      profileResourceRoot: f.task.profileResourceRoot
    });
    expect(restored).toMatchObject({
      status: "ok",
      projection: {
        durableStateRestored: true,
        checkpointCount: 0,
        lastCheckpoint: null,
        lastVerificationId: null,
        lastGateStatus: null,
        lastRepairPacketId: null
      }
    });
    expect(await fileSnapshot(f.task.runRoot)).toEqual(before);
  });

  it("fails reattach when the stored run norm context differs from preflight", async () => {
    const f = await fixture("norm_context_mismatch");
    const path = join(f.task.runRoot, "run-norm-context", "context.json");
    const context = JSON.parse(await readFile(path, "utf8"));
    context.manifestHash = "f".repeat(64);
    await writeFile(path, `${JSON.stringify(context)}\n`);
    const restored = await restoreSessionProjection({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      taskManifestHash: f.task.manifestHash,
      allowedCommandIds: f.task.allowlist.commands.map(({ commandId }) => commandId),
      expectedNormContext: f.task.normContext,
      activeRunBinding: f.task.activeRunBinding,
      profileResourceRoot: f.task.profileResourceRoot
    } as Parameters<typeof restoreSessionProjection>[0] & {
      expectedNormContext: typeof f.task.normContext;
    });
    expect(restored).toMatchObject({
      status: "failed",
      reason: "run_norm_context_mismatch"
    });
  });

  it("loads run norm context once through the shared restored projection", async () => {
    const f = await fixture("single_context_load");
    restoreCounters.contextLoads = 0;

    const restored = await restoreSessionProjection({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      taskManifestHash: f.task.manifestHash,
      allowedCommandIds: f.task.allowlist.commands.map(({ commandId }) => commandId),
      expectedNormContext: f.task.normContext,
      activeRunBinding: f.task.activeRunBinding,
      profileResourceRoot: f.task.profileResourceRoot
    });

    expect(restored.status).toBe("ok");
    expect(restoreCounters.contextLoads).toBe(1);
  });

  it("restores deterministic latest checkpoint, verification, gate, and repair state", async () => {
    const f = await fixture("history");
    const history = await storeHistory(f);
    await writeFile(history.captures[0]!.capture.stdoutAbsolutePath, "xxxxx");
    const before = await fileSnapshot(f.task.runRoot);
    const restored = await restoreSessionProjection({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      taskManifestHash: f.task.manifestHash,
      allowedCommandIds: f.task.allowlist.commands.map(({ commandId }) => commandId),
      activeRunBinding: f.task.activeRunBinding,
      profileResourceRoot: f.task.profileResourceRoot
    });
    expect(restored.status).toBe("ok");
    if (restored.status !== "ok") return;
    expect(restored.projection.checkpointCount).toBe(2);
    expect(restored.projection.lastCheckpoint?.id).toBe(history.second.record.checkpointId);
    expect(restored.projection.lastCheckpoint?.createdAt).toBe("2026-07-10T00:00:01.000Z");
    const latestCapture = [...history.captures].sort((a, b) =>
      compareVerificationRecordOrder(a.capture.meta, b.capture.meta)
    ).at(-1)!;
    expect(restored.projection.lastVerificationCommandId).toBe(
      latestCapture.capture.meta.commandId
    );
    expect(restored.projection.lastVerificationRecordId).toBe(
      latestCapture.capture.meta.recordId
    );
    // Compatibility: lastVerificationId is command id only.
    expect(restored.projection.lastVerificationId).toBe(latestCapture.capture.meta.commandId);
    expect(restored.projection.lastVerificationCommandId).not.toBe(
      restored.projection.lastVerificationRecordId
    );
    expect(restored.projection.lastGateStatus).toBe("repair_required");
    expect(restored.projection.lastRepairPacketId).toBe(history.repair.packet.repairPacketId);
    expect(restored.projection.proofArtifactsWritten).toBe(false);
    expect(await fileSnapshot(f.task.runRoot)).toEqual(before);
  });

  it("projects one restored repair-control loop through the existing session projection", async () => {
    const f = await fixture("repair_control_projection");
    await storeHistory(f);
    const initialized = await initializeRepairControlLoop({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      initialGateId: "gate_ckpt_turn_end_2_restore",
      policy: repairControlPolicy,
      createdAt: "2026-07-10T00:00:04.000Z"
    });
    expect(initialized.status).toBe("ok");
    if (initialized.status !== "ok") return;

    const restored = await restoreSessionProjection({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      taskManifestHash: f.task.manifestHash,
      allowedCommandIds: f.task.allowlist.commands.map(({ commandId }) => commandId),
      activeRunBinding: f.task.activeRunBinding,
      profileResourceRoot: f.task.profileResourceRoot
    });
    expect(restored).toMatchObject({
      status: "ok",
      projection: {
        repairControlLoopId: initialized.record.definition.loopId,
        repairControlCommittedSequence: 0,
        repairControlActiveRoundNumber: 1,
        repairControlStateKind: "initialized",
        repairControlStopReason: null,
        repairControlCounters: EMPTY_REPAIR_CONTROL_COUNTERS,
        repairControlPolicy,
        repairControlAdmissionState: "absent",
        repairControlRestorationStatus: "restored"
      }
    });
  });

  it("uses one durable projector for live and restored repair-control fields", async () => {
    const f = await fixture("repair_control_shared_projection");
    await storeHistory(f);
    const initialized = await initializeRepairControlLoop({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      initialGateId: "gate_ckpt_turn_end_2_restore",
      policy: repairControlPolicy,
      createdAt: "2026-07-10T00:00:04.000Z"
    });
    expect(initialized.status).toBe("ok");
    if (initialized.status !== "ok") return;

    const restored = await restoreSessionProjection({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      taskManifestHash: f.task.manifestHash,
      allowedCommandIds: f.task.allowlist.commands.map(({ commandId }) => commandId),
      activeRunBinding: f.task.activeRunBinding,
      profileResourceRoot: f.task.profileResourceRoot
    });
    expect(restored.status).toBe("ok");
    if (restored.status !== "ok") return;
    const rebuilt = await buildDurableProcessProjection({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      durableStateRestored: false,
      activeRunBinding: f.task.activeRunBinding,
      profileResourceRoot: f.task.profileResourceRoot
    });
    expect(rebuilt.status).toBe("ok");
    if (rebuilt.status !== "ok") return;

    const liveSession = createSession({
      runId: f.task.runId,
      agentCommand: ["agent"],
      processProjection: restored.projection
    });
    expect(
      diffDurableProjections(
        { ...durableProjectionFromSession(liveSession), durableStateRestored: true },
        { ...rebuilt.projection, durableStateRestored: true }
      )
    ).toEqual([]);
  });

  it("derives the same guidance from live and restored canonical history", async () => {
    const f = await fixture("guidance_restoration");
    await storeHistory(f);
    const restored = await restoreSessionProjection({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      taskManifestHash: f.task.manifestHash,
      allowedCommandIds: f.task.allowlist.commands.map(({ commandId }) => commandId),
      activeRunBinding: f.task.activeRunBinding,
      profileResourceRoot: f.task.profileResourceRoot
    });
    expect(restored.status).toBe("ok");
    if (restored.status !== "ok") return;
    const liveProjection = await buildDurableProcessProjection({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      durableStateRestored: false,
      activeRunBinding: f.task.activeRunBinding,
      profileResourceRoot: f.task.profileResourceRoot
    });
    expect(liveProjection.status).toBe("ok");
    if (liveProjection.status !== "ok") return;
    const live = createSession({
      runId: f.task.runId,
      agentCommand: ["agent"],
      processProjection: toSessionProcessProjection(liveProjection.projection)
    });
    const restoredSession = createSession({
      runId: f.task.runId,
      agentCommand: ["agent"],
      processProjection: restored.projection
    });
    expect(deriveOperatorGuidance(restoredSession)).toEqual(deriveOperatorGuidance(live));
  });

  it("fails before child spawn for invalid checkpoint, verification, gate, or repair records", async () => {
    const cases = [
      async (f: Awaited<ReturnType<typeof fixture>>, h: Awaited<ReturnType<typeof storeHistory>>) =>
        writeFile(h.second.recordPath, "not-json\n"),
      async (_f: Awaited<ReturnType<typeof fixture>>, h: Awaited<ReturnType<typeof storeHistory>>) =>
        unlink(h.captures[0]!.capture.metaPath),
      async (_f: Awaited<ReturnType<typeof fixture>>, h: Awaited<ReturnType<typeof storeHistory>>) =>
        unlink(h.gate.metaPath),
      async (_f: Awaited<ReturnType<typeof fixture>>, h: Awaited<ReturnType<typeof storeHistory>>) =>
        unlink(h.repair.metaPath)
    ];

    for (let index = 0; index < cases.length; index += 1) {
      const f = await fixture(`invalid_${index}`);
      const history = await storeHistory(f);
      await cases[index]!(f, history);
      let spawned = false;
      const started = await startInternalAttach({
        manifestPath: f.manifestPath,
        agentCommand: ["fake-agent"],
        io: { input: new PassThrough(), output: new PassThrough() },
        attachSupervisorFn: () => {
          spawned = true;
          throw new Error("must not spawn");
        }
      });
      expect(started.status).toBe("failed");
      expect(spawned).toBe(false);
      expect(existsSync(join(f.task.runRoot, "session-lease.json"))).toBe(false);
    }
  });

  it("fails before child spawn when repair-control discovery fails", async () => {
    const f = await fixture("invalid_repair_control_layout");
    const repairRoot = join(f.task.runRoot, "repair-control");
    await mkdir(repairRoot, { recursive: true });
    await writeFile(join(repairRoot, "unexpected.json"), "{}\n");
    let spawned = false;
    const started = await startInternalAttach({
      manifestPath: f.manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: () => {
        spawned = true;
        throw new Error("must not spawn");
      }
    });
    expect(started).toMatchObject({ status: "failed", reason: "repair_control_layout_invalid" });
    expect(spawned).toBe(false);
    expect(existsSync(join(f.task.runRoot, "session-lease.json"))).toBe(false);
  });

  it("fails before child spawn when repair-control restoration fails", async () => {
    const f = await fixture("invalid_repair_control_history");
    await storeHistory(f);
    const initialized = await initializeRepairControlLoop({
      runRoot: f.task.runRoot,
      runId: f.task.runId,
      initialGateId: "gate_ckpt_turn_end_2_restore",
      policy: repairControlPolicy,
      createdAt: "2026-07-10T00:00:04.000Z"
    });
    expect(initialized.status).toBe("ok");
    if (initialized.status !== "ok") return;
    await writeFile(
      join(f.task.runRoot, "repair-control", initialized.record.definition.loopId, "head.json"),
      "{}\n"
    );
    let spawned = false;
    const started = await startInternalAttach({
      manifestPath: f.manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: () => {
        spawned = true;
        throw new Error("must not spawn");
      }
    });
    expect(started).toMatchObject({ status: "failed", reason: "committed_head_invalid" });
    expect(spawned).toBe(false);
    expect(existsSync(join(f.task.runRoot, "session-lease.json"))).toBe(false);
  });

  it("reattach status distinguishes restored durable state from the live child", async () => {
    const f = await fixture("reattach");
    const history = await storeHistory(f);
    const output = new PassThrough();
    let text = "";
    output.on("data", (chunk) => {
      text += chunk.toString();
    });
    const started = await startInternalAttach({
      manifestPath: f.manifestPath,
      agentCommand: [
        process.execPath,
        "-e",
        "process.stdin.resume(); process.stdin.on('end', () => process.exit(0))"
      ],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;
    await started.attached.writeUserLine("/np status");
    const latestCapture = [...history.captures].sort((a, b) =>
      compareVerificationRecordOrder(a.capture.meta, b.capture.meta)
    ).at(-1)!;
    expect(started.attached.getSession()).toMatchObject({
      status: "attached",
      durableStateRestored: true,
      checkpointCount: 2,
      lastCheckpoint: { id: history.second.record.checkpointId },
      lastVerificationCommandId: latestCapture.capture.meta.commandId,
      lastVerificationRecordId: latestCapture.capture.meta.recordId,
      lastVerificationId: latestCapture.capture.meta.commandId,
      lastGateStatus: "repair_required",
      lastRepairPacketId: history.repair.packet.repairPacketId,
      proofArtifactsWritten: false
    });
    expect(text).toContain("liveSessionStatus=attached");
    expect(text).toContain("durableStateRestored=true");
    expect(text).toContain("repairControlRestorationStatus=absent");
    expect(text).toContain("repairControlAdmissionState=absent");
    expect(text).toContain("repairControlLoopId=none");
    expect(text).toContain(
      `lastVerificationCommandId=${latestCapture.capture.meta.commandId}`
    );
    expect(text).toContain(
      `lastVerificationRecordId=${latestCapture.capture.meta.recordId}`
    );
    expect(text).toContain(
      `verificationAliases=1=${f.task.allowlist.commands[0]!.commandId},2=${f.task.allowlist.commands[1]!.commandId}`
    );
    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
    started.attached.dispose();
  });
});
