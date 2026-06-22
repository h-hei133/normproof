import { readFile, writeFile, readdir, stat } from "node:fs/promises";
import { join, resolve, basename, extname, relative, isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";
import { logger } from "../../utils/event-logger.js";
import { parseEnforcementMode, type EnforcementMode } from "../../policy/enforcement-mode.js";
import { runCheckFlow, type CheckRunRuntimeResult } from "../../runtime/check-run.js";
import type { EvidencePointer, EvidenceContentResult, EvidenceContentReader } from "../../contracts/types.js";

async function readEvidences(evidenceDir: string): Promise<Record<string, EvidencePointer>> {
  const evidences: Record<string, EvidencePointer> = {};
  let files: string[];
  try {
    files = await readdir(evidenceDir);
  } catch (error) {
    const scanError = error instanceof Error ? error.message : String(error);
    evidences["_scan_error"] = {
      id: "_scan_error",
      path: evidenceDir,
      present: false,
      byteSize: 0,
      contentLoaded: false,
      error: `Failed to read evidence directory: ${scanError}`
    };
    return evidences;
  }
  for (const file of files) {
    if (file === "run-trace.jsonl") {
      continue;
    }
    const filePath = join(evidenceDir, file);
    try {
      const fileStat = await stat(filePath);
      if (fileStat.isFile()) {
        const rawName = basename(file, extname(file));
        let name = rawName.replace(/-/g, "_");
        if (name === "pi_final_answer") {
          name = "host_final_answer";
        }
        evidences[name] = {
          id: name,
          path: join("evidence", file),
          present: true,
          byteSize: fileStat.size,
          contentLoaded: false
        };
      }
    } catch (error) {
      const scanError = error instanceof Error ? error.message : String(error);
      const rawName = basename(file, extname(file));
      let name = rawName.replace(/-/g, "_");
      if (name === "pi_final_answer") {
        name = "host_final_answer";
      }
      evidences[name] = {
        id: name,
        path: join("evidence", file),
        present: false,
        byteSize: 0,
        contentLoaded: false,
        error: `Failed to stat evidence file: ${scanError}`
      };
    }
  }
  return evidences;
}

export const fsEvidenceReader = (runDir: string): EvidenceContentReader => async (pointer): Promise<EvidenceContentResult> => {
  try {
    const absoluteRunDir = resolve(runDir);
    const absolutePath = resolve(absoluteRunDir, pointer.path);

    // Path containment check
    const relativePath = relative(absoluteRunDir, absolutePath);
    const isContained = !relativePath.startsWith("..") && !isAbsolute(relativePath);

    if (!isContained) {
      return { content: null, error: "Access denied: Path is outside the run directory." };
    }

    const content = await readFile(absolutePath, "utf8");
    return { content };
  } catch (error) {
    return { content: null, error: (error as Error).message };
  }
};

async function readText(path: string): Promise<string> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return "";
  }
}

async function readOptionalText(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return undefined;
  }
}

export type CheckRunOptions = {
  allowMutation?: boolean;
  enforcementMode?: EnforcementMode;
  generatedAt?: string;
};

export type CheckRunArtifacts = CheckRunRuntimeResult;

type CheckRunCliArgs = {
  runDirInput?: string;
  allowMutation: boolean;
  enforcementMode?: EnforcementMode;
};

function parseCheckRunCliArgs(args: string[]): CheckRunCliArgs {
  let runDirInput: string | undefined;
  let enforcementMode: EnforcementMode | undefined;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--allow-mutation") {
      continue;
    }

    if (arg === "--enforcement") {
      const value = args[index + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error("--enforcement requires a mode: shadow, advisory, or blocking.");
      }
      enforcementMode = parseEnforcementMode(value, "--enforcement");
      index += 1;
      continue;
    }

    if (arg.startsWith("--enforcement=")) {
      enforcementMode = parseEnforcementMode(arg.slice("--enforcement=".length), "--enforcement");
      continue;
    }

    if (!arg.startsWith("--") && runDirInput === undefined) {
      runDirInput = arg;
    }
  }

  return {
    runDirInput,
    allowMutation: args.includes("--allow-mutation"),
    enforcementMode
  };
}

async function pollVerificationStatus(
  evidenceDir: string,
  intervalMs = 10,
  maxWaitMs = 100
): Promise<boolean> {
  let attempts = 0;
  const maxAttempts = Math.ceil(maxWaitMs / intervalMs);
  while (attempts < maxAttempts) {
    try {
      const exitCodeText = await readOptionalText(join(evidenceDir, "verification-exit-code.txt"));
      if (exitCodeText !== undefined && exitCodeText.trim().length > 0) {
        logger.info("pi-shadow", `Async verification exit code detected after ${attempts * intervalMs}ms: ${exitCodeText.trim()}`);
        return true;
      }
    } catch {
      // ignore
    }
    attempts++;
    const { promise, resolve: resolvePromise } = (Promise as unknown as {
      withResolvers<T>(): {
        promise: Promise<T>;
        resolve: (value: T | PromiseLike<T>) => void;
        reject: (reason?: unknown) => void;
      };
    }).withResolvers<void>();
    setTimeout(resolvePromise, intervalMs);
    await promise;
  }
  return false;
}

export async function writeRunArtifacts(
  runDirInput = "../normproof-runs/pi-smoke-001",
  options: CheckRunOptions = {}
): Promise<CheckRunArtifacts> {
  const runDir = resolve(runDirInput);
  const runId = runDir.split("/").filter(Boolean).at(-1) ?? "unknown-run";
  const evidenceDir = join(runDir, "evidence");
  logger.clear();
  logger.info("check-run", `Starting check-run evaluation for run: ${runId}`);
  await pollVerificationStatus(evidenceDir);

  const manifestText = await readOptionalText(join(runDir, "task.json"));
  const repairPlanText = await readOptionalText(join(runDir, "repair-plan.json"));
  const runMetadataJson = await readOptionalText(join(runDir, "run-metadata.json"));
  const taskText = await readText(join(runDir, "task.md"));
  const evidences = await readEvidences(evidenceDir);

  const reader = fsEvidenceReader(runDir);
  const artifactWriter = async (relativePath: string, content: string): Promise<void> => {
    await writeFile(join(runDir, relativePath), content, "utf8");
  };

  const results = await runCheckFlow({
    runId,
    taskText,
    taskAllowsMutation: false, // default
    evidences,
    manifestText,
    repairPlanText,
    runMetadataJson,
    allowMutationOption: options.allowMutation,
    enforcementModeOption: options.enforcementMode,
    generatedAt: options.generatedAt,
    reader,
    artifactWriter,
    logger
  });

  return results;
}

async function main(): Promise<void> {
  const args = parseCheckRunCliArgs(process.argv.slice(2));
  const artifacts = await writeRunArtifacts(args.runDirInput, {
    allowMutation: args.allowMutation,
    enforcementMode: args.enforcementMode
  });

  console.log(JSON.stringify(artifacts.verdict, null, 2));
  if (artifacts.enforcement.exitCode !== 0) {
    process.exitCode = artifacts.enforcement.exitCode;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
