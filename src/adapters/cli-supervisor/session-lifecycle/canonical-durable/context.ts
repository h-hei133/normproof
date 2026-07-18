import { loadStoredTaskRecord } from "../../../../runtime/agent-task/index.js";
import { confirmRunNormContextSource } from "../../../../runtime/run-norm-context/resolve.js";
import { loadStoredRunNormContext } from "../../../../runtime/run-norm-context/store.js";
import type { RunNormContext } from "../../../../runtime/run-norm-context/model.js";
import type { ActiveRunBinding } from "../active-run-binding/index.js";

export type CanonicalRunBindingResult =
  | { status: "ok"; normContext: Readonly<RunNormContext> | null }
  | { status: "failed"; reason: string; message: string };

export async function loadCanonicalRunBinding(input: {
  runRoot: string;
  runId: string;
  expectedNormContext?: Readonly<RunNormContext>;
  expectedManifestHash?: string;
  expectedAllowedCommandIds?: readonly string[];
  activeRunBinding?: ActiveRunBinding;
  profileResourceRoot?: string;
  onContextBoundary?: () => void | Promise<void>;
  onContextLoaded?: () => void | Promise<void>;
}): Promise<CanonicalRunBindingResult> {
  await input.onContextBoundary?.();
  const loaded = await loadStoredRunNormContext({
    runRoot: input.runRoot,
    runId: input.runId
  });
  let normContext: Readonly<RunNormContext> | null = null;
  if (loaded.status === "absent") {
    if (input.expectedNormContext !== undefined) {
      return {
        status: "failed",
        reason: "run_norm_context_missing",
        message: "stored run norm context is missing"
      };
    }
  } else if (loaded.status !== "ok") {
    return loaded;
  } else {
    normContext = loaded.context;
    if (
      (input.expectedNormContext !== undefined
        && JSON.stringify(normContext) !== JSON.stringify(input.expectedNormContext))
      || (input.expectedManifestHash !== undefined
        && normContext.manifestHash !== input.expectedManifestHash)
    ) {
      return {
        status: "failed",
        reason: "run_norm_context_mismatch",
        message: "stored run norm context does not match the active session"
      };
    }
    if (input.activeRunBinding !== undefined && (
      normContext.runId !== input.activeRunBinding.runId
      || normContext.manifestHash !== input.activeRunBinding.manifestHash
      || normContext.normContextIdentity !== input.activeRunBinding.normContextIdentity
      || normContext.profile.sourceSelector !== input.activeRunBinding.profileSelector
      || normContext.profile.sourceFingerprint !== input.activeRunBinding.profileSourceFingerprint
      || normContext.profile.sourceIdentity !== input.activeRunBinding.profileSourceIdentity
      || JSON.stringify(normContext.verificationPlan.commandIds)
        !== JSON.stringify(input.activeRunBinding.allowedCommandIds)
      || JSON.stringify(normContext.verificationPlan.requiredFinalCommandIds)
        !== JSON.stringify(input.activeRunBinding.requiredFinalCommandIds)
    )) {
      return {
        status: "failed",
        reason: "run_norm_context_mismatch",
        message: "stored run norm context does not match the active session"
      };
    }
    const source = await confirmRunNormContextSource({
      ...(input.profileResourceRoot !== undefined
        ? { rootDir: input.profileResourceRoot }
        : {}),
      context: normContext
    });
    if (source.status !== "ok") return source;
  }
  await input.onContextLoaded?.();

  const task = await loadStoredTaskRecord(input.runRoot);
  if (task.status === "missing") {
    return normContext === null && input.expectedManifestHash === undefined
      ? { status: "ok", normContext }
      : {
          status: "failed",
          reason: "task_record_missing",
          message: "stored task record is missing"
        };
  }
  if (task.status === "failed") return task;
  const taskCommandIds = task.meta.commandMappings.map(({ commandId }) => commandId);
  if (
    task.packet.runId !== input.runId
    || task.meta.runId !== input.runId
    || (input.expectedManifestHash !== undefined
      && task.meta.manifestHash !== input.expectedManifestHash)
    || (input.expectedAllowedCommandIds !== undefined
      && JSON.stringify(taskCommandIds) !== JSON.stringify(input.expectedAllowedCommandIds))
    || (input.activeRunBinding !== undefined && (
      task.meta.manifestHash !== input.activeRunBinding.manifestHash
      || JSON.stringify(taskCommandIds)
        !== JSON.stringify(input.activeRunBinding.allowedCommandIds)
    ))
    || (normContext !== null && (
      task.meta.manifestHash !== normContext.manifestHash
      || JSON.stringify(task.meta.commandMappings)
        !== JSON.stringify(normContext.verificationPlan.commandMappings)
      || JSON.stringify(task.packet.requiredEvidenceIds)
        !== JSON.stringify(normContext.verificationPlan.requiredFinalCommandIds)
    ))
  ) {
    return {
      status: "failed",
      reason: "task_record_mismatch",
      message: "stored task record does not match the canonical run norm context"
    };
  }
  return { status: "ok", normContext };
}
