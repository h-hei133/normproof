import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { spawn as spawnPty, type IPty } from "@lydell/node-pty";
import { seedAdmittedPublicationCandidate } from "./proof-publication-process-fixture.js";
import { PublicationProcess } from "./proof-publication-process-harness.js";

const ENTRY = fileURLToPath(new URL(
  "../../../src/adapters/cli-supervisor/stable-attach/entry.ts",
  import.meta.url
));
const TSX_IMPORT = import.meta.resolve("tsx");
const roots: string[] = [];
const children = new Set<ChildProcessWithoutNullStreams>();
const publicationProcesses = new Set<PublicationProcess>();
const terminalProcesses = new Set<IPty>();
const DEADLINE_MS = 30_000;
const REAP_GRACE_MS = 5_000;
const childClose = new WeakMap<
  ChildProcessWithoutNullStreams,
  Promise<{ code: number | null; signal: NodeJS.Signals | null }>
>();

async function closesWithin(
  close: Promise<{ code: number | null; signal: NodeJS.Signals | null }>,
  timeoutMs: number
): Promise<boolean> {
  let timer!: NodeJS.Timeout;
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs);
  });
  const closed = await Promise.race([close.then(() => true, () => true), timeout]);
  clearTimeout(timer);
  return closed;
}

async function reapStableProcess(child: ChildProcessWithoutNullStreams): Promise<void> {
  const close = childClose.get(child) ?? new Promise((resolve) => {
    child.once("close", (code, signal) => resolve({ code, signal }));
  });
  if (child.exitCode === null && child.signalCode === null) child.kill("SIGTERM");
  let closed = await closesWithin(close, REAP_GRACE_MS);
  if (!closed) {
    child.kill("SIGKILL");
    closed = await closesWithin(close, REAP_GRACE_MS);
  }
  if (!closed) throw new Error("stable attach child close was not observed during cleanup");

  child.stdin.destroy();
  child.stdout.destroy();
  child.stderr.destroy();
  child.stdin.removeAllListeners();
  child.stdout.removeAllListeners();
  child.stderr.removeAllListeners();
  child.removeAllListeners();
  children.delete(child);
}

afterEach(async () => {
  await Promise.all([...publicationProcesses].map(async (worker) => {
    publicationProcesses.delete(worker);
    await worker.dispose();
  }));
  await Promise.all([...children].map(reapStableProcess));
  for (const terminal of terminalProcesses) {
    terminalProcesses.delete(terminal);
    try { terminal.kill("SIGKILL"); } catch { /* already settled */ }
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture(input?: { defaultManifest?: boolean; taskId?: string; workspace?: string }) {
  const root = await mkdtemp(join(tmpdir(), "normproof-stable-attach-"));
  roots.push(root);
  const workspace = join(root, "workspace");
  const manifestPath = input?.defaultManifest
    ? join(workspace, ".normproof", "task.json")
    : join(workspace, "config", "task.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await new Promise<void>((resolvePromise, reject) => {
    const git = spawn("git", ["init", "-q"], { cwd: workspace, stdio: "ignore" });
    git.once("error", reject);
    git.once("close", (code) => code === 0
      ? resolvePromise()
      : reject(new Error(`git init exited ${code}`)));
  });
  await writeFile(manifestPath, `${JSON.stringify({
    version: "0.5",
    taskId: input?.taskId ?? "stable_attach_process",
    mode: "software-dev",
    goal: "Exercise the stable attach source command.",
    workspace: input?.workspace ?? "..",
    allowsMutation: true,
    verification: {
      required: true,
      commands: [["npm", "run", "typecheck"]]
    }
  }, null, 2)}\n`);
  return { workspace, manifestPath };
}

function start(cwd: string, argv: string[]): {
  child: ChildProcessWithoutNullStreams;
  stdout: () => string;
  stderr: () => string;
  wait: (deadlineMs?: number) => Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
} {
  const environment = { ...process.env };
  delete environment.NODE_OPTIONS;
  const child = spawn(process.execPath, ["--trace-deprecation", "--import", TSX_IMPORT, ENTRY, ...argv], {
    cwd,
    env: environment,
    stdio: ["pipe", "pipe", "pipe"]
  });
  children.add(child);
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8");
  child.stderr.setEncoding("utf8");
  child.stdout.on("data", (chunk: string) => { stdout += chunk; });
  child.stderr.on("data", (chunk: string) => { stderr += chunk; });
  const exit = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolveExit, reject) => {
    child.once("error", reject);
    child.once("close", (code, signal) => resolveExit({ code, signal }));
  });
  childClose.set(child, exit);
  return {
    child,
    stdout: () => stdout,
    stderr: () => stderr,
    wait: (deadlineMs = DEADLINE_MS) => new Promise((resolveWait, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        void reapStableProcess(child).then(
          () => reject(new Error(
            `stable attach exceeded ${deadlineMs}ms; stdout=${stdout}; stderr=${stderr}`
          )),
          (error) => reject(new Error(
            `stable attach exceeded ${deadlineMs}ms; cleanup=${String(error)}; stdout=${stdout}; stderr=${stderr}`
          ))
        );
      }, deadlineMs);
      exit.then((value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        children.delete(child);
        resolveWait(value);
      }, (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      });
    })
  };
}

function startTerminal(cwd: string, argv: string[], columns: number, rows: number): {
  terminal: IPty;
  output: () => string;
  wait: () => Promise<{ exitCode: number; signal?: number }>;
} {
  const environment = { ...process.env };
  delete environment.NODE_OPTIONS;
  const terminal = spawnPty(
    process.execPath,
    ["--import", TSX_IMPORT, ENTRY, ...argv],
    { cwd, env: environment, cols: columns, rows, encoding: null }
  );
  terminalProcesses.add(terminal);
  let output = "";
  terminal.onData((data) => {
    output += Buffer.isBuffer(data) ? data.toString("utf8") : data;
  });
  const exit = new Promise<{ exitCode: number; signal?: number }>((resolveExit) => {
    terminal.onExit((event) => {
      terminalProcesses.delete(terminal);
      resolveExit(event);
    });
  });
  return { terminal, output: () => output, wait: () => exit };
}

async function waitForText(value: () => string, expected: string): Promise<void> {
  const started = Date.now();
  while (!value().includes(expected)) {
    if (Date.now() - started > DEADLINE_MS) {
      throw new Error(`did not observe ${expected}; received=${value()}`);
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 20));
  }
}

function jsonRecords(text: string): Array<Record<string, unknown>> {
  return text.trimEnd().split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

describe("stable attach source process", () => {
  it("provides native terminal interaction through the public source command", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "stable_native_terminal" });
    const expectedArgs = ["", "two words", "雪", "--child-option"];
    const program = [
      "process.stdin.setRawMode(true);",
      "const report = () => process.stdout.write('STATE:' + JSON.stringify({",
      "  stdin: process.stdin.isTTY, stdout: process.stdout.isTTY, stderr: process.stderr.isTTY,",
      "  argv: process.argv.slice(1), cwd: process.cwd(), marker: process.env.NORMPROOF_TERMINAL_MARKER,",
      "  columns: process.stdout.columns, rows: process.stdout.rows",
      "}) + '\\r\\n');",
      "report();",
      "process.on('SIGWINCH', () => process.stdout.write(`RESIZE:${process.stdout.columns}x${process.stdout.rows}\\r\\n`));",
      "process.stdin.once('data', data => {",
      "  process.stdout.write(`RAW:${data.toString('hex')}\\r\\n`);",
      "  process.exit(17);",
      "});"
    ].join("");
    const environmentMarker = process.env.NORMPROOF_TERMINAL_MARKER;
    process.env.NORMPROOF_TERMINAL_MARKER = "public-terminal";
    const command = startTerminal(workspace, [
      "attach", "--terminal", "--manifest", manifestPath, "--",
      process.execPath, "-e", program, ...expectedArgs
    ], 91, 31);
    if (environmentMarker === undefined) delete process.env.NORMPROOF_TERMINAL_MARKER;
    else process.env.NORMPROOF_TERMINAL_MARKER = environmentMarker;

    await waitForText(command.output, "STATE:");
    const stateLine = command.output().split(/\r?\n/).find((line) => line.startsWith("STATE:"));
    expect(stateLine).toBeDefined();
    expect(JSON.parse(stateLine!.slice("STATE:".length))).toEqual({
      stdin: true,
      stdout: true,
      stderr: true,
      argv: expectedArgs,
      cwd: workspace,
      marker: "public-terminal",
      columns: 91,
      rows: 31
    });

    command.terminal.resize(103, 42);
    await waitForText(command.output, "RESIZE:103x42");
    const raw = "雪/np exit\u001b[A";
    command.terminal.write(raw);
    expect(await command.wait()).toEqual({ exitCode: 17, signal: 0 });
    expect(command.output()).toContain(`RAW:${Buffer.from(raw).toString("hex")}`);
    expect(existsSync(join(
      workspace,
      ".normproof",
      "runs",
      "stable_native_terminal",
      "session-lease.json"
    ))).toBe(false);
  }, 60_000);

  it("reaps a timed-out process before returning the diagnostic failure", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "stable_timeout_cleanup" });
    const command = start(workspace, [
      "attach", "--json", "--manifest", manifestPath, "--", process.execPath, "-e",
      "process.stdout.write('cleanup-ready\\n'); process.stdin.resume(); setInterval(() => {}, 1000)"
    ]);
    await waitForText(command.stdout, "cleanup-ready");

    await expect(command.wait(50)).rejects.toThrow(/cleanup-ready/);
    expect(command.child.exitCode !== null || command.child.signalCode !== null).toBe(true);
    expect(command.child.stdin.destroyed).toBe(true);
    expect(command.child.stdout.destroyed).toBe(true);
    expect(command.child.stderr.destroyed).toBe(true);
    expect(command.child.listenerCount("close")).toBe(0);
    expect(children.has(command.child)).toBe(false);
  }, 10_000);

  it("runs help and package metadata version without creating runtime state", async () => {
    const { workspace } = await fixture();
    const help = start(workspace, ["--help"]);
    expect(await help.wait()).toEqual({ code: 0, signal: null });
    expect(help.stdout()).toContain("np attach");
    expect(help.stderr()).toBe("");

    const version = start(workspace, ["--version"]);
    expect(await version.wait()).toEqual({ code: 0, signal: null });
    const metadata = JSON.parse(await readFile(join(process.cwd(), "package.json"), "utf8")) as {
      version: string;
    };
    expect(version.stdout()).toBe(`${metadata.version}\n`);
    expect(existsSync(join(workspace, ".normproof", "runs"))).toBe(false);
  }, 60_000);

  it("preserves exact child argv and separates child stdout and stderr", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "stable_exact_argv" });
    const expected = ["", "two words", "雪", "--child-option", "--"];
    const command = start(workspace, [
      "attach", "--manifest", manifestPath, "--",
      process.execPath, "-e",
      "process.stdout.write(JSON.stringify(process.argv.slice(1))); process.stderr.write('child-error')",
      ...expected
    ]);

    expect(await command.wait()).toEqual({ code: 0, signal: null });
    expect(JSON.parse(command.stdout())).toEqual(expected);
    expect(command.stderr()).toContain("child-error");
    expect(command.stderr()).toContain("normproof internal supervisor");
    expect(command.stderr()).not.toMatch(/DEP\d+|FileHandle/);
    expect(existsSync(join(workspace, ".normproof", "runs", "stable_exact_argv", "session-lease.json")))
      .toBe(false);
  }, 60_000);

  it("uses only the exact default manifest and emits valid ordered JSON lines", async () => {
    const { workspace } = await fixture({ defaultManifest: true, taskId: "stable_default_json" });
    const command = start(workspace, [
      "attach", "--json", "--", process.execPath, "-e",
      "process.stdout.write('out'); process.stderr.write('err')"
    ]);

    expect(await command.wait()).toEqual({ code: 0, signal: null });
    const records = jsonRecords(command.stdout());
    expect(records.map(({ event }) => event)).toEqual([
      "attach_started",
      "supervisor_output",
      "supervisor_output",
      "supervisor_output",
      "supervisor_output",
      "supervisor_output",
      "supervisor_output",
      "child_stdout",
      "child_stderr",
      "child_exit",
      "attach_exit"
    ]);
    expect(records.at(-1)).toMatchObject({
      code: "child_exit_propagated",
      data: { exitStatus: 0, owner: "child" }
    });
    expect(command.stderr()).toBe("");
  }, 60_000);

  it("propagates a normal nonzero child exit and reports spawn failure as Supervisor-owned", async () => {
    const first = await fixture({ taskId: "stable_nonzero" });
    const nonzero = start(first.workspace, [
      "attach", "--manifest", first.manifestPath, "--", process.execPath, "-e", "process.exit(23)"
    ]);
    expect(await nonzero.wait()).toEqual({ code: 23, signal: null });

    const second = await fixture({ taskId: "stable_spawn_failure" });
    const failed = start(second.workspace, [
      "attach", "--json", "--manifest", second.manifestPath, "--", "missing-stable-child-command"
    ]);
    expect(await failed.wait()).toEqual({ code: 70, signal: null });
    expect(jsonRecords(failed.stdout()).at(-1)).toMatchObject({
      event: "attach_exit",
      code: "supervisor_startup_failed",
      data: { exitStatus: 70, owner: "supervisor" }
    });
    expect(existsSync(join(
      second.workspace,
      ".normproof",
      "runs",
      "stable_spawn_failure",
      "session-lease.json"
    ))).toBe(false);
  }, 60_000);

  it("maps a child signal exit and removes the lease", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "stable_child_signal" });
    const command = start(workspace, [
      "attach", "--json", "--manifest", manifestPath, "--", process.execPath, "-e",
      "process.kill(process.pid, 'SIGTERM')"
    ]);

    expect(await command.wait()).toEqual({ code: 143, signal: null });
    expect(jsonRecords(command.stdout()).slice(-2)).toEqual([
      expect.objectContaining({
        event: "child_exit",
        reason: "SIGTERM",
        data: expect.objectContaining({ signal: "SIGTERM", exitKind: "signal" })
      }),
      expect.objectContaining({
        event: "attach_exit",
        code: "child_signal_propagated",
        data: { exitStatus: 143, owner: "child" }
      })
    ]);
    expect(existsSync(join(workspace, ".normproof", "runs", "stable_child_signal", "session-lease.json")))
      .toBe(false);
  }, 60_000);

  it("rejects invalid workspace before lease acquisition", async () => {
    const { workspace, manifestPath } = await fixture({
      taskId: "stable_invalid_workspace",
      workspace: "../../outside"
    });
    const command = start(workspace, [
      "attach", "--json", "--manifest", manifestPath, "--", process.execPath, "-e", "process.exit(0)"
    ]);

    expect(await command.wait()).toEqual({ code: 65, signal: null });
    expect(jsonRecords(command.stdout()).at(-1)).toMatchObject({
      event: "attach_error",
      reason: "invalid_workspace",
      data: { exitStatus: 65, owner: "supervisor" }
    });
    expect(existsSync(join(workspace, ".normproof", "runs", "stable_invalid_workspace"))).toBe(false);
  }, 60_000);

  it("settles the child and removes the lease when terminal input closes", async () => {
    const { workspace, manifestPath } = await fixture({ taskId: "stable_input_close" });
    const command = start(workspace, [
      "attach", "--manifest", manifestPath, "--", process.execPath, "-e",
      "process.stdout.write('ready\\n'); process.stdin.resume(); process.stdin.on('end', () => process.exit(0))"
    ]);
    await waitForText(command.stdout, "ready");
    command.child.stdin.end();

    expect(await command.wait()).toEqual({ code: 0, signal: null });
    expect(existsSync(join(workspace, ".normproof", "runs", "stable_input_close", "session-lease.json")))
      .toBe(false);
  }, 60_000);

  for (const [signal, expected] of [["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]] as const) {
    it(`settles once and removes the lease after ${signal}`, async () => {
      const { workspace, manifestPath } = await fixture({ taskId: `stable_${signal.toLowerCase()}` });
      const command = start(workspace, [
        "attach", "--json", "--manifest", manifestPath, "--", process.execPath, "-e",
        "process.stdout.write('ready\\n'); process.stdin.resume(); setInterval(() => {}, 1000)"
      ]);
      await waitForText(command.stdout, "ready");
      command.child.kill(signal);
      if (signal === "SIGINT") command.child.kill(signal);

      expect(await command.wait()).toEqual({ code: expected, signal: null });
      const records = jsonRecords(command.stdout());
      expect(records.filter(({ event }) => event === "attach_exit")).toHaveLength(1);
      expect(records.at(-1)).toMatchObject({
        event: "attach_exit",
        data: { exitStatus: expected }
      });
      expect(existsSync(join(
        workspace,
        ".normproof",
        "runs",
        `stable_${signal.toLowerCase()}`,
        "session-lease.json"
      ))).toBe(false);
      expect(command.stderr()).toBe("");
    }, 60_000);
  }

  it("projects real status and publication commands through the stable JSON envelope", async () => {
    const prepared = await seedAdmittedPublicationCandidate("stable_publication_command");
    roots.push(prepared.workspace);
    const command = start(prepared.workspace, [
      "attach", "--json", "--manifest", prepared.manifestPath, "--", process.execPath, "-e",
      "process.stdout.write('ready\\n'); process.stdin.resume(); setInterval(() => {}, 1000)"
    ]);
    await waitForText(command.stdout, "ready");

    command.child.stdin.write("/np status\n");
    await waitForText(command.stdout, '"operation":"status"');
    command.child.stdin.write("/np publish\n");
    await waitForText(command.stdout, '"operation":"publish"');
    command.child.stdin.write("/np exit\n");

    expect(await command.wait(), command.stdout()).toEqual({ code: 0, signal: null });
    const records = jsonRecords(command.stdout());
    expect(records).toContainEqual(expect.objectContaining({
      event: "command_result",
      data: expect.objectContaining({ operation: "status", outcome: "completed" })
    }));
    expect(records).toContainEqual(expect.objectContaining({
      event: "command_result",
      data: expect.objectContaining({
        operation: "publish",
        outcome: "succeeded",
        recoveryRequired: false,
        durableMutationPerformed: true,
        proofAuthorityExists: true,
        operatorAction: "accept_current_authority"
      })
    }));
    expect(existsSync(join(prepared.runRoot, "current-proof-publication.json"))).toBe(true);
    expect(existsSync(join(prepared.runRoot, "session-lease.json"))).toBe(false);
    expect(command.stderr()).toBe("");
  }, 120_000);

  it("projects real publication recovery and operator guidance after a fresh process restart", async () => {
    const prepared = await seedAdmittedPublicationCandidate("stable_recovery_command");
    roots.push(prepared.workspace);
    const publisher = new PublicationProcess({
      mode: "publish",
      manifestPath: prepared.manifestPath,
      profileResourceRoot: prepared.profileResourceRoot,
      boundaries: ["uncertainty_durable"]
    });
    publicationProcesses.add(publisher);
    publisher.sendStart();
    await publisher.killAt("uncertainty_durable");

    const command = start(prepared.workspace, [
      "attach", "--json", "--manifest", prepared.manifestPath, "--", process.execPath, "-e",
      "process.stdin.resume()"
    ]);
    await waitForText(command.stdout, "control-only");
    command.child.stdin.write("/np recover publication\n");
    await waitForText(command.stdout, '"operation":"recover_publication"');
    command.child.stdin.write("/np exit\n");

    expect(await command.wait()).toEqual({ code: 0, signal: null });
    const recovery = jsonRecords(command.stdout()).find((record) =>
      record.event === "command_result"
      && (record.data as { operation?: string }).operation === "recover_publication"
    );
    expect(recovery).toMatchObject({
      event: "command_result",
      data: {
        operation: "recover_publication",
        outcome: "succeeded",
        recoveryRequired: false,
        durableMutationPerformed: true,
        proofAuthorityExists: true,
        operatorAction: "accept_current_authority"
      }
    });
    expect(existsSync(join(prepared.runRoot, "current-proof-publication.json"))).toBe(true);
    expect(existsSync(join(prepared.runRoot, "session-lease.json"))).toBe(false);
    expect(command.stderr()).toBe("");
  }, 120_000);
});
