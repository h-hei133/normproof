import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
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
import type { EvidenceContentReader, EvidenceContentResult } from "../../contracts/base/types.js";
import { EventLogger } from "../../utils/event-logger.js";
import {
  runSidecarCheck,
  type SidecarCheckOptions,
  type SidecarCheckServices,
  type SidecarRuntimeOutput
} from "../../runtime/sidecar-check-run.js";

export type SidecarRunner = (
  input: SidecarCheckInput,
  services: SidecarCheckServices,
  options?: SidecarCheckOptions
) => Promise<SidecarRuntimeOutput>;

export type RunSidecarCliOptions = {
  inputPath: string;
  outputDir: string;
  cwd?: string;
  sidecarRunner?: SidecarRunner;
  /** Also write the audit and advisory artifacts. Off by default; see `SidecarCheckOptions`. */
  includeAuditArtifacts?: boolean;
};

export type SidecarCliRunResult = {
  exitCode: number;
  result: SidecarResultFile;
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
  return async (pointer): Promise<EvidenceContentResult> => {
    try {
      const absolutePath = resolve(absoluteInputDir, pointer.path);
      if (!isContained(absoluteInputDir, absolutePath)) {
        return { content: null, error: "Access denied: evidence path is outside the sidecar input directory." };
      }
      return { content: await readFile(absolutePath, "utf8") };
    } catch (error) {
      return { content: null, error: error instanceof Error ? error.message : String(error) };
    }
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
 * - `0` proven: no open blocking obligation.
 * - `2` not proven: the run was judged and the verdict is partial, not_proven, or failed.
 * - `1` could not judge: the command could not produce a verdict at all.
 *
 * "not proven" and "could not judge" must never share a code. A check runner has to distinguish
 * work that failed its norms from a judge that could not reach a decision.
 */
function cliExitCodeFor(output: SidecarRuntimeOutput): number {
  return output.verdict.status === "proven" ? 0 : 2;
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

export async function runSidecarCli(options: RunSidecarCliOptions): Promise<SidecarCliRunResult> {
  const cwd = resolve(options.cwd ?? process.cwd());
  const inputPath = resolve(cwd, options.inputPath);
  const outputDir = resolve(cwd, options.outputDir);
  const runner = options.sidecarRunner ?? runSidecarCheck;

  try {
    const input = await readSidecarInput(inputPath);
    const output = validateSidecarCheckOutput(
      await runner(
        input,
        {
          reader: fileEvidenceReader(dirname(inputPath)),
          artifactWriter: async (relativePath, content) => {
            await writeOutputArtifact(outputDir, relativePath, content);
          },
          logger: new EventLogger()
        },
        { includeAuditArtifacts: options.includeAuditArtifacts === true }
      )
    ) as SidecarRuntimeOutput;
    const result = buildSidecarResultFile(output);
    await writeResult(outputDir, result);
    return { exitCode: cliExitCodeFor(output), result };
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : "sidecar_cli_error";
    const result = buildSidecarResultFile(null, [sidecarError(code, error)]);
    try {
      await writeResult(outputDir, result);
    } catch {
      // The process result remains exit 1 even when the output directory itself cannot accept the result file.
    }
    return { exitCode: 1, result };
  }
}

const AUDIT_ARTIFACTS_FLAG = "--with-audit-artifacts";

function parseArgs(args: string[]): { inputPath: string; outputDir: string; includeAuditArtifacts: boolean } {
  const includeAuditArtifacts = args.includes(AUDIT_ARTIFACTS_FLAG);
  const [inputPath, outputDir, extra] = args.filter((arg) => arg !== AUDIT_ARTIFACTS_FLAG);
  if (!inputPath || !outputDir || extra !== undefined) {
    throw new Error(
      `Usage: npm run sidecar:run -- <sidecar-input.json> <output-dir> [${AUDIT_ARTIFACTS_FLAG}]`
    );
  }
  return { inputPath, outputDir, includeAuditArtifacts };
}

export async function main(argv = process.argv.slice(2)): Promise<void> {
  try {
    const { inputPath, outputDir, includeAuditArtifacts } = parseArgs(argv);
    const result = await runSidecarCli({ inputPath, outputDir, includeAuditArtifacts });
    console.log(JSON.stringify(result.result, null, 2));
    process.exitCode = result.exitCode;
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
