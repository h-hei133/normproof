import {
  applyDurableProcessProjection,
  type SupervisorSession
} from "../session.js";
import { refreshPublicationProjection } from "../proof-publication/execution.js";
import {
  buildDurableProcessProjection,
  toSessionProcessProjection
} from "./durable-projection.js";
import { inspectHandoffStatus } from "../operator-handoff/status.js";

export type DurableRefreshResult =
  | { status: "ok"; session: SupervisorSession }
  | {
      status: "failed";
      reason: string;
      message: string;
      repairControlReadiness: SupervisorSession["repairControlReadiness"];
    };

export async function refreshDurableProjection(
  session: SupervisorSession,
  options: {
    durableStateRestored?: boolean;
    projectFailureReadiness?: boolean;
  } = {}
): Promise<DurableRefreshResult> {
  if (session.runRoot === null) return { status: "ok", session };
  if (session.activeRunBinding === null) {
    return {
      status: "failed",
      reason: "active_run_binding_missing",
      message: "active run binding is required for durable refresh",
      repairControlReadiness: null
    };
  }
  if (session.profileResourceRoot === null) {
    return {
      status: "failed",
      reason: "profile_resource_root_missing",
      message: "profile resource root is required for durable refresh",
      repairControlReadiness: null
    };
  }
  const durable = await buildDurableProcessProjection({
    runRoot: session.runRoot,
    ...(session.workspaceRoot !== null ? { workspaceRoot: session.workspaceRoot } : {}),
    runId: session.runId,
    sessionId: session.sessionId,
    durableStateRestored: options.durableStateRestored ?? false,
    activeRunBinding: session.activeRunBinding,
    profileResourceRoot: session.profileResourceRoot
  });
  if (durable.status !== "ok") {
    const repairControlReadiness = durable.repairControlReadiness ?? (
      options.projectFailureReadiness
        ? {
            readinessKind: "failed" as const,
            nextControlKind: "none" as const,
            intentKind: null,
            reason: durable.reason,
            committedSequence:
              session.repairControlCommittedSequence
              ?? session.repairControlReadiness?.committedSequence
              ?? null
          }
        : null
    );
    return {
      status: "failed",
      reason: durable.reason,
      message: durable.message,
      repairControlReadiness
    };
  }
  let next = applyDurableProcessProjection(
    session,
    toSessionProcessProjection(durable.projection)
  );
  if (next.repairControlPolicy === null && session.repairControlPolicy !== null) {
    next = { ...next, repairControlPolicy: session.repairControlPolicy };
  }
  next = await refreshPublicationProjection(next);
  const operatorHandoffStatus = await inspectHandoffStatus({
    runRoot: session.runRoot,
    session: next,
    taskManifestHash: session.activeRunBinding.manifestHash
  });
  return {
    status: "ok",
    session: { ...next, operatorHandoffStatus }
  };
}
