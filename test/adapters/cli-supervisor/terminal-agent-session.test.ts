import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createLinuxTerminalAgentSession,
  TERMINAL_AGENT_SESSION_TRANSPORT
} from "../../../src/adapters/cli-supervisor/session-lifecycle/agent-session/terminal.js";
import { inspectProcessPresence } from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function waitForOutput(
  subscribe: (listener: (data: string | Buffer) => void) => () => void,
  predicate: (output: string) => boolean
): Promise<string> {
  return new Promise((resolve, reject) => {
    let output = "";
    const timeout = setTimeout(() => {
      remove();
      reject(new Error(`terminal output timeout: ${JSON.stringify(output)}`));
    }, 5_000);
    const remove = subscribe((data) => {
      output += data.toString();
      if (!predicate(output)) return;
      clearTimeout(timeout);
      remove();
      resolve(output);
    });
  });
}

describe("Linux terminal Agent session", () => {
  it("closes the PTY before confirming resource cleanup", () => {
    const destroy = vi.fn();
    const terminal = {
      pid: 4312,
      write: vi.fn(),
      resize: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      kill: vi.fn(),
      destroy,
      onData: () => ({ dispose: vi.fn() }),
      onExit: () => ({ dispose: vi.fn() })
    };
    const session = createLinuxTerminalAgentSession({
      command: "/usr/bin/terminal-agent",
      args: [],
      columns: 80,
      rows: 24,
      dependencies: {
        spawn: (() => terminal) as never,
        inspectPresence: () => ({ status: "absent" }),
        inspectSession: () => ({
          status: "absent",
          sessionId: 4312,
          processGroupIds: [],
          foregroundProcessGroupId: null
        })
      }
    });

    expect(session.cleanup()).toEqual({ status: "confirmed" });
    expect(destroy).toHaveBeenCalledOnce();
    expect(session.cleanup()).toEqual({ status: "confirmed" });
    expect(destroy).toHaveBeenCalledOnce();
  });

  it("surfaces PTY allocation failure without changing the requested process", () => {
    const spawn = vi.fn(() => {
      throw new Error("PTY allocation denied");
    });
    expect(() => createLinuxTerminalAgentSession({
      command: "/usr/bin/terminal-agent",
      args: ["", "two words", "雪"],
      cwd: "/workspace",
      env: { TERMINAL_MARKER: "preserved" },
      columns: 82,
      rows: 28,
      dependencies: { spawn: spawn as never }
    })).toThrow("PTY allocation denied");
    expect(spawn).toHaveBeenCalledWith(
      "/usr/bin/terminal-agent",
      ["", "two words", "雪"],
      {
        cwd: "/workspace",
        env: { TERMINAL_MARKER: "preserved" },
        cols: 82,
        rows: 28,
        encoding: null
      }
    );
  });

  it("owns a real PTY with exact process inputs, raw bytes, and resize", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "normproof-terminal-session-"));
    roots.push(cwd);
    const childProgram = [
      "const initial = {",
      "  executable: process.execPath,",
      "  argv: process.argv.slice(1),",
      "  cwd: process.cwd(),",
      "  marker: process.env.NORMPROOF_TERMINAL_MARKER,",
      "  stdinTTY: process.stdin.isTTY,",
      "  stdoutTTY: process.stdout.isTTY,",
      "  stderrTTY: process.stderr.isTTY,",
      "  columns: process.stdout.columns,",
      "  rows: process.stdout.rows",
      "};",
      "process.stdin.setRawMode(true);",
      "process.stdout.write(`INITIAL:${JSON.stringify(initial)}\\n`);",
      "process.on('SIGWINCH', () => process.stdout.write(`RESIZE:${process.stdout.columns}x${process.stdout.rows}\\n`));",
      "process.stdin.once('data', data => { process.stdout.write('BYTES:'); process.stdout.write(data); process.stdout.write(':END'); });"
    ].join("");
    const session = createLinuxTerminalAgentSession({
      command: process.execPath,
      args: ["-e", childProgram, "first", "", "two words", "雪", "--terminal"],
      cwd,
      env: { ...process.env, NORMPROOF_TERMINAL_MARKER: "preserved" },
      columns: 91,
      rows: 37
    });

    expect(session.transport).toEqual(TERMINAL_AGENT_SESSION_TRANSPORT);
    expect(session.controlledProcessGroupId).toBe(session.childProcessId);

    const initialOutput = await waitForOutput(session.onData, (output) => output.includes("\n"));
    const initial = JSON.parse(initialOutput.match(/INITIAL:(\{.*\})\r?\n/)?.[1] ?? "null") as {
      executable: string;
      argv: string[];
      cwd: string;
      marker: string;
      stdinTTY: boolean;
      stdoutTTY: boolean;
      stderrTTY: boolean;
      columns: number;
      rows: number;
    };
    expect(initial).toEqual({
      executable: process.execPath,
      argv: ["first", "", "two words", "雪", "--terminal"],
      cwd,
      marker: "preserved",
      stdinTTY: true,
      stdoutTTY: true,
      stderrTTY: true,
      columns: 91,
      rows: 37
    });

    const resized = waitForOutput(session.onData, (output) => output.includes("RESIZE:120x44"));
    session.resize(120, 44);
    await expect(resized).resolves.toContain("RESIZE:120x44");

    const bytes = waitForOutput(session.onData, (output) => output.includes("BYTES:\u0001raw\r:END"));
    session.writeInput("\u0001raw\r");
    await expect(bytes).resolves.toContain("BYTES:\u0001raw\r:END");

    const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
      session.onExit((code, signal) => resolve({ code, signal }));
    });
    expect(session.sendSignal("SIGTERM")).toBe(true);
    await expect(exited).resolves.toMatchObject({ signal: "SIGTERM" });
    expect(session.cleanup()).toEqual({ status: "confirmed" });
    expect(session.cleanup()).toEqual({ status: "confirmed" });
  });

  it("keeps inspection and descriptor cleanup failures explicit", async () => {
    const session = createLinuxTerminalAgentSession({
      command: process.execPath,
      args: ["-e", "setInterval(() => {}, 1000)"],
      env: process.env,
      columns: 80,
      rows: 24,
      dependencies: {
        inspectPresence: () => ({ status: "inspection_failed" }),
        cleanup: () => { throw new Error("descriptor cleanup denied"); }
      }
    });
    const exited = new Promise<void>((resolve) => {
      session.onExit(() => resolve());
    });

    expect(session.inspectControlledProcesses()).toEqual({ status: "inspection_failed" });
    expect(session.processDefinitelyAbsent()).toBe(false);
    expect(session.sendSignal("SIGKILL")).toBe(true);
    await exited;
    expect(session.cleanup()).toEqual({
      status: "failed",
      error: "descriptor cleanup denied"
    });
    expect(session.cleanup()).toEqual({
      status: "failed",
      error: "descriptor cleanup denied"
    });
  });

  it("continues to own a changed foreground process group after the PTY leader exits", async () => {
    const session = createLinuxTerminalAgentSession({
      command: "/bin/bash",
      args: [
        "--noprofile",
        "--norc",
        "-i",
        "-c",
        "set -m; (trap '' HUP; exec sleep 30) & job=$!; printf 'JOB:%s\\n' \"$job\"; fg %1"
      ],
      env: process.env,
      columns: 80,
      rows: 24
    });
    const output = await waitForOutput(session.onData, (value) => value.includes("JOB:"));
    const jobProcessGroupId = Number(output.match(/JOB:(\d+)/)?.[1]);
    expect(jobProcessGroupId).toBeGreaterThan(0);
    expect(jobProcessGroupId).not.toBe(session.childProcessId);
    const exited = new Promise<void>((resolve) => session.onExit(() => resolve()));

    try {
      process.kill(session.childProcessId, "SIGKILL");
      await exited;
      expect(inspectProcessPresence(-jobProcessGroupId)).toEqual({ status: "present" });
      expect(session.inspectControlledProcesses()).toEqual({ status: "present" });
      expect(session.sendSignal("SIGKILL")).toBe(true);
      const deadline = Date.now() + 5_000;
      while (inspectProcessPresence(-jobProcessGroupId).status !== "absent") {
        if (Date.now() >= deadline) throw new Error("foreground process group remained alive");
        await new Promise((resolve) => setImmediate(resolve));
      }
    } finally {
      try { process.kill(-jobProcessGroupId, "SIGKILL"); } catch { /* already absent */ }
      session.cleanup();
    }
  });
});
