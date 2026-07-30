import { EventEmitter } from "node:events";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough, type Writable } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import { attachSupervisor } from "../../../src/adapters/cli-supervisor/supervisor.js";
import {
  createSession,
  markAttached,
  quarantineChildInput,
  recordDeliveryResult
} from "../../../src/adapters/cli-supervisor/session.js";
import { renderControlError, renderStatus } from "../../../src/adapters/cli-supervisor/control-output.js";
import { handleControlCommand } from "../../../src/adapters/cli-supervisor/command-handler.js";
import {
  acquireSessionLease,
  bindSessionLeaseChildProcess,
  releaseSessionLease
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";
import { loadDeliveryRecords } from "../../../src/runtime/agent-delivery/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import { createBoundRunFixture } from "./active-run-fixture.js";

const roots: string[] = [];
const manifestHash = "d".repeat(64);

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("unknown delivery child-input quarantine", () => {
  it("sets in-memory quarantine only when delivery status is unknown", () => {
    const base = markAttached(createSession({ agentCommand: ["echo"] }));
    expect(base.childInputQuarantined).toBe(false);

    const sent = recordDeliveryResult(base, {
      deliveryId: "delivery_sent",
      packetType: "task",
      deliveryStatus: "sent"
    });
    expect(sent.childInputQuarantined).toBe(false);

    const failed = recordDeliveryResult(base, {
      deliveryId: "delivery_failed",
      packetType: "task",
      deliveryStatus: "failed"
    });
    expect(failed.childInputQuarantined).toBe(false);

    const unknown = recordDeliveryResult(base, {
      deliveryId: "delivery_unknown",
      packetType: "task",
      deliveryStatus: "unknown"
    });
    expect(unknown.childInputQuarantined).toBe(true);
    expect(unknown.lastDeliveryStatus).toBe("unknown");
    expect(unknown.proofArtifactsWritten).toBe(false);
  });

  it("status describes quarantine and partial input uncertainty", () => {
    const session = quarantineChildInput(
      recordDeliveryResult(markAttached(createSession({ agentCommand: ["echo"] })), {
        deliveryId: "delivery_unknown",
        packetType: "repair",
        deliveryStatus: "unknown"
      })
    );
    const status = renderStatus(session);
    expect(status).toContain("childInputQuarantined=true");
    expect(status).toContain("partial packet input cannot be ruled out");
    expect(status).toContain("only status and exit");
    expect(status).toContain("not proof");
  });

  it("handleControlCommand still allows status and exit while quarantined", async () => {
    const quarantined = quarantineChildInput(markAttached(createSession({ agentCommand: ["echo"] })));
    const status = await handleControlCommand(quarantined, { operation: "status", output: "completed" });
    expect(status.messages[0]).toContain("childInputQuarantined=true");
    expect(status.messages[0]).toContain("repairControlReadinessKind=none");
    expect(status.shouldStopInput).toBe(false);

    const exit = await handleControlCommand(quarantined, { operation: "exit", output: "completed" });
    expect(exit.shouldStopInput).toBe(true);
    expect(exit.session.status).toBe("exiting");
  });

  it("quarantine rejection message is non-proof and names allowed controls", () => {
    const message = renderControlError("child_input_quarantined");
    expect(message).toContain("/np status");
    expect(message).toContain("/np exit");
    expect(message).toContain("partial packet input cannot be ruled out");
    expect(message).toContain("not proof truth");
    expect(message).not.toMatch(/diff --git|"stdout"|secret/);
  });

  it("a newly created session does not inherit quarantine from durable unknown summary", () => {
    // Restored process projection may include lastDeliveryStatus=unknown without quarantine.
    const restored = createSession({
      agentCommand: ["echo"],
      processProjection: {
        durableStateRestored: true,
        checkpointCount: 0,
        lastCheckpoint: null,
        lastVerificationCommandId: null,
        lastVerificationRecordId: null,
        lastVerificationId: null,
        lastGateStatus: null,
        lastGateId: null,
        lastRepairPacketId: null,
        lastDeliveryId: "delivery_old_unknown",
        lastDeliveryPacketType: "task",
        lastDeliveryStatus: "unknown",
        proofArtifactsWritten: false
      }
    });
    expect(restored.lastDeliveryStatus).toBe("unknown");
    expect(restored.childInputQuarantined).toBe(false);
    expect(restored.durableStateRestored).toBe(true);
  });

  it("keeps unknown-delivery quarantine when durable projection fails", async () => {
    const workspaceRoot = await mkdtemp(join(tmpdir(), "np-quarantine-"));
    roots.push(workspaceRoot);
    const runRoot = join(workspaceRoot, "run");
    await mkdir(runRoot, { recursive: true });
    const manifest: TaskManifest = {
      version: "0.5",
      taskId: "run_quarantine",
      mode: "software-dev",
      goal: "Quarantine after unknown delivery.",
      workspace: ".",
      allowsMutation: true,
      verification: { required: true, commands: [["npm", "run", "typecheck"]] },
      constraints: { allowedPaths: ["src/**"], forbiddenPaths: ["src/contracts/**"] }
    };
    expect((await initializeStoredTaskRecord({ runRoot, manifest, manifestHash })).status).toBe("ok");
    const bound = await createBoundRunFixture({
      runRoot,
      runId: manifest.taskId,
      manifest,
      manifestHash
    });
    const lease = await acquireSessionLease({ runRoot, runId: manifest.taskId });
    expect(lease.status).toBe("ok");
    if (lease.status !== "ok") return;
    expect((await bindSessionLeaseChildProcess(lease.lease, process.pid)).status).toBe("updated");

    let writeCount = 0;
    const childStdin = new EventEmitter() as Writable;
    Object.assign(childStdin, {
      destroyed: false,
      writableEnded: false,
      writable: true,
      write: () => {
        writeCount += 1;
        return false;
      },
      end: () => undefined
    });
    childStdin.on("error", () => undefined);

    let closeHandler: ((code: number | null, signal: NodeJS.Signals | null) => void) | null = null;
    const fakeChild = {
      pid: 999999,
      killed: false,
      stdin: childStdin,
      stdout: new PassThrough(),
      stderr: new PassThrough(),
      kill: () => {
        queueMicrotask(() => closeHandler?.(0, null));
        return true;
      },
      on: (event: string, handler: (...args: unknown[]) => void) => {
        if (event === "close") {
          closeHandler = handler as (code: number | null, signal: NodeJS.Signals | null) => void;
        }
        return fakeChild;
      },
      off: (event: string, handler: (...args: unknown[]) => void) => {
        if (event === "close" && closeHandler === handler) closeHandler = null;
        return fakeChild;
      }
    };

    const output = new PassThrough();
    let text = "";
    output.on("data", (chunk) => {
      text += chunk.toString();
    });
    const ownership = {
      runId: manifest.taskId,
      sessionId: lease.lease.record.sessionId,
      leaseToken: lease.lease.record.leaseToken,
      childProcessId: process.pid
    };
    const attached = attachSupervisor({
      agentCommand: ["fake-agent"],
      sessionId: lease.lease.record.sessionId,
      runId: manifest.taskId,
      workspaceRoot,
      runRoot,
      taskManifestHash: manifestHash,
      runNormContext: bound.normContext,
      activeRunBinding: bound.activeRunBinding,
      profileResourceRoot: bound.profileResourceRoot,
      deliveryOwnership: ownership,
      writeDeadlineMs: 25,
      spawnAgent: () => fakeChild as never,
      io: { input: new PassThrough(), output }
    });

    await attached.writeUserLine("/np send task");
    const started = Date.now();
    while (Date.now() - started < 1000 && !text.includes("normproof packet delivery unknown")) {
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(text).toContain("normproof packet delivery unknown");
    expect(text).toContain("reason=write_outcome_unknown");
    expect(text).toContain("packetType=task");
    expect(text).toContain("deliveryStatus=unknown");
    expect(text).toContain("partial child input cannot be ruled out");
    expect(attached.getSession().childInputQuarantined).toBe(true);
    expect(attached.getSession().lastDeliveryStatus).toBe("unknown");
    expect(attached.getSession().durableStateValid).toBe(true);
    expect(attached.getSession().mutationsBlocked).toBe(false);
    expect(
      JSON.parse(await readFile(join(runRoot, "session-lease.json"), "utf8"))
    ).toMatchObject({ leaseToken: lease.lease.leaseToken });

    const beforeRecords = await loadDeliveryRecords(runRoot, manifest.taskId);
    expect(beforeRecords).toMatchObject({
      status: "ok",
      records: [{ outcome: "unknown", result: null }]
    });

    const writesAfterDelivery = writeCount;
    await attached.writeUserLine("ordinary agent line");
    await attached.writeUserLine("/np send task");
    await attached.writeUserLine("/np checkpoint");
    for (const command of ["start", "next", "approve", "stop", "execute"]) {
      await attached.writeUserLine(`/np ${command}`);
    }
    await new Promise((r) => setTimeout(r, 20));
    expect(writeCount).toBe(writesAfterDelivery);
    expect((text.match(/error: child input is quarantined after unknown delivery/g) ?? [])).toHaveLength(8);
    expect(text).not.toMatch(/operation=(?:start|next|approve|stop|execute)/);
    expect(await loadDeliveryRecords(runRoot, manifest.taskId)).toEqual(beforeRecords);
    expect(attached.getSession().checkpointCount).toBe(0);

    await mkdir(join(runRoot, "gate"), { recursive: true });
    await writeFile(join(runRoot, "gate", "unexpected.txt"), "invalid layout\n", "utf8");
    const invalid = await handleControlCommand(
      attached.getSession(),
      {
        operation: "send",
        packetType: "task",
        output: "completed", result: {
          status: "failed",
          reason: "write_outcome_unknown",
          message: "child input write outcome is unknown",
          delivery: {
            deliveryId: "delivery_unknown_projection",
            packetType: "task",
            deliveryStatus: "unknown"
          },
          proofEvidence: false
        } as never
      }
    );
    expect(invalid.messages[0]).toContain("normproof durable state invalid");
    expect(invalid.messages[0]).toContain("operationOutcome=unknown");
    expect(invalid.session.childInputQuarantined).toBe(true);
    expect(invalid.session.lastDeliveryStatus).toBe("unknown");
    expect(invalid.session.durableStateValid).toBe(false);
    expect(invalid.session.mutationsBlocked).toBe(true);

    const status = await handleControlCommand(
      invalid.session,
      { operation: "status", output: "completed" }
    );
    expect(status.messages[0]).toContain("childInputQuarantined=true");
    expect(status.messages[0]).toContain("durableStateValid=false");

    await attached.writeUserLine("/np exit");
    const session = await attached.wait();
    expect(session.status).toMatch(/exited|failed|exiting/);
    await releaseSessionLease(lease.lease);
  });
});
