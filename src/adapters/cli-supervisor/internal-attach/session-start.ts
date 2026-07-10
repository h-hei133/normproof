import { attachSupervisor, type AttachedSupervisor, type AttachSupervisorOptions } from "../supervisor.js";
import {
  acquireSessionLease,
  releaseSessionLease,
  type SessionLeaseHandle
} from "../session-lifecycle/lease.js";
import { restoreSessionProjection } from "../session-lifecycle/restore.js";
import {
  buildVerificationAliases,
  formatVerificationAliases
} from "../verification-control/aliases.js";
import { loadInternalTaskInput, type InternalTaskInput } from "./task-input.js";

export type AttachSupervisorFn = (options: AttachSupervisorOptions) => AttachedSupervisor;

export type StartInternalAttachResult =
  | { status: "ok"; attached: AttachedSupervisor; taskInput: InternalTaskInput }
  | { status: "failed"; reason: string; message: string };

function writeLine(options: AttachSupervisorOptions, line: string): void {
  options.io.output.write(line.endsWith("\n") ? line : `${line}\n`);
}

function withSessionLease(
  attached: AttachedSupervisor,
  lease: SessionLeaseHandle,
  options: AttachSupervisorOptions
): AttachedSupervisor {
  let releasePromise: Promise<void> | null = null;
  const release = (): Promise<void> => {
    releasePromise ??= releaseSessionLease(lease).then((result) => {
      if (result.status === "failed" || result.status === "not_owner") {
        writeLine(options, `normproof session lease release failed: ${result.status}`);
      }
    });
    return releasePromise;
  };
  const waitPromise = attached.wait().finally(release);
  return {
    getSession: attached.getSession,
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
  agentCommand: string[];
  io: AttachSupervisorOptions["io"];
  attachSupervisorFn?: AttachSupervisorFn;
}): Promise<StartInternalAttachResult> {
  const loaded = await loadInternalTaskInput(input.manifestPath);
  if (loaded.status !== "ok") return loaded;

  const acquired = await acquireSessionLease({
    runRoot: loaded.value.runRoot,
    runId: loaded.value.runId
  });
  if (acquired.status !== "ok") return acquired;

  const restored = await restoreSessionProjection({
    runRoot: loaded.value.runRoot,
    runId: loaded.value.runId,
    taskManifestHash: loaded.value.manifestHash,
    allowedCommandIds: loaded.value.allowlist.commands.map(({ commandId }) => commandId)
  });
  if (restored.status !== "ok") {
    await releaseSessionLease(acquired.lease);
    return restored;
  }

  const options: AttachSupervisorOptions = {
    agentCommand: input.agentCommand,
    io: input.io,
    sessionId: acquired.lease.record.sessionId,
    processProjection: restored.projection,
    runId: loaded.value.runId,
    workspaceRoot: loaded.value.workspaceRoot,
    runRoot: loaded.value.runRoot,
    taskManifestHash: loaded.value.manifestHash,
    pathPolicy: loaded.value.pathPolicy,
    verification: {
      allowlist: loaded.value.allowlist,
      requiredEvidenceIds: loaded.value.requiredEvidenceIds
    }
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

  try {
    const attached = withSessionLease(
      (input.attachSupervisorFn ?? attachSupervisor)(options),
      acquired.lease,
      options
    );
    return { status: "ok", attached, taskInput: loaded.value };
  } catch (error) {
    await releaseSessionLease(acquired.lease);
    return { status: "failed", reason: "session_start_failed", message: String(error) };
  }
}
