import { existsSync } from "node:fs";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { PassThrough } from "node:stream";
import { execFile } from "node:child_process";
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
import { createSession, type SupervisorSession } from "../../../src/adapters/cli-supervisor/session.js";
import { attachSupervisor } from "../../../src/adapters/cli-supervisor/supervisor.js";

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

describe("internal v2 attach entry", () => {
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
        "process.stdout.write(`child-cwd:${process.cwd()}`)"
      ],
      io: { input: new PassThrough(), output }
    });

    expect(exitCode).toBe(0);
    expect(outputText()).toContain(`child-cwd:${resolve(workspace)}`);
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
      fixture({ normProfile: "software" }),
      fixture({ enforcementMode: "blocking" }),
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
