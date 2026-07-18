import { afterEach, describe, expect, it } from "vitest";
import { execFile } from "node:child_process";
import { copyFile, mkdtemp, mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import {
  resolveInternalProfileResourceRoot
} from "../../../src/adapters/cli-supervisor/internal-attach/profile-resource-root.js";
import {
  initializeInternalTaskInput,
  preflightInternalTaskInput
} from "../../../src/adapters/cli-supervisor/internal-attach/task-input.js";
import { restoreSessionProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/restore.js";
import { refreshDurableProjection } from "../../../src/adapters/cli-supervisor/session-lifecycle/durable-refresh.js";
import { createSession, markAttached } from "../../../src/adapters/cli-supervisor/session.js";

const execFileAsync = promisify(execFile);
const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("internal profile resource root", () => {
  it("resolves the same profile source outside the repository working directory", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "normproof-profile-root-"));
    const unrelated = await mkdtemp(join(tmpdir(), "normproof-profile-cwd-"));
    roots.push(workspace, unrelated);
    await execFileAsync("git", ["init", "-q"], { cwd: workspace });
    const manifestPath = join(workspace, "config", "task.json");
    await mkdir(dirname(manifestPath), { recursive: true });
    await writeFile(manifestPath, `${JSON.stringify({
      version: "0.5",
      taskId: "run_profile_root",
      mode: "software-dev",
      goal: "Confirm stable profile resources.",
      workspace: "..",
      allowsMutation: true,
      verification: { required: true, commands: [[process.execPath, "-e", "process.exit(0)"]] },
      constraints: { allowedPaths: ["**"], forbiddenPaths: [] }
    })}\n`);
    const profileResourceRoot = await resolveInternalProfileResourceRoot();
    const previous = process.cwd();
    process.chdir(unrelated);
    try {
      const preflight = await preflightInternalTaskInput(manifestPath, { profileResourceRoot });
      expect(preflight.status).toBe("ok");
      if (preflight.status !== "ok") return;
      expect(preflight.value.normContext.profile.sourceSelector).toBe("software-completion-v0");
      expect(preflight.value.profileResourceRoot).toBe(await realpath(profileResourceRoot));
      const missingRoot = join(unrelated, "missing-profile-assets");
      expect(await preflightInternalTaskInput(manifestPath, {
        profileResourceRoot: missingRoot
      })).toEqual({
        status: "failed",
        reason: "profile_resource_root_invalid",
        message: "profile resource root is unavailable or invalid"
      });
    } finally {
      process.chdir(previous);
    }
  });

  it("uses one root for restore and live refresh and detects source changes", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "normproof-profile-live-"));
    const resources = await mkdtemp(join(tmpdir(), "normproof-profile-assets-"));
    const unrelated = await mkdtemp(join(tmpdir(), "normproof-profile-reattach-"));
    roots.push(workspace, resources, unrelated);
    await execFileAsync("git", ["init", "-q"], { cwd: workspace });
    const canonicalRoot = await resolveInternalProfileResourceRoot();
    const profileDir = join(resources, "norm-packs", "software-completion-v0");
    const profilePath = join(profileDir, "profile.json");
    await mkdir(profileDir, { recursive: true });
    await copyFile(
      join(canonicalRoot, "norm-packs", "software-completion-v0", "profile.json"),
      profilePath
    );
    const manifestPath = join(workspace, "config", "task.json");
    await mkdir(dirname(manifestPath), { recursive: true });
    await writeFile(manifestPath, `${JSON.stringify({
      version: "0.5",
      taskId: "run_profile_live",
      mode: "software-dev",
      goal: "Confirm live profile resources.",
      workspace: "..",
      allowsMutation: true,
      verification: { required: true, commands: [[process.execPath, "-e", "process.exit(0)"]] },
      constraints: { allowedPaths: ["**"], forbiddenPaths: [] }
    })}\n`);
    const preflight = await preflightInternalTaskInput(manifestPath, {
      profileResourceRoot: resources
    });
    expect(preflight.status).toBe("ok");
    if (preflight.status !== "ok") return;
    const loaded = await initializeInternalTaskInput(preflight.value);
    expect(loaded.status).toBe("ok");
    if (loaded.status !== "ok") return;

    const previous = process.cwd();
    process.chdir(unrelated);
    try {
      expect(await restoreSessionProjection({
        runRoot: loaded.value.runRoot,
        runId: loaded.value.runId,
        taskManifestHash: loaded.value.manifestHash,
        allowedCommandIds: loaded.value.activeRunBinding.allowedCommandIds,
        expectedNormContext: loaded.value.normContext,
        profileResourceRoot: loaded.value.profileResourceRoot
      } as Parameters<typeof restoreSessionProjection>[0])).toMatchObject({
        status: "failed",
        reason: "active_run_binding_missing"
      });
      expect(await restoreSessionProjection({
        runRoot: loaded.value.runRoot,
        runId: loaded.value.runId,
        taskManifestHash: loaded.value.manifestHash,
        allowedCommandIds: loaded.value.activeRunBinding.allowedCommandIds,
        expectedNormContext: loaded.value.normContext,
        activeRunBinding: loaded.value.activeRunBinding
      } as Parameters<typeof restoreSessionProjection>[0])).toMatchObject({
        status: "failed",
        reason: "profile_resource_root_missing"
      });
      const restored = await restoreSessionProjection({
        runRoot: loaded.value.runRoot,
        runId: loaded.value.runId,
        taskManifestHash: loaded.value.manifestHash,
        allowedCommandIds: loaded.value.activeRunBinding.allowedCommandIds,
        expectedNormContext: loaded.value.normContext,
        activeRunBinding: loaded.value.activeRunBinding,
        profileResourceRoot: loaded.value.profileResourceRoot
      });
      expect(restored.status).toBe("ok");
      const session = markAttached(createSession({
        runId: loaded.value.runId,
        runRoot: loaded.value.runRoot,
        agentCommand: ["node", "agent.js"],
        activeRunBinding: loaded.value.activeRunBinding,
        profileResourceRoot: loaded.value.profileResourceRoot
      }));
      expect((await refreshDurableProjection(session)).status).toBe("ok");
      await writeFile(profilePath, "{}\n");
      expect(await refreshDurableProjection(session)).toMatchObject({
        status: "failed",
        reason: "norm_profile_source_changed"
      });
    } finally {
      process.chdir(previous);
    }
  });
});
