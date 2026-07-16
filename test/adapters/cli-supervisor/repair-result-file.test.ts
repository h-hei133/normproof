import { createHash } from "node:crypto";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import { MAX_REPAIR_RESULT_FILE_BYTES, readRepairResultFile } from "../../../src/adapters/cli-supervisor/repair-result/file-reader.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function workspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "np-repair-result-file-"));
  roots.push(root);
  return root;
}

function resultJson(): string {
  return JSON.stringify({ type: "normproof.repair_result", version: AGENT_PROTOCOL_VERSION, runId: "run_file", repairPacketId: "repair_file", checkpointId: "ckpt_file", status: "applied", completedInstructionKinds: ["fix_failed_test"] });
}

describe("repair result file reader", () => {
  it("reads a bounded contained regular repair result file", async () => {
    const root = await workspace();
    const bytes = Buffer.from(resultJson(), "utf8");
    await writeFile(join(root, "result.json"), bytes);
    const read = await readRepairResultFile({ workspaceRoot: root, relativePath: "result.json" });
    expect(read).toMatchObject({
      status: "ok",
      result: { repairPacketId: "repair_file", completedInstructionKinds: ["fix_failed_test"] },
      sourceFileHash: createHash("sha256").update(bytes).digest("hex")
    });
    expect(read).not.toHaveProperty("sourcePath");
  });

  it("rejects unsafe, missing, non-regular, oversized, malformed, and policy-denied result files", async () => {
    const root = await workspace();
    const outside = await mkdtemp(join(tmpdir(), "np-repair-result-outside-"));
    roots.push(outside);
    await writeFile(join(outside, "result.json"), resultJson());
    await mkdir(join(root, "directory"));
    await symlink(join(outside, "result.json"), join(root, "link.json"));
    await writeFile(join(root, "large.json"), " ".repeat(MAX_REPAIR_RESULT_FILE_BYTES + 1));
    await writeFile(join(root, "malformed.json"), "{not-json");
    await writeFile(join(root, "invalid.json"), "{}");
    await writeFile(join(root, "denied.json"), resultJson());
    for (const relativePath of [
      "/tmp/result.json",
      "../result.json",
      "missing.json",
      "directory",
      "link.json",
      "large.json",
      "malformed.json",
      "invalid.json"
    ]) {
      const read = await readRepairResultFile({ workspaceRoot: root, relativePath });
      expect(read.status).toBe("failed");
    }
    await expect(readRepairResultFile({
      workspaceRoot: root,
      relativePath: "denied.json",
      pathPolicy: { allowedPathPatterns: ["accepted/**"], forbiddenPathPatterns: [] }
    })).resolves.toMatchObject({ status: "failed", reason: "repair_result_file_policy_denied" });
  });
});
