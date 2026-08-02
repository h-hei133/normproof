import { PassThrough } from "node:stream";
import { chmod, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { attachSupervisor } from "../../../src/adapters/cli-supervisor/supervisor.js";
import { createLocalControlServer } from "../../../src/adapters/cli-supervisor/local-control/server.js";
import { runLocalControlClient } from "../../../src/adapters/cli-supervisor/local-control/client.js";
import { inspectProcessPresence } from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";
import { createLinuxTerminalAgentSession } from "../../../src/adapters/cli-supervisor/session-lifecycle/agent-session/terminal.js";

function collect(stream: PassThrough): () => string {
  let value = "";
  stream.on("data", (chunk) => { value += chunk.toString(); });
  return () => value;
}

async function waitFor(predicate: () => boolean): Promise<void> {
  const deadline = Date.now() + 5_000;
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error("terminal supervisor output timeout");
    await new Promise((resolve) => setImmediate(resolve));
  }
}

describe("terminal Supervisor attachment", () => {
  it("returns handoff-required for local child delivery without writing terminal bytes", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-terminal-local-control-"));
    const runRoot = join(root, "run");
    const runtime = join(root, "runtime");
    await mkdir(runRoot);
    await mkdir(runtime);
    await chmod(runtime, 0o700);
    const server = await createLocalControlServer({
      runRoot,
      runId: "run_terminal_local",
      sessionId: "session_terminal_local",
      runtimeDirectory: runtime,
      handler: async () => {
        throw new Error("placeholder local handler must be replaced by attachSupervisor");
      }
    });
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = (enabled) => {
      input.isRaw = enabled;
      return input;
    };
    const output = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    output.isTTY = true;
    output.columns = 80;
    output.rows = 24;
    let writes = 0;
    const attached = attachSupervisor({
      agentCommand: ["terminal-agent"],
      terminal: true,
      runId: "run_terminal_local",
      sessionId: "session_terminal_local",
      io: { input, output },
      installProcessSignalHandlers: false,
      localControlServer: server,
      terminalSessionFactory: () => ({
        transport: { kind: "terminal", inputOwnership: "terminal_bytes" },
        childProcessId: 4103,
        controlledProcessGroupId: 4103,
        controlledSessionId: 4103,
        input: null,
        output: null,
        errorOutput: null,
        writeInput: () => { writes += 1; },
        closeInput: () => undefined,
        sendSignal: () => true,
        inputAvailable: () => true,
        processDefinitelyAbsent: () => true,
        inspectControlledProcesses: () => ({ status: "absent" }),
        resize: () => undefined,
        pauseOutput: () => undefined,
        resumeOutput: () => undefined,
        onData: () => () => undefined,
        onErrorData: () => () => undefined,
        onExit: () => () => undefined,
        onFailure: () => () => undefined,
        cleanup: () => ({ status: "confirmed" })
      })
    });
    try {
      const handoff = await runLocalControlClient({
        runRoot,
        runId: "run_terminal_local",
        supervisorCommand: ["/np", "send", "task"]
      });
      expect(handoff).toMatchObject({
        status: "handoff_required",
        mutation: "not_started",
        operation: "send"
      });
      expect(writes).toBe(0);

      const exit = await runLocalControlClient({
        runRoot,
        runId: "run_terminal_local",
        supervisorCommand: ["/np", "exit"]
      });
      expect(exit.status).toBe("completed");
      await attached.wait();
    } finally {
      attached.dispose();
      await server.close();
      await rm(root, { recursive: true, force: true });
    }
  });

  it("passes a distinct inherited environment object to the terminal session", async () => {
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = (enabled) => {
      input.isRaw = enabled;
      return input;
    };
    const output = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    output.isTTY = true;
    output.columns = 80;
    output.rows = 24;
    const previous = {
      TMUX: process.env.TMUX,
      TMUX_PANE: process.env.TMUX_PANE,
      STY: process.env.STY,
      COLUMNS: process.env.COLUMNS,
      LINES: process.env.LINES
    };
    Object.assign(process.env, {
      TMUX: "terminal-environment",
      TMUX_PANE: "%9",
      STY: "screen-environment",
      COLUMNS: "132",
      LINES: "43"
    });
    let receivedEnvironment: NodeJS.ProcessEnv | undefined;

    try {
      const attached = attachSupervisor({
        agentCommand: ["terminal-agent"],
        terminal: true,
        io: { input, output },
        installProcessSignalHandlers: false,
        terminalSessionFactory: (options) => {
          receivedEnvironment = options.env;
          throw new Error("stop after environment capture");
        }
      });

      await attached.wait();

      expect(receivedEnvironment).not.toBe(process.env);
      expect(receivedEnvironment).toMatchObject({
        TMUX: "terminal-environment",
        TMUX_PANE: "%9",
        STY: "screen-environment",
        COLUMNS: "132",
        LINES: "43"
      });
    } finally {
      for (const [name, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });

  it("rejects terminal input ownership when publication state suppresses child spawn", async () => {
    const input = new PassThrough();
    const output = new PassThrough();
    const outputText = collect(output);
    const terminalSessionFactory = vi.fn();
    const attached = attachSupervisor({
      agentCommand: ["terminal-agent"],
      terminal: true,
      suppressChildSpawn: true,
      publicationTerminal: "valid",
      io: { input, output },
      installProcessSignalHandlers: false,
      terminalSessionFactory
    });

    await attached.writeUserLine("/np status");

    expect((await attached.wait()).status).toBe("failed");
    expect(terminalSessionFactory).not.toHaveBeenCalled();
    expect(outputText()).toContain("terminal attachment requires a spawned child");
    expect(outputText()).not.toContain("normproof status");
  });

  it("retains ownership when terminal startup fails after process creation may have begun", async () => {
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = (enabled) => {
      input.isRaw = enabled;
      return input;
    };
    const output = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    output.isTTY = true;
    output.columns = 80;
    output.rows = 24;

    const attached = attachSupervisor({
      agentCommand: ["terminal-agent"],
      terminal: true,
      io: { input, output },
      installProcessSignalHandlers: false,
      terminalSessionFactory: () => {
        throw new Error("terminal allocation failed after identity became possible");
      }
    });

    expect((await attached.wait()).status).toBe("failed");
    expect(attached.getSettlement?.()).toMatchObject({
      status: "unconfirmed",
      kind: "termination_unconfirmed",
      processMayExist: true,
      ownership: "retain"
    });
  });

  it("gives every terminal byte to the child and restores the outer terminal", async () => {
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = vi.fn((enabled: boolean) => {
      input.isRaw = enabled;
      return input;
    });
    const childOutput = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    childOutput.isTTY = true;
    childOutput.columns = 90;
    childOutput.rows = 30;
    const supervisorOutput = new PassThrough();
    const childText = collect(childOutput);
    const supervisorText = collect(supervisorOutput);
    const program = [
      "process.stdin.setRawMode(true);",
      "process.stdout.write('READY');",
      "process.stdin.once('data', data => {",
      "  process.stdout.write('RAW:');",
      "  process.stdout.write(data);",
      "  process.stdout.write(':END');",
      "  process.exit(7);",
      "});"
    ].join("");
    const attached = attachSupervisor({
      agentCommand: [process.execPath, "-e", program],
      terminal: true,
      io: {
        input,
        output: supervisorOutput,
        errorOutput: supervisorOutput,
        childOutput,
        childErrorOutput: supervisorOutput
      },
      installProcessSignalHandlers: false
    });

    await waitFor(() => childText().includes("READY"));
    input.write("/np exit\r");
    const session = await attached.wait();

    expect(childText()).toContain("RAW:/np exit\r:END");
    expect(supervisorText()).not.toContain("shutdown requested");
    expect(session.agentExitCode).toBe(7);
    expect(session.agentExitSignal).toBeNull();
    expect(input.isRaw).toBe(false);
    expect(input.setRawMode).toHaveBeenNthCalledWith(1, true);
    expect(input.setRawMode).toHaveBeenLastCalledWith(false);
    expect(input.listenerCount("data")).toBe(0);
    expect(attached.getSettlement?.()).toMatchObject({
      status: "confirmed",
      ownership: "release_allowed",
      processMayExist: false
    });
    attached.dispose();
  });

  it("ignores programmatic terminal line input while preserving outer raw-byte ownership", async () => {
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = (enabled) => {
      input.isRaw = enabled;
      return input;
    };
    const output = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    output.isTTY = true;
    output.columns = 80;
    output.rows = 24;
    const text = collect(output);
    const attached = attachSupervisor({
      agentCommand: [process.execPath, "-e", [
        "process.stdin.setRawMode(true);",
        "process.stdout.write('READY');",
        "process.stdin.once('data', data => {",
        "  process.stdout.write(`INPUT:${data.toString('hex')}`);",
        "  process.exit(0);",
        "});"
      ].join("")],
      terminal: true,
      io: { input, output },
      installProcessSignalHandlers: false
    });
    await waitFor(() => text().includes("READY"));

    const before = attached.getSession();
    await attached.writeUserLine("/np exit");

    expect(text()).not.toContain(`INPUT:${Buffer.from("/np exit").toString("hex")}`);
    expect(attached.getSession()).toEqual(before);

    input.write("raw-bytes");
    await attached.wait();

    expect(text()).toContain(`INPUT:${Buffer.from("raw-bytes").toString("hex")}`);
  });

  it("pauses terminal output until a backpressured destination drains", async () => {
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = (enabled) => {
      input.isRaw = enabled;
      return input;
    };
    const childOutput = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    childOutput.isTTY = true;
    childOutput.columns = 80;
    childOutput.rows = 24;
    childOutput.write = vi.fn(() => false) as typeof childOutput.write;
    const pauseOutput = vi.fn();
    const resumeOutput = vi.fn();
    let emitData: ((data: Buffer) => void) | undefined;
    let emitExit: ((code: number | null, signal: NodeJS.Signals | null) => void) | undefined;
    const attached = attachSupervisor({
      agentCommand: ["terminal-agent"],
      terminal: true,
      io: { input, output: new PassThrough(), childOutput },
      installProcessSignalHandlers: false,
      terminalSessionFactory: () => ({
        transport: {
          kind: "terminal",
          inputOwnership: "terminal_bytes"
        },
        childProcessId: 4103,
        controlledProcessGroupId: 4103,
        controlledSessionId: 4103,
        input: null,
        output: null,
        errorOutput: null,
        writeInput: () => undefined,
        closeInput: () => undefined,
        sendSignal: () => true,
        inputAvailable: () => true,
        processDefinitelyAbsent: () => true,
        inspectControlledProcesses: () => ({ status: "absent" }),
        resize: () => undefined,
        pauseOutput,
        resumeOutput,
        onData: (listener) => {
          emitData = listener as (data: Buffer) => void;
          return () => undefined;
        },
        onErrorData: () => () => undefined,
        onExit: (listener) => {
          emitExit = listener;
          return () => undefined;
        },
        onFailure: () => () => undefined,
        cleanup: () => ({ status: "confirmed" })
      })
    });

    emitData?.(Buffer.from("output"));
    expect(pauseOutput).toHaveBeenCalledOnce();
    childOutput.emit("drain");
    expect(resumeOutput).toHaveBeenCalledOnce();
    emitExit?.(0, null);
    await attached.wait();
  });

  it("settles the controlled process group after the terminal leader exits", async () => {
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = (enabled) => {
      input.isRaw = enabled;
      return input;
    };
    const output = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    output.isTTY = true;
    output.columns = 80;
    output.rows = 24;
    const errorOutput = new PassThrough();
    const program = [
      "const { spawn } = require('node:child_process');",
      "const descendant = spawn(process.execPath, ['-e', `process.on('SIGHUP', () => {}); process.send('ready'); setInterval(() => {}, 1000)`], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });",
      "descendant.once('message', () => {",
      "  process.stdout.write(`DESCENDANT:${descendant.pid}\\n`);",
      "  descendant.disconnect();",
      "  descendant.unref();",
      "  process.exit(0);",
      "});"
    ].join("");
    const attached = attachSupervisor({
      agentCommand: [process.execPath, "-e", program],
      terminal: true,
      io: { input, output: errorOutput, errorOutput, childOutput: output },
      installProcessSignalHandlers: false
    });
    const processGroupId = attached.childProcessId;
    expect(processGroupId).toBeTypeOf("number");

    const session = await attached.wait();

    expect(session.childExitKind).toBe("signal");
    expect(session.agentExitSignal).toBe("SIGTERM");
    expect(inspectProcessPresence(-processGroupId!)).toEqual({ status: "absent" });
    expect(attached.getSettlement?.()).toMatchObject({
      status: "confirmed",
      ownership: "release_allowed",
      processMayExist: false
    });
    expect(input.isRaw).toBe(false);
    attached.dispose();
  }, 8_000);

  it("forces an unresponsive terminal process group only after the existing bounds", async () => {
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = (enabled) => {
      input.isRaw = enabled;
      return input;
    };
    const output = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    output.isTTY = true;
    output.columns = 80;
    output.rows = 24;
    const outputText = collect(output);
    const errorOutput = new PassThrough();
    const program = [
      "process.on('SIGTERM', () => {});",
      "process.stdin.setRawMode(true);",
      "process.stdout.write('READY');",
      "setInterval(() => {}, 1000);"
    ].join("");
    const attached = attachSupervisor({
      agentCommand: [process.execPath, "-e", program],
      terminal: true,
      io: { input, output: errorOutput, errorOutput, childOutput: output },
      installProcessSignalHandlers: false
    });

    await waitFor(() => outputText().includes("READY"));
    attached.dispose();
    const session = await attached.wait();

    expect(session.childExitKind).toBe("forced");
    expect(session.agentExitSignal).toBe("SIGKILL");
    expect(attached.getSettlement?.()).toMatchObject({
      status: "confirmed",
      kind: "terminated",
      ownership: "release_allowed",
      processMayExist: false
    });
    expect(input.isRaw).toBe(false);
  }, 8_000);

  it("retains ownership when PTY resource cleanup fails", async () => {
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = (enabled) => {
      input.isRaw = enabled;
      return input;
    };
    const output = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    output.isTTY = true;
    output.columns = 80;
    output.rows = 24;
    const errorOutput = new PassThrough();
    const attached = attachSupervisor({
      agentCommand: [process.execPath, "-e", "setTimeout(() => process.exit(0), 20)"],
      terminal: true,
      terminalSessionFactory: (options) => createLinuxTerminalAgentSession({
        ...options,
        dependencies: {
          cleanup: () => { throw new Error("PTY cleanup denied"); }
        }
      }),
      io: { input, output: errorOutput, errorOutput, childOutput: output },
      installProcessSignalHandlers: false
    });

    const session = await attached.wait();

    expect(session.status).toBe("failed");
    expect(session.lastError).toContain("session_cleanup_failed:PTY cleanup denied");
    expect(attached.getSettlement?.()).toEqual(expect.objectContaining({
      status: "unconfirmed",
      kind: "cleanup_failed",
      cleanup: "failed",
      ownership: "retain"
    }));
    expect(input.isRaw).toBe(false);
  });

  it("retains ownership when outer terminal restoration fails", async () => {
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = (enabled) => {
      if (!enabled) throw new Error("terminal restore denied");
      input.isRaw = true;
      return input;
    };
    const output = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    output.isTTY = true;
    output.columns = 80;
    output.rows = 24;
    const errorOutput = new PassThrough();
    const attached = attachSupervisor({
      agentCommand: [process.execPath, "-e", "setTimeout(() => process.exit(0), 20)"],
      terminal: true,
      io: { input, output: errorOutput, errorOutput, childOutput: output },
      installProcessSignalHandlers: false
    });

    const session = await attached.wait();

    expect(session.status).toBe("failed");
    expect(session.lastError).toContain("terminal_restoration_failed:terminal restore denied");
    expect(attached.getSettlement?.()).toEqual(expect.objectContaining({
      status: "unconfirmed",
      kind: "cleanup_failed",
      cleanup: "failed",
      ownership: "retain"
    }));
  });

  it("restores the terminal after raw input forwarding fails", async () => {
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = (enabled) => {
      input.isRaw = enabled;
      return input;
    };
    const output = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    output.isTTY = true;
    output.columns = 80;
    output.rows = 24;
    const outputText = collect(output);
    const errorOutput = new PassThrough();
    const attached = attachSupervisor({
      agentCommand: [process.execPath, "-e", [
        "process.stdin.setRawMode(true);",
        "process.stdout.write('READY');",
        "setInterval(() => {}, 1000);"
      ].join("")],
      terminal: true,
      terminalSessionFactory: (options) => {
        const session = createLinuxTerminalAgentSession(options);
        return {
          ...session,
          writeInput: () => { throw new Error("raw input denied"); }
        };
      },
      io: { input, output: errorOutput, errorOutput, childOutput: output },
      installProcessSignalHandlers: false
    });

    await waitFor(() => outputText().includes("READY"));
    expect(() => input.write("bytes")).not.toThrow();
    const session = await attached.wait();

    expect(session.status).toBe("failed");
    expect(session.lastError).toContain("terminal_forwarding_failed:raw input denied");
    expect(input.isRaw).toBe(false);
    expect(input.listenerCount("data")).toBe(0);
  }, 8_000);

  it("retains ownership when partial raw-mode activation cannot be restored", async () => {
    const input = new PassThrough() as PassThrough & {
      isTTY: boolean;
      isRaw: boolean;
      setRawMode: (enabled: boolean) => typeof input;
    };
    input.isTTY = true;
    input.isRaw = false;
    input.setRawMode = (enabled) => {
      if (enabled) {
        input.isRaw = true;
        throw new Error("raw activation denied");
      }
      throw new Error("raw restoration denied");
    };
    const output = new PassThrough() as PassThrough & {
      isTTY: boolean;
      columns: number;
      rows: number;
    };
    output.isTTY = true;
    output.columns = 80;
    output.rows = 24;
    const errorOutput = new PassThrough();
    const attached = attachSupervisor({
      agentCommand: [process.execPath, "-e", "setInterval(() => {}, 1000)"],
      terminal: true,
      io: { input, output: errorOutput, errorOutput, childOutput: output },
      installProcessSignalHandlers: false
    });

    const session = await attached.wait();

    expect(session.status).toBe("failed");
    expect(session.lastError).toContain("terminal_restoration_failed:raw restoration denied");
    expect(attached.getSettlement?.()).toMatchObject({
      status: "unconfirmed",
      kind: "cleanup_failed",
      cleanup: "failed",
      ownership: "retain"
    });
  }, 8_000);
});
