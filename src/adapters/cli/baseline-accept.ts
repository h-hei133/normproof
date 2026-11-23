import { join, resolve } from "node:path";
import { WORKSPACE_CONFIG_DIR, WORKSPACE_CONFIG_PATHS } from "../../contracts/base/workspace-config.js";
import { EVIDENCE_MANIFEST_MAX_FILE_BYTES, validateEvidenceManifest } from "../../contracts/sidecar/evidence-manifest-contracts.js";
import { parseBaseline, type Baseline, type BaselineMigration } from "../../contracts/proof/baseline.js";
import { classifyEvidenceFailure, type EvidenceFailureCause } from "../../contracts/proof/obligation-expression.js";
import { diagnosticText, isDiagnosticPath, type SourceLocation } from "../../engine/artifacts/diagnostics.js";
import { canonicalJsonValue, compareUnicodeCodeUnits } from "../../utils/canonical-json.js";
import { byteHash, captureFile } from "../sidecar-file/capture.js";
import { installBaseline, readBaselineSnapshot, type BaselineWriteResult } from "./baseline-store.js";
import { collectEvidence } from "../sidecar-file/evidence-collector.js";

/**
 * Writes the workspace's accepted baseline: the quantities a later judgement compares against.
 *
 * This exists because a bound the repository chose is a different claim from a bound the pack author
 * guessed. A pack can say "no worse than you accepted" only if something recorded what was accepted,
 * and this is that recording — `normproof baseline accept`.
 *
 * **It records; it decides nothing.** Like the gates, this maps facts to a file. It produces no
 * verdict, closes no obligation, and cannot be reached from `judge`: accepting a baseline is a
 * deliberate act whose review surface is the diff it produces, so writing one as a side effect of
 * judging would remove the only place a human sees the number change.
 *
 * **It refuses on an incomplete read.** Every measurement it records comes from a collector that
 * reports failed reads with a typed cause, and any such failure aborts the write. Recording a failed
 * read as an absent measurement would make an unjudged workspace look like a perfect improvement over
 * itself — the coercion `AGENTS.md` forbids.
 */
export type BaselineAcceptResult = { version: 2 } & (
  | { status: "written" | "replayed"; mutation: "written" | "none"; written: Baseline["values"]; path: string;
      baselineMigration: BaselineMigration; sourceSnapshot: string; baselineHash: string; previousBaselineHash: string | null }
  | { status: "failed" | "conflict" | "uncertain"; mutation: "none" | "written" | "uncertain"; failure: string;
      evidenceFailureCause?: EvidenceFailureCause; sourceDiagnostics?: SourceLocation[] }
  | { status: "declined"; mutation: "none"; declined: string }
);

function failure(message: string, cause?: EvidenceFailureCause, diagnostics: SourceLocation[] = []): BaselineAcceptResult {
  return {
    version: 2, status: "failed", mutation: "none", failure: message,
    ...(cause === undefined ? {} : { evidenceFailureCause: cause }),
    ...(diagnostics.length === 0 ? {} : { sourceDiagnostics: diagnostics })
  };
}

function declined(message: string): BaselineAcceptResult {
  return { version: 2, status: "declined", mutation: "none", declined: message };
}

/**
 * Runs `baseline accept` as a command: reports what was recorded, or why nothing was.
 *
 * The exit code separates three outcomes the operator acts on differently. Written is 0. A refusal
 * because a read failed is 1: the workspace has a problem to fix and the baseline is unchanged. A
 * decline because there is nothing to record is also 1, for the same reason `init` declines — a
 * script must not proceed believing a baseline now exists.
 */
export async function runBaselineAcceptCommand(
  argv: readonly string[],
  io: { stdout: { write(text: string): unknown }; stderr: { write(text: string): unknown } },
  cwd: string
): Promise<number> {
  if (argv.includes("--help") || argv.includes("-h")) {
    io.stdout.write(
      "normproof baseline accept — record the measurements a later judgement compares against\n\n" +
        "Reads the evidence this workspace declares and writes " +
        `${WORKSPACE_CONFIG_PATHS.baseline} with the quantities a \`baseline\` value term can read.\n` +
        "Produces no verdict and closes no obligation: it records what this workspace already has, so a\n" +
        "pack can say 'no worse than you accepted' instead of naming a number of its own.\n\n" +
        "Refuses, writing nothing, when any declared evidence could not be read.\n" +
        "Commit the file: it is part of the evidence a judgement reads.\n" +
        "Use --json to capture the versioned acceptance result, including stale module entries.\n"
    );
    return 0;
  }

  if (argv.some(arg => arg !== "--json")) {
    io.stderr.write("normproof baseline accept: expected only --json or --help\n");
    return 1;
  }
  const result = await runBaselineAccept({ workspaceRoot: cwd });
  if (argv.includes("--json")) {
    io.stdout.write(JSON.stringify(canonicalJsonValue(result), null, 2) + "\n");
    return "written" in result ? 0 : 1;
  }

  if ("declined" in result) {
    io.stderr.write(`\nNo baseline was recorded: ${result.declined}.\n`);
    return 1;
  }
  if ("failure" in result) {
    const cause = result.evidenceFailureCause ? ` [${result.evidenceFailureCause}]` : "";
    io.stderr.write(`\nBaseline accept ${result.status} (mutation: ${result.mutation})${cause}: ${result.failure}.\n`);
    for (const diagnostic of result.sourceDiagnostics ?? []) {
      io.stderr.write(`${diagnostic.path}:${diagnostic.line}:${diagnostic.column}: TypeScript syntactic diagnostic TS${diagnostic.code}.\n`);
    }
    return 1;
  }

  for (const [field, value] of Object.entries(result.written)) {
    io.stdout.write(`recorded ${field}: ${value}\n`);
  }
  io.stdout.write(
    `\nWrote ${result.path}. Commit it: a judgement reads it as evidence, and a change to it is the\n` +
      "diff that says this workspace accepted a new state.\n"
  );
  io.stdout.write(JSON.stringify({ version: result.version, baselineMigration: result.baselineMigration }) + "\n");
  return 0;
}

/**
 * Reads the declared evidence and projects the quantities a baseline records.
 *
 * The projection is deliberately narrow: only the facts the `baseline` value term can read are
 * recorded, so a baseline never carries a number no obligation can use. A field whose evidence entry
 * is not declared is simply absent rather than zero, and a declared entry that failed to read aborts
 * the whole write.
 */
export async function runBaselineAccept(input: { workspaceRoot: string }): Promise<BaselineAcceptResult> {
  const workspaceRoot = resolve(input.workspaceRoot);
  const configDir = join(workspaceRoot, WORKSPACE_CONFIG_DIR);
  const manifestCapture = await captureFile(workspaceRoot, WORKSPACE_CONFIG_PATHS.evidenceManifest,
    EVIDENCE_MANIFEST_MAX_FILE_BYTES, { paths: [], sources: {}, limits: {} });
  if ("failure" in manifestCapture) {
    return failure(`evidence manifest could not be read safely (${diagnosticText(manifestCapture.failure, 320)})`,
      classifyEvidenceFailure(manifestCapture.failure));
  }

  let manifest;
  try {
    manifest = validateEvidenceManifest(JSON.parse(manifestCapture.bytes.toString("utf8")));
  } catch {
    return failure("evidence manifest is invalid", "invalid");
  }

  if (resolve(configDir, manifest.workspace) !== workspaceRoot) return failure("manifest workspace does not match the accepting workspace");
  const declaredBaselines = manifest.entries.filter(entry => entry.source.kind === "baseline");
  for (const kind of ["file-set", "module-graph", "module-functions"] as const) {
    if (manifest.entries.filter(entry => entry.source.kind === kind).length > 1) {
      return failure(`multiple ${kind} sources are ambiguous for one accepted baseline`);
    }
  }
  if (declaredBaselines.some(entry => entry.source.kind === "baseline" && entry.source.path !== WORKSPACE_CONFIG_PATHS.baseline)) {
    return failure("declared baseline path does not match the acceptance path");
  }
  let previous;
  try { previous = await readBaselineSnapshot(workspaceRoot); }
  catch { return failure("existing baseline could not be read safely"); }
  let prior: ReturnType<typeof parseBaseline> | undefined;
  if (previous.text !== null) {
    try { prior = parseBaseline(JSON.parse(previous.text)); }
    catch { return failure("existing baseline is not valid JSON"); }
    if (prior.status !== "ready" && prior.status !== "stale") return failure(prior.failure);
  }
  const parseDiagnostics = new Map<string, SourceLocation>();
  const collected = await collectEvidence(manifest, configDir, diagnostic => {
    if (parseDiagnostics.size < 8 && isDiagnosticPath(diagnostic.path)) {
      parseDiagnostics.set(JSON.stringify(diagnostic), diagnostic);
    }
  });

  // Every declared entry must have been read, with one exemption: a declared baseline is the file this
  // command exists to create, so on a workspace that has never accepted one its absence is the
  // starting condition rather than a failed read. Requiring it would make the first `accept` on a
  // generated workspace impossible, which is the chicken-and-egg this exemption resolves. The
  // exemption is scoped to `kind: "baseline"` alone — every measurement source must still read, or
  // the number recorded would be a hole dressed as a value.
  let declaredBaselineCount = 0;
  for (const entry of manifest.entries) {
    const pointer = collected.evidences[entry.id];
    if (entry.source.kind === "baseline") {
      declaredBaselineCount += 1;
      continue;
    }
    if (pointer === undefined) {
      return failure(`evidence '${entry.id}' was not collected, so a baseline cannot be recorded`);
    }
    if (pointer.error !== undefined) {
      return failure(`evidence '${diagnosticText(entry.id, 160)}' could not be read (${diagnosticText(pointer.error, 320)})`,
        classifyEvidenceFailure(pointer.error), [...parseDiagnostics.values()]);
    }
    if (!pointer.present) {
      return failure(`evidence '${entry.id}' is not present, so a baseline cannot be recorded`);
    }
  }
  if (declaredBaselineCount > 1) {
    return failure(`${declaredBaselineCount} baseline entries are declared; a workspace has one accepted state`);
  }

  // A source kind the `baseline` term cannot read is not an error: a workspace may declare evidence
  // for its other obligations. What matters is that each measurement recorded here was read.
  const written: Baseline["values"] = {};
  let moduleFunctionCeilings: Record<string, number> = {};

  const fileSet = manifest.entries.find((entry) => entry.source.kind === "file-set");
  if (fileSet !== undefined) {
    const listing = collected.fileSetListings[fileSet.id];
    if (listing === undefined) {
      return failure(`evidence '${fileSet.id}' produced no listing, so sourceFileCount cannot be recorded`);
    }
    written.sourceFileCount = listing.split("\n").filter((line) => line.trim().length > 0).length;
  }

  const moduleGraph = manifest.entries.find((entry) => entry.source.kind === "module-graph");
  if (moduleGraph !== undefined) {
    const edges = collected.moduleEdges[moduleGraph.id];
    if (edges === undefined) return failure("module graph produced no structured edges");
    written.moduleEdgeCount = edges.length;
  }

  const moduleFunctions = manifest.entries.find((entry) => entry.source.kind === "module-functions");
  if (moduleFunctions !== undefined) {
    const counts = collected.moduleFunctionCounts[moduleFunctions.id];
    if (counts === undefined) return failure("module functions produced no structured counts");
    moduleFunctionCeilings = counts;
    // Preserve the numeric field's existing aggregate meaning for baseline value terms.
    written.declaredFunctionCount = Math.max(0, ...Object.values(counts));
  }

  if (Object.keys(written).length === 0) {
    return declined("no file-set, module-graph, or module-functions evidence is declared");
  }
  if (moduleFunctions === undefined && prior?.status === "ready"
    && Object.keys(prior.baseline.moduleFunctionCeilings).length > 0) {
    return failure("existing module ceilings require module-functions evidence to accept their removal");
  }
  const baseline: Baseline = {
    version: 2, values: written,
    // Initial compatibility seed; subsequent accepts preserve the explicit input value.
    moduleFunctionSeed: prior?.status === "ready" ? prior.baseline.moduleFunctionSeed : 20,
    moduleFunctionCeilings
  };
  const checked = parseBaseline(baseline);
  if (checked.status !== "ready") return failure(checked.failure);
  const baselineMigration: BaselineMigration = {
    fromVersion: prior === undefined ? null : prior.status === "stale" ? 1 : 2,
    toVersion: 2,
    staleBaselineEntries: prior?.status === "ready"
      ? Object.keys(prior.baseline.moduleFunctionCeilings).filter(module => !Object.hasOwn(moduleFunctionCeilings, module))
        .sort(compareUnicodeCodeUnits).map(module => ({ module, reason: "absent_from_current_modules" as const }))
      : []
  };
  const text = JSON.stringify(canonicalJsonValue(baseline), null, 2) + "\n";
  const installed: BaselineWriteResult = await installBaseline(workspaceRoot, previous, text);
  if ("failure" in installed) return { version: 2, ...installed };
  return {
    version: 2, ...installed, written, path: WORKSPACE_CONFIG_PATHS.baseline, baselineMigration,
    sourceSnapshot: collected.captureMetadata.sourceSnapshot,
    baselineHash: byteHash(text), previousBaselineHash: previous.text === null ? null : byteHash(previous.text)
  };
}
