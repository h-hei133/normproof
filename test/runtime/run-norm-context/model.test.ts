import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { parseTaskManifest } from "../../../src/manifest/task-manifest.js";
import {
  confirmRunNormContextSource,
  resolveRunNormContext
} from "../../../src/runtime/run-norm-context/index.js";

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture() {
  const rootDir = await mkdtemp(join(tmpdir(), "normproof-run-norm-context-"));
  roots.push(rootDir);
  const sourcePath = join(rootDir, "norm-packs", "software-completion-v0", "profile.json");
  await mkdir(dirname(sourcePath), { recursive: true });
  const source = await readFile(
    join(process.cwd(), "norm-packs", "software-completion-v0", "profile.json"),
    "utf8"
  );
  await writeFile(sourcePath, source);
  return { rootDir, sourcePath };
}

function manifest(input: {
  enforcementMode?: "blocking" | "shadow";
  required?: boolean;
  commands?: string[][];
} = {}) {
  return parseTaskManifest(JSON.stringify({
    version: "0.5",
    taskId: "run_norm_context",
    normProfile: "software-completion-v0",
    mode: "software-dev",
    ...(input.enforcementMode !== undefined
      ? { enforcementMode: input.enforcementMode }
      : {}),
    goal: "Verify a software task.",
    workspace: ".",
    allowsMutation: true,
    verification: {
      required: input.required ?? true,
      commands: input.commands ?? [[process.execPath, "-e", "process.exit(0)"]]
    }
  }));
}

describe("immutable run norm context", () => {
  it("binds exact source and compiled inputs while excluding enforcement from identity", async () => {
    const { rootDir, sourcePath } = await fixture();
    const enforced = await resolveRunNormContext({
      rootDir,
      manifest: manifest({ enforcementMode: "blocking" }),
      manifestHash: "a".repeat(64)
    });
    const reporting = await resolveRunNormContext({
      rootDir,
      manifest: manifest({ enforcementMode: "shadow" }),
      manifestHash: "b".repeat(64)
    });

    expect(enforced.manifestHash).not.toBe(reporting.manifestHash);
    expect(enforced.normContextIdentity).toBe(reporting.normContextIdentity);
    expect(enforced.compiledObligationsFingerprint).toBe(reporting.compiledObligationsFingerprint);
    expect(enforced.requiredEvidenceIds).toContain("final_answer");
    expect(enforced.requiredEvidenceIds).toContain("verification_exit_code");
    expect(enforced.requiredEvidenceIds).toEqual([...enforced.requiredEvidenceIds].sort());
    expect(enforced.profile.sourceIdentity).toBe(
      "norm-packs/software-completion-v0/profile.json"
    );
    expect(enforced.verificationPlan.requiredFinalCommandIds).toHaveLength(1);
    expect(enforced.verificationPlan.requiredFinalCommandIds[0]).toMatch(/^verify_[a-f0-9]{64}$/);
    expect(enforced.verificationPlan.commandIds).toEqual(
      enforced.verificationPlan.requiredFinalCommandIds
    );
    expect(enforced).toMatchObject({ proofEvidence: false, proofTruth: false });

    await writeFile(sourcePath, (await readFile(sourcePath, "utf8")).replace(
      "Software Completion Norm v0",
      "Software Completion Norm changed"
    ));
    const changed = await resolveRunNormContext({
      rootDir,
      manifest: manifest({ enforcementMode: "blocking" }),
      manifestHash: "a".repeat(64)
    });
    expect(changed.profile.sourceFingerprint).not.toBe(enforced.profile.sourceFingerprint);
    expect(changed.normContextIdentity).not.toBe(enforced.normContextIdentity);
    expect(await confirmRunNormContextSource({ rootDir, context: enforced })).toMatchObject({
      status: "failed",
      reason: "norm_profile_source_changed"
    });
  });

  it("keeps optional allowlisted commands out of the required final command list", async () => {
    const { rootDir } = await fixture();
    const context = await resolveRunNormContext({
      rootDir,
      manifest: manifest({ required: false }),
      manifestHash: "c".repeat(64)
    });

    expect(context.verificationPlan.commandIds).toHaveLength(1);
    expect(context.verificationPlan.requiredFinalCommandIds).toEqual([]);
  });

  it("rejects required verification without a required final command", async () => {
    const { rootDir } = await fixture();

    await expect(resolveRunNormContext({
      rootDir,
      manifest: manifest({ required: true, commands: [] }),
      manifestHash: "d".repeat(64)
    })).rejects.toThrow(/required final command/);
  });
});
