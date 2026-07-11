import { EventEmitter } from "node:events";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Writable } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import { sendPacketToChild } from "../../../src/adapters/cli-supervisor/packet-delivery/send.js";
import {
  acquireSessionLease,
  bindSessionLeaseChildProcess,
  releaseSessionLease
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";
import { createSession, markAttached } from "../../../src/adapters/cli-supervisor/session.js";
import { loadDeliveryRecords } from "../../../src/runtime/agent-delivery/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";

const roots: string[] = [];
const manifestHash = "8".repeat(64);

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function setup() {
  const workspaceRoot = await mkdtemp(join(tmpdir(), "normproof-send-records-"));
  roots.push(workspaceRoot);
  const runRoot = join(workspaceRoot, "run");
  await mkdir(runRoot, { recursive: true });
  const manifest: TaskManifest = {
    version: "0.5",
    taskId: "run_send_records",
    mode: "software-dev",
    goal: "Record child input failures.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: true, commands: [["npm", "run", "typecheck"]] },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: ["src/contracts/**"] }
  };
  const stored = await initializeStoredTaskRecord({ runRoot, manifest, manifestHash });
  expect(stored.status).toBe("ok");
  const acquired = await acquireSessionLease({ runRoot, runId: manifest.taskId });
  expect(acquired.status).toBe("ok");
  if (acquired.status !== "ok") throw new Error("lease setup failed");
  const childProcessId = process.pid;
  const bound = await bindSessionLeaseChildProcess(acquired.lease, childProcessId);
  expect(bound.status).toBe("updated");
  const session = markAttached(createSession({
    sessionId: acquired.lease.record.sessionId,
    runId: manifest.taskId,
    agentCommand: ["fake-agent"],
    workspaceRoot,
    runRoot
  }));
  const ownership = {
    runId: manifest.taskId,
    sessionId: acquired.lease.record.sessionId,
    leaseToken: acquired.lease.record.leaseToken,
    childProcessId
  };
  return {
    workspaceRoot,
    runRoot,
    session,
    ownership,
    lease: acquired.lease,
    async cleanupLease() {
      await releaseSessionLease(acquired.lease);
    }
  };
}

function streamWithWrite(write: (...args: never[]) => boolean): Writable {
  const stream = new EventEmitter() as Writable;
  Object.assign(stream, { destroyed: false, writableEnded: false, writable: true, write });
  return stream;
}

describe("packet send result recording", () => {
  it("records closed, synchronous, and callback input failures as failed results", async () => {
    const cases: Array<{ stdin: Writable | null; reason: string }> = [
      { stdin: null, reason: "child_input_closed" },
      {
        stdin: streamWithWrite((() => { throw new Error("sync failure"); }) as never),
        reason: "child_input_error"
      },
      {
        stdin: streamWithWrite(((_text: string, done: (error?: Error) => void) => {
          queueMicrotask(() => done(new Error("callback failure")));
          return true;
        }) as never),
        reason: "child_input_error"
      }
    ];
    for (const testCase of cases) {
      const fixture = await setup();
      try {
        const result = await sendPacketToChild({
          packetType: "task",
          ...fixture,
          manifestHash,
          stdin: testCase.stdin,
          childInputAvailable: true
        });
        expect(result).toMatchObject({
          status: "failed",
          reason: testCase.reason,
          delivery: { deliveryStatus: "failed" }
        });
        expect(await loadDeliveryRecords(fixture.runRoot, fixture.session.runId)).toMatchObject({
          status: "ok",
          records: [{ outcome: "failed", result: { errorCode: testCase.reason } }]
        });
      } finally {
        await fixture.cleanupLease();
      }
    }
  });

  it("records child settlement during backpressure as a failed result", async () => {
    const fixture = await setup();
    try {
      const stdin = streamWithWrite((() => false) as never);
      const settlement = new AbortController();
      const pending = sendPacketToChild({
        packetType: "task",
        ...fixture,
        manifestHash,
        stdin,
        settlementSignal: settlement.signal,
        childInputAvailable: true
      });
      // Wait until the attempt exists so abort settles the in-flight write, not pre-attempt rejection.
      const started = Date.now();
      while (Date.now() - started < 5000) {
        const loaded = await loadDeliveryRecords(fixture.runRoot, fixture.session.runId);
        if (loaded.status === "ok" && loaded.records.length > 0) break;
        await new Promise((r) => setTimeout(r, 5));
      }
      settlement.abort();

      expect(await pending).toMatchObject({
        status: "failed",
        reason: "child_settlement_started",
        delivery: { deliveryStatus: "failed" }
      });
      expect(await loadDeliveryRecords(fixture.runRoot, fixture.session.runId)).toMatchObject({
        status: "ok",
        records: [{ outcome: "failed", result: { errorCode: "child_settlement_started" } }]
      });
    } finally {
      await fixture.cleanupLease();
    }
  });

  it("does not create an attempt when child settlement starts before attempt creation", async () => {
    const fixture = await setup();
    const settlement = new AbortController();
    settlement.abort();

    const result = await sendPacketToChild({
      packetType: "task",
      ...fixture,
      manifestHash,
      stdin: streamWithWrite((() => true) as never),
      settlementSignal: settlement.signal,
      childInputAvailable: true
    });

    // Eligibility or pre-attempt guard rejects without writing delivery records.
    expect(result.status).toBe("failed");
    if (result.status !== "failed") return;
    expect(["delivery_not_allowed", "child_unavailable"]).toContain(result.reason);
    expect(result).not.toHaveProperty("delivery");
    expect(await loadDeliveryRecords(fixture.runRoot, fixture.session.runId)).toEqual({
      status: "ok",
      records: []
    });
    await fixture.cleanupLease();
  });

  it("keeps unknown attempt-only after a late stdin error without result.json", async () => {
    const fixture = await setup();
    try {
      const stdin = streamWithWrite((() => false) as never);
      const pending = sendPacketToChild({
        packetType: "task",
        ...fixture,
        manifestHash,
        stdin,
        childInputAvailable: true,
        writeDeadlineMs: 20
      });
      const result = await pending;
      expect(result).toMatchObject({
        status: "failed",
        reason: "write_outcome_unknown",
        delivery: { deliveryStatus: "unknown" }
      });
      const before = await loadDeliveryRecords(fixture.runRoot, fixture.session.runId);
      expect(before).toMatchObject({
        status: "ok",
        records: [{ outcome: "unknown", result: null }]
      });
      if (before.status !== "ok") return;
      // Lifecycle-style absorber: late error must not rewrite unknown or invent result.json.
      stdin.on("error", () => undefined);
      stdin.emit("error", new Error("late child input error"));
      await new Promise((r) => setTimeout(r, 10));
      const after = await loadDeliveryRecords(fixture.runRoot, fixture.session.runId);
      expect(after).toEqual(before);
      await expect(readFile(before.records[0]!.resultPath, "utf8")).rejects.toMatchObject({
        code: "ENOENT"
      });
    } finally {
      await fixture.cleanupLease();
    }
  });

  it("keeps a sent result immutable after a late stdin error", async () => {
    const fixture = await setup();
    try {
      const stdin = streamWithWrite(((_text: string, done: (error?: Error) => void) => {
        queueMicrotask(() => done());
        return true;
      }) as never);
      const result = await sendPacketToChild({
        packetType: "task",
        ...fixture,
        manifestHash,
        stdin,
        childInputAvailable: true
      });
      expect(result).toMatchObject({ status: "ok", delivery: { deliveryStatus: "sent" } });
      const before = await loadDeliveryRecords(fixture.runRoot, fixture.session.runId);
      expect(before).toMatchObject({
        status: "ok",
        records: [{ outcome: "sent" }]
      });
      stdin.on("error", () => undefined);
      stdin.emit("error", new Error("late after sent"));
      await new Promise((r) => setTimeout(r, 10));
      expect(await loadDeliveryRecords(fixture.runRoot, fixture.session.runId)).toEqual(before);
    } finally {
      await fixture.cleanupLease();
    }
  });

  it("rejects ownership failures before creating any delivery record", async () => {
    const fixture = await setup();
    try {
      await releaseSessionLease(fixture.lease);
      const result = await sendPacketToChild({
        packetType: "task",
        ...fixture,
        manifestHash,
        stdin: streamWithWrite((() => true) as never),
        childInputAvailable: true
      });
      expect(result).toMatchObject({
        status: "failed",
        reason: "lease_missing"
      });
      expect(result).not.toHaveProperty("delivery");
      expect(await loadDeliveryRecords(fixture.runRoot, fixture.session.runId)).toMatchObject({
        status: "ok",
        records: []
      });
    } finally {
      // lease already released
    }
  });

  it("leaves attempt-only storage for write deadline unknown and blocks same-session resend", async () => {
    const fixture = await setup();
    try {
      const stdin = streamWithWrite((() => false) as never);
      const result = await sendPacketToChild({
        packetType: "task",
        ...fixture,
        manifestHash,
        stdin,
        childInputAvailable: true,
        writeDeadlineMs: 20
      });
      expect(result).toMatchObject({
        status: "failed",
        reason: "write_outcome_unknown",
        delivery: { deliveryStatus: "unknown" }
      });
      const loaded = await loadDeliveryRecords(fixture.runRoot, fixture.session.runId);
      expect(loaded.status).toBe("ok");
      if (loaded.status !== "ok") return;
      expect(loaded.records).toHaveLength(1);
      expect(loaded.records[0]!.outcome).toBe("unknown");
      expect(loaded.records[0]!.result).toBeNull();
      await expect(readFile(loaded.records[0]!.resultPath, "utf8")).rejects.toMatchObject({
        code: "ENOENT"
      });

      const resend = await sendPacketToChild({
        packetType: "task",
        ...fixture,
        manifestHash,
        stdin: streamWithWrite((() => true) as never),
        childInputAvailable: true
      });
      expect(resend).toMatchObject({
        status: "failed",
        reason: "packet_delivery_unknown"
      });
    } finally {
      await fixture.cleanupLease();
    }
  });

  it("rejects host mismatch before creating a delivery attempt", async () => {
    const fixture = await setup();
    try {
      const stored = JSON.parse(await readFile(join(fixture.runRoot, "session-lease.json"), "utf8"));
      await writeFile(
        join(fixture.runRoot, "session-lease.json"),
        `${JSON.stringify({ ...stored, hostName: "another-host" }, null, 2)}\n`
      );
      const result = await sendPacketToChild({
        packetType: "task",
        ...fixture,
        manifestHash,
        stdin: streamWithWrite((() => true) as never),
        childInputAvailable: true
      });
      expect(result).toMatchObject({
        status: "failed",
        reason: "host_mismatch"
      });
      expect(result).not.toHaveProperty("delivery");
      expect(await loadDeliveryRecords(fixture.runRoot, fixture.session.runId)).toEqual({
        status: "ok",
        records: []
      });
    } finally {
      await fixture.cleanupLease();
    }
  });
});
