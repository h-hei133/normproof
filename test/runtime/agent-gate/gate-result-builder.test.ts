import { mkdtemp, readFile, rm } from "node:fs/promises";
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
  buildGateResult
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
});
