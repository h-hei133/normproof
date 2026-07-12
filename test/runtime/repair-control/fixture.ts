import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { buildAndStoreGateResult } from "../../../src/runtime/agent-gate/gate-store.js";
import {
  beginDeliveryAttempt,
  buildRepairProjection,
  completeDeliveryAttempt
} from "../../../src/runtime/agent-delivery/index.js";
import { buildAndStoreRepairFromLatestGate } from "../../../src/runtime/agent-repair/repair-store.js";
import {
  deriveRepairRoundId,
  storeRepairResult
} from "../../../src/runtime/agent-reconciliation/index.js";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import { deriveTrustedGateDecision } from "../../../src/runtime/repair-control/index.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";

const execFileAsync = promisify(execFile);
const MANIFEST_HASH = "a".repeat(64);

export async function createRepairControlFixture(runId: string) {
  const workspace = await mkdtemp(join(tmpdir(), "np-repair-control-"));
  await execFileAsync("git", ["init"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.email", "test@example.com"], { cwd: workspace });
  await execFileAsync("git", ["config", "user.name", "Test"], { cwd: workspace });
  await writeFile(join(workspace, "a.ts"), "export {}\n");
  await execFileAsync("git", ["add", "a.ts"], { cwd: workspace });
  await execFileAsync("git", ["commit", "-m", "init"], { cwd: workspace });
  const runRoot = join(workspace, ".normproof", "runs", runId);
  const checkpoint = await createStoredCheckpoint({
    runId,
    workspaceRoot: workspace,
    runRoot,
    taskManifestHash: MANIFEST_HASH
  });
  if (checkpoint.status !== "ok") throw new Error("checkpoint fixture failed");
  const commands = ["check_a", "check_b"];
  for (const [index, commandId] of commands.entries()) {
    const verification = await runAndStoreVerification({
      runId,
      workspaceRoot: workspace,
      runRoot,
      checkpointId: checkpoint.record.checkpointId,
      commandId,
      recordId: `verification_${commandId}`,
      createdAt: `2026-07-12T00:00:0${index}.000Z`,
      taskManifestHash: MANIFEST_HASH,
      allowlist: {
        commands: [{ commandId, argv: ["node", "-e", "process.exit(1)"] }]
      },
      runner: async () => ({
        exitCode: 1,
        stdout: Buffer.alloc(0),
        stderr: Buffer.alloc(0),
        durationMs: 1
      })
    });
    if (verification.status !== "ok") throw new Error("verification fixture failed");
  }
  const gate = await buildAndStoreGateResult({
    runId,
    checkpointId: checkpoint.record.checkpointId,
    requiredEvidenceIds: commands,
    runRoot,
    workspaceRoot: workspace,
    gateId: `gate_${runId}`,
    createdAt: "2026-07-12T00:01:00.000Z"
  });
  if (gate.status !== "ok") throw new Error("Gate fixture failed");
  const decision = await deriveTrustedGateDecision({
    runRoot,
    runId,
    gateId: gate.built.packet.checkpointId === checkpoint.record.checkpointId
      ? `gate_${runId}`
      : "gate_invalid"
  });
  if (decision.status !== "ok") throw new Error("Gate decision fixture failed");
  return { workspace, runRoot, runId, checkpoint, gate, decision: decision.decision };
}

export async function createBoundRepairControlFixture(runId: string) {
  const fixture = await createRepairControlFixture(runId);
  const repair = await buildAndStoreRepairFromLatestGate({
    runId,
    runRoot: fixture.runRoot,
    workspaceRoot: fixture.workspace
  });
  if (repair.status !== "ok") throw new Error("repair fixture failed");
  const projection = buildRepairProjection(repair.packet);
  if (projection.status !== "ok") throw new Error("repair projection fixture failed");
  const delivery = await beginDeliveryAttempt({
    runRoot: fixture.runRoot,
    runId,
    sessionId: `session_${runId}`,
    childProcessId: process.pid,
    packetType: "repair",
    packetId: projection.packetId,
    packetHash: projection.packetHash,
    projectionHash: projection.projectionHash,
    projectionByteSize: projection.projectionByteSize,
    deliveryId: `delivery_${runId}`,
    attemptedAt: "2026-07-12T00:02:00.000Z"
  });
  if (delivery.status !== "ok") throw new Error("delivery fixture failed");
  const settled = await completeDeliveryAttempt({
    runRoot: fixture.runRoot,
    attempt: delivery.attempt,
    status: "sent",
    completedAt: "2026-07-12T00:02:01.000Z"
  });
  if (settled.status !== "ok") throw new Error("delivery settlement fixture failed");
  const result = await storeRepairResult({
    runRoot: fixture.runRoot,
    runId,
    sessionId: `session_${runId}`,
    deliveryId: delivery.attempt.deliveryId,
    result: {
      type: "normproof.repair_result",
      version: AGENT_PROTOCOL_VERSION,
      runId,
      repairPacketId: repair.packet.repairPacketId,
      checkpointId: repair.packet.targetCheckpointId,
      status: "applied",
      completedInstructionKinds: [repair.packet.instructions[0]!.kind]
    },
    sourceFileHash: "f".repeat(64),
    receivedAt: "2026-07-12T00:02:02.000Z"
  });
  if (result.status !== "ok") throw new Error("repair result fixture failed");
  const repairRoundId = deriveRepairRoundId({
    runId,
    sourceGateId: fixture.decision.gateId,
    repairPacketId: repair.packet.repairPacketId,
    sourceDeliveryId: delivery.attempt.deliveryId
  });
  return { ...fixture, repair: repair.packet, delivery: delivery.attempt, result: result.record, repairRoundId };
}
