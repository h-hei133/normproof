import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function waitForFile(path: string, expected?: string): Promise<string> {
  const deadline = Date.now() + 5_000;
  for (;;) {
    try {
      const value = await readFile(path, "utf8");
      if (expected === undefined || value === expected) return value;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    if (Date.now() >= deadline) throw new Error(`agent did not create ${path}`);
    await new Promise((resolveWait) => setTimeout(resolveWait, 20));
  }
}

describe("installed workflow agent", () => {
  it("turns delivered task and repair projections into ordinary workspace results", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "normproof-installed-agent-"));
    roots.push(workspace);
    const child = spawn(process.execPath, [
      resolve("test/dogfood/installed-workflow-agent.mjs"),
      workspace
    ], { stdio: ["pipe", "pipe", "pipe"] });

    child.stdin.write([
      "NORMPROOF TASK PACKET runId=dogfood_agent",
      JSON.stringify({ type: "normproof.task_packet", version: "2.1", runId: "dogfood_agent" }, null, 2),
      ""
    ].join("\n"));
    await expect(waitForFile(join(workspace, "result.txt"), "incomplete\n"))
      .resolves.toBe("incomplete\n");

    child.stdin.write([
      "NORMPROOF REPAIR PACKET repairPacketId=repair_agent",
      JSON.stringify({
        type: "normproof.repair_packet",
        version: "2.1",
        runId: "dogfood_agent",
        repairPacketId: "repair_agent",
        targetCheckpointId: "ckpt_agent",
        instructions: [{ kind: "fix_failed_test" }]
      }, null, 2),
      ""
    ].join("\n"));

    await expect(waitForFile(join(workspace, "result.txt"), "complete\n"))
      .resolves.toBe("complete\n");
    await expect(waitForFile(join(workspace, "repair-result.json")))
      .resolves.toContain('"repairPacketId": "repair_agent"');
    await expect(waitForFile(join(workspace, "completion-claim.json")))
      .resolves.toContain('"runId": "dogfood_agent"');

    child.stdin.end();
    await new Promise<void>((resolveExit, reject) => {
      child.once("error", reject);
      child.once("exit", (code, signal) => {
        if (code === 0 && signal === null) resolveExit();
        else reject(new Error(`agent exit code=${code} signal=${signal}`));
      });
    });
  });
});
