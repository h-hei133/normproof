import { attachSupervisor, type AttachedSupervisor, type AttachSupervisorOptions } from "../supervisor.js";
import {
  markOwnershipCleanupFailed,
  markOwnershipRetained,
  markTerminationUnconfirmed,
  recordOwnershipCleanup,
  type SupervisorSession
} from "../session.js";
import {
  acquireSessionLease,
  bindSessionLeaseChildProcess,
  confirmSessionLeaseOwnership,
  isProcessDefinitelyAbsent,
  markSessionLeaseChildProcessPossible,
  releaseSessionLease,
  type SessionLeaseHandle
} from "../session-lifecycle/lease.js";
import { restoreSessionProjection } from "../session-lifecycle/restore.js";
import { createSession } from "../session.js";
import { refreshPublicationProjection } from "../proof-publication/execution.js";
import {
  buildVerificationAliases,
  formatVerificationAliases
} from "../verification-control/aliases.js";
import {
  initializeInternalTaskInput,
  preflightInternalTaskInput,
  startupCancellationObserved,
  type InternalAttachStartupControl,
  type InternalTaskInput
} from "./task-input.js";
import { resolveInternalProfileResourceRoot } from "./profile-resource-root.js";
import {
  recordSettlementCleanup,
  type SessionSettlement
} from "../session-lifecycle/agent-session/settlement.js";

export type AttachSupervisorFn = (options: AttachSupervisorOptions) => AttachedSupervisor;

export type InternalAttachFailureOwner = "input_rejection" | "supervisor_failure";

export type StartInternalAttachResult =
  | { status: "ok"; attached: AttachedSupervisor; taskInput: InternalTaskInput }
  | {
      status: "failed";
      owner: InternalAttachFailureOwner;
      ownershipCleanupFailed?: true;
      reason: string;
      message: string;
    };

type FailedInternalAttach = Extract<StartInternalAttachResult, { status: "failed" }>;

function ownedFailure(
  owner: InternalAttachFailureOwner,
  failure: { status: "failed"; reason: string; message: string }
): FailedInternalAttach {
  return { ...failure, owner };
}

function cancelledStart(): FailedInternalAttach {
  return {
    status: "failed",
    owner: "supervisor_failure",
    reason: "startup_cancelled",
    message: "attach startup was cancelled"
  };
}

async function finishFailedStart(
  failure: FailedInternalAttach,
  lease: SessionLeaseHandle
): Promise<FailedInternalAttach> {
  const released = await releaseSessionLease(lease);
  if (released.status === "released" || released.status === "missing") return failure;
  const detail = released.status === "failed" ? released.message : released.status;
  return {
    status: "failed",
    owner: "supervisor_failure",
    ownershipCleanupFailed: true,
    reason: "ownership_cleanup_failed",
    message: `${failure.reason}:${failure.message}; ownership_cleanup_failed:${detail}`
  };
}

async function retainFailedStart(
  failure: FailedInternalAttach,
  lease: SessionLeaseHandle
): Promise<FailedInternalAttach> {
  const ownership = await confirmSessionLeaseOwnership({
    runRoot: lease.runRoot,
    expected: {
      leaseToken: lease.leaseToken,
      runId: lease.record.runId,
      sessionId: lease.record.sessionId
    }
  });
  if (ownership.status === "ok") return failure;
  return {
    status: "failed",
    owner: "supervisor_failure",
    ownershipCleanupFailed: true,
    reason: "ownership_cleanup_failed",
    message: `${failure.reason}:${failure.message}; ownership_cleanup_failed:not_owner:${ownership.reason}`
  };
}

function writeLine(options: AttachSupervisorOptions, line: string): void {
  options.io.output.write(line.endsWith("\n") ? line : `${line}\n`);
}

function withSessionLease(
  attached: AttachedSupervisor,
  lease: SessionLeaseHandle,
  options: AttachSupervisorOptions
): AttachedSupervisor {
  let releasePromise: ReturnType<typeof releaseSessionLease> | null = null;
  let finalSession: SupervisorSession | null = null;
  let finalSettlement: SessionSettlement | null = null;
  const release = (): ReturnType<typeof releaseSessionLease> => {
    releasePromise ??= releaseSessionLease(lease);
    return releasePromise;
  };
  const waitPromise = attached.wait().catch((error) => {
    const message = String(error);
    if (
      attached.childProcessId === undefined ||
      !isProcessDefinitelyAbsent(attached.childProcessId)
    ) {
      return markTerminationUnconfirmed(attached.getSession(), message);
    }
    return { ...attached.getSession(), status: "failed" as const, lastError: message };
  }).then(async (session) => {
    finalSettlement = attached.getSettlement?.() ?? null;
    if (
      finalSettlement?.ownership === "retain" ||
      session.childExitKind === "termination_unconfirmed" ||
      session.childExitKind === "operation_settlement_unconfirmed"
    ) {
      finalSession = markOwnershipRetained(session);
      return finalSession;
    }
    const released = await release();
    if (released.status === "released" || released.status === "missing") {
      if (finalSettlement !== null) {
        finalSettlement = recordSettlementCleanup(finalSettlement, released.status);
      }
      finalSession = recordOwnershipCleanup(session, released.status);
      return finalSession;
    }
    const detail = released.status === "failed" ? released.message : released.status;
    const error = `ownership_cleanup_failed:${detail}`;
    if (finalSettlement !== null) {
      finalSettlement = recordSettlementCleanup(finalSettlement, "failed");
    }
    writeLine(options, `normproof ownership cleanup failed: ${detail}`);
    finalSession = markOwnershipCleanupFailed(session, error);
    return finalSession;
  });
  return {
    childProcessId: attached.childProcessId,
    ...(attached.controlledProcessGroupId === undefined
      ? {}
      : { controlledProcessGroupId: attached.controlledProcessGroupId }),
    ...(attached.controlledSessionId === undefined
      ? {}
      : { controlledSessionId: attached.controlledSessionId }),
    getSession: () => finalSession ?? attached.getSession(),
    getSettlement: () => finalSettlement ?? attached.getSettlement?.() ?? null,
    wait: async () => waitPromise,
    writeUserLine: attached.writeUserLine,
    dispose: () => {
      attached.dispose();
      void waitPromise.catch(() => undefined);
    }
  };
}

export async function startInternalAttach(input: {
  manifestPath: string;
  profileResourceRoot?: string;
  agentCommand: string[];
  terminal?: boolean;
  io: AttachSupervisorOptions["io"];
  attachSupervisorFn?: AttachSupervisorFn;
  onCommandResult?: AttachSupervisorOptions["onCommandResult"];
  onShutdownSignal?: AttachSupervisorOptions["onShutdownSignal"];
  installProcessSignalHandlers?: AttachSupervisorOptions["installProcessSignalHandlers"];
} & InternalAttachStartupControl): Promise<StartInternalAttachResult> {
  const startupControl: InternalAttachStartupControl = {
    ...(input.abortSignal !== undefined ? { abortSignal: input.abortSignal } : {}),
    ...(input.onStartupBoundary !== undefined
      ? { onStartupBoundary: input.onStartupBoundary }
      : {})
  };
  if (await startupCancellationObserved(startupControl, "before_profile_resolution")) {
    return cancelledStart();
  }
  let profileResourceRoot: string;
  try {
    profileResourceRoot = input.profileResourceRoot
      ?? await resolveInternalProfileResourceRoot();
  } catch (error) {
    void error;
    return {
      status: "failed",
      owner: "input_rejection",
      reason: "profile_resource_root_invalid",
      message: "profile resource root is unavailable or invalid"
    };
  }
  if (await startupCancellationObserved(startupControl, "before_task_preflight")) {
    return cancelledStart();
  }
  const preflight = await preflightInternalTaskInput(input.manifestPath, {
    profileResourceRoot
  });
  if (preflight.status !== "ok") return ownedFailure("input_rejection", preflight);
  if (await startupCancellationObserved(startupControl, "before_lease_acquisition")) {
    return cancelledStart();
  }

  const acquired = await acquireSessionLease({
    runRoot: preflight.value.runRoot,
    runId: preflight.value.runId
  });
  if (acquired.status !== "ok") return ownedFailure("supervisor_failure", acquired);
  if (await startupCancellationObserved(startupControl, "after_lease_acquisition")) {
    return finishFailedStart(cancelledStart(), acquired.lease);
  }

  const loaded = await initializeInternalTaskInput(preflight.value, startupControl);
  if (loaded.status !== "ok") {
    return finishFailedStart(
      ownedFailure(loaded.owner, loaded),
      acquired.lease
    );
  }
  if (await startupCancellationObserved(startupControl, "after_task_initialization")) {
    return finishFailedStart(cancelledStart(), acquired.lease);
  }

  const restored = await restoreSessionProjection({
    runRoot: loaded.value.runRoot,
    workspaceRoot: loaded.value.workspaceRoot,
    runId: loaded.value.runId,
    taskManifestHash: loaded.value.manifestHash,
    allowedCommandIds: loaded.value.allowlist.commands.map(({ commandId }) => commandId),
    expectedNormContext: loaded.value.normContext,
    activeRunBinding: loaded.value.activeRunBinding,
    profileResourceRoot: loaded.value.profileResourceRoot
  });
  if (restored.status !== "ok") {
    return finishFailedStart(
      ownedFailure("supervisor_failure", restored),
      acquired.lease
    );
  }
  if (await startupCancellationObserved(startupControl, "after_session_restoration")) {
    return finishFailedStart(cancelledStart(), acquired.lease);
  }

  const deliveryOwnership = {
    runId: loaded.value.runId,
    sessionId: acquired.lease.record.sessionId,
    leaseToken: acquired.lease.record.leaseToken,
    childProcessId: undefined as number | undefined
  };

  let publicationSession = createSession({
    sessionId: acquired.lease.record.sessionId,
    runId: loaded.value.runId,
    agentCommand: input.agentCommand,
    workspaceRoot: loaded.value.workspaceRoot,
    runRoot: loaded.value.runRoot,
    activeRunBinding: loaded.value.activeRunBinding,
    profileResourceRoot: loaded.value.profileResourceRoot,
    processProjection: restored.projection
  });
  publicationSession = await refreshPublicationProjection(publicationSession);
  if (await startupCancellationObserved(startupControl, "after_publication_refresh")) {
    return finishFailedStart(cancelledStart(), acquired.lease);
  }
  const suppressChildSpawn =
    publicationSession.publicationState === "valid"
    || publicationSession.publicationRecoveryRequired;
  const publicationTerminal =
    publicationSession.publicationState === "valid"
      ? "valid" as const
      : publicationSession.publicationRecoveryRequired
        ? "recovery_required" as const
        : undefined;

  const options: AttachSupervisorOptions = {
    agentCommand: input.agentCommand,
    ...(input.terminal === true ? { terminal: true } : {}),
    io: input.io,
    sessionId: acquired.lease.record.sessionId,
    processProjection: restored.projection,
    suppressChildSpawn,
    ...(publicationTerminal !== undefined ? { publicationTerminal } : {}),
    deliveryOwnership,
    runId: loaded.value.runId,
    workspaceRoot: loaded.value.workspaceRoot,
    runRoot: loaded.value.runRoot,
    taskManifestHash: loaded.value.manifestHash,
    taskManifest: loaded.value.taskManifest,
    manifestPath: loaded.value.manifestPath,
    runNormContext: loaded.value.normContext,
    activeRunBinding: loaded.value.activeRunBinding,
    profileResourceRoot: loaded.value.profileResourceRoot,
    pathPolicy: loaded.value.pathPolicy,
    ...(loaded.value.repairControlPolicy !== undefined
      ? { repairControlPolicy: loaded.value.repairControlPolicy }
      : {}),
    verification: {
      allowlist: loaded.value.allowlist,
      requiredEvidenceIds: loaded.value.requiredEvidenceIds
    },
    ...(input.onCommandResult !== undefined ? { onCommandResult: input.onCommandResult } : {}),
    ...(input.onShutdownSignal !== undefined ? { onShutdownSignal: input.onShutdownSignal } : {}),
    ...(input.installProcessSignalHandlers !== undefined
      ? { installProcessSignalHandlers: input.installProcessSignalHandlers }
      : {})
  };

  writeLine(options, "normproof internal supervisor");
  writeLine(options, `run: ${loaded.value.runId}`);
  writeLine(options, `workspace: ${loaded.value.workspaceRoot}`);
  writeLine(options, `run root: ${loaded.value.runRoot}`);
  writeLine(options, `task packet: ${loaded.value.taskRecord.packetPath}`);
  writeLine(
    options,
    `verification commands: ${formatVerificationAliases(buildVerificationAliases(loaded.value.allowlist)).replaceAll(",", ", ") || "none"}`
  );

  // Control-only / suppress-child startup keeps a session-owned lease without
  // child-possible state. Live-child startup marks possibility, spawns, then binds.
  if (!suppressChildSpawn) {
    if (await startupCancellationObserved(startupControl, "before_child_preparation")) {
      return finishFailedStart(cancelledStart(), acquired.lease);
    }
    const childPossible = await markSessionLeaseChildProcessPossible(acquired.lease);
    if (childPossible.status !== "updated") {
      return finishFailedStart(
        ownedFailure("supervisor_failure", {
          status: "failed",
          reason: "session_lease_child_prepare_failed",
          message: childPossible.status === "failed" ? childPossible.message : childPossible.status
        }),
        acquired.lease
      );
    }
    if (await startupCancellationObserved(startupControl, "before_child_spawn")) {
      return finishFailedStart(cancelledStart(), acquired.lease);
    }
  }

  try {
    const spawned = (input.attachSupervisorFn ?? attachSupervisor)(options);
    if (spawned.childProcessId !== undefined) {
      const bound = await bindSessionLeaseChildProcess(
        acquired.lease,
        spawned.childProcessId,
        spawned.controlledProcessGroupId,
        spawned.controlledSessionId
      );
      if (bound.status !== "updated") {
        spawned.dispose();
        const settled = await spawned.wait();
        const failure: FailedInternalAttach = {
          status: "failed",
          owner: "supervisor_failure",
          reason: "session_lease_bind_failed",
          message: bound.status === "failed" ? bound.message : bound.status
        };
        if (
          spawned.getSettlement?.()?.ownership === "retain"
          || settled.childExitKind === "termination_unconfirmed"
          || settled.childExitKind === "operation_settlement_unconfirmed"
        ) return failure;
        return finishFailedStart(failure, acquired.lease);
      }
      deliveryOwnership.childProcessId = spawned.childProcessId;
    }
    const attached = withSessionLease(spawned, acquired.lease, options);
    return { status: "ok", attached, taskInput: loaded.value };
  } catch (error) {
    return retainFailedStart(
      {
        status: "failed",
        owner: "supervisor_failure",
        reason: "session_start_failed",
        message: String(error)
      },
      acquired.lease
    );
  }
}
