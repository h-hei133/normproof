import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  AGENT_PROTOCOL_VERSION,
  validateGateResult,
  type VerificationResult
} from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  buildAndStoreGateResult,
  buildGateResult,
  loadLatestGateRecord
} from "../../../src/runtime/agent-gate/gate-result-builder.js";

const tempDirs: string[] = [];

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

describe("gate result builder", () => {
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
    const workspace = await mkdtemp(join(tmpdir(), "np-gate-"));
    tempDirs.push(workspace);
    const runRoot = join(workspace, ".normproof", "runs", "run_g");
    const stored = await buildAndStoreGateResult({
      runId: "run_g",
      checkpointId: "ckpt_verification_1",
      requiredEvidenceIds: ["typecheck"],
      verificationResults: [verification("typecheck", 0)],
      runRoot,
      workspaceRoot: workspace
    });
    expect(stored.status).toBe("ok");
    if (stored.status !== "ok") return;
    const text = await readFile(stored.resultPath, "utf8");
    expect(validateGateResult(JSON.parse(text)).status).toBe("continue_allowed");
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
        createdAt: "2026-01-01T00:00:00.000Z",
        missingEvidenceIds: [],
        failedEvidenceIds: [],
        openObligationIds: [],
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
        createdAt: "2026-06-01T00:00:00.000Z",
        missingEvidenceIds: ["typecheck"],
        failedEvidenceIds: ["typecheck"],
        openObligationIds: ["failed_typecheck"],
        proofEvidence: false,
        proofTruth: false
      }, null, 2)}\n`,
      "utf8"
    );

    const latest = await loadLatestGateRecord(runRoot);
    expect(latest).not.toBeNull();
    expect(latest!.packet.checkpointId).toBe("ckpt_a_earlier_name");
    expect(latest!.packet.status).toBe("repair_required");
    expect(latest!.failedEvidenceIds).toContain("typecheck");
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
          createdAt,
          missingEvidenceIds: ["typecheck"],
          failedEvidenceIds: ["typecheck"],
          openObligationIds: ["failed_typecheck"],
          proofEvidence: false,
          proofTruth: false
        }, null, 2)}\n`,
        "utf8"
      );
    }

    const latest = await loadLatestGateRecord(runRoot);
    expect(latest).not.toBeNull();
    expect(latest!.packet.checkpointId).toBe("ckpt_b");
  });
});
