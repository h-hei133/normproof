import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import { fileURLToPath } from "node:url";
import { parseTaskManifest } from "../../../src/manifest/task-manifest.js";
import { storeCompletionClaim } from "../../../src/runtime/agent-completion/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import type { ObserveFinalCandidateInput } from "../../../src/runtime/final-candidate-observation/index.js";
import {
  resolveRunNormContext
} from "../../../src/runtime/run-norm-context/index.js";
import { storeRunNormContext } from "../../../src/runtime/run-norm-context/store.js";
import { createCompletionCandidateFixture } from "../agent-completion/fixture.js";

export async function createFinalObservationFixture(
  runId: string,
  commands: string[][] = [
    [process.execPath, "-e", "process.exit(0)"],
    [process.execPath, "-e", "process.stdout.write('fresh')"]
  ],
  required = true
): Promise<{ input: ObserveFinalCandidateInput; workspace: string; manifestPath: string }> {
  const manifestText = JSON.stringify({
    version: "0.5",
    taskId: runId,
    mode: "software-dev",
    goal: "Observe one final candidate.",
    workspace: ".",
    allowsMutation: true,
    verification: { required, commands },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: [] }
  }, null, 2);
  const manifestHash = createHash("sha256").update(`${manifestText}\n`).digest("hex");
  const fixture = await createCompletionCandidateFixture(runId, manifestHash);
  const manifest = parseTaskManifest(manifestText);
  const manifestPath = join(fixture.workspace, "config", "task.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, `${manifestText}\n`);
  const normContext = await resolveRunNormContext({ manifest, manifestHash });
  const contextStored = await storeRunNormContext({
    runRoot: fixture.runRoot,
    context: normContext
  });
  if (contextStored.status !== "ok") throw new Error(contextStored.message);
  const taskStored = await initializeStoredTaskRecord({
    runRoot: fixture.runRoot,
    manifest,
    manifestHash
  });
  if (taskStored.status !== "ok") throw new Error(taskStored.message);
  const claimStored = await storeCompletionClaim({
    runRoot: fixture.runRoot,
    runId,
    sessionId: "session_final_observation",
    claim: {
      type: "normproof.completion_claim",
      version: AGENT_PROTOCOL_VERSION,
      runId,
      claimId: "claim_final_observation",
      summary: "work completed",
      isProof: false,
      proofEvidence: false
    },
    sourceFileHash: "9".repeat(64),
    receivedAt: "2026-07-16T01:00:00.000Z"
  });
  if (claimStored.status !== "stored") throw new Error(claimStored.message);
  return {
    workspace: fixture.workspace,
    manifestPath,
    input: {
      runRoot: fixture.runRoot,
      workspaceRoot: fixture.workspace,
      runId,
      manifestHash,
      expectedNormContext: normContext,
      profileResourceRoot: fileURLToPath(new URL("../../..", import.meta.url)),
      allowlist: { commands: normContext.verificationPlan.commandMappings },
      pathPolicy: { allowedPathPatterns: ["src/**"], forbiddenPathPatterns: [] },
      confirmCurrentManifest: async () => true
    }
  };
}
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
