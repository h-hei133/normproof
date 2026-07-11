import { EventEmitter } from "node:events";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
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
    const status = await handleControlCommand(quarantined, {
      kind: "control",
      command: "/np",
      args: ["status"],
      raw: "/np status"
    });
    expect(status.messages[0]).toContain("childInputQuarantined=true");
    expect(status.shouldStopInput).toBe(false);

    const exit = await handleControlCommand(quarantined, {
      kind: "control",
      command: "/np",
      args: ["exit"],
      raw: "/np exit"
    });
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

  it("unknown delivery quarantines live session: blocks send and ordinary input; keeps status and exit", async () => {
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
    const lease = await acquireSessionLease({ runRoot, runId: manifest.taskId });
    expect(lease.status).toBe("ok");
    if (lease.status !== "ok") return;
    expect((await bindSessionLeaseChildProcess(lease.lease, process.pid)).status).toBe("updated");

    const childStdin = new EventEmitter() as Writable;
    Object.assign(childStdin, {
      destroyed: false,
      writableEnded: false,
      writable: true,
      write: () => false,
      end: () => undefined
    });
    childStdin.on("error", () => undefined);

    const fakeChild = {
      pid: process.pid,
      killed: false,
      stdin: childStdin,
      stdout: new PassThrough(),
      stderr: new PassThrough(),
      kill: () => true,
      on: (event: string, handler: (...args: unknown[]) => void) => {
        if (event === "close") {
          // no-op until dispose
        }
        void handler;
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
      deliveryOwnership: ownership,
      writeDeadlineMs: 25,
      spawnAgent: () => fakeChild as never,
      io: { input: new PassThrough(), output }
    });

    await attached.writeUserLine("/np send task");
    const started = Date.now();
    while (Date.now() - started < 5000 && !text.includes("write_outcome_unknown")) {
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(text).toContain("write_outcome_unknown");
    expect(attached.getSession().childInputQuarantined).toBe(true);
    expect(attached.getSession().lastDeliveryStatus).toBe("unknown");

    const beforeRecords = await loadDeliveryRecords(runRoot, manifest.taskId);
    expect(beforeRecords).toMatchObject({
      status: "ok",
      records: [{ outcome: "unknown", result: null }]
    });

    await attached.writeUserLine("ordinary agent line");
    await attached.writeUserLine("/np send task");
    await attached.writeUserLine("/np checkpoint");
    await new Promise((r) => setTimeout(r, 20));
    expect(text).toContain("child input is quarantined");
    expect(await loadDeliveryRecords(runRoot, manifest.taskId)).toEqual(beforeRecords);
    expect(attached.getSession().checkpointCount).toBe(0);

    await attached.writeUserLine("/np status");
    await new Promise((r) => setTimeout(r, 20));
    expect(text).toContain("childInputQuarantined=true");
    expect(text).toContain("partial packet input cannot be ruled out");

    await attached.writeUserLine("/np exit");
    const session = await attached.wait();
    expect(session.status).toMatch(/exited|failed|exiting/);
    await releaseSessionLease(lease.lease);
  });
});


