import { afterEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { taskRecordPaths } from "../../../src/runtime/agent-task/index.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import { parseTaskManifest } from "../../../src/manifest/task-manifest.js";
import { resolveRunNormContext } from "../../../src/runtime/run-norm-context/index.js";
import { storeRunNormContext } from "../../../src/runtime/run-norm-context/store.js";
import { createActiveRunBinding } from "../../../src/adapters/cli-supervisor/session-lifecycle/active-run-binding/index.js";
import { handleControlCommand } from "../../../src/adapters/cli-supervisor/command-handler.js";
import { refreshDurableProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-refresh.js";
import { finalizeRunMutation } from "../../../src/adapters/cli-supervisor/session-lifecycle/mutation-finalizer.js";
import {
  createSession,
  markAttached,
  markDurableStateInvalid
} from "../../../src/adapters/cli-supervisor/session.js";
import { createFinalObservationFixture } from "../../runtime/final-candidate-observation/fixture.js";

const roots: string[] = [];
const profileResourceRoot = fileURLToPath(new URL("../../..", import.meta.url));

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function invalidSession() {
  const runRoot = await mkdtemp(join(tmpdir(), "np-durable-refresh-"));
  roots.push(runRoot);
  const manifestText = JSON.stringify({
    version: "0.5",
    taskId: "run_durable_refresh",
    mode: "software-dev",
    goal: "Confirm durable refresh failure.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: true, commands: [[process.execPath, "-e", "process.exit(0)"]] },
    constraints: { allowedPaths: ["**"], forbiddenPaths: [] }
  });
  const manifest = parseTaskManifest(manifestText);
  const manifestHash = createHash("sha256").update(manifestText).digest("hex");
  const normContext = await resolveRunNormContext({
    rootDir: profileResourceRoot,
    manifest,
    manifestHash
  });
  const storedContext = await storeRunNormContext({ runRoot, context: normContext });
  if (storedContext.status !== "ok") throw new Error(storedContext.message);
  const storedTask = await initializeStoredTaskRecord({ runRoot, manifest, manifestHash });
  if (storedTask.status !== "ok") throw new Error(storedTask.message);
  await mkdir(join(runRoot, "gate"));
  await writeFile(join(runRoot, "gate", "unexpected.txt"), "invalid layout\n", "utf8");
  return markAttached(createSession({
    sessionId: "session_durable_refresh",
    runId: "run_durable_refresh",
    runRoot,
    agentCommand: ["node", "agent.js"],
    activeRunBinding: createActiveRunBinding({
      runId: manifest.taskId,
      manifestHash,
      normContext
    }),
    profileResourceRoot
  }));
}

describe("durable projection refresh", () => {
  it("fails closed when a durable session omits its startup binding", async () => {
    const runRoot = await mkdtemp(join(tmpdir(), "np-durable-binding-missing-"));
    roots.push(runRoot);
    const session = createSession({
      runId: "run_binding_missing",
      runRoot,
      agentCommand: ["node", "agent.js"]
    });
    expect(await refreshDurableProjection(session)).toMatchObject({
      status: "failed",
      reason: "active_run_binding_missing"
    });
  });

  it("rejects a self-consistent replacement context and task against startup binding", async () => {
    const original = await createFinalObservationFixture(
      "run_durable_binding_replacement",
      [[process.execPath, "-e", "process.exit(0)"]]
    );
    const replacement = await createFinalObservationFixture(
      "run_durable_binding_replacement",
      [[process.execPath, "-e", "process.stdout.write('replacement')"]]
    );
    roots.push(original.workspace, replacement.workspace);
    const originalTask = taskRecordPaths(original.input.runRoot);
    const replacementTask = taskRecordPaths(replacement.input.runRoot);
    await copyFile(
      join(replacement.input.runRoot, "run-norm-context", "context.json"),
      join(original.input.runRoot, "run-norm-context", "context.json")
    );
    await copyFile(replacementTask.packetPath, originalTask.packetPath);
    await copyFile(replacementTask.metaPath, originalTask.metaPath);

    const session = markAttached(createSession({
      sessionId: "session_durable_binding_replacement",
      runId: original.input.runId,
      runRoot: original.input.runRoot,
      agentCommand: ["node", "agent.js"],
      activeRunBinding: createActiveRunBinding({
        runId: original.input.runId,
        manifestHash: original.input.manifestHash,
        normContext: original.input.expectedNormContext
      }),
      profileResourceRoot
    }));
    const refreshed = await refreshDurableProjection(session);

    expect(refreshed).toMatchObject({
      status: "failed",
      reason: "run_norm_context_mismatch"
    });
    const status = await handleControlCommand(session, {
      operation: "status",
      output: "completed"
    });
    expect(status.session).toMatchObject({
      durableStateValid: false,
      durableStateInvalidReason: "run_norm_context_mismatch",
      mutationsBlocked: true,
      proofArtifactsWritten: false
    });

    const finalized = await finalizeRunMutation({
      session,
      applyLocal: null,
      operationMessage: "mutation completed",
      operationOutcome: "succeeded"
    });
    expect(finalized.session).toMatchObject({
      durableStateValid: false,
      durableStateInvalidReason: "run_norm_context_mismatch",
      mutationsBlocked: true,
      proofArtifactsWritten: false
    });
    expect(finalized.messages[0]).toContain("mutationsBlocked=true");
  }, 30_000);

  it("reports read-only refresh failure without applying mutation safety state", async () => {
    const session = await invalidSession();
    const refreshed = await refreshDurableProjection(session, {
      projectFailureReadiness: true
    });

    expect(refreshed).toMatchObject({
      status: "failed",
      reason: "gate_meta_invalid"
    });
    expect(session.durableStateValid).toBe(true);
    expect(session.mutationsBlocked).toBe(false);
    expect(session.proofArtifactsWritten).toBe(false);
  });

  it("lets the mutation finalizer apply fail-closed state and one safe message", async () => {
    const session = await invalidSession();
    const finalized = await finalizeRunMutation({
      session,
      applyLocal: null,
      operationMessage: "operation failed",
      operationOutcome: "failed",
      durableFailureMessage: "safe durable refresh failed",
      projectFailureReadiness: true
    });

    expect(finalized.messages[0]).toContain("operationOutcome=failed");
    expect(finalized.messages[0]).toContain("durableStateInvalidMessage=safe durable refresh failed");
    expect(finalized.messages[0]).toContain("proofArtifactsWritten=false");
    expect(finalized.session).toMatchObject({
      durableStateValid: false,
      mutationsBlocked: true,
      proofArtifactsWritten: false,
      repairControlReadiness: {
        readinessKind: "failed",
        nextControlKind: "none",
        reason: "gate_meta_invalid"
      }
    });
  });

  it("does not clear an existing durable failure when no run root can be refreshed", async () => {
    const session = markDurableStateInvalid(
      markAttached(createSession({
        sessionId: "session_refresh_unavailable",
        runId: "run_refresh_unavailable",
        agentCommand: ["node", "agent.js"]
      })),
      "durable_refresh_unavailable"
    );

    const finalized = await finalizeRunMutation({
      session,
      applyLocal: null,
      operationMessage: "operation failed",
      operationOutcome: "failed"
    });

    expect(finalized.session).toMatchObject({
      durableStateValid: false,
      durableStateInvalidReason: "durable_refresh_unavailable",
      mutationsBlocked: true,
      proofArtifactsWritten: false
    });
  });
});
