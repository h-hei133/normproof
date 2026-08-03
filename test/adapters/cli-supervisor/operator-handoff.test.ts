import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import { initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import { executeControlAction } from "../../../src/adapters/cli-supervisor/control-actions.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function manifest(): TaskManifest {
  return {
    version: "0.5",
    taskId: "run_handoff_action",
    mode: "software-dev",
    goal: "Exercise Supervisor operator handoff.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: true, commands: [["npm", "run", "typecheck"]] },
    constraints: { allowedPaths: ["src/**"], forbiddenPaths: [] }
  };
}

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "normproof-handoff-action-"));
  roots.push(root);
  const runRoot = join(root, ".normproof", "runs", "run_handoff_action");
  await mkdir(runRoot, { recursive: true });
  const stored = await initializeStoredTaskRecord({
    runRoot,
    manifest: manifest(),
    manifestHash: "c".repeat(64),
    createdAt: "2026-08-03T08:00:00.000Z"
  });
  expect(stored.status).toBe("ok");
  if (stored.status !== "ok") throw new Error("task fixture failed");
  const session = createSession({
    sessionId: "session_handoff_action",
    runId: "run_handoff_action",
    agentCommand: ["agent"],
    workspaceRoot: root,
    runRoot
  });
  return { root, runRoot, session };
}

describe("Supervisor operator handoff actions", () => {
  it("prepares and confirms a task packet without returning internal records", async () => {
    const { root, runRoot, session } = await fixture();
    const options = {
      workspaceRoot: root,
      runRoot,
      taskManifestHash: "c".repeat(64)
    };

    const prepared = await executeControlAction(
      session,
      { kind: "prepare_handoff", handoffKind: "task" },
      options
    );
    expect(prepared).toMatchObject({ operation: "prepare_handoff", output: "completed" });
    if (prepared.operation !== "prepare_handoff" || prepared.output !== "completed") return;
    expect(prepared.result).toMatchObject({
      operation: "prepare_handoff",
      status: "prepared",
      detail: {
        kind: "task",
        packetId: "run_handoff_action",
        packetPath: "task/task-packet.json",
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false
      }
    });
    expect(prepared.result).not.toHaveProperty("record");
    expect(prepared.result).not.toHaveProperty("recordPath");
    expect(JSON.stringify(prepared)).not.toMatch(/hostIdentity|userIdentity/);
  });

  it("rejects malformed confirmation identity before any handoff storage access", async () => {
    const { root, runRoot, session } = await fixture();
    const result = await executeControlAction(
      session,
      { kind: "confirm_handoff", handoffId: "not-a-handoff" },
      { workspaceRoot: root, runRoot, taskManifestHash: "c".repeat(64) }
    );
    expect(result).toMatchObject({ operation: "confirm_handoff", output: "completed" });
    if (result.operation !== "confirm_handoff" || result.output !== "completed") return;
    expect(result.result).toMatchObject({ status: "invalid", reason: "handoff_id_invalid", mutationPerformed: false });
  });

  it("blocks a later direct task send after the handoff is confirmed", async () => {
    const { root, runRoot, session } = await fixture();
    const options = {
      workspaceRoot: root,
      runRoot,
      taskManifestHash: "c".repeat(64)
    };

    const prepared = await executeControlAction(
      session,
      { kind: "prepare_handoff", handoffKind: "task" },
      options
    );
    if (prepared.operation !== "prepare_handoff" || prepared.output !== "completed") return;
    const confirmed = await executeControlAction(
      session,
      { kind: "confirm_handoff", handoffId: prepared.result.detail!.handoffId },
      options
    );
    expect(confirmed).toMatchObject({ operation: "confirm_handoff", output: "completed" });

    const send = await executeControlAction(
      session,
      { kind: "send", packetType: "task" },
      {
        ...options,
        childInputAvailable: true
      }
    );
    expect(send).toMatchObject({
      operation: "send",
      output: "completed",
      result: {
        status: "failed",
        reason: "handoff_dispatch_conflict"
      }
    });
    if (send.operation === "send" && send.output === "completed") {
      expect(send.result).not.toHaveProperty("delivery");
    }
  });

  it("rejects repair handoff preparation when repair control is terminal", async () => {
    const { root, runRoot, session } = await fixture();
    const terminalSession = {
      ...session,
      repairControlLoopId: "repair_loop_handoff_terminal",
      repairControlActiveRoundNumber: 1,
      currentRepairRoundId: "repair_round_handoff_terminal",
      repairControlStateKind: "stopped" as const,
      repairControlStopReason: "blocked" as const,
      repairControlRestorationStatus: "restored" as const
    };

    const result = await executeControlAction(
      terminalSession,
      { kind: "prepare_handoff", handoffKind: "repair" },
      { workspaceRoot: root, runRoot, taskManifestHash: "c".repeat(64) }
    );

    expect(result).toMatchObject({ operation: "prepare_handoff", output: "completed" });
    if (result.operation !== "prepare_handoff" || result.output !== "completed") return;
    expect(result.result).toMatchObject({
      status: "blocked",
      reason: "repair_control_terminal",
      mutationPerformed: false
    });
  });
});
