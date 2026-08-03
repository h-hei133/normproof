import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
import type { ActiveRunBinding } from "./active-run-binding/index.js";
import type { SessionProcessProjection } from "../session.js";
import {
  buildDurableProcessProjection,
  toSessionProcessProjection
} from "./durable-projection.js";

export type RestoreSessionProjectionResult =
  | { status: "ok"; projection: SessionProcessProjection }
  | { status: "failed"; reason: string; message: string };

export async function restoreSessionProjection(input: {
  runRoot: string;
  workspaceRoot?: string;
  runId: string;
  sessionId?: string;
  taskManifestHash: string;
  allowedCommandIds: readonly string[];
  expectedNormContext?: Readonly<RunNormContext>;
  activeRunBinding: ActiveRunBinding;
  profileResourceRoot: string;
}): Promise<RestoreSessionProjectionResult> {
  if (input.activeRunBinding === undefined) {
    return {
      status: "failed",
      reason: "active_run_binding_missing",
      message: "active run binding is required for restoration"
    };
  }
  if (input.profileResourceRoot === undefined) {
    return {
      status: "failed",
      reason: "profile_resource_root_missing",
      message: "profile resource root is required for restoration"
    };
  }
  const durable = await buildDurableProcessProjection({
    runRoot: input.runRoot,
    ...(input.workspaceRoot !== undefined ? { workspaceRoot: input.workspaceRoot } : {}),
    runId: input.runId,
    sessionId: input.sessionId,
    durableStateRestored: true,
    expectedManifestHash: input.taskManifestHash,
    expectedAllowedCommandIds: input.allowedCommandIds,
    activeRunBinding: input.activeRunBinding,
    profileResourceRoot: input.profileResourceRoot,
    ...(input.expectedNormContext !== undefined
      ? { expectedNormContext: input.expectedNormContext }
      : {})
  });
  if (durable.status !== "ok") return durable;
  return {
    status: "ok",
    projection: toSessionProcessProjection(durable.projection)
  };
}
