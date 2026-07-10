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
import { createSession, type SupervisorSession } from "../../../src/adapters/cli-supervisor/session.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture(manifestOverrides: Record<string, unknown> = {}) {
  const root = await mkdtemp(join(tmpdir(), "normproof-internal-attach-"));
  roots.push(root);
  const workspace = join(root, "workspace");
  const manifestPath = join(root, "config", "task.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await mkdir(workspace, { recursive: true });
  await execFileAsync("git", ["init", "-q"], { cwd: workspace });
  const manifest = {
    version: "0.5",
    taskId: "run_v26_attach",
    mode: "software-dev",
    goal: "Exercise the internal v2 attach entry.",
    workspace: "../workspace",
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
    expect(outputText()).toContain("run: run_v26_attach");
    expect(outputText()).toContain(`workspace: ${resolve(workspace)}`);
    expect(outputText()).toContain("verification commands: verify_");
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
    const { manifestPath } = await fixture();
    const exitCode = await runInternalAttach({
      argv: ["--manifest", manifestPath, "--", "missing-agent"],
      io: { input: new PassThrough(), output: new PassThrough() },
      attachSupervisorFn: (options) => attachedFor(options, "failed")
    });
    expect(exitCode).toBe(1);
  });

  it("disposes the supervisor attachment after a clean session exit", async () => {
    const { manifestPath } = await fixture();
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
  });
});
