import { lstat, mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { OpenObligationsSummary } from "../../core/open-obligations-summary.js";
import type { ProofObligationLedger } from "../../core/proof-ledger.js";
import type { Verdict, VerdictStatus } from "../../contracts/base/types.js";
import {
  buildCompletionGateResultOutput,
  buildCompletionGateHookOutput,
  parseCompletionGateHookPayload,
  type CompletionGateDecision,
  type CompletionGateRepair
} from "../../contracts/hooks/completion-gate-contracts.js";
import type { CompletionGateResultOutput } from "../../contracts/hooks/completion-gate-contracts.js";
import { decideCompletionGate } from "../../runtime/completion-gate/decision.js";
import { completionDiagnostics } from "../../runtime/completion-gate/diagnostics.js";
import { completionProgress, describeCompletionRepair, hasCompletionProgress } from "../../runtime/completion-gate/progress.js";
import { WORKSPACE_CONFIG_DIR, WORKSPACE_CONFIG_PATHS } from "../../contracts/base/workspace-config.js";
import { EVIDENCE_MANIFEST_MAX_FILE_BYTES } from "../../contracts/sidecar/evidence-manifest-contracts.js";
import { captureFile } from "../sidecar-file/capture.js";
import { runSidecarCli } from "../sidecar-file/cli.js";
import { advanceCompletionProgress, readCompletionProgress, startCompletionProgress } from "./progress.js";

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
  /** Run identity is copied only from the summary produced by this judgement. */
  runId?: string;
  /** Existing evidence IDs from the run's verdict and ledger, or the explicit fallback. */
  evidenceIdentity: string[];
  stopRepair?: CompletionGateRepair;
};

async function missingInput(path: string): Promise<boolean> {
  try {
    await lstat(path);
    return false;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT";
  }
}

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

function collectEvidenceIds(value: unknown, ids: Set<string>): void {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return;
  const record = value as Record<string, unknown>;

  if (Array.isArray(record.evidence)) {
    for (const evidence of record.evidence) {
      if (evidence !== null && typeof evidence === "object" && !Array.isArray(evidence)) {
        const id = (evidence as Record<string, unknown>).id;
        if (typeof id === "string" && id.length > 0) ids.add(id);
      }
    }
  }
  if (Array.isArray(record.obligations)) {
    for (const obligation of record.obligations) {
      if (obligation !== null && typeof obligation === "object" && !Array.isArray(obligation)) {
        const evidenceIds = (obligation as Record<string, unknown>).evidenceIds;
        if (Array.isArray(evidenceIds)) {
          for (const id of evidenceIds) {
            if (typeof id === "string" && id.length > 0) ids.add(id);
          }
        }
      }
    }
  }
  const registry = record.evidenceRegistry;
  if (registry !== null && typeof registry === "object" && !Array.isArray(registry)) {
    const items = (registry as Record<string, unknown>).items;
    if (Array.isArray(items)) {
      for (const item of items) {
        if (item !== null && typeof item === "object" && !Array.isArray(item)) {
          const id = (item as Record<string, unknown>).id;
          if (typeof id === "string" && id.length > 0) ids.add(id);
        }
      }
    }
  }
  if (Array.isArray(record.evidenceBindings)) {
    for (const binding of record.evidenceBindings) {
      if (binding === null || typeof binding !== "object" || Array.isArray(binding)) continue;
      const bindingRecord = binding as Record<string, unknown>;
      const evidenceId = bindingRecord.evidenceId;
      if (typeof evidenceId === "string" && evidenceId.length > 0) ids.add(evidenceId);
      const evidenceIds = bindingRecord.evidenceIds;
      if (Array.isArray(evidenceIds)) {
        for (const id of evidenceIds) {
          if (typeof id === "string" && id.length > 0) ids.add(id);
        }
      }
    }
  }
}

async function readArtifact<T>(outputDir: string, artifactPath: string | undefined): Promise<T | null> {
  return artifactPath === undefined ? null : readJsonFile<T>(join(outputDir, artifactPath));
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
  sessionId?: string;
  advertiseRepair?: true;
}): Promise<CompletionGateResult> {
  const workspaceRoot = resolve(input.workspaceRoot);
  const inputPath = join(workspaceRoot, WORKSPACE_CONFIG_PATHS.judgeInput);
  const manifestPath = join(workspaceRoot, WORKSPACE_CONFIG_PATHS.evidenceManifest);

  if (await missingInput(inputPath)) {
    return {
      decision: { decision: "allow", reasonCode: "not_configured" },
      verdictStatus: null,
      evidenceIdentity: []
    };
  }

  // A generated configuration carries its own pack beside the manifest, so the gate resolves norms
  // from the workspace under judgement. A workspace naming a shipped pack has no `norm-packs` here
  // and resolves against the package instead — `loadNormProfileSource` throws rather than falling
  // back, so which root is used has to be decided before the call, not discovered by failing.
  const configDir = join(workspaceRoot, WORKSPACE_CONFIG_DIR);
  const workspacePackRoot = await directoryExists(join(configDir, "norm-packs")) ? configDir : null;
  const previous = input.sessionId !== undefined && input.stopHookActive
    ? await readCompletionProgress(workspaceRoot, input.sessionId) : undefined;
  const captureInput = () => captureFile(workspaceRoot, WORKSPACE_CONFIG_PATHS.judgeInput,
    EVIDENCE_MANIFEST_MAX_FILE_BYTES, { paths: [], sources: Object.create(null), limits: {} });
  const captured = input.sessionId !== undefined ? await captureInput() : undefined;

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
    const verdict = await readArtifact<Verdict>(outputDir, run.result.artifactPaths.verdict);
    const ledger = await readArtifact<ProofObligationLedger>(outputDir, run.result.artifactPaths.ledger);
    const current = verdict !== null && ledger !== null && verdict.runId === ledger.runId &&
      verdict.runId === summary?.runId && verdict.status === run.result.verdictStatus ? { verdict, ledger } : undefined;
    const diagnostics = current && summary ? completionDiagnostics(current.verdict, current.ledger, summary) : undefined;
    const judgement = { verdictStatus: run.result.verdictStatus, summary, diagnostics };
    let decision = decideCompletionGate({
      judgement,
      stopHookActive: input.stopHookActive,
      canContinue: previous !== undefined
    });
    let stopRepair: CompletionGateRepair | undefined;
    if (input.sessionId !== undefined) {
      const after = captured && "hash" in captured && decision.decision === "block" && current
        ? await captureInput() : undefined;
      const progress = current && captured && "hash" in captured && after && "hash" in after &&
        captured.hash === after.hash ? completionProgress(current.verdict, current.ledger, after.hash) : undefined;
      if (!input.stopHookActive) {
        const generation = await startCompletionProgress(workspaceRoot, input.sessionId, progress ?? null);
        if (input.advertiseRepair && generation && progress) stopRepair = describeCompletionRepair(generation, 1, progress);
      } else if (previous !== undefined) {
        const improved = progress !== undefined && hasCompletionProgress(previous.progress, progress);
        const recorded = await advanceCompletionProgress(workspaceRoot, input.sessionId, previous, improved ? progress : null);
        if (decision.decision === "block" && (!improved || !recorded)) {
          decision = { decision: "allow", reasonCode: "already_blocked_once" };
        } else if (input.advertiseRepair && decision.decision === "block" && improved && recorded) {
          stopRepair = describeCompletionRepair(previous.generation, previous.blocks + 1, progress);
        }
      }
    }
    const runId = summary !== null && typeof summary.runId === "string" && summary.runId.length > 0
      ? summary.runId
      : undefined;
    const ids = new Set<string>();
    collectEvidenceIds(verdict, ids);
    collectEvidenceIds(ledger, ids);

    return {
      decision,
      verdictStatus: run.result.verdictStatus,
      ...(runId === undefined ? {} : { runId }),
      evidenceIdentity: [...ids].sort(),
      ...(stopRepair === undefined ? {} : { stopRepair })
    };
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
  /** Emit the explicit versioned Stop result envelope instead of the default host response. */
  emitResult?: boolean;
};

/**
 * Runs the gate as a hook: payload on stdin, decision on stdout.
 *
 * Exit is always 0. The decision travels in the response body, and a non-zero exit would be read by
 * a host as the hook itself failing rather than as a judgement. An internal failure allows
 * completion and reports on stderr: a broken gate must not become an agent that cannot finish.
 */
export async function runCompletionGateHook(io: CompletionGateHookIo): Promise<void> {
  let defaultOutput: ReturnType<typeof buildCompletionGateHookOutput> = undefined;
  let explicitOutput: CompletionGateResultOutput | undefined;
  try {
    const inputText = await readStdin(io.stdin);
    let parsed: unknown;
    let invalidJson = false;
    try {
      parsed = JSON.parse(inputText);
    } catch {
      invalidJson = true;
      io.stderr.write("normproof completion gate received invalid JSON input\n");
      explicitOutput = buildCompletionGateResultOutput({
        decision: {
          decision: "unsupported",
          reasonCode: "invalid_input",
          reason: "The completion gate input was not valid JSON."
        },
        verdictStatus: null,
        evidenceIdentity: []
      });
    }
    if (!invalidJson) {
      const payload = parseCompletionGateHookPayload(parsed);
      const result = await runCompletionGate({
        workspaceRoot: payload.cwd ?? io.cwd,
        stopHookActive: payload.stopHookActive,
        ...(payload.sessionId === undefined ? {} : { sessionId: payload.sessionId }),
        ...(payload.advertiseRepair === true ? { advertiseRepair: true } : {})
      });
      defaultOutput = buildCompletionGateHookOutput(result.decision);
      explicitOutput = buildCompletionGateResultOutput({
        decision: result.decision,
        verdictStatus: result.verdictStatus,
        ...(result.runId === undefined ? {} : { runId: result.runId }),
        evidenceIdentity: result.evidenceIdentity,
        ...(result.stopRepair === undefined ? {} : { stopRepair: result.stopRepair })
      });
    }
  } catch (error) {
    io.stderr.write(
      `normproof completion gate could not run: ${error instanceof Error ? error.message : String(error)}\n`
    );
    explicitOutput = buildCompletionGateResultOutput({
      decision: {
        decision: "failed",
        reasonCode: "internal_error",
        reason: `The completion gate failed internally: ${error instanceof Error ? error.message : String(error)}`
      },
      verdictStatus: null,
      evidenceIdentity: []
    });
  }

  const output = io.emitResult === true ? explicitOutput : defaultOutput;
  if (output !== undefined) {
    io.stdout.write(`${JSON.stringify(output)}\n`);
  }
}

export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<void> {
  await runCompletionGateHook({
    stdin: process.stdin,
    stdout: process.stdout,
    stderr: process.stderr,
    cwd: process.cwd(),
    emitResult: argv.includes("--emit-result")
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  });
}
