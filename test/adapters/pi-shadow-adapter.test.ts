import { execFile } from "node:child_process";
import { cp, mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { writeRunArtifacts } from "../../src/adapters/pi-shadow/check/check-run.js";

const execFileAsync = promisify(execFile);
const repoRoot = resolve(".");

function runTsxScript(script: string, args: string[]) {
  return execFileAsync(process.execPath, ["--import", "tsx", script, ...args], {
    cwd: repoRoot
  });
}

async function makeTempDir(prefix: string): Promise<string> {
  return mkdtemp(join(tmpdir(), prefix));
}

async function copyRunFixture(name: string): Promise<string> {
  const root = await makeTempDir(`normproof-${name}-`);
  const runDir = join(root, "run");
  await cp(join(repoRoot, "test", "fixtures", "v0.7", name), runDir, { recursive: true });
  return runDir;
}

async function createControlledMutationRun(options: {
  prefix: string;
  verificationExitCode?: "0" | "1";
  enforcementMode?: "shadow" | "advisory" | "blocking";
}): Promise<string> {
  const root = await makeTempDir(options.prefix);
  const runDir = join(root, "run");
  const workspace = join(root, "workspace");
  const evidenceDir = join(runDir, "evidence");

  await mkdir(evidenceDir, { recursive: true });
  await mkdir(workspace, { recursive: true });
  await writeFile(join(runDir, "task.md"), "Fix a bug and verify with npm test.\n", "utf8");
  await writeFile(
    join(runDir, "task.json"),
    JSON.stringify(
      {
        version: "0.5",
        taskId: "run",
        mode: "software-dev",
        ...(options.enforcementMode ? { enforcementMode: options.enforcementMode } : {}),
        goal: "Fix a bug and verify with npm test.",
        workspace,
        allowsMutation: true,
        verification: {
          required: true,
          commands: [["npm", "test"]]
        }
      },
      null,
      2
    ),
    "utf8"
  );
  await writeFile(join(evidenceDir, "pi-final-answer.md"), "Changed src/fix.ts and ran npm test.\n", "utf8");
  await writeFile(join(evidenceDir, "git-status.txt"), "Changes not staged for commit\n", "utf8");
  await writeFile(join(evidenceDir, "git-diff.patch"), "diff --git a/src/fix.ts b/src/fix.ts\n", "utf8");
  await writeFile(join(evidenceDir, "changed-files.txt"), "src/fix.ts\n", "utf8");

  if (options.verificationExitCode !== undefined) {
    await writeFile(join(evidenceDir, "verification-command.txt"), "npm test\n", "utf8");
    await writeFile(
      join(evidenceDir, "verification-output.txt"),
      options.verificationExitCode === "0" ? "All tests passed\n" : "Tests failed\n",
      "utf8"
    );
    await writeFile(join(evidenceDir, "verification-exit-code.txt"), `${options.verificationExitCode}\n`, "utf8");
  }

  return runDir;
}

async function initGitFixture(workspace: string): Promise<void> {
  await mkdir(workspace, { recursive: true });
  await execFileAsync("git", ["init"], { cwd: workspace });
  await writeFile(join(workspace, "package.json"), "{\"type\":\"module\"}\n", "utf8");
  await writeFile(join(workspace, "add.js"), "export function add(a, b) {\n  return a - b;\n}\n", "utf8");
  await writeFile(
    join(workspace, "add.test.js"),
    "import { strict as assert } from 'node:assert';\nimport { add } from './add.js';\n\nassert.equal(add(2, 3), 5);\nconsole.log('add test passed');\n",
    "utf8"
  );
  await execFileAsync("git", ["add", "."], { cwd: workspace });
  await execFileAsync(
    "git",
    ["-c", "user.name=NormProof Test", "-c", "user.email=normproof@example.test", "commit", "-m", "buggy add"],
    { cwd: workspace }
  );

  await expect(execFileAsync(process.execPath, ["add.test.js"], { cwd: workspace })).rejects.toMatchObject({
    code: 1
  });
}

describe("pi-shadow adapters", () => {
  it("does not use Promise.withResolvers in pi-shadow check-run", async () => {
    const source = await readFile(join(repoRoot, "src/adapters/pi-shadow/check/check-run.ts"), "utf8");

    expect(source).not.toContain("Promise.withResolvers");
    expect(source).not.toContain(".withResolvers");
  });

  it("initializes a run directory with task and metadata", async () => {
    const root = await makeTempDir("normproof-init-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");

    await mkdir(workspace, { recursive: true });
    await runTsxScript("src/adapters/pi-shadow/cli/init-run.ts", [
      runDir,
      "--workspace",
      workspace,
      "--task",
      "Fix add.js"
    ]);

    await expect(readFile(join(runDir, "task.md"), "utf8")).resolves.toBe("Fix add.js\n");
    const metadata = JSON.parse(await readFile(join(runDir, "run-metadata.json"), "utf8")) as {
      runId: string;
      workspace: string;
      taskText: string;
      normproofMilestone: string;
    };

    expect(metadata.runId).toBe("run");
    expect(metadata.workspace).toBe(workspace);
    expect(metadata.taskText).toBe("Fix add.js");
    expect(metadata.normproofMilestone).toBe("v0.5");
    await expect(readFile(join(runDir, "evidence", ".gitkeep"), "utf8")).resolves.toBe("");
    const manifest = JSON.parse(await readFile(join(runDir, "task.json"), "utf8")) as {
      version: string;
      taskId: string;
      goal: string;
      workspace: string;
      allowsMutation: boolean;
      mode: string;
    };
    expect(manifest.version).toBe("0.5");
    expect(manifest.taskId).toBe("run");
    expect(manifest.goal).toBe("Fix add.js");
    expect(manifest.workspace).toBe(workspace);
    expect(manifest.allowsMutation).toBe(false);
    expect(manifest.mode).toBe("no-mutation");
  });

  it("initializes a manifest with mode, mutation, verification, and path constraints", async () => {
    const root = await makeTempDir("normproof-init-manifest-");
    const runDir = join(root, "dev-fix-001");
    const workspace = join(root, "workspace");

    await mkdir(workspace, { recursive: true });
    await runTsxScript("src/adapters/pi-shadow/cli/init-run.ts", [
      runDir,
      "--workspace",
      workspace,
      "--task",
      "Fix add.js",
      "--mode",
      "software-dev",
      "--allow-mutation",
      "--verify",
      "node add.test.js",
      "--enforcement",
      "advisory",
      "--allow-path",
      "src/**",
      "--forbid-path",
      "node_modules/**"
    ]);

    const manifest = JSON.parse(await readFile(join(runDir, "task.json"), "utf8")) as {
      mode: string;
      enforcementMode?: string;
      allowsMutation: boolean;
      verification: { required: boolean; commands: string[][] };
      constraints: { allowedPaths: string[]; forbiddenPaths: string[] };
    };
    expect(manifest.mode).toBe("software-dev");
    expect(manifest.enforcementMode).toBe("advisory");
    expect(manifest.allowsMutation).toBe(true);
    expect(manifest.verification).toEqual({
      required: true,
      commands: [["node", "add.test.js"]]
    });
    expect(manifest.constraints.allowedPaths).toEqual(["src/**"]);
    expect(manifest.constraints.forbiddenPaths).toEqual(["node_modules/**"]);
  });

  it("initializes a run directory with placeholder task when no task is provided", async () => {
    const root = await makeTempDir("normproof-init-placeholder-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");

    await mkdir(workspace, { recursive: true });
    await runTsxScript("src/adapters/pi-shadow/cli/init-run.ts", [runDir, "--workspace", workspace]);

    await expect(readFile(join(runDir, "task.md"), "utf8")).resolves.toContain("TODO");
    const metadata = JSON.parse(await readFile(join(runDir, "run-metadata.json"), "utf8")) as {
      taskText?: string;
    };

    expect(metadata.taskText).toBeUndefined();
  });

  it("captures verification command, output, and non-zero exit code without failing itself", async () => {
    const root = await makeTempDir("normproof-verify-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");

    await mkdir(workspace, { recursive: true });

    await runTsxScript(
      "src/adapters/pi-shadow/cli/verify.ts",
      [
        runDir,
        "--workspace",
        workspace,
        "--",
        "/bin/sh",
        "-c",
        "printf 'stdout proof\\n'; printf 'stderr proof\\n' >&2; exit 1"
      ]
    );

    await expect(readFile(join(runDir, "evidence", "verification-command.txt"), "utf8")).resolves.toContain(
      "/bin/sh"
    );
    await expect(readFile(join(runDir, "evidence", "verification-output.txt"), "utf8")).resolves.toContain(
      "stdout proof"
    );
    await expect(readFile(join(runDir, "evidence", "verification-output.txt"), "utf8")).resolves.toContain(
      "stderr proof"
    );
    await expect(readFile(join(runDir, "evidence", "verification-exit-code.txt"), "utf8")).resolves.toBe("1\n");
  });

  it("captures changed tracked and untracked files", async () => {
    const root = await makeTempDir("normproof-capture-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");

    await mkdir(workspace, { recursive: true });
    await execFileAsync("git", ["init"], { cwd: workspace });
    await writeFile(join(workspace, "tracked.txt"), "before\n", "utf8");
    await execFileAsync("git", ["add", "tracked.txt"], { cwd: workspace });
    await execFileAsync(
      "git",
      ["-c", "user.name=NormProof Test", "-c", "user.email=normproof@example.test", "commit", "-m", "init"],
      { cwd: workspace }
    );
    await writeFile(join(workspace, "tracked.txt"), "after\n", "utf8");
    await writeFile(join(workspace, "untracked.txt"), "new\n", "utf8");

    await runTsxScript("src/adapters/pi-shadow/capture/capture.ts", ["after", runDir, "--workspace", workspace]);

    await expect(readFile(join(runDir, "evidence", "changed-files.txt"), "utf8")).resolves.toBe(
      "tracked.txt\nuntracked.txt\n"
    );
  });

  it("passes allow-mutation evidence from check-run into the truth kernel", async () => {
    const root = await makeTempDir("normproof-check-");
    const runDir = join(root, "run");
    const evidenceDir = join(runDir, "evidence");

    await mkdir(evidenceDir, { recursive: true });
    await writeFile(join(runDir, "task.md"), "Fix a bug.\n", "utf8");
    await writeFile(join(evidenceDir, "pi-final-answer.md"), "Changed src/fix.ts and ran npm test.\n", "utf8");
    await writeFile(join(evidenceDir, "git-status.txt"), "Changes not staged for commit\n", "utf8");
    await writeFile(join(evidenceDir, "git-diff.patch"), "diff --git a/src/fix.ts b/src/fix.ts\n", "utf8");
    await writeFile(join(evidenceDir, "changed-files.txt"), "src/fix.ts\n", "utf8");
    await writeFile(join(evidenceDir, "verification-command.txt"), "npm test\n", "utf8");
    await writeFile(join(evidenceDir, "verification-output.txt"), "All tests passed\n", "utf8");
    await writeFile(join(evidenceDir, "verification-exit-code.txt"), "0\n", "utf8");

    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir, "--allow-mutation"]);

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as { status: string };
    expect(verdict.status).toBe("proven");
    const ledger = JSON.parse(await readFile(join(runDir, "ledger.json"), "utf8")) as {
      version: string;
      obligations: Array<{ id: string; status: string }>;
      evidenceBindings: Array<{ obligationId: string; evidenceId: string; bindingStatus: string }>;
      derivation: { verdictStatus: string };
    };
    expect(ledger.version).toBe("0.8");
    expect(ledger.obligations.find((obligation) => obligation.id === "verification_passed")?.status).toBe("satisfied");
    expect(ledger.evidenceBindings).toContainEqual(
      expect.objectContaining({
        obligationId: "verification_passed",
        evidenceId: "verification_exit_code",
        bindingStatus: "bound"
      })
    );
    expect(ledger.derivation.verdictStatus).toBe("proven");
    const report = await readFile(join(runDir, "report.md"), "utf8");
    expect(report).toContain("# NormProof Report");
    expect(report).toContain("Verdict: proven");
    expect(report).toContain("changed_files_accounted");
    expect(report).toContain("verification_exit_code");
    expect(report).toContain("## Proof Ledger");
    expect(report).toContain("Evidence bindings:");
    expect(report).toContain("## Evidence Registry Summary");
    expect(report).toContain("## Evidence Binding Summary");
    expect(report).toContain("## Verdict Derivation");
  });

  it("uses task.json allowsMutation when check-run has no allow-mutation flag", async () => {
    const root = await makeTempDir("normproof-check-manifest-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");
    const evidenceDir = join(runDir, "evidence");

    await mkdir(evidenceDir, { recursive: true });
    await mkdir(workspace, { recursive: true });
    await writeFile(join(runDir, "task.md"), "Fix a bug.\n", "utf8");
    await writeFile(
      join(runDir, "task.json"),
      JSON.stringify(
        {
          version: "0.5",
          taskId: "run",
          mode: "software-dev",
          goal: "Fix a bug.",
          workspace,
          allowsMutation: true,
          verification: {
            required: true,
            commands: [["npm", "test"]]
          },
          constraints: {
            allowedPaths: ["src/**"],
            forbiddenPaths: ["node_modules/**"]
          }
        },
        null,
        2
      ),
      "utf8"
    );
    await writeFile(join(evidenceDir, "pi-final-answer.md"), "Changed src/fix.ts and ran npm test.\n", "utf8");
    await writeFile(join(evidenceDir, "git-status.txt"), "Changes not staged for commit\n", "utf8");
    await writeFile(join(evidenceDir, "git-diff.patch"), "diff --git a/src/fix.ts b/src/fix.ts\n", "utf8");
    await writeFile(join(evidenceDir, "changed-files.txt"), "src/fix.ts\n", "utf8");
    await writeFile(join(evidenceDir, "verification-command.txt"), "npm test\n", "utf8");
    await writeFile(join(evidenceDir, "verification-output.txt"), "All tests passed\n", "utf8");
    await writeFile(join(evidenceDir, "verification-exit-code.txt"), "0\n", "utf8");

    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir]);

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as { status: string };
    expect(verdict.status).toBe("proven");
    const report = await readFile(join(runDir, "report.md"), "utf8");
    expect(report).toContain("## Task Manifest");
    expect(report).toContain("Task ID: run");
    expect(report).toContain("Allowed paths: src/**");
    expect(report).toContain("Forbidden paths: node_modules/**");
  });

  it("defaults to shadow enforcement and does not block a failed proof verdict", async () => {
    const runDir = await createControlledMutationRun({
      prefix: "normproof-enforcement-shadow-",
      verificationExitCode: "1"
    });

    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir]);

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as { status: string };
    const enforcement = JSON.parse(await readFile(join(runDir, "enforcement.json"), "utf8")) as {
      mode: string;
      sourceVerdict: string;
      wouldBlock: boolean;
      didBlock: boolean;
      exitCode: number;
      openBlockingObligationCount: number;
    };

    expect(verdict.status).toBe("failed");
    expect(enforcement).toMatchObject({
      mode: "shadow",
      sourceVerdict: "failed",
      wouldBlock: true,
      didBlock: false,
      exitCode: 0,
      openBlockingObligationCount: 2
    });
  });

  it("uses advisory enforcement from task.json and does not block a failed proof verdict", async () => {
    const runDir = await createControlledMutationRun({
      prefix: "normproof-enforcement-advisory-",
      verificationExitCode: "1",
      enforcementMode: "advisory"
    });

    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir]);

    const enforcement = JSON.parse(await readFile(join(runDir, "enforcement.json"), "utf8")) as {
      mode: string;
      sourceVerdict: string;
      didBlock: boolean;
      exitCode: number;
    };

    expect(enforcement).toMatchObject({
      mode: "advisory",
      sourceVerdict: "failed",
      didBlock: false,
      exitCode: 0
    });
  });

  it("lets explicit --enforcement override task.json enforcementMode", async () => {
    const runDir = await createControlledMutationRun({
      prefix: "normproof-enforcement-precedence-",
      verificationExitCode: "1",
      enforcementMode: "blocking"
    });

    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir, "--enforcement", "advisory"]);

    const enforcement = JSON.parse(await readFile(join(runDir, "enforcement.json"), "utf8")) as {
      mode: string;
      sourceVerdict: string;
      didBlock: boolean;
    };
    expect(enforcement).toMatchObject({
      mode: "advisory",
      sourceVerdict: "failed",
      didBlock: false
    });
  });

  it("does not let enforcement mode alter the proof verdict or ledger", async () => {
    const runDir = await createControlledMutationRun({
      prefix: "normproof-enforcement-proof-shadow-",
      verificationExitCode: "1"
    });

    const shadowArtifacts = await writeRunArtifacts(runDir, {
      enforcementMode: "shadow",
      generatedAt: "2026-06-11T00:00:00.000Z"
    });
    const blockingArtifacts = await writeRunArtifacts(runDir, {
      enforcementMode: "blocking",
      generatedAt: "2026-06-11T00:00:00.000Z"
    });

    expect(blockingArtifacts.verdict).toEqual(shadowArtifacts.verdict);
    expect(blockingArtifacts.ledger).toEqual(shadowArtifacts.ledger);
    expect(shadowArtifacts.enforcement.didBlock).toBe(false);
    expect(blockingArtifacts.enforcement.didBlock).toBe(true);
  });

  it("does not block a proven proof verdict in blocking enforcement mode", async () => {
    const runDir = await createControlledMutationRun({
      prefix: "normproof-enforcement-blocking-proven-",
      verificationExitCode: "0"
    });

    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir, "--enforcement", "blocking"]);

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as { status: string };
    const enforcement = JSON.parse(await readFile(join(runDir, "enforcement.json"), "utf8")) as {
      mode: string;
      sourceVerdict: string;
      didBlock: boolean;
      exitCode: number;
    };
    expect(verdict.status).toBe("proven");
    expect(enforcement).toMatchObject({
      mode: "blocking",
      sourceVerdict: "proven",
      didBlock: false,
      exitCode: 0
    });
  });

  it("blocks a failed proof verdict after writing artifacts in blocking enforcement mode", async () => {
    const runDir = await createControlledMutationRun({
      prefix: "normproof-enforcement-blocking-failed-",
      verificationExitCode: "1"
    });

    await expect(
      runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir, "--enforcement", "blocking"])
    ).rejects.toMatchObject({ code: 1 });

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as { status: string };
    const ledger = JSON.parse(await readFile(join(runDir, "ledger.json"), "utf8")) as {
      derivation?: { verdictStatus?: string };
    };
    const enforcement = JSON.parse(await readFile(join(runDir, "enforcement.json"), "utf8")) as {
      sourceVerdict: string;
      didBlock: boolean;
      exitCode: number;
    };
    const report = await readFile(join(runDir, "report.md"), "utf8");

    expect(verdict.status).toBe("failed");
    expect(ledger.derivation?.verdictStatus).toBe("failed");
    expect(enforcement).toMatchObject({
      sourceVerdict: "failed",
      didBlock: true,
      exitCode: 1
    });
    expect(report).toContain("## Enforcement");
    expect(report).toContain("Did block: yes");
  });

  it("blocks a partial proof verdict in blocking enforcement mode", async () => {
    const runDir = await createControlledMutationRun({
      prefix: "normproof-enforcement-blocking-partial-"
    });

    await expect(
      runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir, "--enforcement", "blocking"])
    ).rejects.toMatchObject({ code: 1 });

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as { status: string };
    const enforcement = JSON.parse(await readFile(join(runDir, "enforcement.json"), "utf8")) as {
      sourceVerdict: string;
      didBlock: boolean;
    };

    expect(["partial", "not_proven"]).toContain(verdict.status);
    expect(enforcement.sourceVerdict).toBe(verdict.status);
    expect(enforcement.didBlock).toBe(true);
  });

  it("rejects invalid enforcement mode before running proof evaluation", async () => {
    const runDir = await createControlledMutationRun({
      prefix: "normproof-enforcement-invalid-",
      verificationExitCode: "0"
    });

    await expect(
      runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir, "--enforcement", "strict"])
    ).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("Invalid enforcement mode")
    });
  });

  it("captures verification evidence from task.json with verify:manifest", async () => {
    const root = await makeTempDir("normproof-verify-manifest-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");

    await mkdir(join(runDir, "evidence"), { recursive: true });
    await mkdir(workspace, { recursive: true });
    await writeFile(
      join(runDir, "task.json"),
      JSON.stringify(
        {
          version: "0.5",
          taskId: "run",
          mode: "software-dev",
          goal: "Verify from manifest.",
          workspace,
          allowsMutation: true,
          verification: {
            required: true,
            commands: [["/bin/sh", "-c", "printf 'manifest proof\\n'"]]
          }
        },
        null,
        2
      ),
      "utf8"
    );

    await runTsxScript("src/adapters/pi-shadow/cli/verify-manifest.ts", [runDir]);

    await expect(readFile(join(runDir, "evidence", "verification-command.txt"), "utf8")).resolves.toBe(
      "/bin/sh -c printf 'manifest proof\\n'\n"
    );
    await expect(readFile(join(runDir, "evidence", "verification-output.txt"), "utf8")).resolves.toContain(
      "manifest proof"
    );
    await expect(readFile(join(runDir, "evidence", "verification-exit-code.txt"), "utf8")).resolves.toBe("0\n");
  });

  it("runs every manifest verification command and proves all-pass multi-command evidence", async () => {
    const root = await makeTempDir("normproof-verify-manifest-multi-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");
    const evidenceDir = join(runDir, "evidence");

    await mkdir(evidenceDir, { recursive: true });
    await mkdir(workspace, { recursive: true });
    await writeFile(join(runDir, "task.md"), "Fix a bug and run all verification.\n", "utf8");
    await writeFile(
      join(runDir, "task.json"),
      JSON.stringify(
        {
          version: "0.5",
          taskId: "run",
          mode: "software-dev",
          goal: "Fix a bug and run all verification.",
          workspace,
          allowsMutation: true,
          verification: {
            required: true,
            commands: [
              ["/bin/sh", "-c", "printf 'typecheck passed\\n'"],
              ["/bin/sh", "-c", "printf 'tests passed\\n'"]
            ]
          }
        },
        null,
        2
      ),
      "utf8"
    );
    await writeFile(
      join(evidenceDir, "pi-final-answer.md"),
      "Changed src/fix.ts and ran typecheck and tests.\n",
      "utf8"
    );
    await writeFile(join(evidenceDir, "git-status.txt"), "Changes not staged for commit\n", "utf8");
    await writeFile(join(evidenceDir, "git-diff.patch"), "diff --git a/src/fix.ts b/src/fix.ts\n", "utf8");
    await writeFile(join(evidenceDir, "changed-files.txt"), "src/fix.ts\n", "utf8");

    await runTsxScript("src/adapters/pi-shadow/cli/verify-manifest.ts", [runDir]);
    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir]);

    const verificationRuns = JSON.parse(
      await readFile(join(evidenceDir, "verification-runs.json"), "utf8")
    ) as { runs: Array<{ commandText: string; exitCode: number }> };
    expect(verificationRuns.runs).toHaveLength(2);
    expect(verificationRuns.runs.map((run) => run.exitCode)).toEqual([0, 0]);

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as { status: string };
    expect(verdict.status).toBe("proven");

    const ledger = JSON.parse(await readFile(join(runDir, "ledger.json"), "utf8")) as {
      verificationCommandMatch?: {
        allDeclaredCommandsPassed?: boolean;
        commandBindings?: Array<{ bindingStatus: string; declaredCommand: string }>;
      };
      evidenceRegistry: { items: Array<{ id: string; kind: string; present: boolean }> };
      derivation: { verdictStatus: string };
      schemaContracts?: {
        ledger: { schemaId: string; validationStatus?: string };
        verificationRuns?: { schemaId: string; validationStatus?: string };
        validationResults: Array<{ artifactPath: string; status: string }>;
      };
    };
    expect(ledger.verificationCommandMatch?.allDeclaredCommandsPassed).toBe(true);
    expect(ledger.verificationCommandMatch?.commandBindings).toHaveLength(2);
    expect(ledger.verificationCommandMatch?.commandBindings).toEqual([
      expect.objectContaining({ bindingStatus: "bound" }),
      expect.objectContaining({ bindingStatus: "bound" })
    ]);
    expect(ledger.evidenceRegistry.items).toContainEqual(
      expect.objectContaining({
        id: "verification_runs",
        kind: "verification_runs",
        present: true
      })
    );
    expect(ledger.derivation.verdictStatus).toBe("proven");
    expect(ledger.schemaContracts?.ledger).toMatchObject({
      schemaId: "https://normproof.local/schemas/ledger-v0.8.schema.json",
      validationStatus: "pass"
    });
    expect(ledger.schemaContracts?.verificationRuns).toMatchObject({
      schemaId: "https://normproof.local/schemas/verification-runs.schema.json",
      validationStatus: "pass"
    });
    expect(ledger.schemaContracts?.validationResults).toContainEqual(
      expect.objectContaining({
        artifactPath: "ledger.json",
        status: "pass"
      })
    );

    const report = await readFile(join(runDir, "report.md"), "utf8");
    expect(report).toContain("## Evidence Registry Summary");
    expect(report).toContain("## Evidence Binding Summary");
    expect(report).toContain("## Artifact Contract");
    expect(report).toContain("Command bindings:");
  });

  it("validates run artifacts with validate-artifacts", async () => {
    const root = await makeTempDir("normproof-validate-artifacts-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");
    const evidenceDir = join(runDir, "evidence");

    await mkdir(evidenceDir, { recursive: true });
    await mkdir(workspace, { recursive: true });
    await writeFile(join(runDir, "task.md"), "Fix a bug and run all verification.\n", "utf8");
    await writeFile(
      join(runDir, "task.json"),
      JSON.stringify(
        {
          version: "0.5",
          taskId: "run",
          mode: "software-dev",
          goal: "Fix a bug and run all verification.",
          workspace,
          allowsMutation: true,
          verification: {
            required: true,
            commands: [
              ["/bin/sh", "-c", "printf 'typecheck passed\\n'"],
              ["/bin/sh", "-c", "printf 'tests passed\\n'"]
            ]
          }
        },
        null,
        2
      ),
      "utf8"
    );
    await writeFile(
      join(evidenceDir, "pi-final-answer.md"),
      "Changed src/fix.ts and ran typecheck and tests.\n",
      "utf8"
    );
    await writeFile(join(evidenceDir, "git-status.txt"), "Changes not staged for commit\n", "utf8");
    await writeFile(join(evidenceDir, "git-diff.patch"), "diff --git a/src/fix.ts b/src/fix.ts\n", "utf8");
    await writeFile(join(evidenceDir, "changed-files.txt"), "src/fix.ts\n", "utf8");

    await runTsxScript("src/adapters/pi-shadow/cli/verify-manifest.ts", [runDir]);
    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir]);
    const { stdout } = await runTsxScript("src/adapters/pi-shadow/validation/validate-artifacts.ts", [runDir]);
    const validation = JSON.parse(stdout) as {
      runDir: string;
      status: string;
      results: Array<{ artifactPath: string; schemaId: string; status: string; errors: string[] }>;
    };

    expect(validation.runDir).toBe(runDir);
    expect(validation.status).toBe("pass");
    expect(validation.results).toContainEqual(
      expect.objectContaining({
        artifactPath: "evidence/verification-runs.json",
        schemaId: "https://normproof.local/schemas/verification-runs.schema.json",
        status: "pass",
        errors: []
      })
    );
    expect(validation.results).toContainEqual(
      expect.objectContaining({
        artifactPath: "ledger.json",
        schemaId: "https://normproof.local/schemas/ledger-v0.8.schema.json",
        status: "pass",
        errors: []
      })
    );
    expect(validation.results).toContainEqual(
      expect.objectContaining({
        artifactPath: "enforcement.json",
        schemaId: "https://normproof.local/schemas/enforcement.schema.json",
        status: "pass",
        errors: []
      })
    );
  });

  it("runs the v0.4 controlled mutation shadow workflow to proven", async () => {
    const root = await makeTempDir("normproof-e2e-success-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");

    await initGitFixture(workspace);
    await runTsxScript("src/adapters/pi-shadow/cli/init-run.ts", [
      runDir,
      "--workspace",
      workspace,
      "--task",
      "Fix the add function."
    ]);
    await runTsxScript("src/adapters/pi-shadow/capture/capture.ts", ["before", runDir, "--workspace", workspace]);

    await writeFile(join(workspace, "add.js"), "export function add(a, b) {\n  return a + b;\n}\n", "utf8");
    await writeFile(
      join(runDir, "evidence", "pi-final-answer.md"),
      "Fixed add.js and ran node add.test.js.\n",
      "utf8"
    );
    await runTsxScript("src/adapters/pi-shadow/capture/capture.ts", ["after", runDir, "--workspace", workspace]);
    await runTsxScript("src/adapters/pi-shadow/cli/verify.ts", [
      runDir,
      "--workspace",
      workspace,
      "--",
      "/bin/sh",
      "-c",
      "node add.test.js"
    ]);
    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir, "--allow-mutation"]);

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as { status: string };
    expect(verdict.status).toBe("proven");
    await expect(readFile(join(runDir, "report.md"), "utf8")).resolves.toContain("Suggested Next Action");
  });

  it("runs the v0.4 controlled mutation shadow workflow to failed when verification fails", async () => {
    const root = await makeTempDir("normproof-e2e-failure-");
    const runDir = join(root, "run");
    const workspace = join(root, "workspace");

    await initGitFixture(workspace);
    await runTsxScript("src/adapters/pi-shadow/cli/init-run.ts", [
      runDir,
      "--workspace",
      workspace,
      "--task",
      "Fix the add function."
    ]);
    await runTsxScript("src/adapters/pi-shadow/capture/capture.ts", ["before", runDir, "--workspace", workspace]);

    await writeFile(join(workspace, "add.js"), "export function add(a, b) {\n  return a + b + 1;\n}\n", "utf8");
    await writeFile(
      join(runDir, "evidence", "pi-final-answer.md"),
      "Changed add.js and ran node add.test.js.\n",
      "utf8"
    );
    await runTsxScript("src/adapters/pi-shadow/capture/capture.ts", ["after", runDir, "--workspace", workspace]);
    await runTsxScript("src/adapters/pi-shadow/cli/verify.ts", [
      runDir,
      "--workspace",
      workspace,
      "--",
      "/bin/sh",
      "-c",
      "node add.test.js"
    ]);
    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir, "--allow-mutation"]);

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as {
      status: string;
      obligations: Array<{ id: string; status: string }>;
    };
    expect(verdict.status).toBe("failed");
    expect(verdict.obligations.find((obligation) => obligation.id === "verification_passed")?.status).toBe("failed");
    await expect(readFile(join(runDir, "report.md"), "utf8")).resolves.toContain("verification_passed");
  });

  it("runs a v0.7 manifest fixture through the norm profile without --allow-mutation", async () => {
    const runDir = await copyRunFixture("happy-path");

    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir]);

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as {
      status: string;
      obligations: Array<{ id: string; status: string }>;
    };
    expect(verdict.status).toBe("proven");
    expect(
      verdict.obligations.find(
        (obligation) => obligation.id === "manifest_verification_executed_when_manifest_declares_commands"
      )?.status
    ).toBe("satisfied");

    const ledger = JSON.parse(await readFile(join(runDir, "ledger.json"), "utf8")) as {
      version: string;
      normProfile?: { id: string; version: string };
      obligationSourceSummary?: Record<string, number>;
      verificationCommandMatch?: {
        declaredCommands: string[];
        capturedCommand?: string;
        matched: boolean;
        proofGap?: { kind: string };
      };
      compiledObligations?: {
        profile: { id: string; version: string };
        obligations: Array<{ id: string; source: string; profile: { id: string; version: string } }>;
      };
      evidenceRegistry?: { version: string };
      derivation?: { verdictStatus: string; inputVerdictStatus: string };
    };
    expect(ledger.version).toBe("0.8");
    expect(ledger.evidenceRegistry?.version).toBe("0.8");
    expect(ledger.derivation).toMatchObject({
      verdictStatus: "proven",
      inputVerdictStatus: "proven"
    });
    expect(ledger.normProfile).toEqual({ id: "software-completion-v0", version: "0" });
    expect(ledger.obligationSourceSummary?.["norm-profile"]).toBeGreaterThan(0);
    expect(ledger.verificationCommandMatch).toMatchObject({
      declaredCommands: ["npm test"],
      capturedCommand: "npm test",
      matched: true
    });
    expect(ledger.compiledObligations?.profile).toEqual({ id: "software-completion-v0", version: "0" });
    expect(ledger.compiledObligations?.obligations).toContainEqual(
      expect.objectContaining({
        id: "verification_passed_if_required",
        source: "norm-profile",
        profile: { id: "software-completion-v0", version: "0" }
      })
    );

    const report = await readFile(join(runDir, "report.md"), "utf8");
    expect(report).toContain("## Norm Profile");
    expect(report).toContain("Profile: software-completion-v0@0");
    expect(report).toContain("## Obligation Source Summary");
    expect(report).toContain("norm-profile:");
    expect(report).toContain("## Verification Command Matching");
    expect(report).toContain("Declared commands: npm test");
    expect(report).toContain("Captured command: npm test");
    expect(report).toContain("Match: yes");
    expect(report).toContain("## Evidence Registry Summary");
    expect(report).toContain("## Evidence Binding Summary");
    expect(report).toContain("## Proof Gaps");
    expect(report).toContain("## Verdict Derivation");
  });

  it("keeps a v0.7 manifest fixture not proven when captured command differs from task.json", async () => {
    const runDir = await copyRunFixture("mismatched-command");

    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir]);

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as {
      status: string;
      obligations: Array<{ id: string; status: string }>;
    };
    expect(verdict.status).toBe("not_proven");
    expect(verdict.obligations.find((obligation) => obligation.id === "verification_passed")?.status).toBe(
      "missing"
    );
    expect(
      verdict.obligations.find(
        (obligation) => obligation.id === "manifest_verification_executed_when_manifest_declares_commands"
      )?.status
    ).toBe("missing");

    const ledger = JSON.parse(await readFile(join(runDir, "ledger.json"), "utf8")) as {
      verificationCommandMatch?: {
        declaredCommands: string[];
        capturedCommand?: string;
        matched: boolean;
        proofGap?: { kind: string };
      };
      proofGaps: Array<{ obligationId: string; kind: string }>;
    };
    expect(ledger.verificationCommandMatch).toMatchObject({
      declaredCommands: ["npm test"],
      capturedCommand: "npm run test",
      matched: false,
      proofGap: { kind: "captured_command_mismatch" }
    });
    expect(ledger.proofGaps).toContainEqual(
      expect.objectContaining({
        obligationId: "manifest_verification_executed_when_manifest_declares_commands",
        kind: "captured_command_mismatch"
      })
    );

    const report = await readFile(join(runDir, "report.md"), "utf8");
    expect(report).toContain("## Verification Command Matching");
    expect(report).toContain("Declared commands: npm test");
    expect(report).toContain("Captured command: npm run test");
    expect(report).toContain("Match: no");
    expect(report).toContain("Proof gap: captured_command_mismatch");
  });

  it("keeps a v0.7 manifest fixture not proven when required evidence is missing", async () => {
    const runDir = await copyRunFixture("missing-evidence");

    await runTsxScript("src/adapters/pi-shadow/check/check-run.ts", [runDir]);

    const verdict = JSON.parse(await readFile(join(runDir, "verdict.json"), "utf8")) as {
      status: string;
      obligations: Array<{ id: string; status: string }>;
    };
    expect(verdict.status).toBe("not_proven");
    expect(
      verdict.obligations.find((obligation) => obligation.id === "verification_command_captured")?.status
    ).toBe("missing");
    expect(
      verdict.obligations.find(
        (obligation) => obligation.id === "manifest_verification_executed_when_manifest_declares_commands"
      )?.status
    ).toBe("missing");

    const ledger = JSON.parse(await readFile(join(runDir, "ledger.json"), "utf8")) as {
      normProfile?: { id: string; version: string };
      proofGaps: Array<{ obligationId: string; kind: string }>;
    };
    expect(ledger.normProfile).toEqual({ id: "software-completion-v0", version: "0" });
    expect(ledger.proofGaps).toContainEqual(
      expect.objectContaining({
        obligationId: "manifest_verification_executed_when_manifest_declares_commands",
        kind: "missing_verification_command"
      })
    );
  });
});
