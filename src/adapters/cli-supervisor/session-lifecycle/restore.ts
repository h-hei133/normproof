import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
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
  runId: string;
  taskManifestHash: string;
  allowedCommandIds: string[];
  expectedNormContext?: Readonly<RunNormContext>;
}): Promise<RestoreSessionProjectionResult> {
  const durable = await buildDurableProcessProjection({
    runRoot: input.runRoot,
    runId: input.runId,
    durableStateRestored: true,
    expectedManifestHash: input.taskManifestHash,
    expectedAllowedCommandIds: input.allowedCommandIds,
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
