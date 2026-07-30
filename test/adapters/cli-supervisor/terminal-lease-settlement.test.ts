import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { PassThrough } from "node:stream";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { startInternalAttach } from "../../../src/adapters/cli-supervisor/internal-attach/session-start.js";
import { attachSupervisor } from "../../../src/adapters/cli-supervisor/supervisor.js";
import { createLinuxTerminalAgentSession } from "../../../src/adapters/cli-supervisor/session-lifecycle/agent-session/terminal.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("terminal session lease settlement", () => {
  it("retains the lease when process inspection cannot confirm group absence", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "normproof-terminal-lease-"));
    roots.push(workspace);
    await execFileAsync("git", ["init", "-q"], { cwd: workspace });
    const manifestPath = join(workspace, "config", "task.json");
    await mkdir(dirname(manifestPath), { recursive: true });
    await writeFile(manifestPath, `${JSON.stringify({
      version: "0.5",
      taskId: "terminal_inspection_uncertain",
      mode: "software-dev",
      goal: "Retain ownership when terminal settlement is uncertain.",
      workspace: "..",
      allowsMutation: true,
      verification: { required: false, commands: [] }
    }, null, 2)}\n`);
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
    const supervisorOutput = new PassThrough();
    const started = await startInternalAttach({
      manifestPath,
      terminal: true,
      agentCommand: [process.execPath, "-e", "setTimeout(() => process.exit(0), 20)"],
      io: {
        input,
        output: supervisorOutput,
        errorOutput: supervisorOutput,
        childOutput
      },
      installProcessSignalHandlers: false,
      attachSupervisorFn: (options) => attachSupervisor({
        ...options,
        terminalSessionFactory: (terminalOptions) => createLinuxTerminalAgentSession({
          ...terminalOptions,
          dependencies: {
            inspectPresence: () => ({ status: "inspection_failed" })
          }
        })
      })
    });
    if (started.status !== "ok") throw new Error(started.message);

    expect(JSON.parse(await readFile(join(
      workspace,
      ".normproof",
      "runs",
      "terminal_inspection_uncertain",
      "session-lease.json"
    ), "utf8"))).toMatchObject({
      childProcessId: started.attached.childProcessId,
      controlledProcessGroupId: started.attached.childProcessId,
      controlledSessionId: started.attached.childProcessId
    });

    const session = await started.attached.wait();
    const leasePath = join(
      workspace,
      ".normproof",
      "runs",
      "terminal_inspection_uncertain",
      "session-lease.json"
    );
    expect(session.childExitKind).toBe("termination_unconfirmed");
    expect(session.ownershipCleanupStatus).toBe("retained");
    expect(started.attached.getSettlement?.()).toMatchObject({
      status: "unconfirmed",
      kind: "process_inspection_failed",
      ownership: "retain",
      processMayExist: true
    });
    expect(existsSync(leasePath)).toBe(true);
    expect(input.isRaw).toBe(false);
    started.attached.dispose();
  }, 8_000);
});
