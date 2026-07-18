import { reconcileRepairResult } from "../../../src/runtime/agent-reconciliation/index.js";
import { advanceRepairControlAt } from "../../../src/runtime/repair-control/advancement/advance.js";
import { initializeRepairControlLoop } from "../../../src/runtime/repair-control/store.js";
import { createBoundRepairControlFixture } from "../repair-control/fixture.js";

const completionCandidatePolicy = {
  maximumRounds: 3,
  maximumElapsedMs: 604_800_000,
  maximumVerificationDurationMs: 30_000,
  maximumRepeatedGateDecisions: 3,
  maximumConsecutiveNoProgressRounds: 3,
  maximumStorageBytes: 1_000_000,
  approvalBoundary: "never" as const
};

export async function createCompletionCandidateFixture(
  runId: string,
  taskManifestHash = "a".repeat(64)
) {
  const fixture = await createBoundRepairControlFixture(runId, taskManifestHash);
  const reconciliation = await reconcileRepairResult({
    runRoot: fixture.runRoot,
    workspaceRoot: fixture.workspace,
    runId,
    resultRecordId: fixture.result.meta.resultRecordId,
    taskManifestHash,
    allowlist: {
      commands: ["check_a", "check_b"].map((commandId) => ({
        commandId,
        argv: ["node", "-e", "setTimeout(() => process.exit(0), 25)"]
      }))
    },
    requiredEvidenceIds: ["check_a", "check_b"]
  });
  if (reconciliation.status !== "ok") {
    throw new Error("message" in reconciliation ? reconciliation.message : reconciliation.status);
  }

  const initialized = await initializeRepairControlLoop({
    runRoot: fixture.runRoot,
    runId,
    initialGateId: fixture.decision.gateId,
    policy: completionCandidatePolicy,
    createdAt: "2026-07-16T00:00:00.000Z"
  });
  if (initialized.status !== "ok") throw new Error(initialized.message);

  for (let index = 1; index <= 5; index += 1) {
    const advanced = await advanceRepairControlAt(
      { runRoot: fixture.runRoot, runId },
      `2026-07-16T00:0${index}:00.000Z`
    );
    if (advanced.status !== "committed") throw new Error(advanced.message);
  }
  return fixture;
}
