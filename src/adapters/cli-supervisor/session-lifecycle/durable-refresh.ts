import {
  applyDurableProcessProjection,
  type SupervisorSession
} from "../session.js";
import {
  buildDurableProcessProjection,
  toSessionProcessProjection
} from "./durable-projection.js";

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
  if (session.activeRunBinding === null && !session.allowUnboundDurableRefreshForTests) {
    return {
      status: "failed",
      reason: "active_run_binding_missing",
      message: "active run binding is required for durable refresh",
      repairControlReadiness: null
    };
  }
  if (session.activeRunBinding !== null && session.profileResourceRoot === null) {
    return {
      status: "failed",
      reason: "profile_resource_root_missing",
      message: "profile resource root is required for durable refresh",
      repairControlReadiness: null
    };
  }
  const durable = await buildDurableProcessProjection({
    runRoot: session.runRoot,
    runId: session.runId,
    durableStateRestored: options.durableStateRestored ?? false,
    ...(session.activeRunBinding !== null
      ? { activeRunBinding: session.activeRunBinding }
      : {}),
    ...(session.profileResourceRoot !== null
      ? { profileResourceRoot: session.profileResourceRoot }
      : {})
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
  return {
    status: "ok",
    session: applyDurableProcessProjection(
      session,
      toSessionProcessProjection(durable.projection)
    )
  };
}
