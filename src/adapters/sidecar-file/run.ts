import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, relative, resolve } from "node:path";
import {
  validateSidecarCheckInput,
  validateSidecarCheckOutput,
  type SidecarCheckInput,
  type SidecarError
} from "../../contracts/sidecar/sidecar-contracts.js";
import {
  buildSidecarResultFile,
  SIDECAR_RESULT_ARTIFACT_PATH,
  type SidecarResultFile
} from "../../contracts/sidecar/sidecar-result-contracts.js";
import {
  EVIDENCE_SET_MAX_BYTES,
  type EvidenceAuthority,
  type EvidenceContentReader,
  type EvidenceContentResult
} from "../../contracts/base/types.js";
import {
  parseEvidenceManifestText,
  EVIDENCE_MANIFEST_MAX_FILE_BYTES,
  type EvidenceManifest
} from "../../contracts/sidecar/evidence-manifest-contracts.js";
import { collectEvidence } from "./evidence-collector.js";
import { captureFile } from "./capture.js";
import { EventLogger } from "../../utils/event-logger.js";
import {
  runSidecarCheck,
  type SidecarCheckOptions,
  type SidecarCheckServices,
  type SidecarRuntimeOutput
} from "../../runtime/sidecar-check-run.js";
import { formatSarifReport } from "../../engine/artifacts/sarif-report-builder.js";
import { formatJunitReport } from "../../engine/artifacts/junit-report-builder.js";
import { projectJudgementDiagnostics, type SourceLocation } from "../../engine/artifacts/diagnostics.js";
import { formatDiagnostics } from "./diagnostics.js";

export type SidecarRunner = (
  input: SidecarCheckInput,
  services: SidecarCheckServices,
  options?: SidecarCheckOptions
) => Promise<SidecarRuntimeOutput>;

export type SidecarFormat = "default" | "text" | "github" | "sarif" | "junit";

export type RunSidecarCliOptions = {
  inputPath: string;
  outputDir: string;
  cwd?: string;
  sidecarRunner?: SidecarRunner;
  /** Also write the audit and advisory artifacts. Off by default; see `SidecarCheckOptions`. */
  includeAuditArtifacts?: boolean;
  /**
   * Collect the run's evidence from a workspace by executing an evidence manifest, instead of
   * taking pre-built pointers from the input. The input must then declare no evidences.
   */
  evidenceManifestPath?: string;
  /**
   * Root under which the norm pack is resolved, when the pack is not one of the shipped ones.
   *
   * Explicit rather than a fallback chain. A judge that tried the workspace and then silently fell
   * back to the package would produce a verdict whose norms cannot be identified from the command
   * that ran, and an unattributable verdict is the failure this project exists to prevent.
   */
  profileRootDir?: string;
  /** Selects a stdout projection or emits an additional pipeline artifact. */
  format?: SidecarFormat;
  /** Exit code failure threshold: "blocking" (default, partial exits 0) | "advisory" (partial exits 2). */
  failOn?: "blocking" | "advisory";
};

export type SidecarCliRunResult = {
  exitCode: number;
  result: SidecarResultFile;
  stdout?: string;
};

function sidecarError(code: string, error: unknown): SidecarError {
  return {
    code,
    message: error instanceof Error ? error.message : String(error)
  };
}

function isContained(root: string, target: string): boolean {
  const relativePath = relative(root, target);
  return relativePath.length === 0 || (!relativePath.startsWith("..") && !isAbsolute(relativePath));
}

function fileEvidenceReader(inputDir: string): EvidenceContentReader {
  const absoluteInputDir = resolve(inputDir);
  return async (pointer, maxBytes): Promise<EvidenceContentResult> => {
    const path = resolve(absoluteInputDir, pointer.path);
    if (!isContained(absoluteInputDir, path)) {
      return { content: null, error: "Access denied: evidence path is outside the sidecar input directory." };
    }
    if (maxBytes === undefined) {
      try { return { content: await readFile(path, "utf8") }; }
      catch (error) { return { content: null, error: error instanceof Error ? error.message : String(error) }; }
    }
    const captured = await captureFile(absoluteInputDir, pointer.path, Math.min(maxBytes, EVIDENCE_SET_MAX_BYTES),
      { paths: [], sources: Object.create(null), limits: {} });
    return "failure" in captured ? { content: null, error: captured.failure } : { content: captured.bytes.toString("utf8") };
  };
}

/**
 * Serves every manifest pointer from its bounded capture. Single-file entries reuse acquired bytes,
 * and collection entries reuse their synthesized listing; neither requires another filesystem read.
 */
function collectedEvidenceReader(
  fileSetListings: Record<string, string>
): EvidenceContentReader {
  return async (pointer): Promise<EvidenceContentResult> => {
    if (pointer.error !== undefined) return { content: null, error: pointer.error };
    const listing = fileSetListings[pointer.id];
    if (listing !== undefined) return { content: listing };
    return { content: null, error: "invalid: captured content is unavailable" };
  };
}

async function writeOutputArtifact(outputDir: string, relativePath: string, content: string): Promise<void> {
  const absoluteOutputDir = resolve(outputDir);
  const absolutePath = resolve(absoluteOutputDir, relativePath);
  if (!isContained(absoluteOutputDir, absolutePath)) {
    throw new Error(`refusing to write artifact outside output directory: ${relativePath}`);
  }
  await mkdir(dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, content, "utf8");
}

async function writeResult(outputDir: string, result: SidecarResultFile): Promise<void> {
  await writeOutputArtifact(outputDir, SIDECAR_RESULT_ARTIFACT_PATH, JSON.stringify(result, null, 2) + "\n");
}

/**
 * The exit code reports the judgement, not whether the process ran.
 *
 * - `0` proven: every blocking obligation holds. `partial` also exits 0, because it means only
 *   advisory obligations are open and an advisory obligation must not block.
 * - `2` not proven: the run was judged and a blocking obligation is open or failed.
 * - `1` could not judge: the command could not produce a verdict at all.
 *
 * "not proven" and "could not judge" must never share a code. A check runner has to distinguish
 * work that failed its norms from a judge that could not reach a decision.
 */
function cliExitCodeFor(
  output: SidecarRuntimeOutput,
  failOn: "blocking" | "advisory" = "blocking"
): number {
  const status = output.verdict.status;
  if (status === "proven") return 0;
  if (status === "partial") {
    return failOn === "advisory" ? 2 : 0;
  }
  return 2;
}

async function readSidecarInput(inputPath: string): Promise<SidecarCheckInput> {
  let text: string;
  try {
    text = await readFile(inputPath, "utf8");
  } catch (error) {
    throw Object.assign(new Error(error instanceof Error ? error.message : String(error)), {
      code: "input_read_error"
    });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw Object.assign(new Error(error instanceof Error ? error.message : String(error)), {
      code: "invalid_input_json"
    });
  }

  try {
    return validateSidecarCheckInput(parsed);
  } catch (error) {
    throw Object.assign(new Error(error instanceof Error ? error.message : String(error)), {
      code: "invalid_sidecar_input"
    });
  }
}

async function readEvidenceManifest(manifestPath: string): Promise<EvidenceManifest> {
  const captured = await captureFile(dirname(manifestPath), basename(manifestPath), EVIDENCE_MANIFEST_MAX_FILE_BYTES,
    { paths: [], sources: Object.create(null), limits: {} });
  if ("failure" in captured) {
    throw Object.assign(new Error(captured.failure), {
      code: "evidence_manifest_read_error"
    });
  }
  return parseEvidenceManifestText(captured.bytes.toString("utf8"));
}

/**
 * Pure sidecar judgement runner with no process-entry self-execution guard, so hooks and protocol
 * adapters can import and bundle it directly without triggering CLI argv handling.
 */
export async function runSidecarCli(options: RunSidecarCliOptions): Promise<SidecarCliRunResult> {
  const cwd = resolve(options.cwd ?? process.cwd());
  const inputPath = resolve(cwd, options.inputPath);
  const outputDir = resolve(cwd, options.outputDir);
  const runner = options.sidecarRunner ?? runSidecarCheck;

  try {
    const declaredInput = await readSidecarInput(inputPath);

    let input = declaredInput;
    let reader = fileEvidenceReader(dirname(inputPath));
    // Only collected evidence carries authority: the collector establishes it from the declared
    // source kind. Pre-built pointers have no attributable origin, so they carry none rather than a
    // default, and an obligation asserting over authority does not hold for them.
    let authorities: Readonly<Record<string, EvidenceAuthority>> | undefined;
    let captureMetadata: SidecarCheckServices["captureMetadata"];
    let graphBudgets: SidecarCheckServices["graphBudgets"];
    const format = options.format;
    const parseDiagnostics = new Map<string, SourceLocation>();

    if (options.evidenceManifestPath !== undefined) {
      // Pre-built pointers and collected evidence must not be mixed: a pointer's origin would stop
      // being attributable, and attribution is what the whole evidence model rests on.
      if (Object.keys(declaredInput.evidences).length > 0) {
        throw Object.assign(
          new Error("sidecar input must declare no evidences when an evidence manifest is supplied"),
          { code: "evidence_source_conflict" }
        );
      }

      const manifestPath = resolve(cwd, options.evidenceManifestPath);
      const manifestDir = dirname(manifestPath);
      const manifest = await readEvidenceManifest(manifestPath);
      const collected = await collectEvidence(manifest, manifestDir,
        format === "text" || format === "github" || format === "sarif"
          ? diagnostic => parseDiagnostics.set(JSON.stringify(diagnostic), diagnostic)
          : undefined);

      input = { ...declaredInput, evidences: collected.evidences };
      reader = collectedEvidenceReader(collected.fileSetListings);
      authorities = collected.authorities;
      captureMetadata = collected.captureMetadata;
      graphBudgets = collected.graphBudgets;
    }

    const output = validateSidecarCheckOutput(
      await runner(
        input,
        {
          reader,
          captureMetadata,
          graphBudgets,
          ...(authorities !== undefined ? { authorities } : {}),
          ...(options.profileRootDir !== undefined
            ? { profileRootDir: resolve(cwd, options.profileRootDir) }
            : {}),
          artifactWriter: async (relativePath, content) => {
            await writeOutputArtifact(outputDir, relativePath, content);
          },
          logger: new EventLogger()
        },
        { includeAuditArtifacts: options.includeAuditArtifacts === true }
      )
    ) as SidecarRuntimeOutput;
    const result = buildSidecarResultFile(output, [], { includeAuditArtifacts: options.includeAuditArtifacts === true });
    await writeResult(outputDir, result);
    const diagnosticInput = {
      verdict: output.verdict,
      proofGaps: output.ledger.proofGaps,
      parseDiagnostics: [...parseDiagnostics.values()]
    };
    if (format === "sarif") {
      await writeOutputArtifact(
        outputDir,
        "sarif.json",
        formatSarifReport(diagnosticInput)
      );
    } else if (format === "junit" && output.openObligationsSummary) {
      await writeOutputArtifact(
        outputDir,
        "junit.xml",
        formatJunitReport({
          summary: output.openObligationsSummary,
          verdict: output.verdict
        })
      );
    }
    const stdout = format === "text" || format === "github"
      ? formatDiagnostics(format, projectJudgementDiagnostics(diagnosticInput))
      : undefined;
    return { exitCode: cliExitCodeFor(output, options.failOn), result, ...(stdout === undefined ? {} : { stdout }) };
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : "sidecar_cli_error";
    const result = buildSidecarResultFile(null, [sidecarError(code, error)]);
    try {
      await writeResult(outputDir, result);
    } catch {
      // The process result remains exit 1 even when the output directory itself cannot accept the result file.
      result.artifactPaths = {};
    }
    const format = options.format;
    const stdout = format === "text" || format === "github"
      ? formatDiagnostics(format, { verdict: null, findings: [] }, result.errors)
      : undefined;
    return { exitCode: 1, result, ...(stdout === undefined ? {} : { stdout }) };
  }
}
