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
  validateRepairControlPolicy,
  type RepairControlPolicy
} from "../../../runtime/repair-control/policy.js";

const execFileAsync = promisify(execFile);

export type InternalTaskInput = {
  manifestPath: string;
  manifestHash: string;
  workspaceRoot: string;
  runRoot: string;
  runId: string;
  taskRecord: StoredTaskRecord;
  allowlist: VerificationAllowlist;
  requiredEvidenceIds: string[];
  pathPolicy: PathPolicy;
  repairControlPolicy?: Readonly<RepairControlPolicy>;
};

export type InternalTaskPreflight = Omit<
  InternalTaskInput,
  "taskRecord" | "allowlist" | "requiredEvidenceIds"
> & {
  manifest: TaskManifest;
};

export type PreflightInternalTaskInputResult =
  | { status: "ok"; value: InternalTaskPreflight }
  | { status: "failed"; reason: string; message: string };

export type InitializeInternalTaskInputResult =
  | { status: "ok"; value: InternalTaskInput }
  | { status: "failed"; reason: string; message: string };

function unsupportedManifestFeature(manifest: TaskManifest): string | null {
  if (!manifest.allowsMutation) return "allowsMutation=false is unsupported for an unsandboxed child";
  if (manifest.mode === "read_only" || manifest.mode === "no-mutation") {
    return `mode=${manifest.mode} is unsupported for the internal coding workflow`;
  }
  if (manifest.normProfile !== undefined) return "normProfile selection is not implemented";
  if (manifest.enforcementMode !== undefined) return "enforcementMode selection is not implemented";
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
  manifestPathInput: string
): Promise<PreflightInternalTaskInputResult> {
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
  return {
    status: "ok",
    value: {
      manifestPath,
      manifestHash: parsed.manifestHash,
      manifest: parsed.manifest,
      workspaceRoot,
      runRoot,
      runId,
      ...(repairControlPolicy !== undefined ? { repairControlPolicy } : {}),
      pathPolicy: {
        allowedPathPatterns: parsed.manifest.constraints?.allowedPaths ?? [],
        forbiddenPathPatterns: parsed.manifest.constraints?.forbiddenPaths ?? []
      }
    }
  };
}

export async function initializeInternalTaskInput(
  preflight: InternalTaskPreflight
): Promise<InitializeInternalTaskInputResult> {
  let currentManifestText: string;
  try {
    currentManifestText = await readFile(preflight.manifestPath, "utf8");
  } catch (error) {
    return { status: "failed", reason: "manifest_read_failed", message: String(error) };
  }
  const currentManifestHash = createHash("sha256").update(currentManifestText).digest("hex");
  if (currentManifestHash !== preflight.manifestHash) {
    return {
      status: "failed",
      reason: "manifest_changed",
      message: "manifest bytes changed after session ownership was acquired"
    };
  }
  const initialized = await initializeStoredTaskRecord({
    runRoot: preflight.runRoot,
    manifest: preflight.manifest,
    manifestHash: preflight.manifestHash
  });
  if (initialized.status !== "ok") {
    return { status: "failed", reason: initialized.reason, message: initialized.message };
  }
  try {
    await assertOrdinaryDirectoryPathContained(preflight.workspaceRoot, preflight.runRoot);
  } catch (error) {
    return { status: "failed", reason: "unsafe_run_root", message: String(error) };
  }
  return {
    status: "ok",
    value: {
      manifestPath: preflight.manifestPath,
      manifestHash: preflight.manifestHash,
      workspaceRoot: preflight.workspaceRoot,
      runRoot: preflight.runRoot,
      runId: preflight.runId,
      taskRecord: initialized,
      allowlist: { commands: initialized.meta.commandMappings },
      requiredEvidenceIds: initialized.packet.requiredEvidenceIds,
      ...(preflight.repairControlPolicy !== undefined
        ? { repairControlPolicy: preflight.repairControlPolicy }
        : {}),
      pathPolicy: preflight.pathPolicy
    }
  };
}
