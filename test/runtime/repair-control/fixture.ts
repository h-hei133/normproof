import { mkdtemp, readFile, writeFile } from "node:fs/promises";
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
  reconcileRepairResult,
  storeRepairResult
} from "../../../src/runtime/agent-reconciliation/index.js";
import { AGENT_PROTOCOL_VERSION } from "../../../src/contracts/v2/agent-protocol/index.js";
import {
  commitRepairControlTransition,
  initializeRepairControlLoop
} from "../../../src/runtime/repair-control/store.js";
import {
  createRepairControlTransitionRecord,
  type RepairControlCommittedHead,
  type RepairControlTransitionRecord
} from "../../../src/runtime/repair-control/records.js";
import {
  deriveTrustedGateDecision,
  hasSubstantiveGateProgress
} from "../../../src/runtime/repair-control/identity.js";
import {
  transitionRepairControl
} from "../../../src/runtime/repair-control/transition.js";
import {
  type RepairControlCounters,
  type RepairControlEvent
} from "../../../src/runtime/repair-control/model.js";
import {
  EMPTY_REPAIR_CONTROL_COUNTERS,
  type RepairControlState
} from "../../../src/runtime/repair-control/model.js";
import {
  createRepairControlCommittedHead,
  createRepairControlLoopDefinition,
  type RepairControlRoundRecord
} from "../../../src/runtime/repair-control/records.js";
import {
  deriveRoundStorageId
} from "../../../src/runtime/repair-control/identity.js";
import {
  type RepairControlPolicy
} from "../../../src/runtime/repair-control/policy.js";
import { createStoredCheckpoint } from "../../../src/runtime/checkpoint/checkpoint-store.js";
import { loadStoredVerificationResults, runAndStoreVerification } from "../../../src/runtime/verification/verification-store.js";

const execFileAsync = promisify(execFile);
const MANIFEST_HASH = "a".repeat(64);

export async function createRepairControlFixture(
  runId: string,
  taskManifestHash = MANIFEST_HASH
) {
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
    taskManifestHash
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
      taskManifestHash,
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

export async function createEquivalentGateDecision(input: {
  workspace: string;
  runRoot: string;
  runId: string;
  gateId: string;
}) {
  const checkpoint = await createStoredCheckpoint({
    runId: input.runId,
    workspaceRoot: input.workspace,
    runRoot: input.runRoot,
    taskManifestHash: MANIFEST_HASH
  });
  if (checkpoint.status !== "ok") throw new Error("equivalent checkpoint fixture failed");
  for (const [index, commandId] of ["check_a", "check_b"].entries()) {
    const verification = await runAndStoreVerification({
      runId: input.runId,
      workspaceRoot: input.workspace,
      runRoot: input.runRoot,
      checkpointId: checkpoint.record.checkpointId,
      commandId,
      recordId: `verification_equivalent_${index}`,
      createdAt: `2026-07-12T00:03:0${index}.000Z`,
      taskManifestHash: MANIFEST_HASH,
      allowlist: { commands: [{ commandId, argv: ["node", "-e", "process.exit(1)"] }] },
      runner: async () => ({
        exitCode: 1,
        stdout: Buffer.alloc(0),
        stderr: Buffer.alloc(0),
        durationMs: 1
      })
    });
    if (verification.status !== "ok") throw new Error("equivalent verification fixture failed");
  }
  const gate = await buildAndStoreGateResult({
    runId: input.runId,
    checkpointId: checkpoint.record.checkpointId,
    requiredEvidenceIds: ["check_a", "check_b"],
    runRoot: input.runRoot,
    workspaceRoot: input.workspace,
    gateId: input.gateId,
    createdAt: "2026-07-12T00:04:00.000Z"
  });
  if (gate.status !== "ok") throw new Error("equivalent Gate fixture failed");
  const decision = await deriveTrustedGateDecision({
    runRoot: input.runRoot,
    runId: input.runId,
    gateId: input.gateId
  });
  if (decision.status !== "ok") throw new Error("equivalent Gate decision fixture failed");
  return decision.decision;
}

export async function createBoundRepairControlFixture(
  runId: string,
  taskManifestHash = MANIFEST_HASH
) {
  const fixture = await createRepairControlFixture(runId, taskManifestHash);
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
    repairPacketId: repair.packet.repairPacketId
  });
  return { ...fixture, repair: repair.packet, delivery: delivery.attempt, result: result.record, repairRoundId };
}

export async function createReconciledRepairControlFixture(runId: string) {
  const fixture = await createBoundRepairControlFixture(runId);
  const reconciliation = await reconcileRepairResult({
    runRoot: fixture.runRoot,
    workspaceRoot: fixture.workspace,
    runId,
    resultRecordId: fixture.result.meta.resultRecordId,
    taskManifestHash: MANIFEST_HASH,
    allowlist: {
      commands: ["check_a", "check_b"].map((commandId) => ({
        commandId,
        argv: ["node", "-e", "process.exit(1)"]
      }))
    },
    requiredEvidenceIds: ["check_a", "check_b"]
  });
  if (reconciliation.status !== "ok" || reconciliation.record.resultingGateId === null) {
    throw new Error("reconciliation fixture failed");
  }
  const resultingDecision = await deriveTrustedGateDecision({
    runRoot: fixture.runRoot,
    runId,
    gateId: reconciliation.record.resultingGateId
  });
  if (resultingDecision.status !== "ok") throw new Error("resulting Gate fixture failed");
  return {
    ...fixture,
    reconciliation: reconciliation.record,
    reconciliationPath: reconciliation.path,
    resultingDecision: resultingDecision.decision
  };
}

export async function createInitializedRepairControlLoop(
  runId: string,
  policy: RepairControlPolicy
) {
  const fixture = await createRepairControlFixture(runId);
  const initialized = await initializeRepairControlLoop({
    runRoot: fixture.runRoot,
    runId,
    initialGateId: fixture.decision.gateId,
    policy,
    createdAt: "2026-07-12T04:00:00.000Z"
  });
  if (initialized.status !== "ok") throw new Error(initialized.message);
  const { definition, round, head } = initialized.record;
  const initialState: RepairControlState = {
    kind: "initialized",
    loopId: definition.loopId,
    roundStorageId: round.roundStorageId,
    roundNumber: 1,
    gateId: fixture.decision.gateId,
    gateDecisionId: fixture.decision.decisionId
  };
  return { ...fixture, definition, round, initialState, head };
}

export async function createActiveSecondRoundRepairControlLoop(
  runId: string,
  policyInput: RepairControlPolicy | ((firstVerificationDurationMs: number) => RepairControlPolicy)
) {
  const fixture = await createReconciledRepairControlFixture(runId);
  const verification = await loadStoredVerificationResults(fixture.runRoot, runId, { pointerValidation: "metadata" });
  if (verification.status !== "ok") throw new Error(verification.message);
  const verificationDurationDeltaMs = fixture.reconciliation.verificationRecordIds.reduce(
    (total, recordId) => total + (verification.records.find((entry) => entry.meta.recordId === recordId)?.packet.durationMs ?? 0),
    0
  );
  const policy = typeof policyInput === "function"
    ? policyInput(verificationDurationDeltaMs)
    : policyInput;
  const initialized = await initializeRepairControlLoop({
    runRoot: fixture.runRoot,
    runId,
    initialGateId: fixture.decision.gateId,
    policy,
    createdAt: "2026-07-12T04:00:00.000Z"
  });
  if (initialized.status !== "ok") throw new Error(initialized.message);
  let state: RepairControlState = {
    kind: "initialized",
    loopId: initialized.record.definition.loopId,
    roundStorageId: initialized.record.round.roundStorageId,
    roundNumber: 1,
    gateId: fixture.decision.gateId,
    gateDecisionId: fixture.decision.decisionId
  };
  let counters: RepairControlCounters = { ...EMPTY_REPAIR_CONTROL_COUNTERS };
  let sequence = 0;
  const transitions: RepairControlTransitionRecord[] = [];
  const expectedHeadHashes: string[] = [];
  const events: RepairControlEvent[] = [
    { type: "loop_started", gateId: fixture.decision.gateId, gateDecisionId: fixture.decision.decisionId },
    ...(policy.approvalBoundary === "before_repair" ? [{ type: "approval_granted" as const }] : []),
    { type: "repair_prepared", repairPacketId: fixture.repair.repairPacketId },
    ...(policy.approvalBoundary === "before_delivery" ? [{ type: "approval_granted" as const }] : []),
    { type: "delivery_settled", deliveryId: fixture.delivery.deliveryId, repairPacketId: fixture.repair.repairPacketId, outcome: "succeeded" },
    { type: "repair_result_accepted", repairResultRecordId: fixture.result.meta.resultRecordId },
    {
      type: "reconciliation_settled",
      reconciliationId: fixture.reconciliation.reconciliationId,
      workflowOutcome: "needs_repair",
      gateId: fixture.resultingDecision.gateId,
      gateDecisionId: fixture.resultingDecision.decisionId,
      gateEquivalenceFingerprint: fixture.resultingDecision.equivalenceFingerprint,
      substantiveProgressFingerprint: fixture.resultingDecision.substantiveProgressFingerprint,
      substantiveProgress: hasSubstantiveGateProgress(fixture.decision.semanticSnapshot, fixture.resultingDecision.semanticSnapshot),
      verificationDurationDeltaMs
    }
  ];
  for (const event of events) {
    const result = transitionRepairControl({ state, event, policy, counters });
    if (result.status !== "ok") throw new Error(result.message);
    sequence += 1;
    const record = createRepairControlTransitionRecord({
      loopId: state.loopId, runId, sequence, previousState: state, event,
      nextState: result.state, actionIntents: result.actionIntents, outcomes: result.outcomes,
      counters: result.counters, stopReason: result.terminalReason,
      createdAt: `2026-07-12T04:00:0${sequence}.000Z`
    });
    const head = JSON.parse(await readFile(`${fixture.runRoot}/repair-control/${state.loopId}/head.json`, "utf8")) as RepairControlCommittedHead;
    expectedHeadHashes.push(head.headHash);
    const stored = await commitRepairControlTransition({ runRoot: fixture.runRoot, record, expectedHeadHash: head.headHash });
    if (stored.status !== "ok") throw new Error(stored.message);
    transitions.push(record);
    state = result.state;
    counters = result.counters;
  }
  if (state.kind !== "needs_repair" || state.roundNumber !== 2) throw new Error("second repair round was not entered");
  return { ...fixture, initialized: initialized.record, state, counters, sequence, policy, transitions, expectedHeadHashes };
}
