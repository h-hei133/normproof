import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { TaskManifest } from "../../../src/manifest/task-manifest.js";
import { validateRepairPacket } from "../../../src/contracts/v2/agent-protocol/index.js";
import { hashRepairPacket } from "../../../src/runtime/agent-repair/repair-packet-builder.js";
import { hashTaskPacket, initializeStoredTaskRecord } from "../../../src/runtime/agent-task/index.js";
import { handleControlCommand } from "../../../src/adapters/cli-supervisor/command-handler.js";
import {
  MAX_HANDOFF_RECORD_BYTE_LIMIT,
  confirmHandoff,
  deriveHandoffRepairBinding,
  deriveConfirmationId,
  prepareHandoff
} from "../../../src/runtime/operator-handoff/index.js";
import { inspectHandoffStatus } from "../../../src/adapters/cli-supervisor/operator-handoff/status.js";
import { renderStatus } from "../../../src/adapters/cli-supervisor/control-output.js";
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

function repairPacket(packetId = "repair_status_packet") {
  return validateRepairPacket({
    type: "normproof.repair_packet",
    version: "2.1",
    runId: "run_handoff_status",
    repairPacketId: packetId,
    targetCheckpointId: "checkpoint_status",
    targetWorkspaceRevision: {
      headSha: "abcdef1",
      dirtyDiffHash: "1234567890abcdef"
    },
    status: "ready",
    instructions: [{ kind: "run_verification_command", target: "typecheck" }],
    requiredEvidenceIds: ["typecheck"],
    constraints: ["explicit_delivery_only"],
    completionRule: "Do not claim completion until proof passes."
  });
}

async function storeRepairPacket(runRoot: string, packetId = "repair_status_packet") {
  const packet = repairPacket(packetId);
  const repairDir = join(runRoot, "repair");
  await mkdir(repairDir, { recursive: true });
  await writeFile(join(repairDir, `${packetId}.json`), `${JSON.stringify(packet)}\n`, "utf8");
  await writeFile(join(repairDir, `${packetId}.meta.json`), `${JSON.stringify({
    repairPacketId: packetId,
    resultPath: `repair/${packetId}.json`,
    runId: packet.runId,
    gateCheckpointId: packet.targetCheckpointId,
    openObligationIds: ["open_status"],
    missingEvidenceIds: ["typecheck"],
    failedEvidenceIds: [],
    createdAt: "2026-08-03T08:01:00.000Z",
    proofEvidence: false,
    proofTruth: false
  })}\n`, "utf8");
  return { packet, packetHash: hashRepairPacket(packet) };
}

function requiredRepairSession(
  session: Awaited<ReturnType<typeof createSession>>,
  packetId: string
) {
  return {
    ...session,
    lastRepairPacketId: packetId,
    repairControlLoopId: "loop_status",
    repairControlActiveRoundNumber: 1,
    currentRepairRoundId: "round_status",
    repairControlStateKind: "delivery_ready" as const,
    repairControlRestorationStatus: "restored" as const
  };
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

  it("projects a missing canonical task record as invalid instead of none", async () => {
    const { runRoot, session } = await fixture();
    await rm(join(runRoot, "task", "task-packet.json"));

    const projected = await inspectHandoffStatus({
      runRoot,
      session,
      taskManifestHash: "d".repeat(64)
    });

    expect(projected.task.state).toBe("invalid");
    expect(projected.task.nextOperatorAction).toContain("inspect");
    expect(projected.task.nextOperatorAction).not.toContain("prepare an explicit operator handoff");
    expect(projected.proofEvidence).toBe(false);
    expect(projected.proofTruth).toBe(false);
  });

  it("projects a malformed canonical task packet as invalid instead of stale history", async () => {
    const { runRoot, session } = await fixture();
    await writeFile(join(runRoot, "task", "task-packet.json"), "{not-json", "utf8");

    const projected = await inspectHandoffStatus({
      runRoot,
      session,
      taskManifestHash: "d".repeat(64)
    });

    expect(projected.task.state).toBe("invalid");
    expect(projected.task.nextOperatorAction).toContain("inspect");
  });

  it("projects invalid task metadata and packet metadata mismatch as invalid", async () => {
    const { runRoot, session } = await fixture();
    const metaPath = join(runRoot, "task", "meta.json");
    const originalMeta = JSON.parse(await readFile(metaPath, "utf8")) as Record<string, unknown>;
    await writeFile(metaPath, "not-json\n", "utf8");
    const invalidMeta = await inspectHandoffStatus({ runRoot, session, taskManifestHash: "d".repeat(64) });
    expect(invalidMeta.task).toMatchObject({ state: "invalid", reason: "task_meta_invalid" });

    await writeFile(metaPath, `${JSON.stringify({ ...originalMeta, taskPacketHash: "d".repeat(64) })}\n`, "utf8");
    const mismatch = await inspectHandoffStatus({ runRoot, session, taskManifestHash: "d".repeat(64) });
    expect(mismatch.task).toMatchObject({ state: "invalid", reason: "task_record_mismatch" });
  });

  it("projects an oversized canonical task packet as invalid before status preparation", async () => {
    const { runRoot, session } = await fixture();
    await writeFile(
      join(runRoot, "task", "task-packet.json"),
      "x".repeat(MAX_HANDOFF_RECORD_BYTE_LIMIT + 1),
      "utf8"
    );

    const projected = await inspectHandoffStatus({
      runRoot,
      session,
      taskManifestHash: "d".repeat(64)
    });

    expect(projected.task.state).toBe("invalid");
    expect(projected.task.nextOperatorAction).toContain("inspect");
  });

  it("keeps legitimate repair absence as none", async () => {
    const { runRoot, session } = await fixture();
    const projected = await inspectHandoffStatus({ runRoot, session, taskManifestHash: "d".repeat(64) });

    expect(projected.repair).toMatchObject({ state: "none", reason: null });
  });

  it("projects prepared and confirmed current repair handoffs", async () => {
    const { runRoot, session } = await fixture();
    const stored = await storeRepairPacket(runRoot);
    const currentSession = requiredRepairSession(session, stored.packet.repairPacketId);
    const repairBinding = deriveHandoffRepairBinding({
      loopId: currentSession.repairControlLoopId!,
      roundNumber: currentSession.repairControlActiveRoundNumber!,
      repairRoundId: currentSession.currentRepairRoundId!
    });
    const prepared = await prepareHandoff({
      runRoot,
      runId: currentSession.runId,
      sessionId: currentSession.sessionId,
      handoffKind: "repair",
      manifestHash: "d".repeat(64),
      packetId: stored.packet.repairPacketId,
      packetHash: stored.packetHash,
      packetPath: `repair/${stored.packet.repairPacketId}.json`,
      repairBinding,
      hostIdentity: "host-test",
      userIdentity: "user-test",
      createdAt: "2026-08-03T08:02:00.000Z"
    });
    expect(prepared.status).toBe("ok");
    if (prepared.status !== "ok") return;

    const before = await inspectHandoffStatus({ runRoot, session: currentSession, taskManifestHash: "d".repeat(64) });
    expect(before.repair).toMatchObject({ state: "prepared", handoffId: prepared.record.handoffId });

    const confirmed = await confirmHandoff({
      runRoot,
      handoffId: prepared.record.handoffId,
      sessionId: currentSession.sessionId,
      hostIdentity: "host-test",
      userIdentity: "user-test",
      expectedRunId: currentSession.runId,
      expectedManifestHash: "d".repeat(64)
    });
    expect(confirmed.status).toBe("ok");
    const after = await inspectHandoffStatus({ runRoot, session: currentSession, taskManifestHash: "d".repeat(64) });
    expect(after.repair).toMatchObject({ state: "confirmed", handoffId: prepared.record.handoffId });
  });

  it("projects invalid current repair storage instead of none", async () => {
    const { runRoot, session } = await fixture();
    await mkdir(join(runRoot, "repair"), { recursive: true });
    await writeFile(join(runRoot, "repair", "unexpected.txt"), "invalid\n", "utf8");

    const projected = await inspectHandoffStatus({ runRoot, session, taskManifestHash: "d".repeat(64) });

    expect(projected.repair.state).toBe("invalid");
    expect(projected.repair.nextOperatorAction).toContain("inspect");
  });

  it("rejects ambiguous current repair packet selection and invalid generation state", async () => {
    const { runRoot, session } = await fixture();
    await storeRepairPacket(runRoot, "repair_status_first");
    await storeRepairPacket(runRoot, "repair_status_second");
    const ambiguousSession = {
      ...requiredRepairSession(session, "repair_status_first"),
      lastRepairPacketId: null
    };
    const ambiguous = await inspectHandoffStatus({ runRoot, session: ambiguousSession, taskManifestHash: "d".repeat(64) });
    expect(ambiguous.repair).toMatchObject({ state: "invalid", reason: "repair_packet_ambiguous" });

    const invalidGeneration = {
      ...requiredRepairSession(session, "repair_status_first"),
      repairControlLoopId: null
    };
    const invalid = await inspectHandoffStatus({ runRoot, session: invalidGeneration, taskManifestHash: "d".repeat(64) });
    expect(invalid.repair).toMatchObject({ state: "invalid", reason: "repair_generation_missing" });
  });

  it("keeps invalid status human and JSON projections bounded and non-proof", async () => {
    const { runRoot, session } = await fixture();
    await rm(join(runRoot, "task", "task-packet.json"));
    const projected = await inspectHandoffStatus({ runRoot, session, taskManifestHash: "d".repeat(64) });
    const human = renderStatus({ ...session, operatorHandoffStatus: projected });
    const json = JSON.stringify(projected);

    expect(human).toContain("operatorHandoffTaskState=invalid");
    expect(human).toContain("operatorHandoffTaskNextOperatorAction=inspect the canonical task state before continuing");
    expect(json).toContain('"state":"invalid"');
    expect(json).toContain('"proofEvidence":false');
    expect(json).toContain('"proofTruth":false');
    expect(json).not.toContain("task-packet");
  });
});
