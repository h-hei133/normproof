import assert from "node:assert/strict";
import { constants as fsConstants } from "node:fs";
import { access, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  InstalledProcess,
  cleanupInstalledProcesses,
  createAndInspectArchive,
  externalCommandDeadlineMs,
  gitStatus,
  installArchive,
  repositoryRoot
} from "../package/installed-package-support.js";

/**
 * NormProof judging NormProof, through the command it ships.
 *
 * The package acceptance harness proves the archive holds the right files and that each tier responds.
 * This proves what an archive cannot: that the **installed** command, resolving the norm packs the
 * archive ships, reaches the same verdict over this repository as the source path does.
 *
 * That is the claim worth dogfooding. A shipped binary whose answer depended on how it was invoked
 * would be a proof surface with two truths, and `AGENTS.md` requires a judgement to be reachable from a
 * single stateless invocation over a workspace. Agreement between the two invocations is the assertion.
 *
 * What this replaced: the installed *supervisor* workflow — attach, session leases, descendant reaping,
 * publication recovery, and PTY bytes. Decision D2 retired that transport, and a dogfood of a retired
 * transport measures a capability the product line no longer claims. The supervisor source and its
 * source-level tests are untouched; what went is its installed surface.
 */

const scenarioDeadlineMs = 120_000;
const workspaces = new Set<string>();

type JudgeRun = {
  code: number | null;
  output: string;
  verdictStatus: string;
  obligationIds: string[];
};

type Verdict = {
  status: string;
  obligations: { id: string; status: string }[];
};

/**
 * Runs one judgement over this repository and reads the artifacts it wrote.
 *
 * Artifacts land under the harness root rather than in `.normproof/out`, because a dogfood that dirties
 * the workspace it judges cannot then assert the workspace was left alone.
 */
async function judge(input: {
  executable: string;
  args: readonly string[];
  outputDir: string;
  environment: NodeJS.ProcessEnv;
  label: string;
}): Promise<JudgeRun> {
  await mkdir(input.outputDir, { recursive: true });
  const child = new InstalledProcess(
    input.executable,
    [
      ...input.args,
      ".normproof/judge-input.json",
      input.outputDir,
      "--evidence-manifest",
      ".normproof/evidence-manifest.json"
    ],
    repositoryRoot,
    input.environment
  );
  child.child.stdin.end();
  const status = await child.wait(scenarioDeadlineMs);
  assert.equal(status.signal, null, `${input.label} was signalled`);

  const verdict = JSON.parse(await readFile(join(input.outputDir, "verdict.json"), "utf8")) as Verdict;

  return {
    code: status.code,
    output: `${child.stdout()}${child.stderr()}`,
    verdictStatus: verdict.status,
    obligationIds: verdict.obligations.map((obligation) => obligation.id).sort()
  };
}

/** Runs one installed subcommand with a host-style payload on stdin. */
async function hook(input: {
  bin: string;
  args: readonly string[];
  payload: unknown;
  environment: NodeJS.ProcessEnv;
}): Promise<{ code: number | null; stdout: string; stderr: string }> {
  const child = new InstalledProcess(input.bin, input.args, repositoryRoot, input.environment);
  child.child.stdin.end(`${JSON.stringify(input.payload)}\n`);
  const status = await child.wait(scenarioDeadlineMs);
  assert.equal(status.signal, null, `installed ${input.args.join(" ")} was signalled`);
  return { code: status.code, stdout: child.stdout(), stderr: child.stderr() };
}

/** A proposed write to this repository, in the shape a host reports one. */
function writePayload(relativePath: string): unknown {
  return {
    cwd: repositoryRoot,
    tool_name: "Write",
    tool_input: { file_path: join(repositoryRoot, relativePath), content: "export const value = 1;\n" }
  };
}

async function main(): Promise<void> {
  assert.equal(process.platform, "linux", "installed workflow acceptance currently requires Linux");
  const beforeStatus = await gitStatus();
  const startedAt = Date.now();
  const root = await mkdtemp(join(tmpdir(), "normproof-installed-workflow-"));
  workspaces.add(root);
  const npmEnvironment = {
    ...process.env,
    NPM_CONFIG_CACHE: join(root, "npm-cache"),
    NPM_CONFIG_AUDIT: "false",
    NPM_CONFIG_FUND: "false"
  };
  // `--trace-deprecation` turns a deprecated call inside the shipped tree into visible output, so the
  // assertions below can require that the installed command emits none.
  const installedEnvironment = { ...process.env, NODE_OPTIONS: "--trace-deprecation" };

  let summary: Record<string, unknown> | undefined;
  let executionFailure: unknown;

  try {
    const archive = await createAndInspectArchive(root, npmEnvironment);
    const installation = await installArchive(root, archive.archivePath, npmEnvironment);

    // The judgement this repository runs on itself, through the command a consumer installs. This
    // repository's `.normproof/` declares no pack of its own, so the profile resolves from the installed
    // package — the only check that the shipped `norm-packs/*/profile.json` entry is usable.
    const installed = await judge({
      executable: installation.bin,
      args: ["judge"],
      outputDir: join(root, "installed out"),
      environment: installedEnvironment,
      label: "installed judgement"
    });

    // The same judgement from source, for comparison. Nothing else in the suite compares the two.
    const source = await judge({
      executable: process.execPath,
      args: ["--import", "tsx", "src/adapters/sidecar-file/cli.ts"],
      outputDir: join(root, "source out"),
      environment: installedEnvironment,
      label: "source judgement"
    });

    assert.equal(
      installed.verdictStatus,
      source.verdictStatus,
      `installed and source verdicts disagree: ${installed.verdictStatus} vs ${source.verdictStatus}`
    );
    assert.equal(installed.code, source.code, "installed and source exit codes disagree");
    assert.deepEqual(
      installed.obligationIds,
      source.obligationIds,
      "installed and source evaluated different obligations"
    );
    assert.ok(installed.obligationIds.length > 0, "this repository's pack produced no obligations");

    for (const artifact of ["verdict.json", "ledger.json", "open-obligations-summary.json"]) {
      await access(join(root, "installed out", artifact), fsConstants.R_OK);
    }

    // A deprecated call or a leaked listener inside the shipped tree is a defect a consumer meets before
    // anything else, and neither is visible from a source run alone.
    assert.doesNotMatch(installed.output, /DeprecationWarning/, "installed judgement emitted a deprecation warning");
    assert.doesNotMatch(installed.output, /MaxListenersExceededWarning|Possible EventEmitter memory leak/);

    // The write gate, applied to this repository's own declared rules through the shipped binary. A
    // denial has to name the path, because a refusal without a repair path produces an agent that
    // retries the same write.
    const denied = await hook({
      bin: installation.bin,
      args: ["gate", "write"],
      payload: writePayload("src/engine/proof/closures/verdict-v2.ts"),
      environment: installedEnvironment
    });
    assert.equal(denied.code, 0, `installed write gate failed: ${denied.stderr}`);
    const deniedDecision = JSON.parse(denied.stdout) as {
      hookSpecificOutput?: { permissionDecision?: unknown; permissionDecisionReason?: unknown };
    };
    assert.equal(deniedDecision.hookSpecificOutput?.permissionDecision, "deny");
    assert.match(String(deniedDecision.hookSpecificOutput?.permissionDecisionReason), /verdict-v2\.ts/);

    const allowed = await hook({
      bin: installation.bin,
      args: ["gate", "write"],
      payload: writePayload("src/engine/proof/closures/verdict-sealing.ts"),
      environment: installedEnvironment
    });
    assert.equal(allowed.code, 0);
    assert.doesNotMatch(
      allowed.stdout,
      /"permissionDecision"\s*:\s*"deny"/,
      "the installed write gate denied an ordinary write to this repository"
    );

    // The completion gate over the same repository. Its decision must agree with the verdict the judge
    // reached: a proven workspace may not be blocked, and an unproven one must be blocked with a reason.
    const stopped = await hook({
      bin: installation.bin,
      args: ["gate", "stop"],
      payload: { cwd: repositoryRoot, stop_hook_active: false },
      environment: installedEnvironment
    });
    assert.equal(stopped.code, 0, `installed completion gate failed: ${stopped.stderr}`);
    const decision = stopped.stdout.trim().length === 0
      ? null
      : (JSON.parse(stopped.stdout) as { decision?: unknown; reason?: unknown });
    const proven = installed.verdictStatus === "proven" || installed.verdictStatus === "partial";
    if (proven) {
      assert.equal(decision?.decision, undefined, "the completion gate blocked a proven workspace");
    } else {
      assert.equal(decision?.decision, "block", "the completion gate allowed an unproven workspace");
      assert.match(String(decision?.reason), /blocking obligations are still open/);
    }

    // Re-entrancy: a second Stop after a block must yield, or an agent that cannot close the remaining
    // gap is trapped. The host reports it and the gate is required to honour it.
    const reentrant = await hook({
      bin: installation.bin,
      args: ["gate", "stop"],
      payload: { cwd: repositoryRoot, stop_hook_active: true },
      environment: installedEnvironment
    });
    assert.equal(reentrant.code, 0);
    assert.equal(reentrant.stdout.trim(), "", "the completion gate blocked a re-entrant Stop");

    summary = {
      archiveEntries: archive.record.entryCount,
      verdictStatus: installed.verdictStatus,
      exitCode: installed.code,
      obligationCount: installed.obligationIds.length,
      installedMatchesSource: true,
      completionGateBlocked: !proven,
      durationMs: Date.now() - startedAt,
      boundedResources: { scenarioDeadlineMs, externalCommandDeadlineMs }
    };
  } catch (error) {
    executionFailure = error;
  }

  const processSettlements = await Promise.allSettled([cleanupInstalledProcesses()]);
  const workspaceSettlements: PromiseSettledResult<void>[] = processSettlements[0]?.status === "fulfilled"
    ? await Promise.allSettled([...workspaces].map(async (workspace) => {
      workspaces.delete(workspace);
      await rm(workspace, { recursive: true, force: true });
    }))
    : [];
  const afterStatus = await gitStatus();
  const failures = [
    ...(executionFailure === undefined ? [] : [executionFailure]),
    ...processSettlements
      .filter((settlement): settlement is PromiseRejectedResult => settlement.status === "rejected")
      .map(({ reason }) => reason),
    ...workspaceSettlements
      .filter((settlement): settlement is PromiseRejectedResult => settlement.status === "rejected")
      .map(({ reason }) => reason),
    ...(afterStatus === beforeStatus ? [] : [new Error("dogfood changed repository state")])
  ];
  if (failures.length > 0) throw new AggregateError(failures, "installed workflow acceptance failed");
  assert.ok(summary);
  process.stdout.write(`${JSON.stringify(summary)}\n`);
}

await main();
