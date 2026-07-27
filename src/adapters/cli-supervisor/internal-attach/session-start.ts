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
  type InternalTaskInput
} from "./task-input.js";
import { resolveInternalProfileResourceRoot } from "./profile-resource-root.js";

export type AttachSupervisorFn = (options: AttachSupervisorOptions) => AttachedSupervisor;

export type StartInternalAttachResult =
  | { status: "ok"; attached: AttachedSupervisor; taskInput: InternalTaskInput }
  | { status: "failed"; reason: string; message: string };

type FailedInternalAttach = Extract<StartInternalAttachResult, { status: "failed" }>;

async function finishFailedStart(
  failure: FailedInternalAttach,
  lease: SessionLeaseHandle
): Promise<FailedInternalAttach> {
  const released = await releaseSessionLease(lease);
  if (released.status === "released" || released.status === "missing") return failure;
  const detail = released.status === "failed" ? released.message : released.status;
  return {
    status: "failed",
    reason: "ownership_cleanup_failed",
    message: `${failure.reason}:${failure.message}; ownership_cleanup_failed:${detail}`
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
    if (
      session.childExitKind === "termination_unconfirmed" ||
      session.childExitKind === "operation_settlement_unconfirmed"
    ) {
      finalSession = markOwnershipRetained(session);
      return finalSession;
    }
    const released = await release();
    if (released.status === "released" || released.status === "missing") {
      finalSession = recordOwnershipCleanup(session, released.status);
      return finalSession;
    }
    const detail = released.status === "failed" ? released.message : released.status;
    const error = `ownership_cleanup_failed:${detail}`;
    writeLine(options, `normproof ownership cleanup failed: ${detail}`);
    finalSession = markOwnershipCleanupFailed(session, error);
    return finalSession;
  });
  return {
    childProcessId: attached.childProcessId,
    getSession: () => finalSession ?? attached.getSession(),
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
  io: AttachSupervisorOptions["io"];
  attachSupervisorFn?: AttachSupervisorFn;
  onCommandResult?: AttachSupervisorOptions["onCommandResult"];
  onShutdownSignal?: AttachSupervisorOptions["onShutdownSignal"];
  installProcessSignalHandlers?: AttachSupervisorOptions["installProcessSignalHandlers"];
}): Promise<StartInternalAttachResult> {
  let profileResourceRoot: string;
  try {
    profileResourceRoot = input.profileResourceRoot
      ?? await resolveInternalProfileResourceRoot();
  } catch (error) {
    void error;
    return {
      status: "failed",
      reason: "profile_resource_root_invalid",
      message: "profile resource root is unavailable or invalid"
    };
  }
  const preflight = await preflightInternalTaskInput(input.manifestPath, {
    profileResourceRoot
  });
  if (preflight.status !== "ok") return preflight;

  const acquired = await acquireSessionLease({
    runRoot: preflight.value.runRoot,
    runId: preflight.value.runId
  });
  if (acquired.status !== "ok") return acquired;

  const loaded = await initializeInternalTaskInput(preflight.value);
  if (loaded.status !== "ok") {
    return finishFailedStart(loaded, acquired.lease);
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
    return finishFailedStart(restored, acquired.lease);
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
    const childPossible = await markSessionLeaseChildProcessPossible(acquired.lease);
    if (childPossible.status !== "updated") {
      return finishFailedStart(
        {
          status: "failed",
          reason: "session_lease_child_prepare_failed",
          message: childPossible.status === "failed" ? childPossible.message : childPossible.status
        },
        acquired.lease
      );
    }
  }

  try {
    const spawned = (input.attachSupervisorFn ?? attachSupervisor)(options);
    if (spawned.childProcessId !== undefined) {
      const bound = await bindSessionLeaseChildProcess(acquired.lease, spawned.childProcessId);
      if (bound.status !== "updated") {
        spawned.dispose();
        const settled = await spawned.wait();
        const failure: FailedInternalAttach = {
          status: "failed",
          reason: "session_lease_bind_failed",
          message: bound.status === "failed" ? bound.message : bound.status
        };
        if (settled.childExitKind === "termination_unconfirmed") return failure;
        return finishFailedStart(failure, acquired.lease);
      }
      deliveryOwnership.childProcessId = spawned.childProcessId;
    }
    const attached = withSessionLease(spawned, acquired.lease, options);
    return { status: "ok", attached, taskInput: loaded.value };
  } catch (error) {
    return finishFailedStart(
      { status: "failed", reason: "session_start_failed", message: String(error) },
      acquired.lease
    );
  }
}
