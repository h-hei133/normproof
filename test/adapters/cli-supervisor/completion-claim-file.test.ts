import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  MAX_COMPLETION_CLAIM_FILE_BYTES,
  readCompletionClaimFile
} from "../../../src/adapters/cli-supervisor/completion-claim/file-reader.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function workspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "np-completion-claim-file-"));
  roots.push(root);
  return root;
}

function claimJson(): string {
  return JSON.stringify({
    type: "normproof.completion_claim",
    version: AGENT_PROTOCOL_VERSION,
    runId: "run_claim_file",
    claimId: "claim_file",
    summary: "work completed",
    isProof: false,
    proofEvidence: false
  });
}

describe("completion claim file reader", () => {
  it("reads one bounded contained regular claim file and hashes exact bytes", async () => {
    const root = await workspace();
    await writeFile(join(root, "claim.json"), claimJson());
    await expect(readCompletionClaimFile({
      workspaceRoot: root,
      relativePath: "claim.json"
    })).resolves.toMatchObject({
      status: "ok",
      claim: { claimId: "claim_file", proofEvidence: false },
      sourceFileHash: expect.stringMatching(/^[a-f0-9]{64}$/)
    });
  });

  it("rejects unsafe, missing, non-regular, symlinked, oversized, malformed, and policy-denied files", async () => {
    const root = await workspace();
    const outside = await mkdtemp(join(tmpdir(), "np-completion-claim-outside-"));
    roots.push(outside);
    await writeFile(join(outside, "claim.json"), claimJson());
    await mkdir(join(root, "directory"));
    await symlink(join(outside, "claim.json"), join(root, "link.json"));
    await writeFile(join(root, "large.json"), " ".repeat(MAX_COMPLETION_CLAIM_FILE_BYTES + 1));
    await writeFile(join(root, "malformed.json"), "{not-json");
    await writeFile(join(root, "denied.json"), claimJson());

    for (const relativePath of [
      "/tmp/claim.json",
      "../claim.json",
      "missing.json",
      "directory",
      "link.json",
      "large.json",
      "malformed.json"
    ]) {
      expect((await readCompletionClaimFile({ workspaceRoot: root, relativePath })).status).toBe("failed");
    }
    await expect(readCompletionClaimFile({
      workspaceRoot: root,
      relativePath: "denied.json",
      pathPolicy: { allowedPathPatterns: ["claims/**"], forbiddenPathPatterns: [] }
    })).resolves.toMatchObject({ status: "failed", reason: "completion_claim_file_policy_denied" });
  });
});
