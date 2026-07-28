import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { stat, readFile, realpath } from "node:fs/promises";
import { dirname, isAbsolute, resolve } from "node:path";
import { promisify } from "node:util";
import { requireCompactId } from "../../../contracts/v2/common.js";
import {
  initializeStoredTaskRecord,
  parseTaskManifestBytes,
  type StoredTaskRecord
} from "../../../runtime/agent-task/index.js";
import { resolveRunRoot } from "../../../runtime/checkpoint/index.js";
import type { PathPolicy } from "../../../runtime/checkpoint/workspace-observation.js";
import type { VerificationAllowlist } from "../../../runtime/verification/index.js";
import {
  assertOrdinaryDirectoryPathContained,
  isWithinRoot
} from "../../../runtime/run-records/record-paths.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import {
  resolveRunNormContext,
  confirmRunNormContextSource,
  type RunNormContext
} from "../../../runtime/run-norm-context/index.js";
import {
  createActiveRunBinding,
  type ActiveRunBinding
} from "../session-lifecycle/active-run-binding/index.js";
import { storeRunNormContext } from "../../../runtime/run-norm-context/store.js";
import {
  validateRepairControlPolicy,
  type RepairControlPolicy
} from "../../../runtime/repair-control/index.js";
import { resolveInternalProfileResourceRoot } from "./profile-resource-root.js";

const execFileAsync = promisify(execFile);

export type InternalTaskInput = {
  manifestPath: string;
  manifestHash: string;
  taskManifest: TaskManifest;
  workspaceRoot: string;
  runRoot: string;
  runId: string;
  taskRecord: StoredTaskRecord;
  allowlist: VerificationAllowlist;
  requiredEvidenceIds: string[];
  normContext: Readonly<RunNormContext>;
  activeRunBinding: ActiveRunBinding;
  profileResourceRoot: string;
  pathPolicy: PathPolicy;
  repairControlPolicy?: Readonly<RepairControlPolicy>;
};

export type InternalTaskPreflight = Omit<
  InternalTaskInput,
  "taskRecord" | "allowlist" | "requiredEvidenceIds" | "taskManifest"
> & {
  manifest: TaskManifest;
};

export type PreflightInternalTaskInputResult =
  | { status: "ok"; value: InternalTaskPreflight }
  | { status: "failed"; reason: string; message: string };

export type InitializeInternalTaskInputResult =
  | { status: "ok"; value: InternalTaskInput }
  | {
      status: "failed";
      owner: "input_rejection" | "supervisor_failure";
      reason: string;
      message: string;
    };

export type InternalAttachStartupBoundary =
  | "before_profile_resolution"
  | "before_task_preflight"
  | "before_lease_acquisition"
  | "after_lease_acquisition"
  | "before_manifest_confirmation"
  | "before_norm_source_confirmation"
  | "before_task_record_initialization"
  | "before_norm_source_reconfirmation"
  | "before_norm_context_storage"
  | "before_run_root_confirmation"
  | "after_task_initialization"
  | "after_session_restoration"
  | "after_publication_refresh"
  | "before_child_preparation"
  | "before_child_spawn";

export type InternalAttachStartupControl = Readonly<{
  abortSignal?: AbortSignal;
  onStartupBoundary?: (
    boundary: InternalAttachStartupBoundary
  ) => void | Promise<void>;
}>;

export async function startupCancellationObserved(
  control: InternalAttachStartupControl | undefined,
  boundary: InternalAttachStartupBoundary
): Promise<boolean> {
  await control?.onStartupBoundary?.(boundary);
  return control?.abortSignal?.aborted === true;
}

function cancelledInitialization(): InitializeInternalTaskInputResult {
  return {
    status: "failed",
    owner: "supervisor_failure",
    reason: "startup_cancelled",
    message: "attach startup was cancelled"
  };
}

function unsupportedManifestFeature(manifest: TaskManifest): string | null {
  if (!manifest.allowsMutation) return "allowsMutation=false is unsupported for an unsandboxed child";
  if (manifest.mode === "read_only" || manifest.mode === "no-mutation") {
    return `mode=${manifest.mode} is unsupported for the internal coding workflow`;
  }
  if (manifest.enforcementMode !== undefined) {
    return "enforcementMode is unsupported until Supervisor enforcement consumes a proof verdict";
  }
  if (manifest.constraints?.includePatterns !== undefined) {
    return "constraints.includePatterns is not implemented";
  }
  if (manifest.constraints?.excludePatterns !== undefined) {
    return "constraints.excludePatterns is not implemented";
  }
  return null;
}

async function resolveGitWorkspace(workspaceRoot: string, manifestPath: string): Promise<string> {
  const physicalWorkspaceRoot = await realpath(workspaceRoot);
  const workspaceStat = await stat(physicalWorkspaceRoot);
  if (!workspaceStat.isDirectory()) throw new Error("manifest workspace must be a directory");
  const { stdout } = await execFileAsync("git", ["rev-parse", "--show-toplevel"], {
    cwd: physicalWorkspaceRoot
  });
  const physicalTopLevel = await realpath(stdout.trim());
  if (physicalTopLevel !== physicalWorkspaceRoot) {
    throw new Error("manifest workspace must equal the git top-level working tree");
  }
  const physicalManifestPath = await realpath(manifestPath);
  if (!isWithinRoot(physicalWorkspaceRoot, physicalManifestPath)) {
    throw new Error("manifest must be contained by its declared workspace");
  }
  return physicalWorkspaceRoot;
}

export async function preflightInternalTaskInput(
  manifestPathInput: string,
  input?: { profileResourceRoot: string }
): Promise<PreflightInternalTaskInputResult> {
  let profileResourceRoot: string;
  try {
    profileResourceRoot = await realpath(
      input?.profileResourceRoot ?? await resolveInternalProfileResourceRoot()
    );
  } catch (error) {
    void error;
    return {
      status: "failed",
      reason: "profile_resource_root_invalid",
      message: "profile resource root is unavailable or invalid"
    };
  }
  const manifestPath = resolve(manifestPathInput);
  let manifestText: string;
  try {
    manifestText = await readFile(manifestPath, "utf8");
  } catch (error) {
    return { status: "failed", reason: "manifest_read_failed", message: String(error) };
  }

  let parsed: ReturnType<typeof parseTaskManifestBytes>;
  try {
    parsed = parseTaskManifestBytes(manifestText, manifestPath);
    requireCompactId(parsed.manifest.taskId, "manifest.taskId");
  } catch (error) {
    return { status: "failed", reason: "invalid_manifest", message: String(error) };
  }

  const unsupported = unsupportedManifestFeature(parsed.manifest);
  if (unsupported !== null) {
    return { status: "failed", reason: "unsupported_manifest_feature", message: unsupported };
  }

  let repairControlPolicy: Readonly<RepairControlPolicy> | undefined;
  if (parsed.manifest.repairControl !== undefined) {
    try {
      repairControlPolicy = Object.freeze(validateRepairControlPolicy(parsed.manifest.repairControl));
    } catch (error) {
      return {
        status: "failed",
        reason: "invalid_repair_control_policy",
        message: String(error)
      };
    }
  }

  const declaredWorkspaceRoot = resolve(
    isAbsolute(parsed.manifest.workspace) ? parsed.manifest.workspace : dirname(manifestPath),
    isAbsolute(parsed.manifest.workspace) ? "." : parsed.manifest.workspace
  );
  let workspaceRoot: string;
  try {
    workspaceRoot = await resolveGitWorkspace(declaredWorkspaceRoot, manifestPath);
  } catch (error) {
    return { status: "failed", reason: "invalid_workspace", message: String(error) };
  }

  const runId = parsed.manifest.taskId;
  const runRoot = resolveRunRoot({ workspaceRoot, runId });
  try {
    await assertOrdinaryDirectoryPathContained(workspaceRoot, runRoot);
  } catch (error) {
    return { status: "failed", reason: "unsafe_run_root", message: String(error) };
  }
  let normContext: Readonly<RunNormContext>;
  try {
    normContext = await resolveRunNormContext({
      rootDir: profileResourceRoot,
      manifest: parsed.manifest,
      manifestHash: parsed.manifestHash
    });
  } catch (error) {
    void error;
    return {
      status: "failed",
      reason: "norm_context_resolution_failed",
      message: "norm context resolution failed"
    };
  }
  return {
    status: "ok",
    value: {
      manifestPath,
      manifestHash: parsed.manifestHash,
      manifest: parsed.manifest,
      workspaceRoot,
      runRoot,
      runId,
      normContext,
      activeRunBinding: createActiveRunBinding({
        runId,
        manifestHash: parsed.manifestHash,
        normContext
      }),
      profileResourceRoot,
      ...(repairControlPolicy !== undefined ? { repairControlPolicy } : {}),
      pathPolicy: {
        allowedPathPatterns: parsed.manifest.constraints?.allowedPaths ?? [],
        forbiddenPathPatterns: parsed.manifest.constraints?.forbiddenPaths ?? []
      }
    }
  };
}

export async function initializeInternalTaskInput(
  preflight: InternalTaskPreflight,
  control?: InternalAttachStartupControl
): Promise<InitializeInternalTaskInputResult> {
  if (await startupCancellationObserved(control, "before_manifest_confirmation")) {
    return cancelledInitialization();
  }
  let currentManifestText: string;
  try {
    currentManifestText = await readFile(preflight.manifestPath, "utf8");
  } catch (error) {
    return {
      status: "failed",
      owner: "supervisor_failure",
      reason: "manifest_read_failed",
      message: String(error)
    };
  }
  const currentManifestHash = createHash("sha256").update(currentManifestText).digest("hex");
  if (currentManifestHash !== preflight.manifestHash) {
    return {
      status: "failed",
      owner: "input_rejection",
      reason: "manifest_changed",
      message: "manifest bytes changed after session ownership was acquired"
    };
  }
  if (await startupCancellationObserved(control, "before_norm_source_confirmation")) {
    return cancelledInitialization();
  }
  const currentNormSource = await confirmRunNormContextSource({
    rootDir: preflight.profileResourceRoot,
    context: preflight.normContext
  });
  if (currentNormSource.status !== "ok") {
    return {
      status: "failed",
      owner: "input_rejection",
      reason: currentNormSource.reason,
      message: currentNormSource.message
    };
  }
  if (await startupCancellationObserved(control, "before_task_record_initialization")) {
    return cancelledInitialization();
  }
  const initialized = await initializeStoredTaskRecord({
    runRoot: preflight.runRoot,
    manifest: preflight.manifest,
    manifestHash: preflight.manifestHash
  });
  if (initialized.status !== "ok") {
    return {
      status: "failed",
      owner: initialized.reason === "task_write_failed"
        ? "supervisor_failure"
        : "input_rejection",
      reason: initialized.reason,
      message: initialized.message
    };
  }
  if (await startupCancellationObserved(control, "before_norm_source_reconfirmation")) {
    return cancelledInitialization();
  }
  const confirmedNormSource = await confirmRunNormContextSource({
    rootDir: preflight.profileResourceRoot,
    context: preflight.normContext
  });
  if (confirmedNormSource.status !== "ok") {
    return {
      status: "failed",
      owner: "input_rejection",
      reason: confirmedNormSource.reason,
      message: confirmedNormSource.message
    };
  }
  if (await startupCancellationObserved(control, "before_norm_context_storage")) {
    return cancelledInitialization();
  }
  const storedNormContext = await storeRunNormContext({
    runRoot: preflight.runRoot,
    context: preflight.normContext
  });
  if (storedNormContext.status !== "ok") {
    return {
      status: "failed",
      owner: storedNormContext.reason === "run_norm_context_write_failed"
        ? "supervisor_failure"
        : "input_rejection",
      reason: storedNormContext.reason,
      message: storedNormContext.message
    };
  }
  if (
    JSON.stringify(initialized.meta.commandMappings)
      !== JSON.stringify(storedNormContext.context.verificationPlan.commandMappings)
    || JSON.stringify(initialized.packet.requiredEvidenceIds)
      !== JSON.stringify(storedNormContext.context.verificationPlan.requiredFinalCommandIds)
  ) {
    return {
      status: "failed",
      owner: "input_rejection",
      reason: "task_norm_context_mismatch",
      message: "stored task record does not match the immutable run norm context"
    };
  }
  if (await startupCancellationObserved(control, "before_run_root_confirmation")) {
    return cancelledInitialization();
  }
  try {
    await assertOrdinaryDirectoryPathContained(preflight.workspaceRoot, preflight.runRoot);
  } catch (error) {
    return {
      status: "failed",
      owner: "input_rejection",
      reason: "unsafe_run_root",
      message: String(error)
    };
  }
  return {
    status: "ok",
    value: {
      manifestPath: preflight.manifestPath,
      manifestHash: preflight.manifestHash,
      taskManifest: preflight.manifest,
      workspaceRoot: preflight.workspaceRoot,
      runRoot: preflight.runRoot,
      runId: preflight.runId,
      taskRecord: initialized,
      allowlist: { commands: storedNormContext.context.verificationPlan.commandMappings },
      requiredEvidenceIds: storedNormContext.context.verificationPlan.requiredFinalCommandIds,
      normContext: storedNormContext.context,
      activeRunBinding: preflight.activeRunBinding,
      profileResourceRoot: preflight.profileResourceRoot,
      ...(preflight.repairControlPolicy !== undefined
        ? { repairControlPolicy: preflight.repairControlPolicy }
        : {}),
      pathPolicy: preflight.pathPolicy
    }
  };
}
