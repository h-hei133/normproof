import { EventEmitter } from "node:events";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { access, chmod, mkdtemp, mkdir, readFile, readdir, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { PassThrough, type Writable } from "node:stream";
import { execFile, type ChildProcessWithoutNullStreams } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import type {
  AttachSupervisorOptions,
  AttachedSupervisor
} from "../../../src/adapters/cli-supervisor/supervisor.js";
import {
  parseInternalAttachArgs,
  runInternalAttach
} from "../../../src/adapters/cli-supervisor/cli.js";
import { startInternalAttach } from "../../../src/adapters/cli-supervisor/internal-attach/session-start.js";
import {
  initializeInternalTaskInput,
  preflightInternalTaskInput
} from "../../../src/adapters/cli-supervisor/internal-attach/task-input.js";
import { createSession, type SupervisorSession } from "../../../src/adapters/cli-supervisor/session.js";
import { attachSupervisor } from "../../../src/adapters/cli-supervisor/supervisor.js";
import { createLocalControlEndpoint } from "../../../src/adapters/cli-supervisor/local-control/endpoint.js";
import { sendPacketToChild } from "../../../src/adapters/cli-supervisor/packet-delivery/send.js";
import { loadDeliveryRecords } from "../../../src/runtime/agent-delivery/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import { loadStoredRunNormContext } from "../../../src/runtime/run-norm-context/store.js";
import {
  acquireSessionLease,
  releaseSessionLease
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";
import {
  confirmedProcessAbsence,
  unconfirmedTermination
} from "../../../src/adapters/cli-supervisor/session-lifecycle/agent-session/settlement.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture(manifestOverrides: Record<string, unknown> = {}) {
  const root = await mkdtemp(join(tmpdir(), "normproof-internal-attach-"));
  roots.push(root);
  const workspace = join(root, "workspace");
  const manifestPath = join(workspace, "config", "task.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await mkdir(workspace, { recursive: true });
  await execFileAsync("git", ["init", "-q"], { cwd: workspace });
  const manifest = {
    version: "0.5",
    taskId: "run_v26_attach",
    mode: "software-dev",
    goal: "Exercise the internal v2 attach entry.",
    workspace: "..",
    allowsMutation: true,
    verification: {
      required: true,
      commands: [
        ["npm", "run", "typecheck"],
        ["npm", "test", "--", "test/runtime/agent-task/"]
      ]
    },
    constraints: {
      allowedPaths: ["src/**", "test/**"],
      forbiddenPaths: ["src/contracts/v2/**"]
    },
    ...manifestOverrides
  };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return { root, workspace, manifestPath, manifest };
}

function collect(stream: PassThrough) {
  let text = "";
  stream.on("data", (chunk) => {
    text += chunk.toString();
  });
  return () => text;
}

function attachedFor(options: AttachSupervisorOptions, status: "exited" | "failed" = "exited"): AttachedSupervisor {
  const base = createSession({
    runId: options.runId,
    agentCommand: options.agentCommand,
    workspaceRoot: options.workspaceRoot,
    runRoot: options.runRoot
  });
  const session: SupervisorSession = {
    ...base,
    status,
    agentExitCode: status === "exited" ? 0 : null,
    lastError: status === "failed" ? "simulated child launch failure" : null
  };
  return {
    getSession: () => session,
    wait: async () => session,
    writeUserLine: async () => undefined,
    dispose: () => undefined
  };
}

function pendingAttachedFor(options: AttachSupervisorOptions): {
  attached: AttachedSupervisor;
  settle: () => void;
} {
  const base = createSession({
    runId: options.runId,
    agentCommand: options.agentCommand,
    workspaceRoot: options.workspaceRoot,
    runRoot: options.runRoot
  });
  const attachedSession: SupervisorSession = { ...base, status: "attached" };
  const exitedSession: SupervisorSession = {
    ...attachedSession,
    status: "exited",
    agentExitCode: 0,
    childExitKind: "normal"
  };
  let settle!: () => void;
  const wait = new Promise<SupervisorSession>((resolveWait) => {
    settle = () => resolveWait(exitedSession);
  });
  return {
    attached: {
      getSession: () => attachedSession,
      getSettlement: () => confirmedProcessAbsence(),
      wait: async () => wait,
      writeUserLine: async () => undefined,
      dispose: () => undefined
    },
    settle
  };
}

describe("internal v2 attach entry", () => {
  it("classifies a task durability write failure as Supervisor-owned", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "task_write_failure" });
    const runRoot = join(workspace, ".normproof", "runs", "task_write_failure");
    const taskRoot = join(runRoot, "task");
    let started;
    try {
      started = await startInternalAttach({
        manifestPath,
        agentCommand: ["fake-agent"],
        io: { input: new PassThrough(), output: new PassThrough() },
        onStartupBoundary: async (boundary) => {
          if (boundary === "before_task_record_initialization") {
            await mkdir(taskRoot);
            await chmod(taskRoot, 0o500);
          }
        },
        attachSupervisorFn: attachedFor
      });
    } finally {
      await chmod(taskRoot, 0o700);
    }

    expect(started).toMatchObject({
      status: "failed",
      owner: "supervisor_failure",
      reason: "task_write_failed"
    });
    expect(existsSync(join(runRoot, "session-lease.json"))).toBe(false);
  });

  it("stops after preflight without acquiring a lease when cancelled", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "cancel_before_lease" });
    const controller = new AbortController();
    let spawned = false;
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      abortSignal: controller.signal,
      onStartupBoundary: (boundary) => {
        if (boundary === "before_lease_acquisition") controller.abort();
      },
      attachSupervisorFn: (options) => {
        spawned = true;
        return attachedFor(options);
      }
    });
    if (started.status === "ok") await started.attached.wait();

    expect(started).toMatchObject({
      status: "failed",
      owner: "supervisor_failure",
      reason: "startup_cancelled"
    });
    expect(spawned).toBe(false);
    expect(existsSync(join(workspace, ".normproof", "runs", "cancel_before_lease"))).toBe(false);
  });

  it("releases an acquired lease before stopping cancelled startup", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "cancel_after_lease" });
    const controller = new AbortController();
    let spawned = false;
    const leasePath = join(
      workspace,
      ".normproof",
      "runs",
      "cancel_after_lease",
      "session-lease.json"
    );
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      abortSignal: controller.signal,
      onStartupBoundary: (boundary) => {
        if (boundary === "after_lease_acquisition") {
          expect(existsSync(leasePath)).toBe(true);
          controller.abort();
        }
      },
      attachSupervisorFn: (options) => {
        spawned = true;
        return attachedFor(options);
      }
    });
    if (started.status === "ok") await started.attached.wait();

    expect(started).toMatchObject({ status: "failed", reason: "startup_cancelled" });
    expect(spawned).toBe(false);
    expect(existsSync(leasePath)).toBe(false);
  });

  it("clears child possibility without spawning after cancellation", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "cancel_before_spawn" });
    const controller = new AbortController();
    let spawned = false;
    const leasePath = join(
      workspace,
      ".normproof",
      "runs",
      "cancel_before_spawn",
      "session-lease.json"
    );
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      abortSignal: controller.signal,
      onStartupBoundary: (boundary) => {
        if (boundary === "before_child_spawn") {
          const lease = JSON.parse(readFileSync(leasePath, "utf8")) as {
            childProcessMayExist?: boolean;
            childProcessId?: number;
          };
          expect(lease.childProcessMayExist).toBe(true);
          expect(lease.childProcessId).toBeUndefined();
          controller.abort();
        }
      },
      attachSupervisorFn: (options) => {
        spawned = true;
        return attachedFor(options);
      }
    });
    if (started.status === "ok") await started.attached.wait();

    expect(started).toMatchObject({ status: "failed", reason: "startup_cancelled" });
    expect(spawned).toBe(false);
    expect(existsSync(leasePath)).toBe(false);
  });

  it("stops between task and norm-context durability operations", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "cancel_before_context_store" });
    const controller = new AbortController();
    let spawned = false;
    const runRoot = join(workspace, ".normproof", "runs", "cancel_before_context_store");
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      abortSignal: controller.signal,
      onStartupBoundary: (boundary) => {
        if (boundary === "before_norm_context_storage") controller.abort();
      },
      attachSupervisorFn: (options) => {
        spawned = true;
        return attachedFor(options);
      }
    });
    if (started.status === "ok") await started.attached.wait();

    expect(started).toMatchObject({ status: "failed", reason: "startup_cancelled" });
    expect(existsSync(join(runRoot, "task", "task-packet.json"))).toBe(true);
    expect(existsSync(join(runRoot, "run-norm-context", "context.json"))).toBe(false);
    expect(existsSync(join(runRoot, "session-lease.json"))).toBe(false);
    expect(spawned).toBe(false);
  });

  it("preflights manifest and workspace without creating the run directory", async () => {
    const { workspace, manifestPath } = await fixture();
    const runRoot = join(workspace, ".normproof", "runs", "run_v26_attach");

    const result = await preflightInternalTaskInput(manifestPath);

    expect(result).toMatchObject({
      status: "ok",
      value: {
        runId: "run_v26_attach",
        workspaceRoot: resolve(workspace),
        runRoot,
        normContext: {
          runId: "run_v26_attach",
          manifestHash: expect.stringMatching(/^[a-f0-9]{64}$/),
          normContextIdentity: expect.stringMatching(/^[a-f0-9]{64}$/),
          proofEvidence: false,
          proofTruth: false
        },
        activeRunBinding: {
          runId: "run_v26_attach",
          manifestHash: expect.stringMatching(/^[a-f0-9]{64}$/),
          normContextIdentity: expect.stringMatching(/^[a-f0-9]{64}$/),
          profileSelector: "software-completion-v0",
          profileSourceFingerprint: expect.stringMatching(/^[a-f0-9]{64}$/),
          profileSourceIdentity: "norm-packs/software-completion-v0/profile.json",
          allowedCommandIds: [
            expect.stringMatching(/^verify_[a-f0-9]+$/),
            expect.stringMatching(/^verify_[a-f0-9]+$/)
          ],
          requiredFinalCommandIds: [
            expect.stringMatching(/^verify_[a-f0-9]+$/),
            expect.stringMatching(/^verify_[a-f0-9]+$/)
          ]
        }
      }
    });
    if (result.status !== "ok") return;
    expect(Object.isFrozen(result.value.activeRunBinding)).toBe(true);
    expect(Object.isFrozen(result.value.activeRunBinding.allowedCommandIds)).toBe(true);
    expect(existsSync(runRoot)).toBe(false);
  });

  it("stores the preflight norm context exactly during task initialization", async () => {
    const { manifestPath } = await fixture({
      taskId: "run_norm_initialized",
      normProfile: "software-completion-v0"
    });
    const preflight = await preflightInternalTaskInput(manifestPath);
    expect(preflight.status).toBe("ok");
    if (preflight.status !== "ok") return;
    const acquired = await acquireSessionLease({
      runRoot: preflight.value.runRoot,
      runId: preflight.value.runId
    });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;

    const initialized = await initializeInternalTaskInput(preflight.value);
    expect(initialized).toMatchObject({
      status: "ok",
      value: { normContext: preflight.value.normContext }
    });
    expect(await loadStoredRunNormContext({
      runRoot: preflight.value.runRoot,
      runId: preflight.value.runId
    })).toMatchObject({ status: "ok", context: preflight.value.normContext });
    expect(await releaseSessionLease(acquired.lease)).toEqual({ status: "released" });
  });

  it("rejects an unknown norm profile before ownership and child spawn", async () => {
    const { workspace, manifestPath } = await fixture({
      taskId: "run_unknown_norm",
      normProfile: "unknown_norm"
    });
    let spawned = false;
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        spawned = true;
        return attachedFor(options);
      }
    });
    expect(started).toMatchObject({ status: "failed", reason: "norm_context_resolution_failed" });
    expect(spawned).toBe(false);
    expect(existsSync(join(workspace, ".normproof", "runs", "run_unknown_norm"))).toBe(false);
  });

  it("rejects required verification without commands before ownership and child spawn", async () => {
    const { workspace, manifestPath } = await fixture({
      taskId: "run_empty_required_verification",
      verification: { required: true, commands: [] }
    });
    let spawned = false;
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        spawned = true;
        return attachedFor(options);
      }
    });

    expect(started).toMatchObject({ status: "failed", reason: "norm_context_resolution_failed" });
    expect(spawned).toBe(false);
    expect(existsSync(join(workspace, ".normproof", "runs", "run_empty_required_verification"))).toBe(false);
  });

  it("rejects explicit enforcement before ownership and child spawn", async () => {
    const { workspace, manifestPath } = await fixture({
      taskId: "run_inactive_enforcement",
      enforcementMode: "blocking"
    });
    let spawned = false;
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        spawned = true;
        return attachedFor(options);
      }
    });

    expect(started).toMatchObject({ status: "failed", reason: "unsupported_manifest_feature" });
    expect(spawned).toBe(false);
    expect(existsSync(join(workspace, ".normproof", "runs", "run_inactive_enforcement"))).toBe(false);
  });

  it("carries a validated repair control policy into supervisor options", async () => {
    const repairControl = {
      maximumRounds: 3,
      maximumElapsedMs: 60_000,
      maximumVerificationDurationMs: 20_000,
      maximumRepeatedGateDecisions: 2,
      maximumConsecutiveNoProgressRounds: 2,
      maximumStorageBytes: 1_000_000,
      approvalBoundary: "before_delivery"
    } as const;
    const { manifestPath } = await fixture({ taskId: "run_policy_input", repairControl });
    let received: AttachSupervisorOptions | undefined;

    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        received = options;
        return attachedFor(options);
      }
    });

    expect(started.status).toBe("ok");
    expect(received?.repairControlPolicy).toEqual(repairControl);
    expect(Object.isFrozen(received?.repairControlPolicy)).toBe(true);
    if (started.status === "ok") await started.attached.wait();
  });

  it("creates the local endpoint before child preparation and cleans it after settlement", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_local_endpoint_order" });
    let descriptorPath: string | undefined;
    let socketPath: string | undefined;
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        expect(options.localControlServer).toBeDefined();
        descriptorPath = options.localControlServer?.descriptorPath;
        socketPath = options.localControlServer?.socketPath;
        expect(descriptorPath).toBeTruthy();
        expect(socketPath).toBeTruthy();
        expect(existsSync(descriptorPath!)).toBe(true);
        expect(existsSync(socketPath!)).toBe(true);
        return attachedFor(options);
      }
    });

    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;
    await started.attached.wait();
    expect(existsSync(descriptorPath!)).toBe(false);
    expect(existsSync(socketPath!)).toBe(false);
    expect(existsSync(join(workspace, ".normproof", "runs", "run_local_endpoint_order", "session-lease.json"))).toBe(false);
  });

  it("releases the lease after confirmed endpoint setup cleanup before child spawn", async () => {
    const { root, workspace, manifestPath } = await fixture({ taskId: "run_local_endpoint_failure" });
    const longRuntime = join(root, "r".repeat(80));
    await mkdir(longRuntime);
    await chmod(longRuntime, 0o700);
    const previousRuntime = process.env.XDG_RUNTIME_DIR;
    process.env.XDG_RUNTIME_DIR = longRuntime;
    let spawned = false;
    try {
      const started = await startInternalAttach({
        manifestPath,
        agentCommand: ["fake-agent"],
        io: { input: new PassThrough(), output: new PassThrough() },
        onStartupBoundary: async (boundary) => {
          if (boundary !== "after_publication_refresh") return;
        },
        attachSupervisorFn: () => {
          spawned = true;
          throw new Error("child spawn must not be reached");
        }
      });
      expect(started.status).toBe("failed");
      expect(spawned).toBe(false);
      await expect(readdir(longRuntime)).resolves.toEqual([]);
      await expect(
        access(join(workspace, ".normproof", "runs", "run_local_endpoint_failure", "session-lease.json"))
      ).rejects.toThrow();
    } finally {
      if (previousRuntime === undefined) delete process.env.XDG_RUNTIME_DIR;
      else process.env.XDG_RUNTIME_DIR = previousRuntime;
    }
  });

  it("rejects stale endpoint preflight before child or terminal startup", async () => {
    const { root, workspace, manifestPath } = await fixture({ taskId: "run_stale_endpoint_preflight" });
    const runtime = join(root, "runtime");
    await mkdir(runtime);
    await chmod(runtime, 0o700);
    const previousRuntime = process.env.XDG_RUNTIME_DIR;
    process.env.XDG_RUNTIME_DIR = runtime;
    const preflight = await preflightInternalTaskInput(manifestPath);
    expect(preflight.status).toBe("ok");
    if (preflight.status !== "ok") return;
    expect(await initializeInternalTaskInput(preflight.value)).toMatchObject({ status: "ok" });
    const stale = await createLocalControlEndpoint({
      runRoot: preflight.value.runRoot,
      runId: preflight.value.runId,
      sessionId: "session_stale_endpoint_preflight",
      runtimeDirectory: runtime,
      onConnection: () => undefined
    });
    const descriptor = JSON.parse(await readFile(stale.descriptorPath, "utf8")) as Record<string, unknown>;
    descriptor.processId = 999_999_999;
    descriptor.processStartIdentity = 1;
    const staleDescriptor = `${JSON.stringify(descriptor)}\n`;
    await writeFile(stale.descriptorPath, staleDescriptor);
    const unknownEntry = join(dirname(stale.socketPath), "unknown-resource");
    await writeFile(unknownEntry, "must remain\n");
    let spawned = false;
    try {
      const started = await startInternalAttach({
        manifestPath,
        terminal: true,
        agentCommand: ["fake-agent"],
        io: { input: new PassThrough(), output: new PassThrough() },
        attachSupervisorFn: () => {
          spawned = true;
          throw new Error("child startup must not be reached");
        }
      });

      expect(started).toMatchObject({
        status: "failed",
        owner: "supervisor_failure",
        reason: "local_control_endpoint_creation_failed"
      });
      expect(spawned).toBe(false);
      await expect(access(join(preflight.value.runRoot, "session-lease.json"))).rejects.toThrow();
      await expect(access(stale.socketPath)).resolves.toBeUndefined();
      await expect(readFile(stale.descriptorPath, "utf8")).resolves.toBe(staleDescriptor);
      await expect(access(unknownEntry)).resolves.toBeUndefined();
    } finally {
      await stale.close();
      if (previousRuntime === undefined) delete process.env.XDG_RUNTIME_DIR;
      else process.env.XDG_RUNTIME_DIR = previousRuntime;
    }
  });

  it("retains the lease after partial stale cleanup uncertainty before child startup", async () => {
    const { root, workspace, manifestPath } = await fixture({ taskId: "run_stale_endpoint_uncertain_start" });
    const runtime = join(root, "runtime");
    await mkdir(runtime);
    await chmod(runtime, 0o700);
    const previousRuntime = process.env.XDG_RUNTIME_DIR;
    process.env.XDG_RUNTIME_DIR = runtime;
    const preflight = await preflightInternalTaskInput(manifestPath);
    expect(preflight.status).toBe("ok");
    if (preflight.status !== "ok") return;
    expect(await initializeInternalTaskInput(preflight.value)).toMatchObject({ status: "ok" });
    const stale = await createLocalControlEndpoint({
      runRoot: preflight.value.runRoot,
      runId: preflight.value.runId,
      sessionId: "session_stale_endpoint_uncertain_start",
      runtimeDirectory: runtime,
      onConnection: () => undefined
    });
    const descriptor = JSON.parse(await readFile(stale.descriptorPath, "utf8")) as Record<string, unknown>;
    descriptor.processId = 999_999_999;
    descriptor.processStartIdentity = 1;
    await writeFile(stale.descriptorPath, `${JSON.stringify(descriptor)}\n`);
    let spawned = false;
    let rootRestricted = false;
    try {
      const started = await startInternalAttach({
        manifestPath,
        terminal: true,
        agentCommand: ["fake-agent"],
        io: { input: new PassThrough(), output: new PassThrough() },
        onStartupBoundary: async (boundary) => {
          if (boundary !== "after_publication_refresh") return;
          await chmod(preflight.value.runRoot, 0o500);
          rootRestricted = true;
        },
        attachSupervisorFn: () => {
          spawned = true;
          throw new Error("child startup must not be reached");
        }
      });

      expect(rootRestricted).toBe(true);
      expect(started).toMatchObject({
        status: "failed",
        owner: "supervisor_failure",
        ownershipCleanupFailed: true,
        reason: "local_control_endpoint_cleanup_uncertain"
      });
      expect(spawned).toBe(false);
      await expect(access(join(preflight.value.runRoot, "session-lease.json"))).resolves.toBeUndefined();
      await expect(access(stale.socketPath)).rejects.toThrow();
      await expect(access(stale.descriptorPath)).resolves.toBeUndefined();
    } finally {
      await chmod(preflight.value.runRoot, 0o700);
      await stale.close();
      if (previousRuntime === undefined) delete process.env.XDG_RUNTIME_DIR;
      else process.env.XDG_RUNTIME_DIR = previousRuntime;
    }
  });

  it("retains the lease when endpoint cleanup is uncertain after settlement", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_local_endpoint_uncertain" });
    let localControl: NonNullable<AttachSupervisorOptions["localControlServer"]> | undefined;
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        localControl = options.localControlServer;
        return attachedFor(options);
      }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok" || localControl === undefined) return;
    const descriptor = JSON.parse(await readFile(localControl.descriptorPath, "utf8")) as Record<string, unknown>;
    await writeFile(localControl.descriptorPath, `${JSON.stringify({ ...descriptor, unexpected: true })}\n`);
    const session = await started.attached.wait();
    expect(session.status).toBe("failed");
    expect(session.ownershipCleanupStatus).toBe("failed");
    await expect(
      access(join(workspace, ".normproof", "runs", "run_local_endpoint_uncertain", "session-lease.json"))
    ).resolves.toBeUndefined();
  });

  it("rejects an invalid repair control policy before ownership and child spawn", async () => {
    const { workspace, manifestPath } = await fixture({
      taskId: "run_invalid_policy",
      repairControl: {
        maximumRounds: 0,
        maximumElapsedMs: 60_000,
        maximumVerificationDurationMs: 20_000,
        maximumRepeatedGateDecisions: 2,
        maximumConsecutiveNoProgressRounds: 2,
        maximumStorageBytes: 1_000_000,
        approvalBoundary: "before_repair"
      }
    });
    let spawned = false;

    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        spawned = true;
        return attachedFor(options);
      }
    });

    expect(started).toMatchObject({ status: "failed", reason: "invalid_repair_control_policy" });
    expect(spawned).toBe(false);
    expect(existsSync(join(workspace, ".normproof", "runs", "run_invalid_policy"))).toBe(false);
  });

  it("keeps repair control policy absent for existing manifests", async () => {
    const { manifestPath } = await fixture({ taskId: "run_without_policy" });
    let received: AttachSupervisorOptions | undefined;

    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        received = options;
        return attachedFor(options);
      }
    });

    expect(started.status).toBe("ok");
    expect(received?.repairControlPolicy).toBeUndefined();
    if (started.status === "ok") await started.attached.wait();
  });

  it("rejects changed manifest bytes before task record initialization", async () => {
    const { workspace, manifestPath, manifest } = await fixture({ taskId: "run_manifest_changed" });
    const preflight = await preflightInternalTaskInput(manifestPath);
    expect(preflight.status).toBe("ok");
    if (preflight.status !== "ok") return;
    const acquired = await acquireSessionLease({
      runRoot: preflight.value.runRoot,
      runId: preflight.value.runId
    });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;
    await writeFile(manifestPath, `${JSON.stringify({ ...manifest, goal: "changed" }, null, 2)}\n`);

    const initialized = await initializeInternalTaskInput(preflight.value);

    expect(initialized).toMatchObject({ status: "failed", reason: "manifest_changed" });
    const taskRoot = join(workspace, ".normproof", "runs", "run_manifest_changed", "task");
    expect(existsSync(join(taskRoot, "task-packet.json"))).toBe(false);
    expect(existsSync(join(taskRoot, "meta.json"))).toBe(false);
    expect(await releaseSessionLease(acquired.lease)).toEqual({ status: "released" });
  });

  it("does not poison a legacy task record with context from a conflicting manifest", async () => {
    const { manifestPath, manifest } = await fixture({ taskId: "run_legacy_context_conflict" });
    const original = await preflightInternalTaskInput(manifestPath);
    expect(original.status).toBe("ok");
    if (original.status !== "ok") return;
    expect(await initializeStoredTaskRecord({
      runRoot: original.value.runRoot,
      manifest: original.value.manifest,
      manifestHash: original.value.manifestHash
    })).toMatchObject({ status: "ok" });
    await writeFile(manifestPath, `${JSON.stringify({ ...manifest, goal: "Conflicting goal." }, null, 2)}\n`);
    const conflicting = await preflightInternalTaskInput(manifestPath);
    expect(conflicting.status).toBe("ok");
    if (conflicting.status !== "ok") return;
    const acquired = await acquireSessionLease({
      runRoot: conflicting.value.runRoot,
      runId: conflicting.value.runId
    });
    expect(acquired.status).toBe("ok");
    if (acquired.status !== "ok") return;
    expect(await initializeInternalTaskInput(conflicting.value)).toMatchObject({
      status: "failed",
      reason: "task_conflict"
    });
    expect(existsSync(join(conflicting.value.runRoot, "run-norm-context"))).toBe(false);
    expect(await releaseSessionLease(acquired.lease)).toEqual({ status: "released" });
  });

  it("parses one manifest option and a child argv after the separator", () => {
    expect(parseInternalAttachArgs(["--manifest", "task.json", "--", "agent", "--flag"])).toEqual({
      manifestPath: "task.json",
      agentCommand: ["agent", "--flag"]
    });
    expect(() => parseInternalAttachArgs(["--manifest", "task.json"])).toThrow(/child agent argv/);
    expect(() => parseInternalAttachArgs(["--manifest", "a", "--manifest", "b", "--", "agent"])).toThrow(
      /exactly one --manifest/
    );
    expect(
      parseInternalAttachArgs([
        "--manifest",
        "task.json",
        "--",
        "agent",
        "--manifest",
        "child.json",
        "--",
        "child-value"
      ])
    ).toEqual({
      manifestPath: "task.json",
      agentCommand: ["agent", "--manifest", "child.json", "--", "child-value"]
    });
  });

  it("starts the child in the physical manifest workspace from an outside directory", async () => {
    const { workspace, manifestPath } = await fixture();
    const output = new PassThrough();
    const outputText = collect(output);

    expect(process.cwd()).not.toBe(resolve(workspace));
    const exitCode = await runInternalAttach({
      argv: [
        "--manifest",
        manifestPath,
        "--",
        process.execPath,
        "-e",
        "require('node:fs').writeSync(1, `child-cwd:${process.cwd()}`)"
      ],
      io: { input: new PassThrough(), output }
    });

    expect(exitCode).toBe(0);
    expect(outputText()).toContain(`child-cwd:${resolve(workspace)}`);
  });

  it("binds the spawned child process id into the owned session lease", async () => {
    const { workspace, manifestPath } = await fixture();
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: [
        process.execPath,
        "-e",
        "process.stdin.resume(); process.stdin.on('end', () => process.exit(0))"
      ],
      io: { input: new PassThrough(), output: new PassThrough() }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    const leasePath = join(workspace, ".normproof", "runs", "run_v26_attach", "session-lease.json");
    const lease = JSON.parse(await readFile(leasePath, "utf8")) as { childProcessId?: number };
    expect(lease.childProcessId).toBeGreaterThan(0);
    await started.attached.writeUserLine("/np exit");
    await started.attached.wait();
  });

  it("retains ownership when shared settlement is unconfirmed after lease binding fails", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_bind_unconfirmed" });
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        const session: SupervisorSession = {
          ...createSession({
            runId: options.runId,
            agentCommand: options.agentCommand,
            workspaceRoot: options.workspaceRoot,
            runRoot: options.runRoot
          }),
          status: "failed",
          lastError: "operation_settlement_unconfirmed",
          childExitKind: "operation_settlement_unconfirmed"
        };
        return {
          childProcessId: 0,
          getSession: () => session,
          getSettlement: () => unconfirmedTermination(),
          wait: async () => session,
          writeUserLine: async () => undefined,
          dispose: () => undefined
        };
      }
    });

    expect(started).toMatchObject({ status: "failed", reason: "session_lease_bind_failed" });
    const leasePath = join(
      workspace,
      ".normproof",
      "runs",
      "run_bind_unconfirmed",
      "session-lease.json"
    );
    const retained = JSON.parse(await readFile(leasePath, "utf8")) as Record<string, unknown>;
    expect(retained.childProcessMayExist).toBe(true);
    await writeFile(
      leasePath,
      `${JSON.stringify({ ...retained, processId: 2_147_483_647 }, null, 2)}\n`
    );

    let secondSpawned = false;
    const second = await startInternalAttach({
      manifestPath,
      agentCommand: ["other-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        secondSpawned = true;
        return attachedFor(options);
      }
    });
    expect(second).toMatchObject({ status: "failed", reason: "run_in_use" });
    expect(secondSpawned).toBe(false);
    expect(existsSync(leasePath)).toBe(true);
  });

  it("reports ownership cleanup failure after confirmed settlement following a lease bind failure", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_bind_cleanup" });
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        const session: SupervisorSession = {
          ...createSession({
            runId: options.runId,
            agentCommand: options.agentCommand,
            workspaceRoot: options.workspaceRoot,
            runRoot: options.runRoot
          }),
          status: "exited",
          agentExitCode: 0,
          childExitKind: "normal"
        };
        return {
          childProcessId: 0,
          getSession: () => session,
          wait: async () => {
            const leasePath = join(options.runRoot!, "session-lease.json");
            const lease = JSON.parse(await readFile(leasePath, "utf8")) as Record<string, unknown>;
            await writeFile(
              leasePath,
              `${JSON.stringify({ ...lease, leaseToken: "0".repeat(64) }, null, 2)}\n`
            );
            return session;
          },
          writeUserLine: async () => undefined,
          dispose: () => undefined
        };
      }
    });

    expect(started).toMatchObject({ status: "failed", reason: "ownership_cleanup_failed" });
    if (started.status === "failed") {
      expect(started.message).toContain("session_lease_bind_failed");
      expect(started.message).toContain("not_owner");
    }
    expect(
      existsSync(join(workspace, ".normproof", "runs", "run_bind_cleanup", "session-lease.json"))
    ).toBe(true);
  });

  it("reports ownership cleanup failure when child startup fails before returning an attachment", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_start_cleanup" });
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        const leasePath = join(options.runRoot!, "session-lease.json");
        const lease = JSON.parse(readFileSync(leasePath, "utf8")) as Record<string, unknown>;
        writeFileSync(
          leasePath,
          `${JSON.stringify({ ...lease, leaseToken: "0".repeat(64) }, null, 2)}\n`
        );
        throw new Error("simulated child startup failure");
      }
    });

    expect(started).toMatchObject({ status: "failed", reason: "ownership_cleanup_failed" });
    if (started.status === "failed") {
      expect(started.message).toContain("session_start_failed");
      expect(started.message).toContain("not_owner");
    }
    expect(
      existsSync(join(workspace, ".normproof", "runs", "run_start_cleanup", "session-lease.json"))
    ).toBe(true);
  });

  it("retains an unbound lease when startup fails after child identity may have been created", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_partial_start" });
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: () => {
        throw new Error("startup failed after process creation became possible");
      }
    });

    expect(started).toMatchObject({ status: "failed", reason: "session_start_failed" });
    const lease = JSON.parse(await readFile(join(
      workspace,
      ".normproof",
      "runs",
      "run_partial_start",
      "session-lease.json"
    ), "utf8")) as Record<string, unknown>;
    expect(lease).toMatchObject({ childProcessMayExist: true });
    expect(lease.childProcessId).toBeUndefined();
  });

  it("starts the existing supervisor with derived task configuration and summary", async () => {
    const { workspace, manifestPath } = await fixture();
    const input = new PassThrough();
    const output = new PassThrough();
    const outputText = collect(output);
    let attachedOptions: AttachSupervisorOptions | undefined;

    const exitCode = await runInternalAttach({
      argv: ["--manifest", manifestPath, "--", "fake-agent"],
      io: { input, output },
      attachSupervisorFn: (options) => {
        attachedOptions = options;
        return attachedFor(options);
      }
    });

    expect(exitCode).toBe(0);
    expect(attachedOptions).toBeDefined();
    expect(attachedOptions?.workspaceRoot).toBe(resolve(workspace));
    expect(attachedOptions?.runRoot).toBe(join(resolve(workspace), ".normproof", "runs", "run_v26_attach"));
    expect(attachedOptions?.runId).toBe("run_v26_attach");
    expect(attachedOptions?.taskManifestHash).toMatch(/^[a-f0-9]{64}$/);
    expect(attachedOptions?.pathPolicy).toEqual({
      allowedPathPatterns: ["src/**", "test/**"],
      forbiddenPathPatterns: ["src/contracts/v2/**"]
    });
    expect(attachedOptions?.verification?.allowlist.commands).toHaveLength(2);
    expect(attachedOptions?.verification?.requiredEvidenceIds).toEqual(
      attachedOptions?.verification?.allowlist.commands.map(({ commandId }) => commandId)
    );
    const commandIds = attachedOptions!.verification!.allowlist.commands.map(({ commandId }) => commandId);
    expect(outputText()).toContain("run: run_v26_attach");
    expect(outputText()).toContain(`workspace: ${resolve(workspace)}`);
    expect(outputText()).toContain(`verification commands: 1=${commandIds[0]}, 2=${commandIds[1]}`);
    expect(outputText().indexOf(`1=${commandIds[0]}`)).toBeLessThan(
      outputText().indexOf(`2=${commandIds[1]}`)
    );
    expect(outputText()).not.toContain("Exercise the internal v2 attach entry.");
  });

  it("fails invalid input before spawning the child", async () => {
    const output = new PassThrough();
    const cases = [
      ["--manifest", "/missing/task.json", "--", "fake-agent"],
      ["--manifest", (await fixture({ version: "bad" })).manifestPath, "--", "fake-agent"],
      ["--manifest", (await fixture({ taskId: "Invalid Task" })).manifestPath, "--", "fake-agent"]
    ];
    let attachCalls = 0;
    for (const argv of cases) {
      const exitCode = await runInternalAttach({
        argv,
        io: { input: new PassThrough(), output },
        attachSupervisorFn: (options) => {
          attachCalls += 1;
          return attachedFor(options);
        }
      });
      expect(exitCode).toBe(1);
    }
    expect(attachCalls).toBe(0);
  });

  it("rejects invalid workspace and unsupported manifest semantics before child spawn", async () => {
    const subdirectory = await fixture({ workspace: "../subdirectory" });
    await mkdir(join(subdirectory.workspace, "subdirectory"), { recursive: true });

    const nonGit = await fixture();
    await rm(join(nonGit.workspace, ".git"), { recursive: true, force: true });

    const outside = await fixture();
    const otherWorkspace = join(outside.root, "other-workspace");
    await mkdir(otherWorkspace, { recursive: true });
    await execFileAsync("git", ["init", "-q"], { cwd: otherWorkspace });
    await writeFile(
      outside.manifestPath,
      `${JSON.stringify({ ...outside.manifest, workspace: "../../other-workspace" }, null, 2)}\n`
    );

    const unsupported = await Promise.all([
      fixture({ allowsMutation: false }),
      fixture({ mode: "read_only" }),
      fixture({ mode: "no-mutation" }),
      fixture({ constraints: { allowedPaths: ["src/**"], includePatterns: ["src/**"] } }),
      fixture({ constraints: { forbiddenPaths: ["secrets/**"], excludePatterns: ["docs/**"] } })
    ]);

    let attachCalls = 0;
    const run = async (manifestPath: string) => {
      const output = new PassThrough();
      const outputText = collect(output);
      const exitCode = await runInternalAttach({
        argv: ["--manifest", manifestPath, "--", "fake-agent"],
        io: { input: new PassThrough(), output },
        attachSupervisorFn: (options) => {
          attachCalls += 1;
          return attachedFor(options);
        }
      });
      return { exitCode, output: outputText() };
    };

    for (const invalidWorkspace of [subdirectory, nonGit, outside]) {
      const result = await run(invalidWorkspace.manifestPath);
      expect(result.exitCode).toBe(1);
      expect(result.output).toContain("[invalid_workspace]");
    }

    for (const invalidManifest of unsupported) {
      const result = await run(invalidManifest.manifestPath);
      expect(result.exitCode).toBe(1);
      expect(result.output).toContain("[unsupported_manifest_feature]");
      expect(
        existsSync(join(invalidManifest.workspace, ".normproof", "runs", invalidManifest.manifest.taskId))
      ).toBe(false);
    }
    expect(attachCalls).toBe(0);
  });

  it("fails a changed manifest as task_conflict before spawning another child", async () => {
    const { manifestPath, manifest } = await fixture();
    let attachCalls = 0;
    const run = () =>
      runInternalAttach({
        argv: ["--manifest", manifestPath, "--", "fake-agent"],
        io: { input: new PassThrough(), output: new PassThrough() },
        attachSupervisorFn: (options) => {
          attachCalls += 1;
          return attachedFor(options);
        }
      });

    expect(await run()).toBe(0);
    await writeFile(manifestPath, `${JSON.stringify({ ...manifest, goal: "Changed goal." }, null, 2)}\n`);
    expect(await run()).toBe(1);
    expect(attachCalls).toBe(1);
  });

  it("returns a controlled nonzero status when the child session fails", async () => {
    const { workspace, manifestPath } = await fixture();
    const exitCode = await runInternalAttach({
      argv: ["--manifest", manifestPath, "--", "missing-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) =>
        attachSupervisor({
          ...options,
          spawnAgent: () => {
            throw new Error("simulated child launch failure");
          }
        })
    });
    expect(exitCode).toBe(1);
    expect(existsSync(join(workspace, ".normproof", "runs", "run_v26_attach", "session-lease.json"))).toBe(
      false
    );
  });

  it("allows only one active owner and removes the lease after normal exit", async () => {
    const { workspace, manifestPath } = await fixture();
    const input = new PassThrough();
    const first = await startInternalAttach({
      manifestPath,
      agentCommand: [
        process.execPath,
        "-e",
        "process.stdin.resume(); process.stdin.on('end', () => process.exit(0))"
      ],
      io: { input, output: new PassThrough() }
    });
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;

    const leasePath = join(workspace, ".normproof", "runs", "run_v26_attach", "session-lease.json");
    expect(existsSync(leasePath)).toBe(true);
    let secondSpawned = false;
    const second = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        secondSpawned = true;
        return attachedFor(options);
      }
    });
    expect(second).toMatchObject({ status: "failed", reason: "run_in_use" });
    expect(secondSpawned).toBe(false);

    await first.attached.writeUserLine("/np exit");
    expect((await first.attached.wait()).status).toBe("exited");
    expect(existsSync(leasePath)).toBe(false);
    first.attached.dispose();
    first.attached.dispose();
  });

  it("rejects a second attach without writing or replacing owned task records", async () => {
    const { workspace, manifestPath } = await fixture();
    let pending: ReturnType<typeof pendingAttachedFor> | undefined;
    const first = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        pending = pendingAttachedFor(options);
        return pending.attached;
      }
    });
    expect(first.status).toBe("ok");
    if (first.status !== "ok" || pending === undefined) return;

    const taskDir = join(workspace, ".normproof", "runs", "run_v26_attach", "task");
    const packetPath = join(taskDir, "task-packet.json");
    const metaPath = join(taskDir, "meta.json");
    const before = await Promise.all([readFile(packetPath, "utf8"), readFile(metaPath, "utf8")]);
    let secondSpawned = false;
    const second = await startInternalAttach({
      manifestPath,
      agentCommand: ["other-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        secondSpawned = true;
        return attachedFor(options);
      }
    });

    expect(second).toMatchObject({ status: "failed", reason: "run_in_use" });
    expect(secondSpawned).toBe(false);
    expect(await Promise.all([readFile(packetPath, "utf8"), readFile(metaPath, "utf8")])).toEqual(before);
    pending.settle();
    await first.attached.wait();
  });

  it("allows exactly one of two first attaches to initialize one task record pair", async () => {
    const { workspace, manifestPath } = await fixture();
    const pendingAttachments: Array<ReturnType<typeof pendingAttachedFor>> = [];
    const start = () =>
      startInternalAttach({
        manifestPath,
        agentCommand: ["fake-agent"],
        io: { input: new PassThrough(), output: new PassThrough() },
        attachSupervisorFn: (options) => {
          const pending = pendingAttachedFor(options);
          pendingAttachments.push(pending);
          return pending.attached;
        }
      });

    const results = await Promise.all([start(), start()]);
    const winners = results.filter((result) => result.status === "ok");
    const losers = results.filter((result) => result.status === "failed");
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(1);
    expect(losers[0]).toMatchObject({ reason: "run_in_use" });
    expect(await readdir(join(workspace, ".normproof", "runs", "run_v26_attach", "task"))).toEqual([
      "meta.json",
      "task-packet.json"
    ]);
    pendingAttachments[0]!.settle();
    if (winners[0]?.status === "ok") await winners[0].attached.wait();
  });

  it("releases ownership when task initialization fails", async () => {
    const { workspace, manifestPath } = await fixture();
    const runRoot = join(workspace, ".normproof", "runs", "run_v26_attach");
    await mkdir(join(runRoot, "task"), { recursive: true });
    await writeFile(join(runRoot, "task", "task-packet.json"), "not-json\n");

    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => attachedFor(options)
    });

    expect(started.status).toBe("failed");
    expect(existsSync(join(runRoot, "session-lease.json"))).toBe(false);
  });

  it("retains ownership when child termination is unconfirmed", async () => {
    const { workspace, manifestPath } = await fixture();
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        const session: SupervisorSession = {
          ...createSession({
            runId: options.runId,
            agentCommand: options.agentCommand,
            workspaceRoot: options.workspaceRoot,
            runRoot: options.runRoot
          }),
          status: "failed",
          lastError: "termination_unconfirmed",
          childExitKind: "termination_unconfirmed"
        };
        return {
          getSession: () => session,
          wait: async () => session,
          writeUserLine: async () => undefined,
          dispose: () => undefined
        };
      }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    expect((await started.attached.wait()).lastError).toBe("termination_unconfirmed");
    expect(
      existsSync(join(workspace, ".normproof", "runs", "run_v26_attach", "session-lease.json"))
    ).toBe(true);
  });

  it("converts a rejected wait into a controlled failure and retains uncertain child ownership", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_wait_rejected_live" });
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        const session = createSession({
          runId: options.runId,
          agentCommand: options.agentCommand,
          workspaceRoot: options.workspaceRoot,
          runRoot: options.runRoot
        });
        return {
          childProcessId: process.pid,
          getSession: () => session,
          wait: async () => {
            throw new Error("unexpected wait rejection");
          },
          writeUserLine: async () => undefined,
          dispose: () => undefined
        };
      }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    const final = await started.attached.wait();
    expect(final).toMatchObject({
      status: "failed",
      childExitKind: "termination_unconfirmed",
      ownershipCleanupStatus: "retained"
    });
    expect(final.lastError).toContain("unexpected wait rejection");
    expect(started.attached.getSession()).toEqual(final);
    expect(
      existsSync(join(workspace, ".normproof", "runs", "run_wait_rejected_live", "session-lease.json"))
    ).toBe(true);
  });

  it("retains ownership when control operation settlement is unconfirmed", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_operation_unconfirmed" });
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        const session = {
          ...createSession({
            runId: options.runId,
            agentCommand: options.agentCommand,
            workspaceRoot: options.workspaceRoot,
            runRoot: options.runRoot
          }),
          status: "failed" as const,
          childExitKind: "operation_settlement_unconfirmed" as const,
          lastError: "operation_settlement_unconfirmed"
        };
        return {
          childProcessId: process.pid,
          getSession: () => session,
          wait: async () => session,
          writeUserLine: async () => undefined,
          dispose: () => undefined
        };
      }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    const final = await started.attached.wait();
    expect(final).toMatchObject({
      status: "failed",
      childExitKind: "operation_settlement_unconfirmed",
      ownershipCleanupStatus: "retained"
    });
    expect(
      existsSync(join(workspace, ".normproof", "runs", "run_operation_unconfirmed", "session-lease.json"))
    ).toBe(true);
    let secondSpawned = false;
    const second = await startInternalAttach({
      manifestPath,
      agentCommand: ["second-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        secondSpawned = true;
        return attachedFor(options);
      }
    });
    expect(second).toMatchObject({ status: "failed", reason: "run_in_use" });
    expect(secondSpawned).toBe(false);
  });

  it("holds ownership through an active delivery and rejects post-release delivery before a new attempt", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_delivery_settlement" });
    let markWriteStarted!: () => void;
    const writeStarted = new Promise<void>((resolve) => {
      markWriteStarted = resolve;
    });
    const stdin = new EventEmitter() as Writable;
    Object.assign(stdin, {
      destroyed: false,
      writableEnded: false,
      writable: true,
      write: () => {
        markWriteStarted();
        return false;
      },
      end: () => undefined
    });
    class FakeChild extends EventEmitter {
      stdin = stdin;
      stdout = new PassThrough();
      stderr = new PassThrough();
      pid = process.pid;
      killed = false;
      kill(): boolean {
        this.killed = true;
        return true;
      }
    }
    const child = new FakeChild();
    let ownership: NonNullable<AttachSupervisorOptions["deliveryOwnership"]> | undefined;
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        ownership = options.deliveryOwnership;
        return attachSupervisor({
          ...options,
          spawnAgent: () => child as unknown as ChildProcessWithoutNullStreams,
          writeDeadlineMs: 1_000
        });
      }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok" || ownership === undefined) return;

    const leasePath = join(workspace, ".normproof", "runs", "run_delivery_settlement", "session-lease.json");
    const sending = started.attached.writeUserLine("/np send task");
    await writeStarted;
    expect(existsSync(leasePath)).toBe(true);
    expect(await loadDeliveryRecords(started.taskInput.runRoot, started.taskInput.runId)).toMatchObject({
      status: "ok",
      records: [{ outcome: "unknown" }]
    });

    child.emit("close", 0, null);
    await sending;
    const final = await started.attached.wait();
    expect(final.ownershipCleanupStatus).toBe("released");
    expect(existsSync(leasePath)).toBe(false);
    const beforePostRelease = await loadDeliveryRecords(started.taskInput.runRoot, started.taskInput.runId);
    expect(beforePostRelease.status).toBe("ok");
    if (beforePostRelease.status !== "ok") return;

    const postRelease = await sendPacketToChild({
      packetType: "task",
      session: final,
      runRoot: started.taskInput.runRoot,
      workspaceRoot: started.taskInput.workspaceRoot,
      manifestHash: started.taskInput.manifestHash,
      ownership,
      stdin,
      childInputAvailable: true
    });
    expect(postRelease).toMatchObject({ status: "failed", reason: "lease_missing" });
    expect(await loadDeliveryRecords(started.taskInput.runRoot, started.taskInput.runId)).toEqual(
      beforePostRelease
    );
    started.attached.dispose();
    started.attached.dispose();
  });

  it("converts a rejected wait into a controlled failure and releases an absent child", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_wait_rejected_absent" });
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        const session = createSession({
          runId: options.runId,
          agentCommand: options.agentCommand,
          workspaceRoot: options.workspaceRoot,
          runRoot: options.runRoot
        });
        return {
          childProcessId: 2_147_483_647,
          getSession: () => session,
          wait: async () => {
            throw new Error("unexpected wait rejection");
          },
          writeUserLine: async () => undefined,
          dispose: () => undefined
        };
      }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok") return;

    const final = await started.attached.wait();
    expect(final).toMatchObject({
      status: "failed",
      childExitKind: null,
      ownershipCleanupStatus: "released"
    });
    expect(final.lastError).toContain("unexpected wait rejection");
    expect(started.attached.getSession()).toEqual(final);
    expect(
      existsSync(join(workspace, ".normproof", "runs", "run_wait_rejected_absent", "session-lease.json"))
    ).toBe(false);
  });

  it("preserves the child outcome after successful or already-missing cleanup", async () => {
    for (const removeBeforeCleanup of [false, true]) {
      const { workspace, manifestPath } = await fixture({
        taskId: `run_cleanup_${removeBeforeCleanup ? "missing" : "released"}`
      });
      let pending: ReturnType<typeof pendingAttachedFor> | undefined;
      const started = await startInternalAttach({
        manifestPath,
        agentCommand: ["fake-agent"],
        io: { input: new PassThrough(), output: new PassThrough() },
        attachSupervisorFn: (options) => {
          pending = pendingAttachedFor(options);
          return pending.attached;
        }
      });
      expect(started.status).toBe("ok");
      if (started.status !== "ok" || pending === undefined) continue;
      const leasePath = join(
        workspace,
        ".normproof",
        "runs",
        `run_cleanup_${removeBeforeCleanup ? "missing" : "released"}`,
        "session-lease.json"
      );
      if (removeBeforeCleanup) await unlink(leasePath);
      pending.settle();
      const final = await started.attached.wait();
      expect(final.status).toBe("exited");
      expect(final.childExitKind).toBe("normal");
      expect(final.ownershipCleanupStatus).toBe(removeBeforeCleanup ? "missing" : "released");
      expect(started.attached.getSession()).toEqual(final);
    }
  });

  it("changes token mismatch into an observable final cleanup failure", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_cleanup_token" });
    let pending: ReturnType<typeof pendingAttachedFor> | undefined;
    const output = new PassThrough();
    const outputText = collect(output);
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output },
      attachSupervisorFn: (options) => {
        pending = pendingAttachedFor(options);
        return pending.attached;
      }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok" || pending === undefined) return;
    const leasePath = join(workspace, ".normproof", "runs", "run_cleanup_token", "session-lease.json");
    const lease = JSON.parse(await readFile(leasePath, "utf8")) as Record<string, unknown>;
    await writeFile(leasePath, `${JSON.stringify({ ...lease, leaseToken: "0".repeat(64) }, null, 2)}\n`);

    pending.settle();
    const final = await started.attached.wait();
    expect(final).toMatchObject({
      status: "failed",
      childExitKind: "normal",
      ownershipCleanupStatus: "failed"
    });
    expect(final.lastError).toContain("ownership_cleanup_failed:not_owner");
    expect(started.attached.getSession()).toEqual(final);
    expect(started.attached.getSettlement?.()).toMatchObject({
      status: "unconfirmed",
      kind: "cleanup_failed",
      processMayExist: false,
      ownership: "retain"
    });
    expect(outputText()).toContain("ownership cleanup failed");
    expect(existsSync(leasePath)).toBe(true);
  });

  it("changes lease deletion failure into a final cleanup failure", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "run_cleanup_delete" });
    let pending: ReturnType<typeof pendingAttachedFor> | undefined;
    const started = await startInternalAttach({
      manifestPath,
      agentCommand: ["fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => {
        pending = pendingAttachedFor(options);
        return pending.attached;
      }
    });
    expect(started.status).toBe("ok");
    if (started.status !== "ok" || pending === undefined) return;
    const runRoot = join(workspace, ".normproof", "runs", "run_cleanup_delete");
    await chmod(runRoot, 0o500);
    try {
      pending.settle();
      const final = await started.attached.wait();
      expect(final).toMatchObject({ status: "failed", ownershipCleanupStatus: "failed" });
      expect(final.lastError).toContain("ownership_cleanup_failed");
      expect(started.attached.getSession()).toEqual(final);
    } finally {
      await chmod(runRoot, 0o700);
    }
  });

  it("returns nonzero CLI status and prints ownership cleanup failure", async () => {
    const { manifestPath } = await fixture({ taskId: "run_cleanup_cli" });
    const output = new PassThrough();
    const outputText = collect(output);
    const exitCode = await runInternalAttach({
      argv: ["--manifest", manifestPath, "--", "fake-agent"],
      io: { input: new PassThrough(), output },
      attachSupervisorFn: (options) => {
        const child = attachedFor(options);
        return {
          ...child,
          wait: async () => {
            const leasePath = join(options.runRoot!, "session-lease.json");
            const lease = JSON.parse(await readFile(leasePath, "utf8")) as Record<string, unknown>;
            await writeFile(
              leasePath,
              `${JSON.stringify({ ...lease, leaseToken: "0".repeat(64) }, null, 2)}\n`
            );
            return child.wait();
          }
        };
      }
    });

    expect(exitCode).toBe(1);
    expect(outputText()).toContain("ownership_cleanup_failed:not_owner");
  });

  it("disposes the supervisor attachment after a clean session exit", async () => {
    const { workspace, manifestPath } = await fixture();
    let disposed = false;
    const exitCode = await runInternalAttach({
      argv: ["--manifest", manifestPath, "--", "fake-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => ({
        ...attachedFor(options),
        dispose: () => {
          disposed = true;
        }
      })
    });

    expect(exitCode).toBe(0);
    expect(disposed).toBe(true);
    expect(existsSync(join(workspace, ".normproof", "runs", "run_v26_attach", "session-lease.json"))).toBe(
      false
    );
  });
});
