import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PassThrough, Writable } from "node:stream";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { afterEach, describe, expect, it } from "vitest";
import { attachSupervisor } from "../../../src/adapters/cli-supervisor/supervisor.js";
import { createLocalControlServer } from "../../../src/adapters/cli-supervisor/local-control/server.js";
import { runLocalControlClient } from "../../../src/adapters/cli-supervisor/local-control/client.js";

const TSX_CLI = resolve(process.cwd(), "node_modules/tsx/dist/cli.mjs");
const ECHO_AGENT = resolve(process.cwd(), "test/fixtures/cli-supervisor/echo-agent.ts");

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

function collect(stream: PassThrough): { text: () => string } {
  let raw = "";
  stream.on("data", (chunk: Buffer | string) => {
    raw += typeof chunk === "string" ? chunk : chunk.toString("utf8");
  });
  return {
    text: () => raw
  };
}

async function waitFor(predicate: () => boolean, timeoutMs = 3000): Promise<void> {
  const started = Date.now();
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) {
      throw new Error("timed out waiting for condition");
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 20));
  }
}

describe("cli-supervisor shell", () => {
  it("pauses child output until a backpressured destination drains", async () => {
    class FakeChild extends EventEmitter {
      stdin = new PassThrough();
      stdout = new PassThrough();
      stderr = new PassThrough();
      killed = false;
      kill(): boolean {
        this.killed = true;
        return true;
      }
    }
    let releaseWrite!: () => void;
    const destination = new Writable({
      highWaterMark: 1,
      write(_chunk, _encoding, callback) {
        releaseWrite = callback;
      }
    });
    const child = new FakeChild();
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      installProcessSignalHandlers: false,
      agentCommand: ["fake-agent"],
      io: {
        input: new PassThrough(),
        output: new PassThrough(),
        childOutput: destination
      },
      spawnAgent: () => child as unknown as ChildProcessWithoutNullStreams
    });

    child.stdout.write("output");
    expect(child.stdout.isPaused()).toBe(true);
    releaseWrite();
    await waitFor(() => !child.stdout.isPaused());

    child.emit("close", 0, null);
    await attached.wait();
    attached.dispose();
  });

  it("rejects malformed controls before ownership and child input", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const attached = attachSupervisor({
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      sessionId: "session_malformed_order",
      runId: "run_malformed_order",
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    await attached.writeUserLine("/np checkpoint extra");
    await attached.writeUserLine("/np verify");
    await attached.writeUserLine("/np start extra");
    await attached.writeUserLine("/np run extra");
    await waitFor(() => collected.text().includes("stopReason=command_invalid"));

    expect(collected.text()).toContain("unknown /np command: /np checkpoint extra");
    expect(collected.text()).toContain("/np verify requires a command id");
    expect(collected.text()).toContain("reason=repair_control_command_invalid");
    expect(collected.text()).not.toContain("reason=ownership_missing");
    expect(collected.text()).not.toMatch(/echo:\/np/);
    expect(attached.getSession()).toMatchObject({
      checkpointCount: 0,
      proofArtifactsWritten: false
    });

    await attached.writeUserLine("/np exit");
    await attached.wait();
    attached.dispose();
  }, 15_000);

  it("preserves agent input/output, intercepts /np commands, and never writes proof artifacts", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const workDir = await mkdtemp(join(tmpdir(), "normproof-supervisor-"));
    tempDirs.push(workDir);

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      sessionId: "session_shell",
      runId: "run_shell",
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));

    await attached.writeUserLine("hello agent");
    await waitFor(() => collected.text().includes("echo:hello agent"));

    await attached.writeUserLine("/np status");
    await waitFor(() => collected.text().includes("normproof supervisor status"));
    expect(collected.text()).toContain("sessionId=session_shell");
    expect(collected.text()).toContain("proofArtifactsWritten=false");

    await attached.writeUserLine("/np checkpoint");
    await waitFor(() => collected.text().includes("normproof checkpoint failed"));
    expect(collected.text()).toMatch(/workspaceRoot is required|workspace_root_missing/);
    expect(attached.getSession().checkpointCount).toBe(0);

    await attached.writeUserLine("/np gate");
    await waitFor(() => collected.text().includes("verification configuration is not configured"));
    await attached.writeUserLine("/np finalize");
    await waitFor(() => collected.text().includes("unknown /np command: /np finalize"));

    // Control lines must not be echoed by the fixture agent.
    expect(collected.text()).not.toContain("echo:/np status");
    expect(collected.text()).not.toContain("echo:/np checkpoint");
    expect(collected.text()).not.toContain("echo:/np gate");
    expect(collected.text()).not.toContain("echo:/np finalize");

    await attached.writeUserLine("/np exit");
    const finalSession = await attached.wait();
    expect(finalSession.status).toBe("exited");
    expect(finalSession.proofArtifactsWritten).toBe(false);
    expect(existsSync(join(workDir, "verdict.json"))).toBe(false);
    expect(existsSync(join(workDir, "ledger.json"))).toBe(false);
    expect(existsSync(join(process.cwd(), "verdict.json"))).toBe(false);
    expect(existsSync(join(process.cwd(), "ledger.json"))).toBe(false);

    attached.dispose();
  }, 15000);

  it("uses owner-local control through the attached Supervisor and shutdown path", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-supervisor-local-control-"));
    tempDirs.push(root);
    const runRoot = join(root, "run");
    const runtime = join(root, "runtime");
    await import("node:fs/promises").then(async ({ mkdir, chmod }) => {
      await mkdir(runRoot);
      await mkdir(runtime);
      await chmod(runtime, 0o700);
    });
    const server = await createLocalControlServer({
      runRoot,
      runId: "run_local_shell",
      sessionId: "session_local_shell",
      runtimeDirectory: runtime,
      handler: async () => {
        throw new Error("placeholder local handler must be replaced by attachSupervisor");
      }
    });
    const output = new PassThrough();
    const collected = collect(output);
    let attached: ReturnType<typeof attachSupervisor> | undefined;
    try {
      attached = attachSupervisor({
        allowMissingOwnershipForTests: true,
        installProcessSignalHandlers: false,
        agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
        sessionId: "session_local_shell",
        runId: "run_local_shell",
        io: { input: new PassThrough(), output },
        localControlServer: server
      });

      await waitFor(() => collected.text().includes("echo-agent ready"));
      const status = await runLocalControlClient({
        runRoot,
        runId: "run_local_shell",
        supervisorCommand: ["/np", "status"]
      });
      expect(status).toMatchObject({ status: "completed", operation: "status" });
      expect(collected.text()).not.toContain("status=attached");

      const exit = await runLocalControlClient({
        runRoot,
        runId: "run_local_shell",
        supervisorCommand: ["/np", "exit"]
      });
      expect(exit).toMatchObject({ status: "completed", operation: "exit" });
      expect((await attached.wait()).status).toBe("exited");
      expect(existsSync(server.descriptorPath)).toBe(false);
      expect(existsSync(server.socketPath)).toBe(false);
    } finally {
      attached?.dispose();
      await server.close();
    }
  }, 15000);

  it("handles agent process exit after stdin close", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      io: { input, output }
    });

    await waitFor(() => collected.text().includes("echo-agent ready"));
    input.end();
    const session = await attached.wait();
    expect(session.status).toBe("exited");
    expect(session.agentExitCode).toBe(0);
    expect(session.proofArtifactsWritten).toBe(false);
    attached.dispose();
  }, 15000);

  it("handles agent launch failure in a controlled way", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [process.execPath, TSX_CLI, ECHO_AGENT],
      io: { input, output },
      spawnAgent: () => {
        throw new Error("simulated spawn failure");
      }
    });

    const session = await attached.wait();
    expect(session.status).toBe("failed");
    expect(session.lastError).toContain("simulated spawn failure");
    expect(collected.text()).toContain("launch failed");
    expect(session.proofArtifactsWritten).toBe(false);
    attached.dispose();
  });

  it("rejects an invalid operation settlement interval before child spawn", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    let spawned = false;
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: ["fake-agent"],
      io: { input, output },
      controlOperationSettlementMs: 0,
      spawnAgent: () => {
        spawned = true;
        throw new Error("must not spawn");
      }
    });

    expect((await attached.wait()).status).toBe("failed");
    expect(spawned).toBe(false);
    expect(collected.text()).toContain("configuration failed");
  });

  it("handles spawn error events without writing proof artifacts", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);

    class FakeChild extends EventEmitter {
      stdin = new PassThrough();
      stdout = new PassThrough();
      stderr = new PassThrough();
      killed = false;
      kill(): boolean {
        this.killed = true;
        return true;
      }
    }

    const spawnedChildren: FakeChild[] = [];
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: ["fake-agent"],
      io: { input, output },
      spawnAgent: () => {
        const child = new FakeChild();
        spawnedChildren.push(child);
        queueMicrotask(() => {
          child.emit("error", new Error("spawn ENOENT"));
        });
        return child as unknown as ChildProcessWithoutNullStreams;
      }
    });

    const session = await attached.wait();
    expect(session.status).toBe("failed");
    expect(session.lastError).toContain("spawn ENOENT");
    expect(collected.text()).toContain("agent error");
    expect(session.proofArtifactsWritten).toBe(false);
    expect(attached.getSettlement?.()).toMatchObject({
      status: "confirmed",
      kind: "process_absent",
      processMayExist: false,
      ownership: "release_allowed"
    });
    expect(spawnedChildren[0]?.stdin.listenerCount("error")).toBe(0);
    attached.dispose();
  });

  it("keeps real missing-binary launch failure as failed after error+close", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    const missingBinary = resolve(process.cwd(), "test/fixtures/cli-supervisor/definitely-missing-agent-binary");

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: [missingBinary],
      sessionId: "session_missing",
      runId: "run_missing",
      io: { input, output }
    });

    const waited = await attached.wait();
    // Allow a late close event after wait resolves.
    await new Promise((resolveWait) => setTimeout(resolveWait, 50));
    const current = attached.getSession();

    expect(waited.status).toBe("failed");
    expect(current.status).toBe("failed");
    expect(current.lastError).toBeTruthy();
    expect(String(current.lastError)).toMatch(/ENOENT|not found|spawn/i);
    expect(collected.text()).toMatch(/agent error|launch failed/);
    expect(current.proofArtifactsWritten).toBe(false);
    // Must not be rewritten by the subsequent close event.
    expect(current.status).not.toBe("exited");
    attached.dispose();
  }, 15000);

  it("keeps failed when a fake child emits error then close", async () => {
    const input = new PassThrough();
    const output = new PassThrough();

    class FakeChild extends EventEmitter {
      stdin = new PassThrough();
      stdout = new PassThrough();
      stderr = new PassThrough();
      killed = false;
      kill(): boolean {
        this.killed = true;
        return true;
      }
    }

    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: ["fake-agent"],
      io: { input, output },
      spawnAgent: () => {
        const child = new FakeChild();
        queueMicrotask(() => {
          child.emit("error", new Error("spawn ENOENT"));
          child.emit("close", -2);
        });
        return child as unknown as ChildProcessWithoutNullStreams;
      }
    });

    const waited = await attached.wait();
    await new Promise((resolveWait) => setTimeout(resolveWait, 20));
    const current = attached.getSession();
    expect(waited.status).toBe("failed");
    expect(current.status).toBe("failed");
    expect(current.lastError).toContain("spawn ENOENT");
    expect(current.status).not.toBe("exited");
    attached.dispose();
  });

  it("keeps the stdin lifecycle observer through disposal until final child settlement", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const collected = collect(output);
    class FakeChild extends EventEmitter {
      stdin = new PassThrough();
      stdout = new PassThrough();
      stderr = new PassThrough();
      killed = false;
      kill(): boolean {
        this.killed = true;
        return true;
      }
    }
    const fakeChild = new FakeChild();
    const attached = attachSupervisor({
      allowMissingOwnershipForTests: true,
      agentCommand: ["fake-agent"],
      io: { input, output },
      spawnAgent: () => fakeChild as unknown as ChildProcessWithoutNullStreams
    });

    expect(fakeChild.stdin.listenerCount("error")).toBe(1);
    attached.dispose();
    attached.dispose();
    expect(fakeChild.stdin.listenerCount("error")).toBe(1);

    fakeChild.stdin.emit("error", new Error("late packet body must not appear"));
    expect(collected.text()).toContain("normproof child input error:");
    expect(collected.text()).not.toContain("packet body");

    fakeChild.emit("close", 0, null);
    await attached.wait();
    expect(fakeChild.stdin.listenerCount("error")).toBe(0);
  });
});
