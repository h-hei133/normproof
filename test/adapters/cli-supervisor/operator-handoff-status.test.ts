import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import { hashTaskPacket, initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import { handleControlCommand } from "../../../src/adapters/cli-supervisor/command-handler.js";
import {
  confirmHandoff,
  deriveConfirmationId,
  prepareHandoff
} from "../../../src/runtime/operator-handoff/index.js";
import { inspectHandoffStatus } from "../../../src/adapters/cli-supervisor/operator-handoff/status.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

function manifest(): TaskManifest {
  return {
    version: "0.5",
    taskId: "run_handoff_status",
    mode: "software-dev",
    goal: "Inspect handoff status.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: true, commands: [] },
    constraints: { allowedPaths: [], forbiddenPaths: [] }
  };
}

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "normproof-handoff-status-"));
  roots.push(root);
  const runRoot = join(root, ".normproof", "runs", "run_handoff_status");
  await mkdir(runRoot, { recursive: true });
  const stored = await initializeStoredTaskRecord({
    runRoot,
    manifest: manifest(),
    manifestHash: "d".repeat(64),
    createdAt: "2026-08-03T08:00:00.000Z"
  });
  expect(stored.status).toBe("ok");
  if (stored.status !== "ok") throw new Error("task fixture failed");
  const session = createSession({
    sessionId: "session_handoff_status",
    runId: "run_handoff_status",
    agentCommand: ["agent"],
    workspaceRoot: root,
    runRoot
  });
  return { runRoot, session, packetHash: hashTaskPacket(stored.packet) };
}

describe("operator handoff status projection", () => {
  it("renders bounded task and repair handoff status from the Supervisor status command", async () => {
    const session = createSession({ agentCommand: ["agent"] });

    const result = await handleControlCommand(session, {
      operation: "status",
      output: "completed"
    });

    expect(result.messages[0]).toContain("operatorHandoffTaskState=none");
    expect(result.messages[0]).toContain("operatorHandoffRepairState=none");
    expect(result.messages[0]).toContain("operatorHandoffProofEvidence=false");
    expect(result.messages[0]).toContain("operatorHandoffProofTruth=false");
  });

  it("projects none, prepared, and confirmed task states without mutation", async () => {
    const { runRoot, session, packetHash } = await fixture();
    const input = {
      runRoot,
      session,
      taskManifestHash: "d".repeat(64)
    };

    const empty = await inspectHandoffStatus(input);
    expect(empty.task.state).toBe("none");

    const prepared = await prepareHandoff({
      runRoot,
      runId: session.runId,
      sessionId: session.sessionId,
      handoffKind: "task",
      manifestHash: "d".repeat(64),
      packetId: session.runId,
      packetHash,
      packetPath: "task/task-packet.json",
      hostIdentity: "host-test",
      userIdentity: "user-test",
      createdAt: "2026-08-03T08:01:00.000Z"
    });
    expect(prepared.status).toBe("ok");
    if (prepared.status !== "ok") return;
    const afterPrepare = await inspectHandoffStatus(input);
    expect(afterPrepare.task).toMatchObject({ state: "prepared", handoffId: prepared.record.handoffId });
    const beforeFiles = afterPrepare;

    await confirmHandoff({
      runRoot,
      handoffId: prepared.record.handoffId,
      sessionId: session.sessionId,
      hostIdentity: "host-test",
      userIdentity: "user-test",
      expectedRunId: session.runId,
      expectedManifestHash: "d".repeat(64)
    });
    const afterConfirm = await inspectHandoffStatus(input);
    expect(afterConfirm.task).toMatchObject({ state: "confirmed", handoffId: prepared.record.handoffId });
    expect(afterConfirm.proofEvidence).toBe(false);
    expect(afterConfirm.proofTruth).toBe(false);
    expect(beforeFiles.task.handoffId).toBe(prepared.record.handoffId);
  });

  it("fails closed when a confirmation no longer repeats the preparation binding", async () => {
    const { runRoot, session, packetHash } = await fixture();
    const input = {
      runRoot,
      session,
      taskManifestHash: "d".repeat(64)
    };
    const prepared = await prepareHandoff({
      runRoot,
      runId: session.runId,
      sessionId: session.sessionId,
      handoffKind: "task",
      manifestHash: "d".repeat(64),
      normContextIdentity: null,
      packetId: session.runId,
      packetHash,
      packetPath: "task/task-packet.json",
      hostIdentity: "host-test",
      userIdentity: "user-test",
      createdAt: "2026-08-03T08:01:00.000Z"
    });
    expect(prepared.status).toBe("ok");
    if (prepared.status !== "ok") return;
    const confirmed = await confirmHandoff({
      runRoot,
      handoffId: prepared.record.handoffId,
      sessionId: session.sessionId,
      hostIdentity: "host-test",
      userIdentity: "user-test",
      expectedRunId: session.runId,
      expectedManifestHash: "d".repeat(64),
      confirmedAt: "2026-08-03T08:02:00.000Z"
    });
    expect(confirmed.status).toBe("ok");
    if (confirmed.status !== "ok") return;

    const confirmationPath = join(
      runRoot,
      "operator-handoff",
      "confirmations",
      `${prepared.record.handoffId}.json`
    );
    const tampered = JSON.parse(await readFile(confirmationPath, "utf8")) as Record<string, unknown>;
    tampered.packetPath = "task/other-packet.json";
    tampered.confirmationId = deriveConfirmationId(tampered as never);
    await writeFile(confirmationPath, `${JSON.stringify(tampered)}\n`, "utf8");

    const projected = await inspectHandoffStatus(input);

    expect(projected.task.state).toBe("invalid");
    expect(projected.task.reason).toBe("handoff_record_invalid");
    expect(projected.proofEvidence).toBe(false);
    expect(projected.proofTruth).toBe(false);
  });
});
