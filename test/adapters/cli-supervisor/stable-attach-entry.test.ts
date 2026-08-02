import { readFile } from "node:fs/promises";
import { PassThrough, Writable } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import {
  createSession,
  markAgentExited,
  markChildFailed,
  markOwnershipRetained,
  markOwnershipCleanupFailed
} from "../../../src/adapters/cli-supervisor/session.js";
import type {
  AttachSupervisorOptions,
  AttachedSupervisor
} from "../../../src/adapters/cli-supervisor/supervisor.js";
import type {
  InternalAttachFailureOwner,
  StartInternalAttachResult
} from "../../../src/adapters/cli-supervisor/internal-attach/session-start.js";
import {
  ATTACH_EXIT_STATUS,
  runStableCommand
} from "../../../src/adapters/cli-supervisor/stable-attach/entry.js";
import { createStableEventWriter } from "../../../src/adapters/cli-supervisor/stable-attach/output.js";

function collect(stream: PassThrough): () => string {
  let value = "";
  stream.on("data", (chunk) => {
    value += chunk.toString();
  });
  return () => value;
}

function exitedAttach(
  options: AttachSupervisorOptions,
  exitCode: number,
  signal: NodeJS.Signals | null = null
): StartInternalAttachResult {
  const base = createSession({
    runId: "stable_attach",
    agentCommand: options.agentCommand,
    workspaceRoot: "/workspace",
    runRoot: "/workspace/.normproof/runs/stable_attach"
  });
  const session = markAgentExited(base, {
    exitCode: signal === null ? exitCode : null,
    signal,
    kind: signal === null ? "normal" : "signal"
  });
  const attached: AttachedSupervisor = {
    getSession: () => session,
    wait: async () => session,
    writeUserLine: async () => undefined,
    dispose: () => undefined
  };
  return {
    status: "ok",
    attached,
    taskInput: {} as Extract<StartInternalAttachResult, { status: "ok" }>["taskInput"]
  };
}

function io() {
  const input = new PassThrough();
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  return { input, stdout, stderr, stdoutText: collect(stdout), stderrText: collect(stderr) };
}

function expectedStartupStatus(owner: InternalAttachFailureOwner): number {
  switch (owner) {
    case "input_rejection":
      return ATTACH_EXIT_STATUS.preflightRejected;
    case "supervisor_failure":
      return ATTACH_EXIT_STATUS.supervisorFailure;
    default: {
      const exhaustiveOwner: never = owner;
      return exhaustiveOwner;
    }
  }
}

describe("stable attach entry", () => {
  it("rejects terminal attachment before spawn when the outer streams are not TTYs", async () => {
    const streams = io();
    let starts = 0;

    expect(await runStableCommand({
      argv: ["attach", "--terminal", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => true,
      startAttach: async (options) => {
        starts += 1;
        return exitedAttach(options, 0);
      }
    })).toBe(ATTACH_EXIT_STATUS.preflightRejected);

    expect(starts).toBe(0);
    expect(streams.stderrText()).toContain("terminal_input_not_tty");
  });

  it("rejects terminal attachment before spawn when diagnostics are not attached to a TTY", async () => {
    const streams = io();
    Object.assign(streams.input, {
      isTTY: true,
      isRaw: false,
      setRawMode: () => streams.input
    });
    Object.assign(streams.stdout, { isTTY: true, columns: 100, rows: 40 });
    let starts = 0;

    expect(await runStableCommand({
      argv: ["attach", "--terminal", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => true,
      startAttach: async (options) => {
        starts += 1;
        return exitedAttach(options, 0);
      }
    })).toBe(ATTACH_EXIT_STATUS.preflightRejected);

    expect(starts).toBe(0);
    expect(streams.stderrText()).toContain("terminal_error_not_tty");
  });

  it("rejects insufficient process visibility before lease creation or raw mode", async () => {
    const streams = io();
    const setRawMode = vi.fn(() => streams.input);
    Object.assign(streams.input, {
      isTTY: true,
      isRaw: false,
      setRawMode
    });
    Object.assign(streams.stdout, { isTTY: true, columns: 100, rows: 40 });
    Object.assign(streams.stderr, { isTTY: true });
    let starts = 0;

    expect(await runStableCommand({
      argv: ["attach", "--terminal", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => true,
      inspectProcessVisibility: () => ({ status: "inspection_failed" }),
      startAttach: async (options) => {
        starts += 1;
        return exitedAttach(options, 0);
      }
    })).toBe(ATTACH_EXIT_STATUS.preflightRejected);

    expect(starts).toBe(0);
    expect(setRawMode).not.toHaveBeenCalled();
    expect(streams.stderrText()).toContain("terminal_process_visibility_unavailable");
  });

  it("passes explicit terminal ownership to the internal attachment", async () => {
    const streams = io();
    Object.assign(streams.input, {
      isTTY: true,
      isRaw: false,
      setRawMode: () => streams.input
    });
    Object.assign(streams.stdout, { isTTY: true, columns: 100, rows: 40 });
    Object.assign(streams.stderr, { isTTY: true });

    expect(await runStableCommand({
      argv: ["attach", "--terminal", "--manifest", "task.json", "--", "agent", "--terminal"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => true,
      startAttach: async (options) => {
        expect(options.terminal).toBe(true);
        return exitedAttach(options, 0);
      }
    })).toBe(0);
  });

  it("owns cancellation while manifest selection is still running", async () => {
    const streams = io();
    let requestSignal: ((signal: "SIGINT" | "SIGTERM" | "SIGHUP") => void) | undefined;
    let releaseManifest!: (exists: boolean) => void;
    const manifestResult = new Promise<boolean>((resolve) => { releaseManifest = resolve; });
    let observeManifest!: () => void;
    const manifestObserved = new Promise<void>((resolve) => { observeManifest = resolve; });
    let starts = 0;
    const running = runStableCommand({
      argv: ["attach", "--json", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => {
        observeManifest();
        return manifestResult;
      },
      installSignalHandlers: (request) => {
        requestSignal = request;
        return () => undefined;
      },
      startAttach: async (options) => {
        starts += 1;
        return exitedAttach(options, 0);
      }
    });

    await manifestObserved;
    const signalInstalledBeforeManifestRead = requestSignal !== undefined;
    requestSignal?.("SIGINT");
    releaseManifest(true);

    expect(await running).toBe(130);
    expect(signalInstalledBeforeManifestRead).toBe(true);
    expect(starts).toBe(0);
    const records = streams.stdoutText().trimEnd().split("\n").filter(Boolean)
      .map((line) => JSON.parse(line));
    expect(records.some(({ event }) => event === "attach_started")).toBe(false);
    expect(records.at(-1)).toMatchObject({
      event: "attach_error",
      reason: "signal_termination",
      data: { exitStatus: 130, owner: "supervisor" }
    });
  });

  it("does not announce attach before manifest selection succeeds", async () => {
    const streams = io();
    let releaseManifest!: () => void;
    const manifestResult = new Promise<boolean>((resolve) => {
      releaseManifest = () => resolve(true);
    });
    let manifestObserved!: () => void;
    const observed = new Promise<void>((resolve) => { manifestObserved = resolve; });
    const running = runStableCommand({
      argv: ["attach", "--json", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => {
        manifestObserved();
        return manifestResult;
      },
      startAttach: async (options) => exitedAttach(options, 0)
    });

    await observed;
    expect(streams.stdoutText()).not.toContain("attach_started");
    releaseManifest();
    expect(await running).toBe(0);
    expect(streams.stdoutText()).toContain("attach_started");
  });

  it("keeps one signal owner across startup and final lease settlement", async () => {
    const streams = io();
    let requestSignal!: (signal: "SIGINT" | "SIGTERM" | "SIGHUP") => void;
    let removed = 0;
    let resolveStart!: (value: StartInternalAttachResult) => void;
    const startResult = new Promise<StartInternalAttachResult>((resolve) => {
      resolveStart = resolve;
    });
    let startReached!: () => void;
    const reached = new Promise<void>((resolve) => {
      startReached = resolve;
    });
    let resolveLeaseSettlement!: () => void;
    const leaseSettlement = new Promise<void>((resolve) => {
      resolveLeaseSettlement = resolve;
    });
    let shutdownRequests = 0;
    let shutdownRequested = false;
    const session = exitedAttach({ agentCommand: ["agent"] } as AttachSupervisorOptions, 0);
    const attached = (session as Extract<StartInternalAttachResult, { status: "ok" }>).attached;
    const delayedAttached: AttachedSupervisor = {
      ...attached,
      wait: async () => {
        await leaseSettlement;
        return attached.getSession();
      },
      dispose: () => {
        if (shutdownRequested) return;
        shutdownRequested = true;
        shutdownRequests += 1;
      }
    };

    const running = runStableCommand({
      argv: ["attach", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => true,
      installSignalHandlers: (request) => {
        requestSignal = request;
        return () => { removed += 1; };
      },
      startAttach: async (options) => {
        expect(options.installProcessSignalHandlers).toBe(false);
        startReached();
        return startResult;
      }
    });

    await reached;
    requestSignal("SIGTERM");
    resolveStart({
      status: "ok",
      attached: delayedAttached,
      taskInput: {} as Extract<StartInternalAttachResult, { status: "ok" }>["taskInput"]
    });
    await Promise.resolve();
    requestSignal("SIGHUP");
    resolveLeaseSettlement();

    expect(await running).toBe(143);
    expect(shutdownRequests).toBe(1);
    expect(removed).toBe(1);
  });

  it("preserves UTF-8 characters split across machine-output chunks", () => {
    const output = new PassThrough();
    const text = collect(output);
    const writer = createStableEventWriter(output);
    const encoded = Buffer.from("雪", "utf8");

    for (const event of ["child_stdout", "child_stderr", "supervisor_output"] as const) {
      const stream = writer.stream(event);
      stream.write(encoded.subarray(0, 1));
      stream.write(encoded.subarray(1));
    }

    const records = text().trimEnd().split("\n").map((line) => JSON.parse(line));
    for (const event of ["child_stdout", "child_stderr", "supervisor_output"] as const) {
      expect(records.filter((record) => record.event === event)
        .map((record) => record.data.text).join(""))
        .toBe("雪");
    }
  });

  it("propagates machine-writer backpressure to framed child streams", async () => {
    let releaseWrite!: () => void;
    const output = new Writable({
      highWaterMark: 1,
      write(_chunk, _encoding, callback) {
        releaseWrite = callback;
      }
    });
    const stream = createStableEventWriter(output).stream("child_stdout");
    let drained = false;
    stream.once("drain", () => { drained = true; });

    expect(stream.write("output")).toBe(false);
    expect(drained).toBe(false);
    releaseWrite();
    await new Promise((resolve) => setImmediate(resolve));
    expect(drained).toBe(true);
  });

  it("settles the attach when the JSON destination fails", async () => {
    const input = new PassThrough();
    const stderr = new PassThrough();
    let shutdownRequested = false;
    let settle!: () => void;
    const settled = new Promise<void>((resolve) => { settle = resolve; });
    const base = exitedAttach({ agentCommand: ["agent"] } as AttachSupervisorOptions, 0);
    const baseAttached = (base as Extract<StartInternalAttachResult, { status: "ok" }>).attached;
    const attached: AttachedSupervisor = {
      ...baseAttached,
      wait: async () => {
        await settled;
        return baseAttached.getSession();
      },
      dispose: () => {
        if (shutdownRequested) return;
        shutdownRequested = true;
        settle();
      }
    };
    const stdout = new Writable({
      write(_chunk, _encoding, callback) {
        callback(new Error("broken JSON destination"));
      }
    });

    const status = await runStableCommand({
      argv: ["attach", "--json", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: { input, stdout, stderr },
      manifestExists: async () => true,
      startAttach: async () => ({
        status: "ok",
        attached,
        taskInput: {} as Extract<StartInternalAttachResult, { status: "ok" }>["taskInput"]
      })
    });

    expect(status).toBe(ATTACH_EXIT_STATUS.supervisorFailure);
    expect(shutdownRequested).toBe(true);
  });

  it("projects unsupported publication as fail-closed public guidance", async () => {
    const streams = io();
    await runStableCommand({
      argv: ["attach", "--json", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => true,
      startAttach: async (options) => {
        const session = createSession({ runId: "unsupported", agentCommand: ["agent"] });
        options.onCommandResult?.({
          operation: "publish",
          output: "completed",
          result: {
            operation: "publish",
            operationOutcome: "blocked",
            storeStatus: "not_published",
            storeReason: "platform_capability_unsupported",
            inspectionStatus: "invalid",
            mutationRestriction: "none",
            recoveryRequired: false,
            message: "platform_capability_unsupported",
            session,
            durableMutationPerformed: false
          }
        });
        return exitedAttach(options, 0);
      }
    });

    const commandResult = streams.stdoutText().trimEnd().split("\n")
      .map((line) => JSON.parse(line))
      .find((record) => record.event === "command_result");
    expect(commandResult).toMatchObject({
      reason: "platform_capability_unsupported",
      data: {
        operation: "publish",
        outcome: "blocked",
        durableMutationPerformed: false,
        recoveryRequired: false,
        mutationRestriction: "none",
        proofAuthorityExists: false,
        mutationsBlocked: false,
        operatorAction: "use_supported_platform"
      }
    });
  });

  it("prints root help and reads version from package metadata without starting attach", async () => {
    const helpIo = io();
    let starts = 0;
    expect(await runStableCommand({
      argv: ["--help"],
      cwd: "/workspace",
      io: helpIo,
      startAttach: async () => {
        starts += 1;
        throw new Error("unexpected attach");
      }
    })).toBe(0);
    expect(helpIo.stdoutText()).toContain("np attach");
    expect(helpIo.stderrText()).toBe("");

    const attachHelpIo = io();
    expect(await runStableCommand({
      argv: ["attach", "--help"],
      cwd: "/workspace",
      io: attachHelpIo,
      startAttach: async () => {
        starts += 1;
        throw new Error("unexpected attach");
      }
    })).toBe(0);
    expect(attachHelpIo.stdoutText()).toContain(
      "np attach --terminal --manifest path -- child-command child-arguments"
    );
    expect(attachHelpIo.stdoutText()).toContain("Linux");
    expect(attachHelpIo.stdoutText()).toContain("stdin, stdout, and stderr must be TTY devices");
    expect(attachHelpIo.stdoutText()).toContain("cannot be combined with --json");
    expect(attachHelpIo.stdoutText()).toContain("all terminal input belongs to the child");
    expect(attachHelpIo.stdoutText()).toContain("slash commands are not intercepted");

    const versionIo = io();
    const packageMetadata = JSON.parse(await readFile("package.json", "utf8")) as { version: string };
    expect(await runStableCommand({
      argv: ["--version"],
      cwd: "/workspace",
      io: versionIo,
      startAttach: async () => {
        starts += 1;
        throw new Error("unexpected attach");
      }
    })).toBe(0);
    expect(versionIo.stdoutText()).toBe(`${packageMetadata.version}\n`);
    expect(starts).toBe(0);
  });

  it("returns stable invocation and manifest rejection statuses before attach starts", async () => {
    let starts = 0;
    const invalidIo = io();
    expect(await runStableCommand({
      argv: ["attach", "agent"],
      cwd: "/workspace",
      io: invalidIo,
      startAttach: async () => {
        starts += 1;
        throw new Error("unexpected attach");
      }
    })).toBe(ATTACH_EXIT_STATUS.invalidInvocation);
    expect(invalidIo.stderrText()).toContain("[invalid_invocation]");

    const missingIo = io();
    expect(await runStableCommand({
      argv: ["attach", "--", "agent"],
      cwd: "/workspace",
      io: missingIo,
      manifestExists: async () => false,
      startAttach: async () => {
        starts += 1;
        throw new Error("unexpected attach");
      }
    })).toBe(ATTACH_EXIT_STATUS.preflightRejected);
    expect(missingIo.stderrText()).toContain("[manifest_missing]");
    expect(starts).toBe(0);
  });

  it("keeps child streams separate from supervisor output in human mode", async () => {
    const streams = io();
    const status = await runStableCommand({
      argv: ["attach", "--manifest", "task.json", "--", "agent", "two words"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => true,
      startAttach: async (options) => {
        options.io.childOutput?.write("child-out");
        options.io.childErrorOutput?.write("child-error");
        options.io.output.write("supervisor-status\n");
        return exitedAttach(options, 7);
      }
    });

    expect(status).toBe(7);
    expect(streams.stdoutText()).toBe("child-out");
    expect(streams.stderrText()).toBe("child-errorsupervisor-status\n");
  });

  it("emits deterministic JSON records and identifies child-owned exit status", async () => {
    const streams = io();
    const status = await runStableCommand({
      argv: ["attach", "--json", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => true,
      startAttach: async (options) => {
        options.io.childOutput?.write("out\n");
        options.io.childErrorOutput?.write("err\n");
        options.io.output.write("status\n");
        options.onCommandResult?.({
          operation: "status",
          output: "completed"
        });
        return exitedAttach(options, 5);
      }
    });

    const records = streams.stdoutText().trimEnd().split("\n").map((line) => JSON.parse(line));
    expect(status).toBe(5);
    expect(records.map(({ event }) => event)).toEqual([
      "attach_started",
      "child_stdout",
      "child_stderr",
      "supervisor_output",
      "command_result",
      "child_exit",
      "attach_exit"
    ]);
    expect(records.every(({ schema }) => schema === "normproof.attach.event")).toBe(true);
    expect(records.at(-1)).toMatchObject({
      event: "attach_exit",
      code: "child_exit_propagated",
      data: { exitStatus: 5, owner: "child" }
    });
    expect(streams.stderrText()).toBe("");
  });

  it("maps explicit startup failure ownership without inspecting reason text", async () => {
    expect(expectedStartupStatus("input_rejection")).toBe(65);
    expect(expectedStartupStatus("supervisor_failure")).toBe(70);
    const rejectedIo = io();
    expect(await runStableCommand({
      argv: ["attach", "--json", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: rejectedIo,
      manifestExists: async () => true,
      startAttach: async () => ({
        status: "failed",
        owner: "input_rejection",
        reason: "rejected_by_policy",
        message: "input rejected"
      })
    })).toBe(ATTACH_EXIT_STATUS.preflightRejected);
    const rejectedRecords = rejectedIo.stdoutText().trimEnd().split("\n").map((line) => JSON.parse(line));
    expect(rejectedRecords.at(-1)).toMatchObject({
      event: "attach_error",
      reason: "rejected_by_policy",
      data: { exitStatus: ATTACH_EXIT_STATUS.preflightRejected, owner: "supervisor" }
    });
    expect(rejectedIo.stderrText()).toBe("");

    const failedIo = io();
    expect(await runStableCommand({
      argv: ["attach", "--json", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: failedIo,
      manifestExists: async () => true,
      startAttach: async () => ({
        status: "failed",
        owner: "supervisor_failure",
        reason: "manifest_store_failed",
        message: "durable startup failed"
      })
    })).toBe(ATTACH_EXIT_STATUS.supervisorFailure);
    expect(failedIo.stdoutText()).toContain('"reason":"manifest_store_failed"');

    const cleanupIo = io();
    expect(await runStableCommand({
      argv: ["attach", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: cleanupIo,
      manifestExists: async () => true,
      startAttach: async () => ({
        status: "failed",
        owner: "supervisor_failure",
        reason: "ownership_cleanup_failed",
        message: "lease cleanup failed"
      })
    })).toBe(ATTACH_EXIT_STATUS.supervisorFailure);
  });

  it("gives failed-start ownership cleanup precedence over a startup signal", async () => {
    const streams = io();
    let requestSignal!: (signal: "SIGINT" | "SIGTERM" | "SIGHUP") => void;

    expect(await runStableCommand({
      argv: ["attach", "--json", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => true,
      installSignalHandlers: (request) => {
        requestSignal = request;
        return () => undefined;
      },
      startAttach: async () => {
        requestSignal("SIGINT");
        return {
          status: "failed",
          owner: "supervisor_failure",
          ownershipCleanupFailed: true,
          reason: "ownership_cleanup_failed",
          message: "lease cleanup failed"
        };
      }
    })).toBe(ATTACH_EXIT_STATUS.supervisorFailure);
    expect(streams.stdoutText()).toContain('"reason":"ownership_cleanup_failed"');
  });

  it("gives attached-session ownership cleanup precedence over a signal", async () => {
    const streams = io();
    let requestSignal!: (signal: "SIGINT" | "SIGTERM" | "SIGHUP") => void;

    expect(await runStableCommand({
      argv: ["attach", "--json", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => true,
      installSignalHandlers: (request) => {
        requestSignal = request;
        return () => undefined;
      },
      startAttach: async (options) => {
        const base = createSession({
          runId: "cleanup_failed_after_signal",
          agentCommand: options.agentCommand,
          workspaceRoot: "/workspace",
          runRoot: "/workspace/.normproof/runs/cleanup_failed_after_signal"
        });
        const childSignalled = markAgentExited(base, {
          exitCode: null,
          signal: "SIGHUP",
          kind: "signal"
        });
        const failed = markOwnershipCleanupFailed(childSignalled, "lease cleanup failed");
        requestSignal("SIGTERM");
        return {
          status: "ok",
          attached: {
            getSession: () => failed,
            wait: async () => failed,
            writeUserLine: async () => undefined,
            dispose: () => undefined
          },
          taskInput: {} as Extract<StartInternalAttachResult, { status: "ok" }>["taskInput"]
        };
      }
    })).toBe(ATTACH_EXIT_STATUS.supervisorFailure);
    expect(streams.stdoutText()).toContain('"code":"ownership_cleanup_failed"');
  });

  it("maps child signals without changing child ownership", async () => {

    const signalledIo = io();
    expect(await runStableCommand({
      argv: ["attach", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: signalledIo,
      manifestExists: async () => true,
      startAttach: async (options) => exitedAttach(options, 0, "SIGTERM")
    })).toBe(143);
  });

  it("reports Supervisor failure when terminal cleanup fails after a child signal", async () => {
    const streams = io();

    expect(await runStableCommand({
      argv: ["attach", "--manifest", "task.json", "--", "agent"],
      cwd: "/workspace",
      io: streams,
      manifestExists: async () => true,
      startAttach: async (options) => {
        const failed = markOwnershipRetained(markChildFailed(createSession({
          runId: "cleanup_failed_after_child_signal",
          agentCommand: options.agentCommand,
          workspaceRoot: "/workspace",
          runRoot: "/workspace/.normproof/runs/cleanup_failed_after_child_signal"
        }), {
          error: "terminal_restoration_failed:restore denied",
          exitCode: null,
          signal: "SIGTERM",
          settlementKind: "signal"
        }));
        return {
          status: "ok",
          attached: {
            getSession: () => failed,
            wait: async () => failed,
            writeUserLine: async () => undefined,
            dispose: () => undefined
          },
          taskInput: {} as Extract<StartInternalAttachResult, { status: "ok" }>["taskInput"]
        };
      }
    })).toBe(ATTACH_EXIT_STATUS.supervisorFailure);
  });

  it("contains no reason-substring startup classification", async () => {
    const source = await readFile(
      "src/adapters/cli-supervisor/stable-attach/entry.ts",
      "utf8"
    );
    expect(source).not.toContain("isPreflightReason");
    expect(source).not.toMatch(/reason\.includes\(/);
  });
});
