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

    const liveDurable = durableProjectionFromSession(started.attached.getSession());
    const rebuilt = await buildDurableProcessProjection({
      runRoot: data.runRoot,
      runId: data.taskId,
      durableStateRestored: false
    });
    expect(rebuilt.status).toBe("ok");
    if (rebuilt.status !== "ok") return;
    expect(diffDurableProjections(liveDurable, rebuilt.projection)).toEqual([]);

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();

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
    await waitFor(() => restoredText().includes("lastRepairResultReconciled=true"));
    const restoredStatus = restoredText().slice(
      restoredText().lastIndexOf("normproof supervisor status")
    );
    const restoredDurable = durableProjectionFromSession(restored.attached.getSession());
    // Durable fields must match live vs restored (except durableStateRestored flag).
    expect(
      diffDurableProjections(
        { ...liveDurable, durableStateRestored: true },
        { ...restoredDurable, durableStateRestored: true }
      )
    ).toEqual([]);
    expect(restoredStatus).toContain(`lastRepairResultRecordId=${resultRecordId}`);
    expect(restoredStatus).toContain(`lastReconciliationResultRecordId=${resultRecordId}`);
    expect(restoredStatus).toContain(`lastVerificationCommandId=${liveCommandId}`);
    expect(restoredStatus).toContain(`lastVerificationRecordId=${liveRecordId}`);

    const bound = await loadBoundReconciliationRecords(data.runRoot, data.taskId);
    expect(bound.status).toBe("ok");
    if (bound.status !== "ok") return;
    expect(bound.records).toHaveLength(1);
    expect(bound.records[0]!.record.resultRecordId).toBe(resultRecordId);
    expect(bound.records[0]!.record.resultingGateId).not.toBeNull();

    expect(existsSync(join(data.workspace, "verdict.json"))).toBe(false);
    expect(existsSync(join(data.workspace, "ledger.json"))).toBe(false);
    // No automatic extra repair packet after reconciliation
    const repairFilesAfter = await (await import("node:fs/promises")).readdir(
      join(data.runRoot, "repair")
    );
    const repairPackets = repairFilesAfter.filter(
      (n) => n.endsWith(".json") && !n.endsWith(".meta.json")
    );
    expect(repairPackets).toHaveLength(1);

    await restored.attached.writeUserLine("/np exit");
    await restored.attached.wait();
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

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();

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
    await waitFor(() => restoredText().includes("lastReconciliationAttemptStatus=blocked"));
    const restoredStatus = restoredText().slice(
      restoredText().lastIndexOf("normproof supervisor status")
    );
    expect(restoredStatus).toContain("lastReconciliationAttemptStatus=blocked");
    expect(restoredStatus).toContain("lastReconciliationAttemptReason=repair_result_missing");
    expect(restoredStatus).toContain(`lastReconciliationAttemptId=${liveAttemptId}`);
    expect(restoredStatus).toContain("lastRepairResultReconciled=false");
    expect(restoredStatus).toContain("repairRoundStoppedBeforeReconciliation=true");
    expect(restoredStatus).toContain("lastReconciliationResultRecordId=none");

    await restored.attached.writeUserLine("/np exit");
    await restored.attached.wait();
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
    const liveAwaiting = liveStatus.match(/repairRoundAwaitingReconciliation=([^\n]+)/)?.[1];
    const liveStopped = liveStatus.match(/repairRoundStoppedBeforeReconciliation=([^\n]+)/)?.[1];
    const liveAttemptId = liveStatus.match(/lastReconciliationAttemptId=([^\n]+)/)?.[1];
    const liveResultId = liveStatus.match(/lastRepairResultRecordId=([^\n]+)/)?.[1];

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();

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
    await waitFor(() => restoredText().includes("repairRoundAwaitingReconciliation="));
    const restoredStatus = restoredText().slice(
      restoredText().lastIndexOf("normproof supervisor status")
    );
    expect(restoredStatus).toContain(`repairRoundAwaitingReconciliation=${liveAwaiting}`);
    expect(restoredStatus).toContain(`repairRoundStoppedBeforeReconciliation=${liveStopped}`);
    expect(restoredStatus).toContain(`lastReconciliationAttemptId=${liveAttemptId}`);
    expect(restoredStatus).toContain(`lastRepairResultRecordId=${liveResultId}`);
    expect(restoredStatus).toContain("lastRepairResultReconciled=false");

    await restored.attached.writeUserLine("/np exit");
    await restored.attached.wait();
  }, 90000);

  it("keeps live and restored abnormal-round flags equal after reconcil then later attempt", async () => {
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
    const liveAwaiting = liveStatus.match(/repairRoundAwaitingReconciliation=([^\n]+)/)?.[1];
    const liveStopped = liveStatus.match(/repairRoundStoppedBeforeReconciliation=([^\n]+)/)?.[1];
    const liveAttemptId = liveStatus.match(/lastReconciliationAttemptId=([^\n]+)/)?.[1];
    const liveReconcilResult = liveStatus.match(
      /lastReconciliationResultRecordId=([^\n]+)/
    )?.[1];

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();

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
    await waitFor(() => restoredText().includes("lastReconciliationAttemptStatus=blocked"));
    const restoredStatus = restoredText().slice(
      restoredText().lastIndexOf("normproof supervisor status")
    );
    expect(restoredStatus).toContain(`repairRoundAwaitingReconciliation=${liveAwaiting}`);
    expect(restoredStatus).toContain(`repairRoundStoppedBeforeReconciliation=${liveStopped}`);
    expect(restoredStatus).toContain(`lastReconciliationAttemptId=${liveAttemptId}`);
    expect(restoredStatus).toContain(`lastReconciliationResultRecordId=${liveReconcilResult}`);
    expect(restoredStatus).toContain("lastRepairResultReconciled=true");

    await restored.attached.writeUserLine("/np exit");
    await restored.attached.wait();
  }, 90000);
});
