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
import {
  executeConfirmHandoff,
  executePrepareHandoff
} from "../../../src/adapters/cli-supervisor/operator-handoff/execution.js";
import { finalizeRunMutation } from "../../../src/adapters/cli-supervisor/session-lifecycle/mutation-finalizer.js";
import {
  createSession,
  markAttached,
  markDurableStateInvalid
} from "../../../src/adapters/cli-supervisor/session.js";
import { advanceRepairControlAt } from "../../../src/runtime/repair-control/advancement/advance.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import { initializeRepairControlLoop } from "../../../src/runtime/repair-control/store.js";
import { createRepairControlFixture } from "../../runtime/repair-control/fixture.js";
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

async function durableRepairHandoffSession() {
  const taskManifestHash = "a".repeat(64);
  const fixture = await createRepairControlFixture(
    "run_durable_repair_handoff",
    taskManifestHash
  );
  roots.push(fixture.workspace);
  const manifestText = JSON.stringify({
    version: "0.5",
    taskId: fixture.runId,
    mode: "software-dev",
    goal: "Confirm durable repair handoff refresh.",
    workspace: ".",
    allowsMutation: true,
    verification: {
      required: true,
      commands: [
        [process.execPath, "-e", "process.exit(1)"],
        [process.execPath, "-e", "process.exit(1)"]
      ]
    },
    constraints: { allowedPaths: ["**"], forbiddenPaths: [] }
  });
  const manifest = parseTaskManifest(manifestText);
  const normContext = await resolveRunNormContext({
    rootDir: profileResourceRoot,
    manifest,
    manifestHash: taskManifestHash
  });
  const storedContext = await storeRunNormContext({
    runRoot: fixture.runRoot,
    context: normContext
  });
  if (storedContext.status !== "ok") throw new Error(storedContext.message);
  const storedTask = await initializeStoredTaskRecord({
    runRoot: fixture.runRoot,
    manifest,
    manifestHash: taskManifestHash
  });
  if (storedTask.status !== "ok") throw new Error(storedTask.message);

  const policy = {
    maximumRounds: 3,
    maximumElapsedMs: 604_800_000,
    maximumVerificationDurationMs: 30_000,
    maximumRepeatedGateDecisions: 3,
    maximumConsecutiveNoProgressRounds: 3,
    maximumStorageBytes: 1_000_000,
    approvalBoundary: "never" as const
  };
  const initialized = await initializeRepairControlLoop({
    runRoot: fixture.runRoot,
    runId: fixture.runId,
    initialGateId: fixture.decision.gateId,
    policy,
    createdAt: "2026-08-03T01:00:00.000Z"
  });
  if (initialized.status !== "ok") throw new Error(initialized.message);
  const prepared = await advanceRepairControlAt(
    { runRoot: fixture.runRoot, runId: fixture.runId },
    "2026-08-03T01:00:01.000Z"
  );
  if (prepared.status !== "committed") throw new Error(prepared.message);
  const repair = await buildAndStoreRepairFromLatestGate({
    runId: fixture.runId,
    runRoot: fixture.runRoot,
    workspaceRoot: fixture.workspace
  });
  if (repair.status !== "ok") throw new Error(repair.message);
  const deliveryReady = await advanceRepairControlAt(
    { runRoot: fixture.runRoot, runId: fixture.runId },
    "2026-08-03T01:00:02.000Z"
  );
  if (deliveryReady.status !== "committed") throw new Error(deliveryReady.message);

  const session = markAttached(createSession({
    sessionId: "session_durable_repair_handoff",
    runId: fixture.runId,
    runRoot: fixture.runRoot,
    workspaceRoot: fixture.workspace,
    agentCommand: ["node", "agent.js"],
    activeRunBinding: createActiveRunBinding({
      runId: fixture.runId,
      manifestHash: taskManifestHash,
      normContext
    }),
    profileResourceRoot
  }));
  return { fixture, manifest, normContext, taskManifestHash, session, repair };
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

  it("refreshes the current operator handoff projection without changing durable proof state", async () => {
    const fixture = await createFinalObservationFixture(
      "run_durable_handoff_refresh",
      [[process.execPath, "-e", "process.exit(0)"]]
    );
    roots.push(fixture.workspace);
    const session = markAttached(createSession({
      sessionId: "session_durable_handoff_refresh",
      runId: fixture.input.runId,
      runRoot: fixture.input.runRoot,
      agentCommand: ["node", "agent.js"],
      activeRunBinding: createActiveRunBinding({
        runId: fixture.input.runId,
        manifestHash: fixture.input.manifestHash,
        normContext: fixture.input.expectedNormContext
      }),
      profileResourceRoot: fixture.input.profileResourceRoot
    }));

    const prepared = await executePrepareHandoff({
      session,
      runRoot: fixture.input.runRoot,
      taskManifestHash: fixture.input.manifestHash,
      runNormContext: fixture.input.expectedNormContext,
      handoffKind: "task"
    });
    expect(prepared.status).toBe("prepared");

    const refreshed = await refreshDurableProjection(session);

    expect(refreshed).toMatchObject({
      status: "ok",
      session: {
        operatorHandoffStatus: {
          task: { state: "prepared" },
          proofEvidence: false,
          proofTruth: false,
          finalizationAllowed: false
        }
      }
    });
  }, 30_000);

  it("restores a committed operator repair dispatch for the active session", async () => {
    const fixture = await durableRepairHandoffSession();
    const initial = await refreshDurableProjection(fixture.session);
    expect(initial).toMatchObject({ status: "ok" });
    if (initial.status !== "ok") throw new Error(initial.message);

    const prepared = await executePrepareHandoff({
      session: initial.session,
      runRoot: fixture.fixture.runRoot,
      taskManifestHash: fixture.taskManifestHash,
      runNormContext: fixture.normContext,
      handoffKind: "repair"
    });
    expect(prepared).toMatchObject({ status: "prepared" });
    if (prepared.detail === null) throw new Error("repair handoff preparation detail is missing");

    const confirmed = await executeConfirmHandoff({
      session: initial.session,
      runRoot: fixture.fixture.runRoot,
      taskManifestHash: fixture.taskManifestHash,
      runNormContext: fixture.normContext,
      handoffId: prepared.detail.handoffId
    });
    expect(confirmed).toMatchObject({ status: "confirmed" });

    const dispatched = await advanceRepairControlAt(
      {
        runRoot: fixture.fixture.runRoot,
        runId: fixture.fixture.runId,
        sessionId: initial.session.sessionId
      },
      "2026-08-03T01:00:03.000Z"
    );
    expect(dispatched).toMatchObject({
      status: "committed",
      previousStateKind: "delivery_ready",
      nextStateKind: "waiting_for_result"
    });

    const reloaded = await refreshDurableProjection(initial.session);

    expect(reloaded).toMatchObject({
      status: "ok",
      session: {
        repairControlStateKind: "waiting_for_result",
        durableStateValid: true,
        mutationsBlocked: false
      }
    });
  }, 30_000);

  it("preserves the validated repair policy while the loop is absent", async () => {
    const fixture = await createFinalObservationFixture(
      "run_durable_policy_without_loop",
      [[process.execPath, "-e", "process.exit(0)"]]
    );
    roots.push(fixture.workspace);
    await Promise.all([
      "repair-control",
      "repair",
      "delivery",
      "repair-result",
      "reconciliation",
      "completion-claim"
    ].map((directory) => rm(join(fixture.input.runRoot, directory), { recursive: true, force: true })));
    const repairControlPolicy = {
      maximumRounds: 2,
      maximumElapsedMs: 120_000,
      maximumVerificationDurationMs: 60_000,
      maximumRepeatedGateDecisions: 2,
      maximumConsecutiveNoProgressRounds: 2,
      maximumStorageBytes: 1_000_000,
      approvalBoundary: "never" as const
    };
    const session = markAttached({
      ...createSession({
        sessionId: "session_durable_policy_without_loop",
        runId: fixture.input.runId,
        runRoot: fixture.input.runRoot,
        agentCommand: ["node", "agent.js"],
        activeRunBinding: createActiveRunBinding({
          runId: fixture.input.runId,
          manifestHash: fixture.input.manifestHash,
          normContext: fixture.input.expectedNormContext
        }),
        profileResourceRoot: fixture.input.profileResourceRoot
      }),
      repairControlPolicy
    });

    const refreshed = await refreshDurableProjection(session);

    expect(refreshed).toMatchObject({
      status: "ok",
      session: { repairControlPolicy }
    });
  }, 30_000);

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
