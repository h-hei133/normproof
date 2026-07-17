import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseTaskManifest } from "../../../src/manifest/task-manifest.js";
import { resolveRunNormContext } from "../../../src/runtime/run-norm-context/index.js";
import {
  loadStoredRunNormContext,
  storeRunNormContext
} from "../../../src/runtime/run-norm-context/store.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture() {
  const workspace = await mkdtemp(join(tmpdir(), "normproof-run-norm-store-"));
  roots.push(workspace);
  const profilePath = join(workspace, "norm-packs", "software-completion-v0", "profile.json");
  await mkdir(dirname(profilePath), { recursive: true });
  await writeFile(profilePath, await readFile(
    join(process.cwd(), "norm-packs", "software-completion-v0", "profile.json"),
    "utf8"
  ));
  const manifest = parseTaskManifest(JSON.stringify({
    version: "0.5",
    taskId: "run_norm_store",
    mode: "software-dev",
    goal: "Store immutable norm context.",
    workspace: ".",
    allowsMutation: true,
    verification: { required: true, commands: [[process.execPath, "-e", "process.exit(0)"]] }
  }));
  const context = await resolveRunNormContext({
    rootDir: workspace,
    manifest,
    manifestHash: "a".repeat(64)
  });
  const runRoot = join(workspace, ".normproof", "runs", manifest.taskId);
  await mkdir(runRoot, { recursive: true });
  return { runRoot, context };
}

describe("stored run norm context", () => {
  it("stores complete canonical content and reuses only an exact match", async () => {
    const { runRoot, context } = await fixture();
    expect(await storeRunNormContext({ runRoot, context })).toMatchObject({
      status: "ok",
      reused: false,
      proofEvidence: false,
      proofTruth: false
    });
    expect(await storeRunNormContext({ runRoot, context })).toMatchObject({
      status: "ok",
      reused: true
    });
    const loaded = await loadStoredRunNormContext({ runRoot, runId: context.runId });
    expect(loaded).toMatchObject({ status: "ok", context });

    const conflict = { ...context, manifestHash: "b".repeat(64) };
    expect(await storeRunNormContext({ runRoot, context: conflict })).toMatchObject({
      status: "failed",
      reason: "run_norm_context_conflict"
    });
  });

  it("fails closed for partial, tampered, unexpected, and cross-run content", async () => {
    const { runRoot, context } = await fixture();
    const directory = join(runRoot, "run-norm-context");
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, "context.json"), "{\"runId\":\"partial\"}\n");
    expect(await loadStoredRunNormContext({ runRoot, runId: context.runId })).toMatchObject({
      status: "failed",
      reason: "run_norm_context_invalid"
    });

    await rm(directory, { recursive: true, force: true });
    await storeRunNormContext({ runRoot, context });
    const path = join(directory, "context.json");
    const stored = JSON.parse(await readFile(path, "utf8"));
    stored.requiredEvidenceIds = [];
    await writeFile(path, `${JSON.stringify(stored)}\n`);
    expect(await loadStoredRunNormContext({ runRoot, runId: context.runId })).toMatchObject({
      status: "failed",
      reason: "run_norm_context_invalid"
    });

    await writeFile(path, `${JSON.stringify(context)}\n`);
    await writeFile(join(directory, "extra.json"), "{}\n");
    expect(await loadStoredRunNormContext({ runRoot, runId: context.runId })).toMatchObject({
      status: "failed",
      reason: "run_norm_context_ambiguous"
    });
    await rm(join(directory, "extra.json"));
    expect(await loadStoredRunNormContext({ runRoot, runId: "another_run" })).toMatchObject({
      status: "failed",
      reason: "run_norm_context_run_mismatch"
    });
  });
});
