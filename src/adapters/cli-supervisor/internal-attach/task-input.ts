import { execFile } from "node:child_process";
import { stat, readFile } from "node:fs/promises";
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
import { assertOrdinaryDirectoryPathContained } from "../../../runtime/run-records/record-paths.js";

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
};

export type LoadInternalTaskInputResult =
  | { status: "ok"; value: InternalTaskInput }
  | { status: "failed"; reason: string; message: string };

async function requireGitWorkspace(workspaceRoot: string): Promise<void> {
  const workspaceStat = await stat(workspaceRoot);
  if (!workspaceStat.isDirectory()) throw new Error("manifest workspace must be a directory");
  const { stdout } = await execFileAsync("git", ["rev-parse", "--is-inside-work-tree"], {
    cwd: workspaceRoot
  });
  if (stdout.trim() !== "true") throw new Error("manifest workspace must be a git workspace");
}

export async function loadInternalTaskInput(manifestPathInput: string): Promise<LoadInternalTaskInputResult> {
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

  const workspaceRoot = resolve(
    isAbsolute(parsed.manifest.workspace) ? parsed.manifest.workspace : dirname(manifestPath),
    isAbsolute(parsed.manifest.workspace) ? "." : parsed.manifest.workspace
  );
  try {
    await requireGitWorkspace(workspaceRoot);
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
  const initialized = await initializeStoredTaskRecord({
    runRoot,
    manifest: parsed.manifest,
    manifestHash: parsed.manifestHash
  });
  if (initialized.status !== "ok") {
    return { status: "failed", reason: initialized.reason, message: initialized.message };
  }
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
      workspaceRoot,
      runRoot,
      runId,
      taskRecord: initialized,
      allowlist: { commands: initialized.meta.commandMappings },
      requiredEvidenceIds: initialized.packet.requiredEvidenceIds,
      pathPolicy: {
        allowedPathPatterns: parsed.manifest.constraints?.allowedPaths ?? [],
        forbiddenPathPatterns: parsed.manifest.constraints?.forbiddenPaths ?? []
      }
    }
  };
}
