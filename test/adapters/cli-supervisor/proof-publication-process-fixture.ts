import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import {
  acquireSessionLease,
  bindSessionLeaseChildProcess,
  markSessionLeaseChildProcessPossible,
  releaseSessionLease
} from "../../../src/adapters/cli-supervisor/session-lifecycle/lease.js";
import { executeSupervisorAdmission } from "../../../src/adapters/cli-supervisor/supervisor-admission/execution.js";
import { parseTaskManifest } from "../../../src/manifest/task-manifest.js";
import { storeCompletionClaim } from "../../../src/runtime/agent-completion/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import { observeFinalCandidate } from "../../../src/runtime/final-candidate-observation/index.js";
import { resolveRunNormContext } from "../../../src/runtime/run-norm-context/index.js";
import { storeRunNormContext } from "../../../src/runtime/run-norm-context/store.js";
import { createCompletionCandidateFixture } from "../../runtime/agent-completion/fixture.js";

export async function seedAdmittedPublicationCandidate(runId: string) {
  const manifestObject = {
    version: "0.5",
    taskId: runId,
    mode: "software-dev",
    goal: "Real attach publication lifecycle.",
    workspace: "..",
    allowsMutation: true,
    verification: {
      required: true,
      commands: [[process.execPath, "-e", "process.exit(0)"]]
    },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: [] }
  };
  const manifestText = `${JSON.stringify(manifestObject, null, 2)}\n`;
  const manifestHash = createHash("sha256").update(manifestText).digest("hex");
  const completion = await createCompletionCandidateFixture(runId, manifestHash);
  let retained = false;
  try {
    const manifestPath = join(completion.workspace, "config", "task.json");
    await mkdir(dirname(manifestPath), { recursive: true });
    await writeFile(manifestPath, manifestText);

    const manifest = parseTaskManifest(manifestText);
    const normContext = await resolveRunNormContext({ manifest, manifestHash });
    const contextStored = await storeRunNormContext({
      runRoot: completion.runRoot,
      context: normContext
    });
    if (contextStored.status !== "ok") throw new Error(contextStored.message);
    const taskStored = await initializeStoredTaskRecord({
      runRoot: completion.runRoot,
      manifest,
      manifestHash
    });
    if (taskStored.status !== "ok") throw new Error(taskStored.message);
    const claimStored = await storeCompletionClaim({
      runRoot: completion.runRoot,
      runId,
      sessionId: "session_process_publication_seed",
      claim: {
        type: "normproof.completion_claim",
        version: AGENT_PROTOCOL_VERSION,
        runId,
        claimId: "claim_process_publication_seed",
        summary: "work completed",
        isProof: false,
        proofEvidence: false
      },
      sourceFileHash: "9".repeat(64),
      receivedAt: "2026-07-16T01:00:00.000Z"
    });
    if (claimStored.status !== "stored") throw new Error(claimStored.message);

    const profileResourceRoot = fileURLToPath(new URL("../../..", import.meta.url));
    const observed = await observeFinalCandidate({
      runRoot: completion.runRoot,
      workspaceRoot: completion.workspace,
      runId,
      manifestHash,
      expectedNormContext: normContext,
      profileResourceRoot,
      allowlist: { commands: normContext.verificationPlan.commandMappings },
      pathPolicy: { allowedPathPatterns: ["src/**"], forbiddenPathPatterns: [] },
      confirmCurrentManifest: async () => true
    });
    if (observed.status !== "stored") {
      throw new Error(`final candidate observation failed: ${JSON.stringify(observed)}`);
    }

    const acquired = await acquireSessionLease({ runRoot: completion.runRoot, runId });
    if (acquired.status !== "ok") throw new Error(`lease acquire failed: ${JSON.stringify(acquired)}`);
    try {
      const possible = await markSessionLeaseChildProcessPossible(acquired.lease);
      if (possible.status !== "updated") throw new Error(`lease child prepare failed: ${JSON.stringify(possible)}`);
      const bound = await bindSessionLeaseChildProcess(acquired.lease, process.pid);
      if (bound.status !== "updated") throw new Error(`lease bind failed: ${JSON.stringify(bound)}`);
      const session = createSession({
        sessionId: acquired.lease.record.sessionId,
        runId,
        workspaceRoot: completion.workspace,
        runRoot: completion.runRoot,
        activeRunBinding: createActiveRunBinding({ runId, manifestHash, normContext }),
        profileResourceRoot,
        agentCommand: ["agent"]
      });
      const admitted = await executeSupervisorAdmission({
        session,
        ownership: {
          runId,
          sessionId: acquired.lease.record.sessionId,
          leaseToken: acquired.lease.record.leaseToken,
          childProcessId: process.pid
        }
      });
      if (admitted.status !== "stored" || admitted.decision !== "admitted") {
        throw new Error(`admission failed: ${JSON.stringify(admitted)}`);
      }
    } finally {
      const released = await releaseSessionLease(acquired.lease);
      if (released.status !== "released" && released.status !== "missing") {
        throw new Error(`lease release failed: ${JSON.stringify(released)}`);
      }
    }

    retained = true;
    return {
      workspace: completion.workspace,
      runRoot: completion.runRoot,
      manifestPath,
      manifestHash,
      normContext,
      profileResourceRoot
    };
  } finally {
    if (!retained) await rm(completion.workspace, { recursive: true, force: true });
  }
}
