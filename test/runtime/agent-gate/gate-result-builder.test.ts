import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  AGENT_PROTOCOL_VERSION,
  validateGateResult,
  type VerificationResult
} from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  buildGateResult
} from "../../../src/runtime/agent-gate/gate-result-builder.js";
import {
  buildAndStoreGateResult,
  loadLatestGateRecord
} from "../../../src/runtime/agent-gate/gate-store.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";

const tempDirs: string[] = [];
const execFileAsync = promisify(execFile);
const HASH = "abababababababababababababababababababababababababababababababab";

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

function verification(
  commandId: string,
  exitCode: number
): VerificationResult {
  return {
    type: "normproof.verification_result",
    version: AGENT_PROTOCOL_VERSION,
    runId: "run_g",
    checkpointId: "ckpt_verification_1",
    commandId,
    commandText: "node -e process.exit(0)",
    exitCode,
    stdoutPointer: `verification/${commandId}/stdout.txt`,
    stderrPointer: `verification/${commandId}/stderr.txt`,
    truncated: false,
    durationMs: 1
  };
}

async function writeCheckpoint(
  runRoot: string,
  options: { runId?: string; checkpointId?: string; raw?: string } = {}
): Promise<void> {
  const runId = options.runId ?? "run_g";
  const checkpointId = options.checkpointId ?? "ckpt_verification_1";
  const dir = join(runRoot, "checkpoints");
  await mkdir(dir, { recursive: true });
  await writeFile(
    join(dir, `${checkpointId}.json`),
    options.raw ??
      `${JSON.stringify({
        contract: "NormProofV2Checkpoint",
        version: "2.1",
        runId,
        checkpointId,
        parentCheckpointId: "root",
        kind: "verification",
        workspaceRevision: { headSha: "abcdef1", dirtyDiffHash: "1234567890abcdef" },
        taskManifestHash: HASH,
        createdAt: "2026-07-10T00:00:00.000Z",
        changedFileSummary: { changedCount: 0, pathIds: [] },
        evidencePointerIds: [`diff_${checkpointId}`],
        stalePolicy: { bindCheckpointId: true, bindWorkspaceRevision: true }
      })}\n`,
    "utf8"
  );
}

async function createGitWorkspace(): Promise<string> {
  const workspace = await mkdtemp(join(tmpdir(), "np-gate-git-"));
  tempDirs.push(workspace);
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "a.ts"), "export {}\n", "utf8");
  await execFileAsync("git", ["add", "a.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  return workspace;
}

async function storeVerification(input: {
  workspace: string;
  runRoot: string;
  runId: string;
  checkpointId: string;
  commandId: string;
  recordId: string;
  exitCode: number;
  createdAt?: string;
  mutate?: boolean;
}): Promise<void> {
  const stored = await runAndStoreVerification({
    runId: input.runId,
    workspaceRoot: input.workspace,
    runRoot: input.runRoot,
    checkpointId: input.checkpointId,
    commandId: input.commandId,
    recordId: input.recordId,
    createdAt: input.createdAt ?? "2026-07-10T00:00:00.000Z",
    taskManifestHash: HASH,
    allowlist: {
      commands: [
        { commandId: input.commandId, argv: ["node", "-e", `process.exit(${input.exitCode})`] }
      ]
    },
    runner: async () => {
      if (input.mutate) {
        await writeFile(join(input.workspace, "a.ts"), "export const changed = true;\n", "utf8");
      }
      return {
        exitCode: input.exitCode,
        stdout: Buffer.from("ok"),
        stderr: Buffer.from("err"),
        durationMs: 1
      };
    }
  });
  expect(stored.status).toBe("ok");
}

describe("gate result builder", () => {
  it.each([
    ["run id", { runId: "bad run" }, "invalid_run_id"],
    ["checkpoint id", { checkpointId: "../bad" }, "invalid_checkpoint_id"],
    ["gate id", { gateId: "../bad" }, "invalid_gate_id"],
    ["created time", { createdAt: "not-a-time" }, "invalid_created_at"],
    ["required evidence ids", { requiredEvidenceIds: ["bad id"] }, "invalid_required_evidence_ids"]
  ])("rejects malformed %s before reading or writing gate records", async (_label, override, reason) => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_invalid_gate");

    const result = await buildAndStoreGateResult({
      runId: "run_invalid_gate",
      checkpointId: "ckpt_verification_1",
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace,
      ...(override as object)
    });

    expect(result).toMatchObject({ status: "failed", reason });
    expect(await import("node:fs").then(({ existsSync }) => existsSync(runRoot))).toBe(false);
  });

  it("returns continue_allowed when all required verification evidence succeeds", () => {
    const built = buildGateResult({
      runId: "run_g",
      checkpointId: "ckpt_verification_1",
      requiredEvidenceIds: ["typecheck", "unit_tests"],
      verificationResults: [verification("typecheck", 0), verification("unit_tests", 0)]
    });
    expect(built.status).toBe("continue_allowed");
    expect(built.packet.missingEvidenceIds).toEqual([]);
    expect(built.proofEvidence).toBe(false);
    expect(validateGateResult(built.packet).status).toBe("continue_allowed");
  });

  it("returns repair_required when evidence is missing or failed", () => {
    const missing = buildGateResult({
      runId: "run_g",
      checkpointId: "ckpt_verification_1",
      requiredEvidenceIds: ["typecheck", "unit_tests"],
      verificationResults: [verification("typecheck", 0)]
    });
    expect(missing.status).toBe("repair_required");
    expect(missing.packet.missingEvidenceIds).toContain("unit_tests");
    expect(missing.openObligationIds.some((id) => id.includes("unit_tests"))).toBe(true);

    const failed = buildGateResult({
      runId: "run_g",
      checkpointId: "ckpt_verification_1",
      requiredEvidenceIds: ["typecheck"],
      verificationResults: [verification("typecheck", 2)]
    });
    expect(failed.status).toBe("repair_required");
    expect(failed.failedEvidenceIds).toContain("typecheck");
    expect(failed.packet.missingEvidenceIds).toContain("typecheck");
  });

  it("stores gate_result process records under the run layout", async () => {
    const workspace = await createGitWorkspace();
    const runRoot = join(workspace, ".normproof", "runs", "run_g");
    const checkpoint = await createStoredCheckpoint({
      runId: "run_g",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await storeVerification({
      workspace,
      runRoot,
      runId: "run_g",
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_a",
      exitCode: 0
    });
    const stored = await buildAndStoreGateResult({
      runId: "run_g",
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });
    expect(stored.status).toBe("ok");
    if (stored.status !== "ok") return;
    const text = await readFile(stored.resultPath, "utf8");
    expect(validateGateResult(JSON.parse(text)).status).toBe("continue_allowed");
  });

  it("rejects a gate record directory symlink outside runRoot", async () => {
    const workspace = await createGitWorkspace();
    const outside = await mkdtemp(join(tmpdir(), "np-gate-link-outside-"));
    tempDirs.push(outside);
    const runRoot = join(workspace, ".normproof", "runs", "run_gate_link");
    const checkpoint = await createStoredCheckpoint({
      runId: "run_gate_link",
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await storeVerification({
      workspace,
      runRoot,
      runId: "run_gate_link",
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_link",
      exitCode: 0
    });
    await symlink(outside, join(runRoot, "gate"), "dir");

    const stored = await buildAndStoreGateResult({
      runId: "run_gate_link",
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });

    expect(stored).toMatchObject({ status: "failed", reason: "path_escape" });
    expect(await readdir(outside)).toEqual([]);
  });

  it.each(["json", "meta.json"])(
    "returns gate_write_failed when the gate %s target cannot be replaced",
    async (suffix) => {
      const workspace = await createGitWorkspace();
      const runId = `run_gate_write_${suffix.replaceAll(".", "_")}`;
      const runRoot = join(workspace, ".normproof", "runs", runId);
      const checkpoint = await createStoredCheckpoint({
        runId,
        workspaceRoot: workspace,
        runRoot,
        taskManifestHash: HASH,
        kind: "verification"
      });
      expect(checkpoint.status).toBe("ok");
      if (checkpoint.status !== "ok") return;
      await storeVerification({
        workspace,
        runRoot,
        runId,
        checkpointId: checkpoint.record.checkpointId,
        commandId: "typecheck",
        recordId: `verification_typecheck_${suffix[0]}`,
        exitCode: 0
      });
      const gateId = `gate_write_${suffix.replaceAll(".", "_")}`;
      await mkdir(join(runRoot, "gate", `${gateId}.${suffix}`), { recursive: true });

      const stored = await buildAndStoreGateResult({
        runId,
        checkpointId: checkpoint.record.checkpointId,
        requiredEvidenceIds: ["typecheck"],
        runRoot,
        workspaceRoot: workspace,
        gateId
      });

      expect(stored).toMatchObject({ status: "failed", reason: "gate_write_failed" });
      const loaded = await loadLatestGateRecord(runRoot);
      expect(loaded.status).not.toBe("ok");
    }
  );

  it("requires a real valid checkpoint from the active run before storing a gate", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "np-gate-checkpoint-"));
    tempDirs.push(workspace);
    const runRoot = join(workspace, ".normproof", "runs", "run_g");

    const missing = await buildAndStoreGateResult({
      runId: "run_g",
      checkpointId: "ckpt_verification_1",
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });
    expect(missing).toMatchObject({ status: "failed", reason: "checkpoint_missing" });

    await writeCheckpoint(runRoot, { raw: "not json\n" });
    const invalid = await buildAndStoreGateResult({
      runId: "run_g",
      checkpointId: "ckpt_verification_1",
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });
    expect(invalid).toMatchObject({ status: "failed", reason: "checkpoint_invalid" });

    await writeCheckpoint(runRoot, { runId: "run_other" });
    const mismatched = await buildAndStoreGateResult({
      runId: "run_g",
      checkpointId: "ckpt_verification_1",
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });
    expect(mismatched).toMatchObject({ status: "failed", reason: "checkpoint_run_mismatch" });
    expect(await import("node:fs/promises").then(({ readdir }) => readdir(runRoot))).toEqual([
      "checkpoints"
    ]);
  });

  it("rejects verification records from another run before storing a gate", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "np-gate-run-"));
    tempDirs.push(workspace);
    const runRoot = join(workspace, ".normproof", "runs", "run_g");
    await writeCheckpoint(runRoot);
    const recordId = "verification_typecheck_other";
    const recordDir = join(runRoot, "verification", "typecheck", recordId);
    await mkdir(recordDir, { recursive: true });
    const otherRun = { ...verification("typecheck", 0), runId: "run_other" };
    await writeFile(join(recordDir, "result.json"), `${JSON.stringify(otherRun)}\n`, "utf8");
    await writeFile(
      join(recordDir, "meta.json"),
      `${JSON.stringify({
        recordId,
        createdAt: "2026-07-10T00:00:00.000Z",
        runId: "run_other",
        checkpointId: "ckpt_verification_1",
        commandId: "typecheck",
        checkpointWorkspaceRevision: {
          headSha: "abcdef1",
          dirtyDiffHash: "1234567890abcdef"
        },
        postExecutionWorkspaceRevision: {
          headSha: "abcdef1",
          dirtyDiffHash: "1234567890abcdef"
        },
        stale: false,
        resultPath: `verification/typecheck/${recordId}/result.json`,
        stdoutPointer: `verification/typecheck/${recordId}/stdout.txt`,
        stderrPointer: `verification/typecheck/${recordId}/stderr.txt`,
        proofEvidence: false,
        proofTruth: false
      })}\n`,
      "utf8"
    );

    const stored = await buildAndStoreGateResult({
      runId: "run_g",
      checkpointId: "ckpt_verification_1",
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });

    expect(stored).toMatchObject({ status: "failed", reason: "verification_run_mismatch" });
  });

  it("selects the latest stable record id and excludes stale captures", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_selection";
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const checkpoint = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_a",
      exitCode: 1
    });
    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_b",
      exitCode: 0
    });

    const current = await buildAndStoreGateResult({
      runId,
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });
    expect(current.status).toBe("ok");
    if (current.status !== "ok") return;
    expect(current.built.status).toBe("continue_allowed");

    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "unit_tests",
      recordId: "verification_unit_tests_a",
      exitCode: 0,
      createdAt: "2026-07-10T00:00:01.000Z",
      mutate: true
    });
    const stale = await buildAndStoreGateResult({
      runId,
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["unit_tests"],
      runRoot,
      workspaceRoot: workspace,
      gateId: "gate_stale"
    });
    expect(stale.status).toBe("ok");
    if (stale.status !== "ok") return;
    expect(stale.built.status).toBe("repair_required");
  });

  it("returns repair_required when the workspace changes after successful verification", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_gate_workspace_stale";
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const checkpoint = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_workspace_stale",
      exitCode: 0
    });
    await writeFile(join(workspace, "a.ts"), "export const changedAfterVerify = true;\n", "utf8");

    const gate = await buildAndStoreGateResult({
      runId,
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace,
      gateId: "gate_workspace_stale"
    });

    expect(gate.status).toBe("ok");
    if (gate.status !== "ok") return;
    expect(gate.built.status).toBe("repair_required");
    const meta = JSON.parse(await readFile(gate.metaPath, "utf8")) as {
      openObligationIds: string[];
    };
    expect(meta.openObligationIds).toContain("workspace_revision_stale");
  });

  it("does not fall back to an older success when the latest capture is stale", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_latest_stale";
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const checkpoint = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_old_success",
      exitCode: 0,
      createdAt: "2026-07-10T00:00:00.000Z"
    });
    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_new_stale",
      exitCode: 0,
      createdAt: "2026-07-10T00:00:01.000Z",
      mutate: true
    });
    await writeFile(join(workspace, "a.ts"), "export {}\n", "utf8");

    const gate = await buildAndStoreGateResult({
      runId,
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace,
      gateId: "gate_latest_stale"
    });

    expect(gate.status).toBe("ok");
    if (gate.status !== "ok") return;
    expect(gate.built.status).toBe("repair_required");
    expect(gate.built.missingEvidenceIds).toContain("typecheck");
    const meta = JSON.parse(await readFile(gate.metaPath, "utf8")) as {
      selectedVerificationRecordIds: string[];
    };
    expect(meta.selectedVerificationRecordIds).toEqual(["verification_typecheck_new_stale"]);
  });

  it("uses the latest failed capture instead of an older success", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_latest_failed";
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const checkpoint = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_old_success",
      exitCode: 0,
      createdAt: "2026-07-10T00:00:00.000Z"
    });
    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_new_failed",
      exitCode: 1,
      createdAt: "2026-07-10T00:00:01.000Z"
    });

    const gate = await buildAndStoreGateResult({
      runId,
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace,
      gateId: "gate_latest_failed"
    });

    expect(gate.status).toBe("ok");
    if (gate.status !== "ok") return;
    expect(gate.built.status).toBe("repair_required");
    expect(gate.built.failedEvidenceIds).toContain("typecheck");
  });

  it("returns a controlled failure when the current workspace revision cannot be captured", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_gate_revision_failed";
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const checkpoint = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_revision_failed",
      exitCode: 0
    });
    await rm(join(workspace, ".git"), { recursive: true, force: true });

    const gate = await buildAndStoreGateResult({
      runId,
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace,
      gateId: "gate_revision_failed"
    });

    expect(gate).toMatchObject({
      status: "failed",
      reason: "workspace_revision_capture_failed"
    });
    expect(await import("node:fs").then(({ existsSync }) => existsSync(join(runRoot, "gate")))).toBe(
      false
    );
  });

  it("fails closed without writing a gate when verification pointer content is damaged", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_gate_pointer_damage";
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const checkpoint = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;
    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: checkpoint.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_pointer_damage",
      exitCode: 0
    });
    await writeFile(
      join(
        runRoot,
        "verification",
        "typecheck",
        "verification_typecheck_pointer_damage",
        "stdout.txt"
      ),
      "no",
      "utf8"
    );

    const gate = await buildAndStoreGateResult({
      runId,
      checkpointId: checkpoint.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace,
      gateId: "gate_pointer_damage"
    });

    expect(gate).toMatchObject({
      status: "failed",
      reason: "verification_pointer_hash_mismatch"
    });
    expect(await import("node:fs").then(({ existsSync }) => existsSync(join(runRoot, "gate")))).toBe(
      false
    );
  });

  it("excludes a valid verification capture bound to another checkpoint", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_checkpoint_selection";
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const first = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "verification"
    });
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;
    await storeVerification({
      workspace,
      runRoot,
      runId,
      checkpointId: first.record.checkpointId,
      commandId: "typecheck",
      recordId: "verification_typecheck_first",
      exitCode: 0
    });
    const second = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "turn_end"
    });
    expect(second.status).toBe("ok");
    if (second.status !== "ok") return;

    const gate = await buildAndStoreGateResult({
      runId,
      checkpointId: second.record.checkpointId,
      requiredEvidenceIds: ["typecheck"],
      runRoot,
      workspaceRoot: workspace
    });

    expect(gate.status).toBe("ok");
    if (gate.status !== "ok") return;
    expect(gate.built.status).toBe("repair_required");
    expect(gate.built.missingEvidenceIds).toEqual(["typecheck"]);
  });

  it("preserves repeated gates for one checkpoint and selects by stable ordering", async () => {
    const workspace = await createGitWorkspace();
    const runId = "run_repeated_gate";
    const runRoot = join(workspace, ".normproof", "runs", runId);
    const checkpoint = await createStoredCheckpoint({
      runId,
      workspaceRoot: workspace,
      runRoot,
      taskManifestHash: HASH,
      kind: "turn_end"
    });
    expect(checkpoint.status).toBe("ok");
    if (checkpoint.status !== "ok") return;

    for (const gateId of ["gate_a", "gate_b"]) {
      const gate = await buildAndStoreGateResult({
        runId,
        checkpointId: checkpoint.record.checkpointId,
        requiredEvidenceIds: [],
        runRoot,
        workspaceRoot: workspace,
        gateId,
        createdAt: "2026-07-10T00:00:00.000Z"
      });
      expect(gate.status).toBe("ok");
    }

    const latest = await loadLatestGateRecord(runRoot);
    expect(latest.status).toBe("ok");
    if (latest.status !== "ok") return;
    expect(latest.record.meta.gateId).toBe("gate_b");
    expect((await import("node:fs/promises").then(({ readdir }) => readdir(join(runRoot, "gate"))))).toHaveLength(4);
  });

  it("loads latest gate by meta createdAt, not file name order", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "np-gate-order-"));
    tempDirs.push(workspace);
    const runRoot = join(workspace, ".normproof", "runs", "run_order");
    const gateDir = join(runRoot, "gate");
    await mkdir(gateDir, { recursive: true });

    const olderPacket = {
      type: "normproof.gate_result",
      version: AGENT_PROTOCOL_VERSION,
      runId: "run_order",
      checkpointId: "ckpt_z_later_name",
      status: "continue_allowed",
      missingEvidenceIds: [],
      openObligationIds: []
    };
    const newerPacket = {
      type: "normproof.gate_result",
      version: AGENT_PROTOCOL_VERSION,
      runId: "run_order",
      checkpointId: "ckpt_a_earlier_name",
      status: "repair_required",
      missingEvidenceIds: ["typecheck"],
      openObligationIds: ["failed_typecheck"]
    };

    // Alphabetically later file name, but older createdAt.
    await writeFile(join(gateDir, "gate_z.json"), `${JSON.stringify(olderPacket, null, 2)}\n`, "utf8");
    await writeFile(
      join(gateDir, "gate_z.meta.json"),
      `${JSON.stringify({
        gateId: "gate_z",
        resultPath: "gate/gate_z.json",
        status: "continue_allowed",
        createdAt: "2026-01-01T00:00:00.000Z",
        missingEvidenceIds: [],
        failedEvidenceIds: [],
        openObligationIds: [],
        selectedVerificationRecordIds: [],
        proofEvidence: false,
        proofTruth: false
      }, null, 2)}\n`,
      "utf8"
    );

    // Alphabetically earlier file name, but later createdAt — must win.
    await writeFile(join(gateDir, "gate_a.json"), `${JSON.stringify(newerPacket, null, 2)}\n`, "utf8");
    await writeFile(
      join(gateDir, "gate_a.meta.json"),
      `${JSON.stringify({
        gateId: "gate_a",
        resultPath: "gate/gate_a.json",
        status: "repair_required",
        createdAt: "2026-06-01T00:00:00.000Z",
        missingEvidenceIds: [],
        failedEvidenceIds: ["typecheck"],
        openObligationIds: ["failed_typecheck"],
        selectedVerificationRecordIds: [],
        proofEvidence: false,
        proofTruth: false
      }, null, 2)}\n`,
      "utf8"
    );

    const latest = await loadLatestGateRecord(runRoot);
    expect(latest.status).toBe("ok");
    if (latest.status !== "ok") return;
    expect(latest.record.packet.checkpointId).toBe("ckpt_a_earlier_name");
    expect(latest.record.packet.status).toBe("repair_required");
    expect(latest.record.failedEvidenceIds).toContain("typecheck");
  });

  it("uses file name as tie-breaker when createdAt values match", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "np-gate-tie-"));
    tempDirs.push(workspace);
    const runRoot = join(workspace, ".normproof", "runs", "run_tie");
    const gateDir = join(runRoot, "gate");
    await mkdir(gateDir, { recursive: true });
    const createdAt = "2026-03-01T12:00:00.000Z";

    for (const [gateId, checkpointId] of [
      ["gate_a", "ckpt_a"],
      ["gate_b", "ckpt_b"]
    ] as const) {
      await writeFile(
        join(gateDir, `${gateId}.json`),
        `${JSON.stringify(
          {
            type: "normproof.gate_result",
            version: AGENT_PROTOCOL_VERSION,
            runId: "run_tie",
            checkpointId,
            status: "repair_required",
            missingEvidenceIds: ["typecheck"],
            openObligationIds: ["failed_typecheck"]
          },
          null,
          2
        )}\n`,
        "utf8"
      );
      await writeFile(
        join(gateDir, `${gateId}.meta.json`),
        `${JSON.stringify({
          gateId,
          resultPath: `gate/${gateId}.json`,
          status: "repair_required",
          createdAt,
          missingEvidenceIds: [],
          failedEvidenceIds: ["typecheck"],
          openObligationIds: ["failed_typecheck"],
          selectedVerificationRecordIds: [],
          proofEvidence: false,
          proofTruth: false
        }, null, 2)}\n`,
        "utf8"
      );
    }

    const latest = await loadLatestGateRecord(runRoot);
    expect(latest.status).toBe("ok");
    if (latest.status !== "ok") return;
    expect(latest.record.packet.checkpointId).toBe("ckpt_b");
  });

  it("distinguishes missing and invalid gate packet or meta files", async () => {
    const packet = {
      type: "normproof.gate_result",
      version: AGENT_PROTOCOL_VERSION,
      runId: "run_partial",
      checkpointId: "ckpt_partial",
      status: "repair_required",
      missingEvidenceIds: ["typecheck"],
      openObligationIds: ["missing_typecheck"]
    };
    const meta = {
      gateId: "gate_partial",
      resultPath: "gate/gate_partial.json",
      status: "repair_required",
      missingEvidenceIds: ["typecheck"],
      failedEvidenceIds: [],
      openObligationIds: ["missing_typecheck"],
      selectedVerificationRecordIds: [],
      createdAt: "2026-07-10T00:00:00.000Z",
      proofEvidence: false,
      proofTruth: false
    };

    const packetOnly = await mkdtemp(join(tmpdir(), "np-gate-packet-only-"));
    tempDirs.push(packetOnly);
    const packetOnlyDir = join(packetOnly, "gate");
    await mkdir(packetOnlyDir, { recursive: true });
    await writeFile(join(packetOnlyDir, "gate_partial.json"), `${JSON.stringify(packet)}\n`, "utf8");
    expect(await loadLatestGateRecord(packetOnly)).toMatchObject({
      status: "failed",
      reason: "gate_meta_missing"
    });

    const metaOnly = await mkdtemp(join(tmpdir(), "np-gate-meta-only-"));
    tempDirs.push(metaOnly);
    const metaOnlyDir = join(metaOnly, "gate");
    await mkdir(metaOnlyDir, { recursive: true });
    await writeFile(
      join(metaOnlyDir, "gate_partial.meta.json"),
      `${JSON.stringify(meta)}\n`,
      "utf8"
    );
    expect(await loadLatestGateRecord(metaOnly)).toMatchObject({
      status: "failed",
      reason: "gate_packet_missing"
    });

    const invalidMeta = await mkdtemp(join(tmpdir(), "np-gate-invalid-meta-"));
    tempDirs.push(invalidMeta);
    const invalidMetaDir = join(invalidMeta, "gate");
    await mkdir(invalidMetaDir, { recursive: true });
    await writeFile(join(invalidMetaDir, "gate_partial.json"), `${JSON.stringify(packet)}\n`, "utf8");
    await writeFile(join(invalidMetaDir, "gate_partial.meta.json"), "not json\n", "utf8");
    expect(await loadLatestGateRecord(invalidMeta)).toMatchObject({
      status: "failed",
      reason: "gate_meta_invalid"
    });

    const invalidPacket = await mkdtemp(join(tmpdir(), "np-gate-invalid-packet-"));
    tempDirs.push(invalidPacket);
    const invalidPacketDir = join(invalidPacket, "gate");
    await mkdir(invalidPacketDir, { recursive: true });
    await writeFile(join(invalidPacketDir, "gate_partial.json"), "not json\n", "utf8");
    await writeFile(
      join(invalidPacketDir, "gate_partial.meta.json"),
      `${JSON.stringify(meta)}\n`,
      "utf8"
    );
    expect(await loadLatestGateRecord(invalidPacket)).toMatchObject({
      status: "failed",
      reason: "gate_packet_invalid"
    });
  });
});
