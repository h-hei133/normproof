import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const observation = vi.hoisted(() => ({
  afterReadiness: null as null | ((decision: import("../../../src/runtime/repair-control/index.js").RepairControlReadinessResult) => Promise<void>)
}));

vi.mock("../../../src/runtime/repair-control/index.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../src/runtime/repair-control/index.js")>();
  return {
    ...actual,
    observeRepairControlReadiness: async (input: { runRoot: string; runId: string }) => {
      const decision = await actual.observeRepairControlReadiness(input);
      await observation.afterReadiness?.(decision);
      return decision;
    }
  };
});

import { startInternalAttach } from "../../../src/adapters/cli-supervisor/internal-attach/session-start.js";
import {
  beginDeliveryAttempt,
  buildRepairProjection,
  buildTaskProjection,
  completeDeliveryAttempt,
  loadDeliveryRecords
} from "../../../src/runtime/agent-delivery/index.js";
import { loadStoredRepairRecords } from "../../../src/runtime/agent-repair/repair-store.js";
import { loadStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import type { RepairControlPolicy } from "../../../src/runtime/repair-control/index.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];

beforeEach(() => {
  vi.useRealTimers();
  observation.afterReadiness = null;
});

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function waitFor(check: () => boolean | Promise<boolean>, timeoutMs = 5000): Promise<void> {
  const deadline = performance.now() + timeoutMs;
  while (!(await check())) {
    if (performance.now() >= deadline) throw new Error("timed out waiting for delivery output");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

async function fixture(taskId: string, repairControl?: Readonly<RepairControlPolicy>) {
  const root = await mkdtemp(join(tmpdir(), "normproof-supervisor-delivery-"));
  roots.push(root);
  const workspace = join(root, "workspace");
  const manifestPath = join(workspace, "config", "task.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await execFileAsync("git", ["init", "-q"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "NormProof Test"], { cwd: workspace });
  await writeFile(join(workspace, "README.md"), "delivery fixture\n");
  await execFileAsync("git", ["add", "README.md"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-qm", "fixture"], { cwd: workspace });
  await writeFile(manifestPath, `${JSON.stringify({
    version: "0.5",
    taskId,
    mode: "software-dev",
    goal: "Exercise explicit packet delivery.",
    workspace: "..",
    allowsMutation: true,
    verification: {
      required: true,
      commands: [
        [process.execPath, "-e", "process.exit(0)"],
        [process.execPath, "-e", "process.exit(0)", "missing"]
      ]
    },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: ["src/contracts/**"] },
    repairControl
  }, null, 2)}\n`);
  const runRoot = join(workspace, ".normproof", "runs", taskId);
  const childInputPath = join(runRoot, "child-input.txt");
  const childScript = [
    "const fs=require('node:fs');",
    "const path=process.argv[1];",
    "const buffer=Buffer.alloc(65536);",
    "for(;;){const size=fs.readSync(0,buffer,0,buffer.length,null);if(size===0)break;fs.appendFileSync(path,buffer.subarray(0,size));}"
  ].join("");
  return { workspace, manifestPath, runRoot, childInputPath, childScript };
}

function collect(stream: PassThrough) {
  let value = "";
  stream.on("data", (chunk) => { value += chunk.toString(); });
  return () => value;
}

describe("explicit supervisor packet delivery", () => {
  it("runs bounded alternating steps from initialized state to external wait", async () => {
    const repairControl: RepairControlPolicy = {
      maximumRounds: 3,
      maximumElapsedMs: 60_000,
      maximumVerificationDurationMs: 30_000,
      maximumRepeatedGateDecisions: 3,
      maximumConsecutiveNoProgressRounds: 3,
      maximumStorageBytes: 1_000_000,
      approvalBoundary: "never"
    };
    const fixtureData = await fixture("run_bounded_automatic", repairControl);
    const output = new PassThrough();
    const outputText = collect(output);
    const started = await startInternalAttach({
      manifestPath: fixtureData.manifestPath,
      agentCommand: [process.execPath, "-e", fixtureData.childScript, fixtureData.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    await started.attached.writeUserLine("/np checkpoint");
    await waitFor(() => outputText().includes("normproof checkpoint stored"));
    await started.attached.writeUserLine("/np verify 1");
    await waitFor(() => outputText().includes("normproof verification stored"));
    await started.attached.writeUserLine("/np gate");
    await waitFor(() => outputText().includes("status=repair_required"));
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-16T20:00:00.000Z"));
    await started.attached.writeUserLine("/np start");
    await waitFor(() => outputText().includes("operation=start"));

    vi.setSystemTime(new Date("2026-07-16T20:00:01.000Z"));
    await started.attached.writeUserLine("/np run");
    await waitFor(() => outputText().includes("stopReason=waiting_external"));
    await waitFor(() => existsSync(fixtureData.childInputPath));

    expect(outputText()).toContain("stepsPerformed=5");
    expect(outputText()).toContain("generationsCommitted=3");
    expect(outputText()).toContain("actionsExecuted=2");
    expect(started.attached.getSession()).toMatchObject({
      repairControlCommittedSequence: 3,
      repairControlStateKind: "waiting_for_result",
      repairControlReadiness: { readinessKind: "waiting_external" },
      lastDeliveryStatus: "sent",
      proofArtifactsWritten: false
    });
    const childAfterRun = await readFile(fixtureData.childInputPath, "utf8");
    expect(childAfterRun).not.toContain("/np run");
    const deliveries = await loadDeliveryRecords(fixtureData.runRoot, "run_bounded_automatic");
    expect(deliveries.status === "ok" ? deliveries.records : []).toHaveLength(1);
    expect(existsSync(join(fixtureData.runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(fixtureData.runRoot, "ledger.json"))).toBe(false);

    await started.attached.writeUserLine("/np run");
    await waitFor(() => outputText().split("stopReason=waiting_external").length === 3);
    expect(await readFile(fixtureData.childInputPath, "utf8")).toBe(childAfterRun);

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
  }, 20_000);

  it("reloads late sent and unknown deliveries without another child write", async () => {
    const repairControl: RepairControlPolicy = {
      maximumRounds: 3,
      maximumElapsedMs: 60_000,
      maximumVerificationDurationMs: 30_000,
      maximumRepeatedGateDecisions: 3,
      maximumConsecutiveNoProgressRounds: 3,
      maximumStorageBytes: 1_000_000,
      approvalBoundary: "never"
    };

    for (const outcome of ["sent", "unknown"] as const) {
      vi.useRealTimers();
      const deliveryHour = outcome === "sent" ? "08" : "09";
      const runId = `run_late_${outcome}`;
      const fixtureData = await fixture(runId, repairControl);
      const output = new PassThrough();
      const outputText = collect(output);
      const started = await startInternalAttach({
        manifestPath: fixtureData.manifestPath,
        agentCommand: [process.execPath, "-e", fixtureData.childScript, fixtureData.childInputPath],
        io: { input: new PassThrough(), output }
      });
      expect(started.status).toBe("ok");
      if (started.status !== "ok") continue;

      await started.attached.writeUserLine("/np checkpoint");
      await waitFor(() => outputText().includes("normproof checkpoint stored"));
      await started.attached.writeUserLine("/np verify 1");
      await waitFor(() => outputText().includes("normproof verification stored"));
      await started.attached.writeUserLine("/np gate");
      await waitFor(() => outputText().includes("status=repair_required"));
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(`2026-07-16T${deliveryHour}:00:00.000Z`));
      await started.attached.writeUserLine("/np start");
      await waitFor(() => outputText().includes("operation=start"));
      vi.setSystemTime(new Date(`2026-07-16T${deliveryHour}:00:02.000Z`));

      observation.afterReadiness = async (decision) => {
        if (
          decision.readinessKind !== "execute_ready"
          || decision.intentKind !== "send_repair"
          || decision.requiredCanonicalIdentity?.kind !== "repair_delivery"
        ) return;
        observation.afterReadiness = null;
        const repairs = await loadStoredRepairRecords(fixtureData.runRoot, runId);
        expect(repairs.status).toBe("ok");
        if (repairs.status !== "ok") return;
        const repair = repairs.records.at(-1);
        expect(repair).toBeDefined();
        if (repair === undefined) return;
        const projection = buildRepairProjection(repair.packet);
        expect(projection.status).toBe("ok");
        if (projection.status !== "ok") return;
        const attempt = await beginDeliveryAttempt({
          runRoot: fixtureData.runRoot,
          runId,
          sessionId: started.attached.getSession().sessionId,
          childProcessId: started.attached.childProcessId!,
          packetType: "repair",
          packetId: projection.packetId,
          packetHash: projection.packetHash,
          projectionHash: projection.projectionHash,
          projectionByteSize: projection.projectionByteSize,
          deliveryId: `delivery_late_${outcome}`,
          attemptedAt: `2026-07-16T${deliveryHour}:00:01.000Z`
        });
        expect(attempt.status).toBe("ok");
        if (attempt.status !== "ok" || outcome === "unknown") return;
        expect(await completeDeliveryAttempt({
          runRoot: fixtureData.runRoot,
          attempt: attempt.attempt,
          status: "sent",
          completedAt: `2026-07-16T${deliveryHour}:00:02.000Z`
        })).toMatchObject({ status: "ok" });
      };

      await started.attached.writeUserLine("/np run");
      await waitFor(() => outputText().includes(
        outcome === "sent" ? "stopReason=waiting_external" : "stopReason=unknown_delivery"
      ));

      expect(existsSync(fixtureData.childInputPath)).toBe(false);
      expect(outputText()).toContain("actionsReused=1");
      expect(started.attached.getSession()).toMatchObject(outcome === "sent"
        ? {
            repairControlCommittedSequence: 3,
            repairControlReadiness: { readinessKind: "waiting_external" },
            lastDeliveryStatus: "sent",
            childInputQuarantined: false
          }
        : {
            repairControlCommittedSequence: 2,
            lastDeliveryStatus: "unknown",
            childInputQuarantined: true
          });
      const deliveries = await loadDeliveryRecords(fixtureData.runRoot, runId);
      expect(deliveries.status === "ok" ? deliveries.records : []).toHaveLength(1);
      expect(existsSync(join(fixtureData.runRoot, "verdict.json"))).toBe(false);
      expect(existsSync(join(fixtureData.runRoot, "ledger.json"))).toBe(false);

      await started.attached.writeUserLine("/np exit");
      await started.attached.wait();
    }
  }, 20_000);

  it("pauses for approval and resumes only after the explicit approval command", async () => {
    const repairControl: RepairControlPolicy = {
      maximumRounds: 3,
      maximumElapsedMs: 60_000,
      maximumVerificationDurationMs: 30_000,
      maximumRepeatedGateDecisions: 3,
      maximumConsecutiveNoProgressRounds: 3,
      maximumStorageBytes: 1_000_000,
      approvalBoundary: "before_delivery"
    };
    const fixtureData = await fixture("run_explicit_approval", repairControl);
    const output = new PassThrough();
    const outputText = collect(output);
    const started = await startInternalAttach({
      manifestPath: fixtureData.manifestPath,
      agentCommand: [process.execPath, "-e", fixtureData.childScript, fixtureData.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    await started.attached.writeUserLine("/np checkpoint");
    await waitFor(() => outputText().includes("normproof checkpoint stored"));
    await started.attached.writeUserLine("/np verify 1");
    await waitFor(() => outputText().includes("normproof verification stored"));
    await started.attached.writeUserLine("/np gate");
    await waitFor(() => outputText().includes("status=repair_required"));
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-16T21:00:00.000Z"));
    await started.attached.writeUserLine("/np start");
    await waitFor(() => outputText().includes("operation=start"));

    vi.setSystemTime(new Date("2026-07-16T21:00:01.000Z"));
    await started.attached.writeUserLine("/np run");
    await waitFor(() => outputText().includes("stopReason=approval_required"));
    expect(outputText()).toContain("stepsPerformed=3");
    expect(outputText()).toContain("nextOperatorControl=/np approve");
    expect(started.attached.getSession()).toMatchObject({
      repairControlCommittedSequence: 2,
      repairControlStateKind: "approval_required",
      repairControlReadiness: { readinessKind: "approval_required" }
    });
    expect(existsSync(fixtureData.childInputPath)).toBe(false);

    await started.attached.writeUserLine("/np approve");
    await waitFor(() => outputText().includes("operation=approve") && outputText().includes("committedSequence=3"));
    await started.attached.writeUserLine("/np run");
    await waitFor(() => outputText().includes("stopReason=waiting_external"));
    await waitFor(() => existsSync(fixtureData.childInputPath));
    expect(started.attached.getSession()).toMatchObject({
      repairControlCommittedSequence: 4,
      repairControlStateKind: "waiting_for_result",
      repairControlReadiness: { readinessKind: "waiting_external" }
    });

    await started.attached.writeUserLine("/np stop");
    await waitFor(() => outputText().includes("operation=stop"));
    const stoppedSequence = started.attached.getSession().repairControlCommittedSequence;
    await started.attached.writeUserLine("/np run");
    await waitFor(() => outputText().includes("stopReason=terminal"));
    expect(started.attached.getSession()).toMatchObject({
      repairControlCommittedSequence: stoppedSequence,
      repairControlStateKind: "stopped"
    });
    await started.attached.writeUserLine("child remains available");
    await waitFor(async () => (await readFile(fixtureData.childInputPath, "utf8")).includes("child remains available"));

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
  }, 20_000);

  it("executes one fresh exact-bound repair action without advancing the generation", async () => {
    const repairControl: RepairControlPolicy = {
      maximumRounds: 3,
      maximumElapsedMs: 60_000,
      maximumVerificationDurationMs: 30_000,
      maximumRepeatedGateDecisions: 3,
      maximumConsecutiveNoProgressRounds: 3,
      maximumStorageBytes: 1_000_000,
      approvalBoundary: "never"
    };
    const fixtureData = await fixture("run_controlled_execute", repairControl);
    const output = new PassThrough();
    const outputText = collect(output);
    const started = await startInternalAttach({
      manifestPath: fixtureData.manifestPath,
      agentCommand: [process.execPath, "-e", fixtureData.childScript, fixtureData.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    await started.attached.writeUserLine("/np checkpoint");
    await waitFor(() => outputText().includes("normproof checkpoint stored"));
    await started.attached.writeUserLine("/np verify 1");
    await waitFor(() => outputText().includes("normproof verification stored"));
    await started.attached.writeUserLine("/np gate");
    await waitFor(() => outputText().includes("status=repair_required"));
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-16T22:00:00.000Z"));
    await started.attached.writeUserLine("/np start");
    await waitFor(() => outputText().includes("operation=start"));
    vi.setSystemTime(new Date("2026-07-16T22:00:01.000Z"));
    await started.attached.writeUserLine("/np next");
    await waitFor(() => outputText().includes("committedSequence=1"));

    await started.attached.writeUserLine("/np execute");
    await waitFor(() => outputText().includes("canonicalMutation=repair_created"));
    expect(started.attached.getSession()).toMatchObject({
      repairControlCommittedSequence: 1,
      repairControlReadiness: { readinessKind: "advance_ready" },
      lastRepairPacketId: expect.stringMatching(/^repair_/),
      proofArtifactsWritten: false
    });
    expect(existsSync(fixtureData.childInputPath)).toBe(false);
    expect(await loadStoredRepairRecords(fixtureData.runRoot, "run_controlled_execute")).toMatchObject({
      status: "ok",
      records: [{ meta: { gateId: expect.stringMatching(/^gate_/) } }]
    });

    await started.attached.writeUserLine("/np next");
    await waitFor(() => outputText().includes("committedSequence=2"));
    await started.attached.writeUserLine("/np execute");
    await waitFor(() => outputText().includes("canonicalMutation=repair_sent"));
    await waitFor(() => existsSync(fixtureData.childInputPath));
    const childAfterSend = await readFile(fixtureData.childInputPath, "utf8");
    expect(childAfterSend).not.toContain("/np execute");
    expect(started.attached.getSession()).toMatchObject({
      repairControlCommittedSequence: 2,
      repairControlReadiness: { readinessKind: "advance_ready" },
      lastDeliveryStatus: "sent",
      proofArtifactsWritten: false
    });

    await started.attached.writeUserLine("/np execute");
    await waitFor(() => outputText().includes("reason=canonical_event_ready"));
    expect(started.attached.getSession().repairControlCommittedSequence).toBe(2);
    expect(await readFile(fixtureData.childInputPath, "utf8")).toBe(childAfterSend);
    const deliveries = await loadDeliveryRecords(fixtureData.runRoot, "run_controlled_execute");
    expect(deliveries.status === "ok" ? deliveries.records : []).toHaveLength(1);
    expect(outputText()).toContain("generationCommitted=false");
    expect(outputText()).toContain("nextControl=/np next");
    expect(existsSync(join(fixtureData.runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(fixtureData.runRoot, "ledger.json"))).toBe(false);

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
  }, 30_000);

  it("sends the exact task projection only on command and rejects duplicate or unknown sends", async () => {
    const fixtureData = await fixture("run_send_task");
    const output = new PassThrough();
    const outputText = collect(output);
    const started = await startInternalAttach({
      manifestPath: fixtureData.manifestPath,
      agentCommand: [process.execPath, "-e", fixtureData.childScript, fixtureData.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;
    expect(existsSync(fixtureData.childInputPath)).toBe(false);
    expect(existsSync(join(fixtureData.runRoot, "delivery"))).toBe(false);

    const task = await loadStoredTaskRecord(fixtureData.runRoot);
    expect(task.status).toBe("ok");
    if (task.status !== "ok") return;
    const projected = buildTaskProjection(task.packet);
    expect(projected.status).toBe("ok");
    if (projected.status !== "ok") return;

    await started.attached.writeUserLine("/np send task");
    await waitFor(() => outputText().includes("deliveryStatus=sent"));
    await waitFor(() => existsSync(fixtureData.childInputPath));
    expect(await readFile(fixtureData.childInputPath, "utf8")).toBe(projected.projection);
    let deliveries = await loadDeliveryRecords(fixtureData.runRoot, "run_send_task");
    expect(deliveries).toMatchObject({
      status: "ok",
      records: [{ outcome: "sent", attempt: { packetType: "task" } }]
    });

    await started.attached.writeUserLine("ordinary agent input");
    await waitFor(async () => (await readFile(fixtureData.childInputPath, "utf8")).includes("ordinary agent input"));
    expect(await readFile(fixtureData.childInputPath, "utf8")).toBe(`${projected.projection}ordinary agent input\n`);

    await started.attached.writeUserLine("/np send task");
    await waitFor(() => outputText().includes("packet_already_sent"));
    await started.attached.writeUserLine("/np send unknown");
    await waitFor(() => outputText().includes("delivery target"));
    deliveries = await loadDeliveryRecords(fixtureData.runRoot, "run_send_task");
    expect(deliveries.status === "ok" ? deliveries.records : []).toHaveLength(1);
    expect(await readFile(fixtureData.childInputPath, "utf8")).not.toContain("/np send");

    await started.attached.writeUserLine("/np status");
    await waitFor(() => outputText().includes("lastDeliveryStatus=sent"));
    expect(outputText()).toContain("delivery status is not proof and not agent acknowledgement");
    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();

    const restoredOutput = new PassThrough();
    const restoredText = collect(restoredOutput);
    const restored = await startInternalAttach({
      manifestPath: fixtureData.manifestPath,
      agentCommand: [process.execPath, "-e", fixtureData.childScript, fixtureData.childInputPath],
      io: { input: new PassThrough(), output: restoredOutput }
    });
    expect(restored.status).toBe("ok");
    if (restored.status !== "ok") return;
    await restored.attached.writeUserLine("/np status");
    await waitFor(() => restoredText().includes("lastDeliveryStatus=sent"));
    expect(restoredText()).toContain("lastDeliveryPacketType=task");
    await restored.attached.writeUserLine("/np exit");
    await restored.attached.wait();
  });

  it("sends a ready repair projection only after explicit repair creation and send", async () => {
    const fixtureData = await fixture("run_send_repair");
    const output = new PassThrough();
    const outputText = collect(output);
    const started = await startInternalAttach({
      manifestPath: fixtureData.manifestPath,
      agentCommand: [process.execPath, "-e", fixtureData.childScript, fixtureData.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    await started.attached.writeUserLine("/np checkpoint");
    await waitFor(() => outputText().includes("normproof checkpoint stored"));
    await started.attached.writeUserLine("/np verify 1");
    await waitFor(() => outputText().includes("normproof verification stored"));
    await started.attached.writeUserLine("/np gate");
    await waitFor(() => outputText().includes("status=repair_required"));
    await started.attached.writeUserLine("/np repair");
    await waitFor(() => outputText().includes("normproof repair packet stored"));
    expect(existsSync(fixtureData.childInputPath)).toBe(false);

    const repairs = await loadStoredRepairRecords(fixtureData.runRoot, "run_send_repair");
    expect(repairs.status).toBe("ok");
    if (repairs.status !== "ok") return;
    const repair = repairs.records.at(-1);
    expect(repair).toBeDefined();
    if (!repair) return;
    const projected = buildRepairProjection(repair.packet);
    expect(projected.status).toBe("ok");
    if (projected.status !== "ok") return;

    await started.attached.writeUserLine("/np send repair");
    await waitFor(() => outputText().includes("deliveryStatus=sent"));
    await waitFor(() => existsSync(fixtureData.childInputPath));
    expect(await readFile(fixtureData.childInputPath, "utf8")).toBe(projected.projection);
    expect(await loadDeliveryRecords(fixtureData.runRoot, "run_send_repair")).toMatchObject({
      status: "ok",
      records: [{ outcome: "sent", attempt: { packetType: "repair" } }]
    });
    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
  });

  it("advances repair control one generation per exact command without executing intents", async () => {
    const repairControl: RepairControlPolicy = {
      maximumRounds: 3,
      maximumElapsedMs: 60_000,
      maximumVerificationDurationMs: 30_000,
      maximumRepeatedGateDecisions: 3,
      maximumConsecutiveNoProgressRounds: 3,
      maximumStorageBytes: 1_000_000,
      approvalBoundary: "before_delivery"
    };
    const fixtureData = await fixture("run_manual_advancement", repairControl);
    const output = new PassThrough();
    const outputText = collect(output);
    const started = await startInternalAttach({
      manifestPath: fixtureData.manifestPath,
      agentCommand: [process.execPath, "-e", fixtureData.childScript, fixtureData.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    await started.attached.writeUserLine("/np checkpoint");
    await waitFor(() => outputText().includes("normproof checkpoint stored"));
    await started.attached.writeUserLine("/np verify 1");
    await waitFor(() => outputText().includes("normproof verification stored"));
    await started.attached.writeUserLine("/np gate");
    await waitFor(() => outputText().includes("status=repair_required"));

    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-16T23:00:00.000Z"));
    await started.attached.writeUserLine("/np start");
    await waitFor(() => outputText().includes("operation=start") && outputText().includes("committedSequence=0"));
    vi.setSystemTime(new Date("2026-07-16T23:00:01.000Z"));
    expect(started.attached.getSession()).toMatchObject({
      repairControlCommittedSequence: 0,
      repairControlStateKind: "initialized",
      proofArtifactsWritten: false
    });
    await started.attached.writeUserLine("/np start");
    await waitFor(() => outputText().includes("reason=repair_control_exists"));
    expect(started.attached.getSession().repairControlCommittedSequence).toBe(0);
    await started.attached.writeUserLine("/np approve");
    await waitFor(() => outputText().includes("operation=approve") && outputText().includes("status=failed"));
    expect(started.attached.getSession().repairControlCommittedSequence).toBe(0);
    await started.attached.writeUserLine("/np next");
    await waitFor(() => outputText().includes("committedSequence=1"));
    expect(started.attached.getSession()).toMatchObject({
      repairControlCommittedSequence: 1,
      repairControlStateKind: "needs_repair"
    });
    expect(existsSync(fixtureData.childInputPath)).toBe(false);
    expect(await loadStoredRepairRecords(fixtureData.runRoot, "run_manual_advancement")).toMatchObject({
      status: "ok",
      records: []
    });

    await started.attached.writeUserLine("/np next");
    await waitFor(() => outputText().includes("reason=repair_packet_missing"));
    expect(started.attached.getSession().repairControlCommittedSequence).toBe(1);
    await started.attached.writeUserLine("/np repair");
    await waitFor(() => outputText().includes("normproof repair packet stored"));
    await started.attached.writeUserLine("/np next");
    await waitFor(() => outputText().includes("committedSequence=2"));
    expect(started.attached.getSession()).toMatchObject({
      repairControlCommittedSequence: 2,
      repairControlStateKind: "approval_required"
    });

    await started.attached.writeUserLine("/np next");
    await waitFor(() => outputText().includes("status=approval_required"));
    expect(outputText()).toContain("nextControl=/np approve");
    expect(started.attached.getSession().repairControlCommittedSequence).toBe(2);
    await started.attached.writeUserLine("/np approve");
    await waitFor(() => outputText().includes("operation=approve") && outputText().includes("committedSequence=3"));
    expect(started.attached.getSession()).toMatchObject({
      repairControlCommittedSequence: 3,
      repairControlStateKind: "delivery_ready"
    });
    expect(existsSync(fixtureData.childInputPath)).toBe(false);

    await started.attached.writeUserLine("/np next");
    await waitFor(() => outputText().includes("reason=delivery_attempt_missing"));
    expect(started.attached.getSession().repairControlCommittedSequence).toBe(3);
    await started.attached.writeUserLine("/np send repair");
    await waitFor(() => outputText().includes("deliveryStatus=sent"));
    await started.attached.writeUserLine("/np next");
    await waitFor(() => outputText().includes("committedSequence=4"));
    expect(started.attached.getSession()).toMatchObject({
      repairControlCommittedSequence: 4,
      repairControlStateKind: "waiting_for_result"
    });
    expect(existsSync(join(fixtureData.runRoot, "repair-result"))).toBe(false);
    expect(existsSync(join(fixtureData.runRoot, "reconciliation"))).toBe(false);

    await started.attached.writeUserLine("/np stop");
    await waitFor(() => outputText().includes("operation=stop") && outputText().includes("committedSequence=5"));
    expect(started.attached.getSession()).toMatchObject({
      status: "attached",
      repairControlCommittedSequence: 5,
      repairControlStateKind: "stopped",
      proofArtifactsWritten: false
    });
    await started.attached.writeUserLine("after stop");
    await waitFor(async () => (await readFile(fixtureData.childInputPath, "utf8")).includes("after stop\n"));
    const childInput = await readFile(fixtureData.childInputPath, "utf8");
    expect(childInput).not.toMatch(/\/np (?:start|next|approve|stop)/);
    await started.attached.writeUserLine("/np next");
    await waitFor(() => outputText().includes("status=terminal"));
    expect(started.attached.getSession().repairControlCommittedSequence).toBe(5);
    expect(outputText()).toContain("executionPerformed=false");
    expect(outputText()).toContain("proofTruth=false");
    expect(outputText()).toContain("finalizationAllowed=false");
    expect(existsSync(join(fixtureData.runRoot, "verdict.json"))).toBe(false);
    expect(existsSync(join(fixtureData.runRoot, "ledger.json"))).toBe(false);

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
  }, 30_000);

  it("rejects malformed repair control commands and start without policy before mutation", async () => {
    const fixtureData = await fixture("run_advancement_rejected");
    const output = new PassThrough();
    const outputText = collect(output);
    const started = await startInternalAttach({
      manifestPath: fixtureData.manifestPath,
      agentCommand: [process.execPath, "-e", fixtureData.childScript, fixtureData.childInputPath],
      io: { input: new PassThrough(), output }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    for (const command of ["start", "next", "approve", "stop", "execute"]) {
      await started.attached.writeUserLine(`/np ${command} extra`);
    }
    await waitFor(() => (outputText().match(/reason=repair_control_command_invalid/g) ?? []).length === 5);
    expect(existsSync(join(fixtureData.runRoot, "repair-control"))).toBe(false);
    await started.attached.writeUserLine("/np run extra");
    await waitFor(() => outputText().includes("stopReason=command_invalid"));
    expect(existsSync(join(fixtureData.runRoot, "repair-control"))).toBe(false);
    await started.attached.writeUserLine("/np");
    await waitFor(() => outputText().includes("error: unknown /np command; supported:"));
    expect(existsSync(join(fixtureData.runRoot, "repair-control"))).toBe(false);
    expect(existsSync(fixtureData.childInputPath)).toBe(false);
    await started.attached.writeUserLine("/np start");
    await waitFor(() => outputText().includes("reason=repair_control_not_configured"));
    expect(existsSync(join(fixtureData.runRoot, "repair-control"))).toBe(false);
    expect(existsSync(fixtureData.childInputPath)).toBe(false);

    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
  });

  it("rejects invalid partial delivery records before child spawn", async () => {
    const fixtureData = await fixture("run_invalid_delivery_restore");
    const first = await startInternalAttach({
      manifestPath: fixtureData.manifestPath,
      agentCommand: [process.execPath, "-e", fixtureData.childScript, fixtureData.childInputPath],
      io: { input: new PassThrough(), output: new PassThrough() }
    });
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;
    await first.attached.writeUserLine("/np exit");
    await first.attached.wait();

    const deliveryDir = join(fixtureData.runRoot, "delivery", "delivery_result_only");
    await mkdir(deliveryDir, { recursive: true });
    await writeFile(join(deliveryDir, "result.json"), `${JSON.stringify({
      deliveryId: "delivery_result_only",
      runId: "run_invalid_delivery_restore",
      sessionId: "session_missing",
      status: "sent",
      completedAt: "2026-07-11T00:00:00.000Z",
      proofEvidence: false,
      proofTruth: false
    }, null, 2)}\n`);
    let spawned = false;
    const second = await startInternalAttach({
      manifestPath: fixtureData.manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: () => {
        spawned = true;
        throw new Error("must not spawn");
      }
    });
    expect(second).toMatchObject({ status: "failed", reason: "delivery_result_without_attempt" });
    expect(spawned).toBe(false);
  });
});
