import { EventEmitter } from "node:events";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Writable } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import { sendPacketToChild } from "../../../src/adapters/cli-supervisor/packet-delivery/send.js";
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
  const session = markAttached(createSession({
    sessionId: "session_send_records",
    runId: manifest.taskId,
    agentCommand: ["fake-agent"],
    workspaceRoot,
    runRoot
  }));
  const ownership = {
    runId: manifest.taskId,
    sessionId: session.sessionId,
    childProcessId: 12345
  };
  return { workspaceRoot, runRoot, session, ownership };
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
    }
  });

  it("records child settlement during backpressure as a failed result", async () => {
    const fixture = await setup();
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
    await Promise.resolve();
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
  });
});
