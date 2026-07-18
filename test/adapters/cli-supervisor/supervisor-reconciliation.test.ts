import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import { startInternalAttach } from "../../../src/adapters/cli-supervisor/internal-attach/session-start.js";
import {
  loadBoundReconciliationRecords,
  loadRepairResultRecords
} from "../../../src/runtime/agent-reconciliation/index.js";
import { loadBoundDeliveryRecords } from "../../../src/runtime/agent-delivery/index.js";
import {
  buildDurableProcessProjection,
  diffDurableProjections,
  durableProjectionFromSession
} from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-projection.js";
import type { SupervisorSession } from "../../../src/adapters/cli-supervisor/session.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function waitFor(check: () => boolean | Promise<boolean>, timeoutMs = 15000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!(await check())) {
    if (Date.now() >= deadline) throw new Error("timed out waiting for supervisor output");
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

async function fixture(taskId: string) {
  const root = await mkdtemp(join(tmpdir(), "normproof-supervisor-reconcil-"));
  roots.push(root);
  const workspace = join(root, "workspace");
  const manifestPath = join(workspace, "config", "task.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await execFileAsync("git", ["init", "-q"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "NormProof Test"], { cwd: workspace });
  await writeFile(join(workspace, "README.md"), "reconciliation fixture\n");
  await execFileAsync("git", ["add", "README.md"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-qm", "fixture"], { cwd: workspace });
  await writeFile(
    manifestPath,
    `${JSON.stringify(
      {
        version: "0.5",
        taskId,
        mode: "software-dev",
        goal: "Exercise repair result intake and one reconciliation.",
        workspace: "..",
        allowsMutation: true,
        verification: {
          required: true,
          commands: [[process.execPath, "-e", "process.exit(1)"]]
        },
        constraints: { allowedPaths: ["**"], forbiddenPaths: ["src/contracts/**"] }
      },
      null,
      2
    )}\n`
  );
  const runRoot = join(workspace, ".normproof", "runs", taskId);
  const childInputPath = join(runRoot, "child-input.txt");
  const childScript = [
    "const fs=require('node:fs');",
    "const path=process.argv[1];",
    "process.stdin.on('data',chunk=>fs.appendFileSync(path,chunk));",
    "process.stdin.resume();"
  ].join("");
  return { workspace, manifestPath, runRoot, childInputPath, childScript, taskId };
}

function collect(stream: PassThrough) {
  let value = "";
  stream.on("data", (chunk) => {
    value += chunk.toString();
  });
  return () => value;
}

/** Assert every durable field matches between live session and rebuilt store projection. */
async function assertLiveEqualsDurableStores(
  session: SupervisorSession,
  runRoot: string,
  runId: string
): Promise<void> {
  const live = durableProjectionFromSession(session);
  if (session.activeRunBinding === null || session.profileResourceRoot === null) {
    throw new Error("bound durable session expected");
  }
  const rebuilt = await buildDurableProcessProjection({
    runRoot,
    runId,
    durableStateRestored: false,
    activeRunBinding: session.activeRunBinding,
    profileResourceRoot: session.profileResourceRoot
  });
  expect(rebuilt.status).toBe("ok");
  if (rebuilt.status !== "ok") return;
  expect(diffDurableProjections(live, rebuilt.projection)).toEqual([]);
}

async function reattachAndAssertEqual(
  data: Awaited<ReturnType<typeof fixture>>,
  liveSession: SupervisorSession
): Promise<void> {
  await assertLiveEqualsDurableStores(liveSession, data.runRoot, data.taskId);
  const live = durableProjectionFromSession(liveSession);
  const restoredOutput = new PassThrough();
  const restoredText = collect(restoredOutput);
  const restored = await startInternalAttach({
    manifestPath: data.manifestPath,
    agentCommand: [process.execPath, "-e", data.childScript, data.childInputPath],
    io: { input: new PassThrough(), output: restoredOutput }
  });
  expect(restored.status).toBe("ok");
  if (restored.status !== "ok") return;
  await restored.attached.writeUserLine("/np status");
  await waitFor(() => restoredText().includes("normproof supervisor status"));
  const restoredSession = restored.attached.getSession();
  expect(
    diffDurableProjections(
      { ...live, durableStateRestored: true },
      { ...durableProjectionFromSession(restoredSession), durableStateRestored: true }
    )
  ).toEqual([]);
  expect(existsSync(join(data.workspace, "verdict.json"))).toBe(false);
  expect(existsSync(join(data.workspace, "ledger.json"))).toBe(false);
  await restored.attached.writeUserLine("/np exit");
  await restored.attached.wait();
}

describe("supervisor repair result reconciliation command path", () => {
  it("runs intake → reconcile → status → exit → reattach status with matching identities", async () => {
    const data = await fixture("run_sup_reconcil");
    const output = new PassThrough();
    const text = collect(output);
    const started = await startInternalAttach({
      manifestPath: data.manifestPath,
      agentCommand: [process.execPath, "-e", data.childScript, data.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    await started.attached.writeUserLine("/np checkpoint");
    await waitFor(() => text().includes("normproof checkpoint stored"));
    await started.attached.writeUserLine("/np verify 1");
    await waitFor(() => text().includes("normproof verification stored"));
    await started.attached.writeUserLine("/np gate");
    await waitFor(() => text().includes("status=repair_required"));
    await started.attached.writeUserLine("/np repair");
    await waitFor(() => text().includes("normproof repair packet stored"));
    await started.attached.writeUserLine("/np send repair");
    await waitFor(() => text().includes("deliveryStatus=sent"));

    const deliveries = await loadBoundDeliveryRecords(data.runRoot, data.taskId);
    expect(deliveries.status).toBe("ok");
    if (deliveries.status !== "ok") return;
    const repairDelivery = deliveries.records.find(
      (r) => r.attempt.packetType === "repair" && r.outcome === "sent"
    );
    expect(repairDelivery).toBeDefined();
    if (!repairDelivery) return;

    const repairsDir = join(data.runRoot, "repair");
    const { readdir } = await import("node:fs/promises");
    const repairFiles = await readdir(repairsDir);
    const repairPacketName = repairFiles.find((n) => n.endsWith(".json") && !n.endsWith(".meta.json"));
    expect(repairPacketName).toBeTruthy();
    const repairPacket = JSON.parse(
      await readFile(join(repairsDir, repairPacketName!), "utf8")
    ) as {
      repairPacketId: string;
      targetCheckpointId: string;
      instructions: Array<{ kind: string }>;
    };

    const resultPath = join(data.workspace, "repair-result.json");
    await writeFile(
      resultPath,
      `${JSON.stringify({
        type: "normproof.repair_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: data.taskId,
        repairPacketId: repairPacket.repairPacketId,
        checkpointId: repairPacket.targetCheckpointId,
        status: "applied",
        completedInstructionKinds: [repairPacket.instructions[0]!.kind]
      })}\n`
    );

    await started.attached.writeUserLine(
      `/np intake repair ${repairDelivery.attempt.deliveryId} repair-result.json`
    );
    await waitFor(
      () =>
        text().includes("normproof repair result intake stored") ||
        text().includes("normproof repair result intake failed")
    );
    if (text().includes("normproof repair result intake failed")) {
      throw new Error(`intake failed: ${text().slice(-800)}`);
    }
    const resultRecordId = text().match(/resultRecordId=([a-z0-9_]+)/)?.[1];
    expect(resultRecordId).toBeTruthy();

    await started.attached.writeUserLine(`/np reconcile repair ${resultRecordId}`);
    await waitFor(() => text().includes("normproof repair reconciliation stored"));
    expect(text()).toContain("no repair was created or sent automatically");
    expect(text()).not.toContain("gate_reconciliation_failed");

    await started.attached.writeUserLine("/np status");
    await waitFor(() => text().includes("lastRepairResultReconciled=true"));
    const liveStatus = text().slice(text().lastIndexOf("normproof supervisor status"));
    expect(liveStatus).toContain(`lastRepairResultRecordId=${resultRecordId}`);
    expect(liveStatus).toContain(`lastReconciliationResultRecordId=${resultRecordId}`);
    expect(liveStatus).toMatch(/lastReconciliationStatus=(needs_repair|accepted_for_next_decision|blocked|failed)/);
    expect(liveStatus).toMatch(/lastReconciliationCheckpointId=ckpt_/);
    expect(liveStatus).toMatch(/lastCheckpoint=ckpt_/);
    expect(liveStatus).toMatch(/lastGateStatus=/);
    expect(liveStatus).toMatch(/lastVerificationCommandId=/);
    expect(liveStatus).toMatch(/lastVerificationRecordId=verification_/);
    expect(liveStatus).toContain("proofArtifactsWritten=false");
    const liveCommandId = liveStatus.match(/lastVerificationCommandId=([^\n]+)/)?.[1];
    const liveRecordId = liveStatus.match(/lastVerificationRecordId=([^\n]+)/)?.[1];
    expect(liveCommandId).toBeTruthy();
    expect(liveRecordId).toBeTruthy();
    expect(liveCommandId).not.toBe(liveRecordId);

    const liveSession = started.attached.getSession();
    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
    await reattachAndAssertEqual(data, liveSession);

    const bound = await loadBoundReconciliationRecords(data.runRoot, data.taskId);
    expect(bound.status).toBe("ok");
    if (bound.status !== "ok") return;
    expect(bound.records).toHaveLength(1);
    expect(bound.records[0]!.record.resultRecordId).toBe(resultRecordId);
    expect(bound.records[0]!.record.resultingGateId).not.toBeNull();

    const repairFilesAfter = await (await import("node:fs/promises")).readdir(
      join(data.runRoot, "repair")
    );
    const repairPackets = repairFilesAfter.filter(
      (n) => n.endsWith(".json") && !n.endsWith(".meta.json")
    );
    expect(repairPackets).toHaveLength(1);
  }, 60000);

  it("records early blocked reconcile attempts and restores attempt status separately", async () => {
    const data = await fixture("run_sup_attempt");
    const output = new PassThrough();
    const text = collect(output);
    const started = await startInternalAttach({
      manifestPath: data.manifestPath,
      agentCommand: [process.execPath, "-e", data.childScript, data.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    await started.attached.writeUserLine("/np reconcile repair repair_result_not_present");
    await waitFor(
      () =>
        text().includes("normproof repair reconciliation attempt stored") ||
        text().includes("normproof repair reconciliation failed")
    );
    expect(text()).toContain("normproof repair reconciliation attempt stored");
    expect(text()).toContain("reason=repair_result_missing");
    expect(text()).not.toContain("gate_reconciliation_failed");

    await started.attached.writeUserLine("/np status");
    await waitFor(() => text().includes("lastReconciliationAttemptStatus=blocked"));
    const liveStatus = text().slice(text().lastIndexOf("normproof supervisor status"));
    expect(liveStatus).toContain("lastReconciliationAttemptStatus=blocked");
    expect(liveStatus).toContain("lastReconciliationAttemptReason=repair_result_missing");
    expect(liveStatus).toContain("lastRepairResultReconciled=false");
    expect(liveStatus).toContain("repairRoundStoppedBeforeReconciliation=true");
    expect(liveStatus).toContain("lastReconciliationResultRecordId=none");
    expect(existsSync(join(data.workspace, "verdict.json"))).toBe(false);
    expect(existsSync(join(data.workspace, "ledger.json"))).toBe(false);

    const liveAttemptId = liveStatus.match(/lastReconciliationAttemptId=([^\n]+)/)?.[1];
    expect(liveAttemptId).toMatch(/^reconcil_attempt_/);
    const liveSession = started.attached.getSession();
    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
    await reattachAndAssertEqual(data, liveSession);
  }, 60000);

  it("keeps live and restored abnormal-round flags equal after attempt then intake", async () => {
    const data = await fixture("run_sup_attempt_intake");
    const output = new PassThrough();
    const text = collect(output);
    const started = await startInternalAttach({
      manifestPath: data.manifestPath,
      agentCommand: [process.execPath, "-e", data.childScript, data.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    // Early attempt (no accepted result yet).
    await started.attached.writeUserLine("/np reconcile repair repair_result_not_present");
    await waitFor(() => text().includes("normproof repair reconciliation attempt stored"));

    // Full repair chain + intake so a later accepted result exists after the attempt.
    await started.attached.writeUserLine("/np checkpoint");
    await waitFor(() => text().includes("normproof checkpoint stored"));
    await started.attached.writeUserLine("/np verify 1");
    await waitFor(() => text().includes("normproof verification stored"));
    await started.attached.writeUserLine("/np gate");
    await waitFor(() => text().includes("status=repair_required"));
    await started.attached.writeUserLine("/np repair");
    await waitFor(() => text().includes("normproof repair packet stored"));
    await started.attached.writeUserLine("/np send repair");
    await waitFor(() => text().includes("deliveryStatus=sent"));

    const deliveries = await loadBoundDeliveryRecords(data.runRoot, data.taskId);
    expect(deliveries.status).toBe("ok");
    if (deliveries.status !== "ok") return;
    const repairDelivery = deliveries.records.find(
      (r) => r.attempt.packetType === "repair" && r.outcome === "sent"
    );
    expect(repairDelivery).toBeDefined();
    if (!repairDelivery) return;

    const { readdir } = await import("node:fs/promises");
    const repairFiles = await readdir(join(data.runRoot, "repair"));
    const repairPacketName = repairFiles.find(
      (n) => n.endsWith(".json") && !n.endsWith(".meta.json")
    );
    expect(repairPacketName).toBeTruthy();
    const repairPacket = JSON.parse(
      await readFile(join(data.runRoot, "repair", repairPacketName!), "utf8")
    ) as {
      repairPacketId: string;
      targetCheckpointId: string;
      instructions: Array<{ kind: string }>;
    };
    const resultPath = join(data.workspace, "repair-result.json");
    await writeFile(
      resultPath,
      `${JSON.stringify({
        type: "normproof.repair_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: data.taskId,
        repairPacketId: repairPacket.repairPacketId,
        checkpointId: repairPacket.targetCheckpointId,
        status: "applied",
        completedInstructionKinds: [repairPacket.instructions[0]!.kind]
      })}\n`
    );
    await started.attached.writeUserLine(
      `/np intake repair ${repairDelivery.attempt.deliveryId} repair-result.json`
    );
    await waitFor(() => text().includes("normproof repair result intake stored"));

    await started.attached.writeUserLine("/np status");
    await waitFor(() => text().includes("repairRoundAwaitingReconciliation=true"));
    const liveStatus = text().slice(text().lastIndexOf("normproof supervisor status"));
    expect(liveStatus).toContain("repairRoundAwaitingReconciliation=true");
    expect(liveStatus).toContain("repairRoundStoppedBeforeReconciliation=false");
    expect(liveStatus).toContain("lastRepairResultReconciled=false");
    expect(liveStatus).toContain("lastReconciliationAttemptStatus=blocked");
    const liveSession = started.attached.getSession();
    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
    await reattachAndAssertEqual(data, liveSession);
  }, 90000);

  it("keeps full durable projection equal after reconcil then later attempt", async () => {
    const data = await fixture("run_sup_reconcil_then_attempt");
    const output = new PassThrough();
    const text = collect(output);
    const started = await startInternalAttach({
      manifestPath: data.manifestPath,
      agentCommand: [process.execPath, "-e", data.childScript, data.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    await started.attached.writeUserLine("/np checkpoint");
    await waitFor(() => text().includes("normproof checkpoint stored"));
    await started.attached.writeUserLine("/np verify 1");
    await waitFor(() => text().includes("normproof verification stored"));
    await started.attached.writeUserLine("/np gate");
    await waitFor(() => text().includes("status=repair_required"));
    await started.attached.writeUserLine("/np repair");
    await waitFor(() => text().includes("normproof repair packet stored"));
    await started.attached.writeUserLine("/np send repair");
    await waitFor(() => text().includes("deliveryStatus=sent"));

    const deliveries = await loadBoundDeliveryRecords(data.runRoot, data.taskId);
    expect(deliveries.status).toBe("ok");
    if (deliveries.status !== "ok") return;
    const repairDelivery = deliveries.records.find(
      (r) => r.attempt.packetType === "repair" && r.outcome === "sent"
    );
    expect(repairDelivery).toBeDefined();
    if (!repairDelivery) return;

    const { readdir } = await import("node:fs/promises");
    const repairFiles = await readdir(join(data.runRoot, "repair"));
    const repairPacketName = repairFiles.find(
      (n) => n.endsWith(".json") && !n.endsWith(".meta.json")
    );
    const repairPacket = JSON.parse(
      await readFile(join(data.runRoot, "repair", repairPacketName!), "utf8")
    ) as {
      repairPacketId: string;
      targetCheckpointId: string;
      instructions: Array<{ kind: string }>;
    };
    await writeFile(
      join(data.workspace, "repair-result.json"),
      `${JSON.stringify({
        type: "normproof.repair_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: data.taskId,
        repairPacketId: repairPacket.repairPacketId,
        checkpointId: repairPacket.targetCheckpointId,
        status: "applied",
        completedInstructionKinds: [repairPacket.instructions[0]!.kind]
      })}\n`
    );
    await started.attached.writeUserLine(
      `/np intake repair ${repairDelivery.attempt.deliveryId} repair-result.json`
    );
    await waitFor(() => text().includes("normproof repair result intake stored"));
    const resultRecordId = text().match(/resultRecordId=([a-z0-9_]+)/)?.[1];
    expect(resultRecordId).toBeTruthy();

    await started.attached.writeUserLine(`/np reconcile repair ${resultRecordId}`);
    await waitFor(() => text().includes("normproof repair reconciliation stored"));

    // Later attempt for a missing result after canonical reconciliation of the latest result.
    await started.attached.writeUserLine("/np reconcile repair repair_result_later_missing");
    await waitFor(() => text().includes("normproof repair reconciliation attempt stored"));

    await started.attached.writeUserLine("/np status");
    await waitFor(() => text().includes("lastReconciliationAttemptStatus=blocked"));
    const liveStatus = text().slice(text().lastIndexOf("normproof supervisor status"));
    expect(liveStatus).toContain("lastRepairResultReconciled=true");
    expect(liveStatus).toContain("repairRoundAwaitingReconciliation=false");
    expect(liveStatus).toContain("repairRoundStoppedBeforeReconciliation=false");
    expect(liveStatus).toContain("lastReconciliationAttemptReason=repair_result_missing");
    const liveSession = started.attached.getSession();
    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
    await reattachAndAssertEqual(data, liveSession);
  }, 90000);

  it("keeps full durable projection equal for blocked reconciliation before checkpoint", async () => {
    const data = await fixture("run_sup_blocked_before_ckpt");
    // Manifest required evidence cannot map to allowlist command id "1" only as index —
    // force blocked plan by requiring a non-allowlisted evidence name via reconcile path:
    // use normal chain but reconcile with unmapped requiredEvidenceIds through store API after intake.
    const output = new PassThrough();
    const text = collect(output);
    const started = await startInternalAttach({
      manifestPath: data.manifestPath,
      agentCommand: [process.execPath, "-e", data.childScript, data.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    await started.attached.writeUserLine("/np checkpoint");
    await waitFor(() => text().includes("normproof checkpoint stored"));
    await started.attached.writeUserLine("/np verify 1");
    await waitFor(() => text().includes("normproof verification stored"));
    await started.attached.writeUserLine("/np gate");
    await waitFor(() => text().includes("status=repair_required"));
    await started.attached.writeUserLine("/np repair");
    await waitFor(() => text().includes("normproof repair packet stored"));
    await started.attached.writeUserLine("/np send repair");
    await waitFor(() => text().includes("deliveryStatus=sent"));

    const deliveries = await loadBoundDeliveryRecords(data.runRoot, data.taskId);
    expect(deliveries.status).toBe("ok");
    if (deliveries.status !== "ok") return;
    const repairDelivery = deliveries.records.find(
      (r) => r.attempt.packetType === "repair" && r.outcome === "sent"
    );
    if (!repairDelivery) return;
    const { readdir } = await import("node:fs/promises");
    const repairFiles = await readdir(join(data.runRoot, "repair"));
    const repairPacketName = repairFiles.find(
      (n) => n.endsWith(".json") && !n.endsWith(".meta.json")
    );
    const repairPacket = JSON.parse(
      await readFile(join(data.runRoot, "repair", repairPacketName!), "utf8")
    ) as {
      repairPacketId: string;
      targetCheckpointId: string;
      instructions: Array<{ kind: string }>;
    };
    await writeFile(
      join(data.workspace, "repair-result.json"),
      `${JSON.stringify({
        type: "normproof.repair_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: data.taskId,
        repairPacketId: repairPacket.repairPacketId,
        checkpointId: repairPacket.targetCheckpointId,
        status: "applied",
        completedInstructionKinds: [repairPacket.instructions[0]!.kind]
      })}\n`
    );
    await started.attached.writeUserLine(
      `/np intake repair ${repairDelivery.attempt.deliveryId} repair-result.json`
    );
    await waitFor(() => text().includes("normproof repair result intake stored"));
    const resultRecordId = text().match(/resultRecordId=([a-z0-9_]+)/)?.[1];
    expect(resultRecordId).toBeTruthy();

    // Blocked before checkpoint: unmapped verification requirement via runtime API.
    const { reconcileRepairResult } = await import(
      "../../../src/runtime/agent-reconciliation/index.js"
    );
    const blocked = await reconcileRepairResult({
      runRoot: data.runRoot,
      workspaceRoot: data.workspace,
      runId: data.taskId,
      resultRecordId: resultRecordId!,
      taskManifestHash: (await import("node:crypto"))
        .createHash("sha256")
        .update(await readFile(data.manifestPath))
        .digest("hex"),
      allowlist: {
        commands: [{ commandId: "other_only", argv: [process.execPath, "-e", "process.exit(0)"] }]
      },
      requiredEvidenceIds: ["typecheck"]
    });
    expect(blocked.status).toBe("ok");
    if (blocked.status !== "ok") return;
    expect(blocked.record.status).toBe("blocked");
    expect(blocked.record.postRepairCheckpointId).toBeNull();
    expect(blocked.record.resultingGateId).toBeNull();

    // Refresh live session through status after durable write (reattach path validates full equality).
    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();

    const liveOutput = new PassThrough();
    const liveText = collect(liveOutput);
    const liveAttach = await startInternalAttach({
      manifestPath: data.manifestPath,
      agentCommand: [process.execPath, "-e", data.childScript, data.childInputPath],
      io: { input: new PassThrough(), output: liveOutput }
    });
    expect(liveAttach.status).toBe("ok");
    if (liveAttach.status !== "ok") return;
    await liveAttach.attached.writeUserLine("/np status");
    await waitFor(() => liveText().includes("lastReconciliationStatus=blocked"));
    const liveSession = liveAttach.attached.getSession();
    expect(liveSession.lastReconciliationStatus).toBe("blocked");
    expect(liveSession.lastReconciliationCheckpointId).toBeNull();
    await liveAttach.attached.writeUserLine("/np exit");
    await liveAttach.attached.wait();
    await reattachAndAssertEqual(data, liveSession);
  }, 90000);

  it("keeps full durable projection equal for failed reconciliation after checkpoint", async () => {
    const data = await fixture("run_sup_failed_after_ckpt");
    const output = new PassThrough();
    const text = collect(output);
    const started = await startInternalAttach({
      manifestPath: data.manifestPath,
      agentCommand: [process.execPath, "-e", data.childScript, data.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    await started.attached.writeUserLine("/np checkpoint");
    await waitFor(() => text().includes("normproof checkpoint stored"));
    await started.attached.writeUserLine("/np verify 1");
    await waitFor(() => text().includes("normproof verification stored"));
    await started.attached.writeUserLine("/np gate");
    await waitFor(() => text().includes("status=repair_required"));
    await started.attached.writeUserLine("/np repair");
    await waitFor(() => text().includes("normproof repair packet stored"));
    await started.attached.writeUserLine("/np send repair");
    await waitFor(() => text().includes("deliveryStatus=sent"));

    const deliveries = await loadBoundDeliveryRecords(data.runRoot, data.taskId);
    expect(deliveries.status).toBe("ok");
    if (deliveries.status !== "ok") return;
    const repairDelivery = deliveries.records.find(
      (r) => r.attempt.packetType === "repair" && r.outcome === "sent"
    );
    if (!repairDelivery) return;
    const { readdir } = await import("node:fs/promises");
    const repairFiles = await readdir(join(data.runRoot, "repair"));
    const repairPacketName = repairFiles.find(
      (n) => n.endsWith(".json") && !n.endsWith(".meta.json")
    );
    const repairPacket = JSON.parse(
      await readFile(join(data.runRoot, "repair", repairPacketName!), "utf8")
    ) as {
      repairPacketId: string;
      targetCheckpointId: string;
      requiredEvidenceIds: string[];
      instructions: Array<{ kind: string }>;
    };
    await writeFile(
      join(data.workspace, "repair-result.json"),
      `${JSON.stringify({
        type: "normproof.repair_result",
        version: AGENT_PROTOCOL_VERSION,
        runId: data.taskId,
        repairPacketId: repairPacket.repairPacketId,
        checkpointId: repairPacket.targetCheckpointId,
        status: "applied",
        completedInstructionKinds: [repairPacket.instructions[0]!.kind]
      })}\n`
    );
    await started.attached.writeUserLine(
      `/np intake repair ${repairDelivery.attempt.deliveryId} repair-result.json`
    );
    await waitFor(() => text().includes("normproof repair result intake stored"));
    const resultRecordId = text().match(/resultRecordId=([a-z0-9_]+)/)?.[1];
    expect(resultRecordId).toBeTruthy();

    const { reconcileRepairResult } = await import(
      "../../../src/runtime/agent-reconciliation/index.js"
    );
    const { createHash } = await import("node:crypto");
    const taskManifestHash = createHash("sha256")
      .update(await readFile(data.manifestPath))
      .digest("hex");
    // Use the real repair required evidence ids as command ids so the plan selects them,
    // then make argv unspawnable so verification fails after checkpoint creation.
    const commandIds =
      repairPacket.requiredEvidenceIds.length > 0
        ? repairPacket.requiredEvidenceIds
        : ["typecheck"];
    const failed = await reconcileRepairResult({
      runRoot: data.runRoot,
      workspaceRoot: data.workspace,
      runId: data.taskId,
      resultRecordId: resultRecordId!,
      taskManifestHash,
      allowlist: {
        commands: commandIds.map((commandId) => ({
          commandId,
          argv: ["/nonexistent/normproof_verify_fail_binary"]
        }))
      },
      requiredEvidenceIds: commandIds
    });
    expect(failed.status).toBe("ok");
    if (failed.status !== "ok") return;
    expect(failed.record.status).toBe("failed");
    expect(failed.record.failureStage).toBe("verification");
    expect(failed.record.postRepairCheckpointId).not.toBeNull();
    expect(failed.record.resultingGateId).toBeNull();

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();

    const liveOutput = new PassThrough();
    const liveText = collect(liveOutput);
    const liveAttach = await startInternalAttach({
      manifestPath: data.manifestPath,
      agentCommand: [process.execPath, "-e", data.childScript, data.childInputPath],
      io: { input: new PassThrough(), output: liveOutput }
    });
    expect(liveAttach.status).toBe("ok");
    if (liveAttach.status !== "ok") return;
    await liveAttach.attached.writeUserLine("/np status");
    await waitFor(() => liveText().includes("lastReconciliationStatus=failed"));
    const liveSession = liveAttach.attached.getSession();
    expect(liveSession.lastReconciliationStatus).toBe("failed");
    expect(liveSession.lastReconciliationCheckpointId).toMatch(/^ckpt_/);
    await liveAttach.attached.writeUserLine("/np exit");
    await liveAttach.attached.wait();
    await reattachAndAssertEqual(data, liveSession);
  }, 90000);
});
