import { existsSync } from "node:fs";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createShutdownController,
  settleAgentSessionForPublication,
  type ShutdownOutcome
} from "../../../src/adapters/cli-supervisor/session-lifecycle/shutdown.js";
import {
  DEFAULT_CONTROL_OPERATION_SETTLEMENT_MS,
  MAX_CONTROL_OPERATION_SETTLEMENT_MS,
  validateControlOperationSettlementMs
} from "../../../src/adapters/cli-supervisor/session-lifecycle/operation-settlement.js";
import { startInternalAttach } from "../../../src/adapters/cli-supervisor/internal-attach/session-start.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function controllerFixture(input: {
  onCloseInput?: (notify: (code: number | null, signal: NodeJS.Signals | null) => void) => void;
  onSignal?: (
    signal: NodeJS.Signals,
    notify: (code: number | null, childSignal: NodeJS.Signals | null) => void
  ) => boolean;
  childDefinitelyAbsent?: () => boolean;
  exitObservationConfirmsAbsence?: boolean;
  settleControlOperation?: () => Promise<boolean>;
}) {
  let controller!: ReturnType<typeof createShutdownController>;
  let closeCount = 0;
  const signals: NodeJS.Signals[] = [];
  const outcomes: ShutdownOutcome[] = [];
  const settlements: unknown[] = [];
  controller = createShutdownController({
    closeInput: () => {
      closeCount += 1;
      input.onCloseInput?.(controller.notifyChildExit);
    },
    sendSignal: (signal) => {
      signals.push(signal);
      return input.onSignal?.(signal, controller.notifyChildExit) ?? true;
    },
    isChildDefinitelyAbsent: input.childDefinitelyAbsent ?? (() => false),
    exitObservationConfirmsAbsence: input.exitObservationConfirmsAbsence,
    settleControlOperation: input.settleControlOperation,
    onOutcome: (...args) => {
      const [outcome, settlement] = args as unknown as [ShutdownOutcome, unknown];
      outcomes.push(outcome);
      settlements.push(settlement);
    },
    graceMs: 5,
    terminateMs: 5,
    forceMs: 5
  });
  return { controller, signals, outcomes, settlements, closeCount: () => closeCount };
}

async function internalFixture(signal: "SIGINT" | "SIGTERM" | "SIGHUP") {
  const workspace = await mkdtemp(join(tmpdir(), `normproof-shutdown-${signal.toLowerCase()}-`));
  roots.push(workspace);
  await execFileAsync("git", ["init", "-q"], { cwd: workspace });
  const manifestPath = join(workspace, "config", "task.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(
    manifestPath,
    `${JSON.stringify({
      version: "0.5",
      taskId: `run_shutdown_${signal.toLowerCase()}`,
      mode: "software-dev",
      goal: "Exercise controlled signal shutdown.",
      workspace: "..",
      allowsMutation: true,
      verification: { required: false, commands: [] }
    }, null, 2)}\n`
  );
  const listenersBefore = new Set(process.listeners(signal));
  const started = await startInternalAttach({
    manifestPath,
    agentCommand: [
      process.execPath,
      "-e",
      "process.stdin.resume(); process.stdin.on('end', () => process.exit(0))"
    ],
    io: { input: new PassThrough(), output: new PassThrough() }
  });
  if (started.status !== "ok") throw new Error(started.message);
  const installed = process.listeners(signal).find((listener) => !listenersBefore.has(listener));
  if (!installed) throw new Error(`${signal} handler was not installed`);
  return {
    workspace,
    started,
    installed: installed as () => void,
    listenerCountBefore: listenersBefore.size,
    leasePath: join(
      workspace,
      ".normproof",
      "runs",
      `run_shutdown_${signal.toLowerCase()}`,
      "session-lease.json"
    )
  };
}

describe("controlled supervisor shutdown", () => {
  it("reports confirmed process absence as a releasable shared settlement", async () => {
    await expect(settleAgentSessionForPublication({
      closeInput: () => undefined,
      sendSignal: () => false
    })).resolves.toEqual({
      status: "confirmed",
      kind: "process_absent",
      cleanup: "confirmed",
      processMayExist: false,
      exitOutcome: null,
      ownership: "release_allowed"
    });
  });

  it("retains ownership when controlled work prevents termination confirmation", async () => {
    await expect(settleAgentSessionForPublication({
      childProcessId: process.pid,
      closeInput: () => undefined,
      sendSignal: () => false,
      settleControlOperation: async () => false
    })).resolves.toEqual({
      status: "unconfirmed",
      kind: "termination_unconfirmed",
      cleanup: "not_confirmed",
      processMayExist: true,
      exitOutcome: null,
      ownership: "retain"
    });
  });

  it("retains ownership when process identity inspection cannot prove absence", async () => {
    vi.spyOn(process, "kill").mockImplementation(() => {
      throw Object.assign(new Error("not permitted"), { code: "EPERM" });
    });
    await expect(settleAgentSessionForPublication({
      childProcessId: 1234,
      closeInput: () => undefined,
      sendSignal: () => false
    })).resolves.toEqual({
      status: "unconfirmed",
      kind: "process_inspection_failed",
      cleanup: "not_confirmed",
      processMayExist: true,
      exitOutcome: null,
      ownership: "retain"
    });
  });

  it("uses the active session inspection and cleanup boundary for publication", async () => {
    let present = true;
    let notifyExit: ((code: number | null, signal: NodeJS.Signals | null) => void) | null = null;
    await expect(settleAgentSessionForPublication({
      childProcessId: 1234,
      closeInput: () => undefined,
      sendSignal: (signal) => {
        if (signal === "SIGTERM") {
          present = false;
          queueMicrotask(() => notifyExit?.(null, "SIGTERM"));
        }
        return true;
      },
      inspectPresence: () => ({ status: present ? "present" : "absent" }),
      exitObservationConfirmsAbsence: false,
      attachExitObserver: (notify) => {
        notifyExit = notify;
        return () => { notifyExit = null; };
      },
      cleanup: () => ({ status: "failed", error: "PTY cleanup denied" })
    })).resolves.toEqual({
      status: "unconfirmed",
      kind: "cleanup_failed",
      cleanup: "failed",
      processMayExist: false,
      exitOutcome: { exitCode: null, signal: "SIGTERM" },
      ownership: "retain"
    });
  });

  it("validates the internal control operation settlement interval", () => {
    expect(validateControlOperationSettlementMs()).toBe(DEFAULT_CONTROL_OPERATION_SETTLEMENT_MS);
    expect(validateControlOperationSettlementMs(25)).toBe(25);
    for (const value of [0, -1, 1.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1, MAX_CONTROL_OPERATION_SETTLEMENT_MS + 1]) {
      expect(() => validateControlOperationSettlementMs(value)).toThrow();
    }
  });
  it("settles normally when the child exits after stdin close", async () => {
    const f = controllerFixture({
      onCloseInput: (notify) => queueMicrotask(() => notify(0, null))
    });
    await expect(f.controller.request("exit")).resolves.toEqual({
      kind: "normal",
      exitCode: 0,
      signal: null
    });
    expect(f.signals).toEqual([]);
    expect(f.settlements).toEqual([{
      status: "confirmed",
      kind: "normal_exit",
      cleanup: "confirmed",
      processMayExist: false,
      exitOutcome: { exitCode: 0, signal: null },
      ownership: "release_allowed"
    }]);
    expect(f.controller.pendingTimerCount()).toBe(0);
  });

  it("normalizes the Supervisor SIGTERM sent by controlled exit", async () => {
    const f = controllerFixture({
      onSignal: (signal, notify) => {
        expect(signal).toBe("SIGTERM");
        notify(null, "SIGTERM");
        return true;
      }
    });

    await expect(f.controller.request("exit")).resolves.toEqual({
      kind: "normal",
      exitCode: null,
      signal: null
    });
    expect(f.outcomes).toEqual([{
      kind: "normal",
      exitCode: null,
      signal: null
    }]);
    expect(f.signals).toEqual(["SIGTERM"]);
  });

  it("preserves a genuine child SIGTERM observed before controlled exit", async () => {
    const f = controllerFixture({});
    f.controller.notifyChildExit(null, "SIGTERM");

    await expect(f.controller.request("exit")).resolves.toEqual({
      kind: "signal",
      exitCode: null,
      signal: "SIGTERM"
    });
    expect(f.signals).toEqual([]);
  });

  it("sends normal termination when stdin close is ignored", async () => {
    const f = controllerFixture({
      onSignal: (signal, notify) => {
        if (signal === "SIGTERM") queueMicrotask(() => notify(null, "SIGTERM"));
        return true;
      }
    });
    await expect(f.controller.request("exit")).resolves.toEqual({
      kind: "normal",
      exitCode: null,
      signal: null
    });
    expect(f.signals).toEqual(["SIGTERM"]);
    expect(f.controller.pendingTimerCount()).toBe(0);
  });

  it("forces termination and settles when normal termination is ignored", async () => {
    const f = controllerFixture({
      onSignal: (signal, notify) => {
        if (signal === "SIGKILL") queueMicrotask(() => notify(null, "SIGKILL"));
        return true;
      }
    });
    await expect(f.controller.request("exit")).resolves.toMatchObject({
      kind: "forced",
      signal: "SIGKILL"
    });
    expect(f.signals).toEqual(["SIGTERM", "SIGKILL"]);
    expect(f.controller.pendingTimerCount()).toBe(0);
  });

  it("does not settle on leader exit while the controlled process group remains live", async () => {
    let controlledProcessesAbsent = false;
    const f = controllerFixture({
      childDefinitelyAbsent: () => controlledProcessesAbsent,
      exitObservationConfirmsAbsence: false,
      onSignal: (signal) => {
        if (signal === "SIGTERM") controlledProcessesAbsent = true;
        return true;
      }
    });

    f.controller.notifyChildExit(0, null);
    await expect(f.controller.request("exit")).resolves.toMatchObject({
      kind: "signal",
      signal: "SIGTERM"
    });
    expect(f.signals).toEqual(["SIGTERM"]);
    expect(f.settlements).toEqual([expect.objectContaining({
      status: "confirmed",
      ownership: "release_allowed",
      processMayExist: false
    })]);
  });

  it("exits immediately without signals when the child is already absent", async () => {
    const f = controllerFixture({ childDefinitelyAbsent: () => true });
    await expect(f.controller.request("exit")).resolves.toMatchObject({
      kind: "normal",
      signal: null
    });
    expect(f.signals).toEqual([]);
    expect(f.controller.pendingTimerCount()).toBe(0);
  });

  it("returns termination_unconfirmed when the child remains live after the final wait", async () => {
    const f = controllerFixture({});
    await expect(f.controller.request("exit")).resolves.toMatchObject({
      kind: "termination_unconfirmed",
      error: "termination_unconfirmed"
    });
    expect(f.controller.pendingTimerCount()).toBe(0);
  });

  it("does not confirm termination when the forced signal call fails", async () => {
    const f = controllerFixture({
      onSignal: (signal) => signal !== "SIGKILL",
      childDefinitelyAbsent: () => false
    });
    await expect(f.controller.request("exit")).resolves.toMatchObject({
      kind: "termination_unconfirmed",
      error: "signal_failed"
    });
    expect(f.controller.pendingTimerCount()).toBe(0);
  });

  it("preserves a child error after a confirmed close", async () => {
    const f = controllerFixture({
      onSignal: (signal, notify) => {
        if (signal === "SIGTERM") queueMicrotask(() => notify(null, "SIGTERM"));
        return true;
      }
    });
    f.controller.notifyChildFailure("child stream failed");
    await expect(f.controller.request("exit")).resolves.toEqual({
      kind: "failed",
      exitCode: null,
      signal: null,
      error: "child stream failed",
      settlementKind: "normal"
    });
    expect(f.settlements).toEqual([{
      status: "confirmed",
      kind: "process_absent",
      cleanup: "confirmed",
      processMayExist: false,
      exitOutcome: null,
      ownership: "release_allowed"
    }]);
    expect(f.controller.pendingTimerCount()).toBe(0);
  });

  it("preserves a child error when settlement remains uncertain", async () => {
    const f = controllerFixture({});
    f.controller.notifyChildFailure("child stream failed");
    await expect(f.controller.request("exit")).resolves.toMatchObject({
      kind: "termination_unconfirmed",
      error: "child stream failed"
    });
    expect(f.controller.pendingTimerCount()).toBe(0);
  });

  it("runs one shutdown sequence for repeated requests and dispose calls", async () => {
    const f = controllerFixture({
      onCloseInput: (notify) => queueMicrotask(() => notify(0, null))
    });
    const first = f.controller.request("exit");
    const second = f.controller.request("exit");
    f.controller.dispose();
    f.controller.dispose();
    expect(await first).toEqual(await second);
    expect(f.closeCount()).toBe(1);
    expect(f.outcomes).toHaveLength(1);
    expect(f.controller.pendingTimerCount()).toBe(0);
  });

  it("waits for the active control operation before confirming child settlement", async () => {
    let settleOperation!: (settled: boolean) => void;
    const operation = new Promise<boolean>((resolve) => {
      settleOperation = resolve;
    });
    const f = controllerFixture({ settleControlOperation: () => operation });

    f.controller.notifyChildExit(0, null);
    expect(f.outcomes).toEqual([]);

    settleOperation(true);
    await expect(f.controller.request("exit")).resolves.toEqual({
      kind: "normal",
      exitCode: 0,
      signal: null
    });
    expect(f.outcomes).toHaveLength(1);
  });

  it("returns operation_settlement_unconfirmed when active control work remains uncertain", async () => {
    const f = controllerFixture({ settleControlOperation: async () => false });

    f.controller.notifyChildExit(0, null);

    await expect(f.controller.request("exit")).resolves.toEqual({
      kind: "operation_settlement_unconfirmed",
      exitCode: null,
      signal: null,
      error: "operation_settlement_unconfirmed"
    });
    expect(f.outcomes).toHaveLength(1);
  });

  it.each(["SIGINT", "SIGTERM", "SIGHUP"] as const)(
    "%s uses controlled shutdown and releases the session lease",
    async (signal) => {
      const f = await internalFixture(signal);
      expect(existsSync(f.leasePath)).toBe(true);
      f.installed();
      const session = await f.started.attached.wait();
      expect(session.status).toBe("exited");
      expect(existsSync(f.leasePath)).toBe(false);
      expect(process.listenerCount(signal)).toBe(f.listenerCountBefore);
      f.started.attached.dispose();
      f.started.attached.dispose();
    }
  );
});
