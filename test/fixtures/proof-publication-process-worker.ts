import { createInterface } from "node:readline";
import { basename } from "node:path";
import { createSession } from "../../src/adapters/cli-supervisor/session.js";
import {
  executeSupervisorRecoverPublication,
  refreshPublicationProjection,
  type SupervisorPublicationCommandResult
} from "../../src/adapters/cli-supervisor/proof-publication/execution.js";
import { resolvePublicationAuthority } from "../../src/adapters/cli-supervisor/proof-publication/authority.js";
import { resolvePublicationOperatorGuidance } from "../../src/adapters/cli-supervisor/proof-publication/operator-guidance.js";
import { capturePublicationInputs } from "../../src/adapters/cli-supervisor/proof-publication/sealed-inputs.js";
import {
  initializeInternalTaskInput,
  preflightInternalTaskInput
} from "../../src/adapters/cli-supervisor/internal-attach/task-input.js";
import { restoreSessionProjection } from "../../src/adapters/cli-supervisor/session-lifecycle/restore.js";
import {
  acquireSessionLease,
  releaseSessionLease,
  type SessionLeaseHandle
} from "../../src/adapters/cli-supervisor/session-lifecycle/lease.js";
import {
  decorateProofPublicationOperations,
  bindInternalSealedPublicationOperations,
  inspectPublicationLifecycleState,
  proofPublicationOperations,
  proofPublicationPaths,
  publishSealedProofPublication,
  reconstructSealedPublicationExpectation,
  sealCapturedPublicationInputs,
  type ProofPublicationOperations,
  type ProofPublicationRootOperations
} from "../../src/runtime/proof-publication-store/internal.js";

type WorkerMode = "publish" | "recover" | "inspect";
type PublicationBoundary =
  | "pending_ready"
  | "mutation_acquired"
  | "committed_ready"
  | "current_created"
  | "uncertainty_durable"
  | "current_durable"
  | "settlement_durable";

type WorkerInput = Readonly<{
  mode: WorkerMode;
  manifestPath: string;
  profileResourceRoot: string;
  boundaries?: readonly PublicationBoundary[];
}>;

type ParentMessage = Readonly<{
  type: "start" | "release";
  boundary?: PublicationBoundary | "recovery_ready";
}>;

const input = JSON.parse(Buffer.from(process.argv[2] ?? "", "base64url").toString("utf8")) as WorkerInput;
const lineReader = createInterface({ input: process.stdin, terminal: false });
const messages: ParentMessage[] = [];
const messageWaiters: Array<(message: ParentMessage) => void> = [];
lineReader.on("line", (line) => {
  let message: ParentMessage;
  try {
    message = JSON.parse(line) as ParentMessage;
  } catch {
    return;
  }
  const waiter = messageWaiters.shift();
  if (waiter === undefined) messages.push(message);
  else waiter(message);
});

function emit(event: object): void {
  process.stdout.write(`${JSON.stringify({ processId: process.pid, ...event })}\n`);
}

async function nextMessage(): Promise<ParentMessage> {
  const queued = messages.shift();
  if (queued !== undefined) return queued;
  return new Promise<ParentMessage>((resolve, reject) => {
    const timer = setTimeout(() => {
      const index = messageWaiters.indexOf(onMessage);
      if (index >= 0) messageWaiters.splice(index, 1);
      reject(new Error("parent protocol deadline exceeded"));
    }, 15_000);
    const onMessage = (message: ParentMessage) => {
      clearTimeout(timer);
      resolve(message);
    };
    messageWaiters.push(onMessage);
  });
}

async function waitForMessage(
  type: ParentMessage["type"],
  boundary?: ParentMessage["boundary"]
): Promise<void> {
  for (;;) {
    const message = await nextMessage();
    if (message.type === type && (boundary === undefined || message.boundary === boundary)) return;
  }
}

async function pauseAt(boundary: PublicationBoundary): Promise<void> {
  if (!input.boundaries?.includes(boundary)) return;
  emit({ type: "boundary", boundary });
  await waitForMessage("release", boundary);
}

function boundaryOperations(runRoot: string): {
  operations: ProofPublicationOperations;
  durableMutationPerformed: () => boolean;
} {
  const paths = proofPublicationPaths(runRoot);
  let mutated = false;
  const operations = decorateProofPublicationOperations(
    proofPublicationOperations,
    (operations): ProofPublicationRootOperations => {
      let uncertaintySynced = false;
      let currentSynced = false;
      let settlementSynced = false;
      const committedArtifacts = new Set<string>();
      return Object.freeze({
        ...operations,
        makeDirectory: async (path, recursive) => {
          await operations.makeDirectory(path, recursive);
          mutated = true;
        },
        writeExclusive: async (directory, leafName, bytes) => {
          await operations.writeExclusive(directory, leafName, bytes);
          mutated = true;
        },
        writeExclusiveSynced: async (directory, leafName, bytes) => {
          await operations.writeExclusiveSynced(directory, leafName, bytes);
          mutated = true;
          if (leafName === ".commit-durability-uncertainty.json") uncertaintySynced = true;
          if (leafName === ".commit-durability-settlement.json") settlementSynced = true;
        },
        syncFile: async (path) => {
          await operations.syncFile(path);
          mutated = true;
          const leaf = basename(path);
          if (leaf === ".commit-durability-uncertainty.json") uncertaintySynced = true;
          if (leaf === ".commit-durability-settlement.json") settlementSynced = true;
          if (["verdict.json", "ledger.json", "final-proof-summary.json"].includes(leaf)
              && path.startsWith(`${paths.committedRoot}/`)) {
            committedArtifacts.add(leaf);
          }
        },
        createExclusiveFile: async (directory, leafName) => {
          const file = await operations.createExclusiveFile(directory, leafName);
          mutated = true;
          if (leafName !== "current-proof-publication.json") return file;
          await pauseAt("current_created");
          return Object.freeze({
            ...file,
            sync: async () => {
              await file.sync();
              currentSynced = true;
            }
          });
        },
        syncDirectory: async (path) => {
          await operations.syncDirectory(path);
          mutated = true;
          if (committedArtifacts.size === 3 && path === paths.committedRoot) {
            committedArtifacts.clear();
            await pauseAt("committed_ready");
          }
          if (uncertaintySynced && path === paths.root) {
            uncertaintySynced = false;
            await pauseAt("uncertainty_durable");
          }
          if (currentSynced && path === runRoot) {
            currentSynced = false;
            await pauseAt("current_durable");
          }
          if (settlementSynced && path === paths.root) {
            settlementSynced = false;
            await pauseAt("settlement_durable");
          }
        },
        promoteDirectoryNoReplace: async (source, destination) => {
          if (destination === paths.mutation) await pauseAt("pending_ready");
          await operations.promoteDirectoryNoReplace(source, destination);
          mutated = true;
          if (destination === paths.mutation) await pauseAt("mutation_acquired");
        },
        removeLeaf: async (directory, leafName) => {
          await operations.removeLeaf(directory, leafName);
          mutated = true;
        }
      });
    }
  );
  return { operations, durableMutationPerformed: () => mutated };
}

type InternalTaskPreflightValue = Extract<
  Awaited<ReturnType<typeof preflightInternalTaskInput>>,
  { status: "ok" }
>["value"];

async function preflightTask(): Promise<InternalTaskPreflightValue> {
  const preflight = await preflightInternalTaskInput(input.manifestPath, {
    profileResourceRoot: input.profileResourceRoot
  });
  if (preflight.status !== "ok") throw new Error(`preflight failed: ${JSON.stringify(preflight)}`);
  return preflight.value;
}

async function loadTaskFromPreflight(preflight: InternalTaskPreflightValue) {
  const initialized = await initializeInternalTaskInput(preflight);
  if (initialized.status !== "ok") throw new Error(`task initialization failed: ${JSON.stringify(initialized)}`);
  const restored = await restoreSessionProjection({
    runRoot: initialized.value.runRoot,
    workspaceRoot: initialized.value.workspaceRoot,
    runId: initialized.value.runId,
    taskManifestHash: initialized.value.manifestHash,
    allowedCommandIds: initialized.value.allowlist.commands.map(({ commandId }) => commandId),
    expectedNormContext: initialized.value.normContext,
    activeRunBinding: initialized.value.activeRunBinding,
    profileResourceRoot: initialized.value.profileResourceRoot
  });
  if (restored.status !== "ok") throw new Error(`session restoration failed: ${JSON.stringify(restored)}`);
  return { initialized: initialized.value, projection: restored.projection };
}

async function loadTask() {
  return loadTaskFromPreflight(await preflightTask());
}

async function loadInspectionTask() {
  const value = await preflightTask();
  const restored = await restoreSessionProjection({
    runRoot: value.runRoot,
    workspaceRoot: value.workspaceRoot,
    runId: value.runId,
    taskManifestHash: value.manifestHash,
    allowedCommandIds: value.normContext.verificationPlan.commandMappings.map(({ commandId }) => commandId),
    expectedNormContext: value.normContext,
    activeRunBinding: value.activeRunBinding,
    profileResourceRoot: value.profileResourceRoot
  });
  if (restored.status !== "ok") throw new Error(`session restoration failed: ${JSON.stringify(restored)}`);
  return {
    initialized: {
      manifestPath: value.manifestPath,
      manifestHash: value.manifestHash,
      taskManifest: value.manifest,
      workspaceRoot: value.workspaceRoot,
      runRoot: value.runRoot,
      runId: value.runId,
      normContext: value.normContext,
      activeRunBinding: value.activeRunBinding,
      profileResourceRoot: value.profileResourceRoot
    },
    projection: restored.projection
  };
}

function sessionFor(
  task: Awaited<ReturnType<typeof loadTask>> | Awaited<ReturnType<typeof loadInspectionTask>>,
  sessionId: string
) {
  return createSession({
    sessionId,
    runId: task.initialized.runId,
    agentCommand: ["publication-process-worker"],
    workspaceRoot: task.initialized.workspaceRoot,
    runRoot: task.initialized.runRoot,
    activeRunBinding: task.initialized.activeRunBinding,
    profileResourceRoot: task.initialized.profileResourceRoot,
    processProjection: task.projection
  });
}

async function releaseLease(lease: SessionLeaseHandle): Promise<void> {
  const released = await releaseSessionLease(lease);
  if (released.status !== "released" && released.status !== "missing") {
    throw new Error(`lease release failed: ${JSON.stringify(released)}`);
  }
}

async function runPublisher(): Promise<void> {
  const task = await loadTask();
  const retainsCrashOwnership = input.boundaries?.some((boundary) =>
    boundary === "uncertainty_durable"
    || boundary === "current_durable"
    || boundary === "settlement_durable") === true;
  let retainedPublicationLease: SessionLeaseHandle | undefined;
  const acquired = await acquireSessionLease({
    runRoot: task.initialized.runRoot,
    runId: task.initialized.runId
  });
  if (acquired.status !== "ok") throw new Error(`lease acquire failed: ${JSON.stringify(acquired)}`);
  let sealed;
  let expected;
  try {
    const ownership = {
      runId: task.initialized.runId,
      sessionId: acquired.lease.record.sessionId,
      leaseToken: acquired.lease.record.leaseToken
    };
    const captured = await capturePublicationInputs({
      session: sessionFor(task, ownership.sessionId),
      ownership,
      manifestPath: task.initialized.manifestPath,
      taskManifest: task.initialized.taskManifest,
      taskManifestHash: task.initialized.manifestHash,
      runNormContext: task.initialized.normContext
    });
    if (captured.status !== "ok") throw new Error(`capture failed: ${JSON.stringify(captured)}`);
    const reconstructed = await reconstructSealedPublicationExpectation(captured.inputs);
    if (reconstructed.status !== "ready") {
      throw new Error(`identity reconstruction failed: ${JSON.stringify(reconstructed)}`);
    }
    expected = reconstructed.expected;
    sealed = sealCapturedPublicationInputs({
      ...captured.inputs,
      confirmBeforeCommit: async (authorization) => {
        if (authorization.publicationInputIdentity
              !== reconstructed.expected.publicationInputIdentity
            || authorization.publicationCandidateIdentity
              !== reconstructed.expected.publicationCandidateIdentity) {
          return "stale";
        }
        const finalLease = await acquireSessionLease({
          runRoot: task.initialized.runRoot,
          runId: task.initialized.runId
        });
        if (finalLease.status !== "ok") return "blocked";
        let retainFinalLease = false;
        try {
          const finalOwnership = {
            runId: task.initialized.runId,
            sessionId: finalLease.lease.record.sessionId,
            leaseToken: finalLease.lease.record.leaseToken
          };
          const finalCapture = await capturePublicationInputs({
            session: sessionFor(task, finalOwnership.sessionId),
            ownership: finalOwnership,
            manifestPath: task.initialized.manifestPath,
            taskManifest: task.initialized.taskManifest,
            taskManifestHash: task.initialized.manifestHash,
            runNormContext: task.initialized.normContext
          });
          if (finalCapture.status !== "ok") return "stale";
          const finalExpectation = await reconstructSealedPublicationExpectation(finalCapture.inputs);
          const authorizationResult = finalExpectation.status === "ready"
              && JSON.stringify(finalExpectation.expected)
                === JSON.stringify(reconstructed.expected)
            ? "authorized"
            : "stale";
          if (authorizationResult === "authorized" && retainsCrashOwnership) {
            retainedPublicationLease = finalLease.lease;
            retainFinalLease = true;
          }
          return authorizationResult;
        } finally {
          if (!retainFinalLease) await releaseLease(finalLease.lease);
        }
      }
    });
  } finally {
    await releaseLease(acquired.lease);
  }

  emit({ type: "ready", mode: "publish" });
  await waitForMessage("start");
  const observed = boundaryOperations(task.initialized.runRoot);
  const restoreOperations = bindInternalSealedPublicationOperations(sealed, observed.operations);
  let store;
  try {
    store = await publishSealedProofPublication({
      runRoot: task.initialized.runRoot,
      captured: sealed
    });
  } finally {
    restoreOperations();
    if (retainedPublicationLease !== undefined) {
      await releaseLease(retainedPublicationLease);
      retainedPublicationLease = undefined;
    }
  }
  const lifecycle = await inspectPublicationLifecycleState({
    runRoot: task.initialized.runRoot,
    runId: task.initialized.runId
  });
  const requested = {
    runId: task.initialized.runId,
    publicationInputIdentity: expected.publicationInputIdentity,
    publicationCandidateIdentity: expected.publicationCandidateIdentity,
    commitRecordIdentity: expected.commitRecordIdentity
  };
  const authority = resolvePublicationAuthority({
    storeOutcome: store,
    lifecycle,
    requested,
    phase: "post_mutation"
  });
  emit({
    type: "result",
    mode: "publish",
    store,
    lifecycle,
    authority,
    expected,
    durableMutationPerformed: observed.durableMutationPerformed()
  });
}

async function runRecovery(): Promise<void> {
  const preflight = await preflightTask();
  const acquired = await acquireSessionLease({
    runRoot: preflight.runRoot,
    runId: preflight.runId
  });
  if (acquired.status !== "ok") throw new Error(`lease acquire failed: ${JSON.stringify(acquired)}`);
  try {
    const task = await loadTaskFromPreflight(preflight);
    const ownership = {
      runId: task.initialized.runId,
      sessionId: acquired.lease.record.sessionId,
      leaseToken: acquired.lease.record.leaseToken
    };
    const session = await refreshPublicationProjection(sessionFor(task, ownership.sessionId));
    const before = await inspectPublicationLifecycleState({
      runRoot: task.initialized.runRoot,
      runId: task.initialized.runId
    });
    emit({ type: "boundary", boundary: "recovery_ready", before, session });
    await waitForMessage("start");
    const result = await executeSupervisorRecoverPublication({
      session,
      ownership,
      manifestPath: task.initialized.manifestPath,
      taskManifest: task.initialized.taskManifest,
      taskManifestHash: task.initialized.manifestHash,
      runNormContext: task.initialized.normContext
    });
    const guidance = resolvePublicationOperatorGuidance(result);
    emit({ type: "result", mode: "recover", result, guidance });
  } finally {
    await releaseLease(acquired.lease);
  }
}

function guidanceProbe(
  session: ReturnType<typeof createSession>,
  lifecycle: Awaited<ReturnType<typeof inspectPublicationLifecycleState>>
) {
  const durability = "durability" in lifecycle ? lifecycle.durability : undefined;
  const lifecycleReason = lifecycle.status === "valid"
    ? durability?.classification ?? "valid_settled_current"
    : lifecycle.status === "clean"
      ? "clean_absence"
      : durability?.classification ?? lifecycle.status;
  const result: SupervisorPublicationCommandResult = {
    operation: "recover_publication",
    operationOutcome: session.publicationState === "valid" ? "succeeded" : "restricted",
    storeStatus: "not_attempted",
    storeReason: lifecycleReason,
    inspectionStatus: lifecycle.status === "valid" ? "valid" : lifecycle.status === "clean" ? "none" : "invalid",
    mutationRestriction: session.publicationState === "valid" ? "published_terminal" : "recovery_required",
    recoveryRequired: session.publicationRecoveryRequired,
    message: lifecycleReason,
    session,
    durableMutationPerformed: false
  };
  return resolvePublicationOperatorGuidance(result);
}

async function runInspection(): Promise<void> {
  const task = await loadInspectionTask();
  const lifecycle = await inspectPublicationLifecycleState({
    runRoot: task.initialized.runRoot,
    runId: task.initialized.runId
  });
  const session = await refreshPublicationProjection(sessionFor(task, "publication_inspection"));
  emit({
    type: "result",
    mode: "inspect",
    lifecycle,
    session,
    guidance: guidanceProbe(session, lifecycle),
    durableMutationPerformed: false
  });
}

async function main(): Promise<void> {
  if (input.mode === "publish") await runPublisher();
  else if (input.mode === "recover") await runRecovery();
  else if (input.mode === "inspect") await runInspection();
  else throw new Error(`unsupported worker mode: ${String(input.mode)}`);
}

const watchdog = setTimeout(() => {
  emit({ type: "error", message: "worker deadline exceeded" });
  process.exit(1);
}, 30_000);

main().catch((error) => {
  emit({ type: "error", message: String(error), stack: error instanceof Error ? error.stack : undefined });
  process.exitCode = 1;
}).finally(() => {
  clearTimeout(watchdog);
  lineReader.close();
});
