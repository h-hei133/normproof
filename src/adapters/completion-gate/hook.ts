import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { OpenObligationsSummary } from "../../core/open-obligations-summary.js";
import type { VerdictStatus } from "../../contracts/base/types.js";
import {
  buildCompletionGateHookOutput,
  parseCompletionGateHookPayload,
  type CompletionGateDecision
} from "../../contracts/hooks/completion-gate-contracts.js";
import { decideCompletionGate } from "../../runtime/completion-gate/decision.js";
import { WORKSPACE_CONFIG_DIR, WORKSPACE_CONFIG_PATHS } from "../../contracts/base/workspace-config.js";
import { runSidecarCli } from "../sidecar-file/cli.js";

/**
 * Completion gate: the `Stop` hook entry point.
 *
 * A host agent runs this when it believes it is finished. The gate judges the workspace and either
 * lets the agent stop or blocks it, returning the open obligations as structured feedback.
 *
 * This is an adapter. It maps a host payload to a judgement and a judgement to a host decision; it
 * decides no proof truth. Continuous integration re-judges independently, so the gate is a fast path
 * rather than the authority.
 */

/**
 * Configuration a workspace declares to opt into the gate.
 *
 * Re-exported from the one owner of the layout rather than restated, for the same reason the write
 * gate does: `normproof init` writes these paths, and a second literal here is how a generated
 * configuration ends up somewhere the reader does not look.
 */
export const COMPLETION_GATE_CONFIG_DIR = WORKSPACE_CONFIG_DIR;

export type CompletionGateResult = {
  decision: CompletionGateDecision;
  /** Verdict the judge reached, or null when it could not reach one. */
  verdictStatus: VerdictStatus | null;
};

async function directoryExists(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

async function readJsonFile<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as T;
  } catch {
    return null;
  }
}

/**
 * Judges a workspace and returns the gate decision.
 *
 * Artifacts are written to a temporary directory and removed. The gate reads a verdict; it is not
 * the owner of any durable record, and leaving proof artifacts behind on every agent turn would put
 * unowned files in the user's workspace.
 */
export async function runCompletionGate(input: {
  workspaceRoot: string;
  stopHookActive: boolean;
}): Promise<CompletionGateResult> {
  const workspaceRoot = resolve(input.workspaceRoot);
  const inputPath = join(workspaceRoot, WORKSPACE_CONFIG_PATHS.judgeInput);
  const manifestPath = join(workspaceRoot, WORKSPACE_CONFIG_PATHS.evidenceManifest);

  const configured = await readJsonFile<unknown>(inputPath);
  if (configured === null) {
    return { decision: { decision: "allow", reasonCode: "not_configured" }, verdictStatus: null };
  }

  // A generated configuration carries its own pack beside the manifest, so the gate resolves norms
  // from the workspace under judgement. A workspace naming a shipped pack has no `norm-packs` here
  // and resolves against the package instead — `loadNormProfileSource` throws rather than falling
  // back, so which root is used has to be decided before the call, not discovered by failing.
  const configDir = join(workspaceRoot, WORKSPACE_CONFIG_DIR);
  const workspacePackRoot = await directoryExists(join(configDir, "norm-packs")) ? configDir : null;

  const outputDir = await mkdtemp(join(tmpdir(), "normproof-completion-gate-"));
  try {
    const run = await runSidecarCli({
      inputPath,
      outputDir,
      evidenceManifestPath: manifestPath,
      ...(workspacePackRoot === null ? {} : { profileRootDir: workspacePackRoot })
    });

    const summary = run.result.verdictStatus === null
      ? null
      : await readJsonFile<OpenObligationsSummary>(join(outputDir, "open-obligations-summary.json"));

    const decision = decideCompletionGate({
      judgement: { verdictStatus: run.result.verdictStatus, summary },
      stopHookActive: input.stopHookActive
    });

    return { decision, verdictStatus: run.result.verdictStatus };
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
}

async function readStdin(stream: NodeJS.ReadStream): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8"));
  }
  return Buffer.concat(chunks).toString("utf8");
}

export type CompletionGateHookIo = {
  stdin: NodeJS.ReadStream;
  stdout: { write(text: string): unknown };
  stderr: { write(text: string): unknown };
  cwd: string;
};

/**
 * Runs the gate as a hook: payload on stdin, decision on stdout.
 *
 * Exit is always 0. The decision travels in the response body, and a non-zero exit would be read by
 * a host as the hook itself failing rather than as a judgement. An internal failure allows
 * completion and reports on stderr: a broken gate must not become an agent that cannot finish.
 */
export async function runCompletionGateHook(io: CompletionGateHookIo): Promise<void> {
  let decision: CompletionGateDecision;
  try {
    const payload = parseCompletionGateHookPayload(JSON.parse(await readStdin(io.stdin)));
    const result = await runCompletionGate({
      workspaceRoot: payload.cwd ?? io.cwd,
      stopHookActive: payload.stopHookActive
    });
    decision = result.decision;
  } catch (error) {
    io.stderr.write(
      `normproof completion gate could not run: ${error instanceof Error ? error.message : String(error)}\n`
    );
    decision = { decision: "allow", reasonCode: "could_not_judge" };
  }

  const output = buildCompletionGateHookOutput(decision);
  if (output !== undefined) {
    io.stdout.write(`${JSON.stringify(output)}\n`);
  }
}

export async function main(): Promise<void> {
  await runCompletionGateHook({
    stdin: process.stdin,
    stdout: process.stdout,
    stderr: process.stderr,
    cwd: process.cwd()
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  });
}
