import { mkdir, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { parseEnforcementMode, type EnforcementMode } from "../../../policy/enforcement-mode.js";
import type { TaskManifest, TaskMode, VerificationCommand } from "../../../manifest/task-manifest.js";

const PLACEHOLDER_TASK = "TODO: describe the task this run should prove.\n";
const INIT_FLAG_NAMES = new Set([
  "--workspace",
  "--task",
  "--mode",
  "--enforcement",
  "--allow-mutation",
  "--verify",
  "--allow-path",
  "--forbid-path"
]);

type InitRunArgs = {
  runDir: string;
  workspace: string;
  taskText?: string;
  mode: TaskMode;
  enforcementMode?: EnforcementMode;
  allowsMutation: boolean;
  verificationCommands: VerificationCommand[];
  allowedPaths: string[];
  forbiddenPaths: string[];
};

type RunMetadata = {
  runId: string;
  workspace: string;
  createdAt: string;
  normproofMilestone: "v0.5";
  taskText?: string;
};

function readFlagValue(argv: string[], flag: string): string | undefined {
  const flagIndex = argv.indexOf(flag);
  return flagIndex >= 0 ? argv[flagIndex + 1] : undefined;
}

function readRepeatedFlagValues(argv: string[], flag: string): string[] {
  const values: string[] = [];

  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === flag) {
      const value = argv[index + 1];
      if (!value) {
        throw new Error(`Missing value after ${flag}.`);
      }
      values.push(value);
    }
  }

  return values;
}

function parseMode(value: string | undefined, allowsMutation: boolean): TaskMode {
  if (value === undefined) {
    return allowsMutation ? "software-dev" : "no-mutation";
  }

  if (value !== "no-mutation" && value !== "software-dev") {
    throw new Error("mode must be either no-mutation or software-dev.");
  }

  return value;
}

function parseVerificationCommand(argv: string[]): VerificationCommand[] {
  const verifyFlagIndex = argv.indexOf("--verify");
  if (verifyFlagIndex < 0) return [];

  const command: string[] = [];

  for (let index = verifyFlagIndex + 1; index < argv.length; index += 1) {
    const value = argv[index];
    if (value.startsWith("--") && INIT_FLAG_NAMES.has(value)) {
      break;
    }
    command.push(value);
  }

  if (command.length === 0) {
    throw new Error("Missing verification command after --verify.");
  }

  return [command.length === 1 ? command[0].split(/\s+/).filter(Boolean) : command];
}

function parseArgs(argv: string[]): InitRunArgs {
  const runDir = argv[2];

  if (!runDir) {
    throw new Error("Usage: init-run.ts <runDir> --workspace <workspace> [--task <task text>]");
  }

  const workspace = readFlagValue(argv, "--workspace") ?? process.cwd();

  if (!workspace) {
    throw new Error("Missing workspace after --workspace.");
  }

  const taskText = readFlagValue(argv, "--task");

  if (argv.includes("--task") && taskText === undefined) {
    throw new Error("Missing task text after --task.");
  }

  const allowsMutation = argv.includes("--allow-mutation");
  const mode = parseMode(readFlagValue(argv, "--mode"), allowsMutation);
  const enforcementValue = readFlagValue(argv, "--enforcement");

  return {
    runDir: resolve(runDir),
    workspace: resolve(workspace),
    taskText,
    mode,
    ...(enforcementValue !== undefined
      ? { enforcementMode: parseEnforcementMode(enforcementValue, "--enforcement") }
      : {}),
    allowsMutation,
    verificationCommands: parseVerificationCommand(argv),
    allowedPaths: readRepeatedFlagValues(argv, "--allow-path"),
    forbiddenPaths: readRepeatedFlagValues(argv, "--forbid-path")
  };
}

async function main(): Promise<void> {
  const {
    runDir,
    workspace,
    taskText,
    mode,
    enforcementMode,
    allowsMutation,
    verificationCommands,
    allowedPaths,
    forbiddenPaths
  } = parseArgs(process.argv);
  const evidenceDir = join(runDir, "evidence");
  const runId = basename(runDir);
  const metadata: RunMetadata = {
    runId,
    workspace,
    createdAt: new Date().toISOString(),
    normproofMilestone: "v0.5",
    ...(taskText !== undefined ? { taskText } : {})
  };
  const manifest: TaskManifest = {
    version: "0.5",
    taskId: runId,
    mode,
    ...(enforcementMode !== undefined ? { enforcementMode } : {}),
    goal: taskText ?? PLACEHOLDER_TASK.trim(),
    workspace,
    allowsMutation,
    verification: {
      required: verificationCommands.length > 0,
      commands: verificationCommands
    },
    ...(allowedPaths.length > 0 || forbiddenPaths.length > 0
      ? {
          constraints: {
            ...(allowedPaths.length > 0 ? { allowedPaths } : {}),
            ...(forbiddenPaths.length > 0 ? { forbiddenPaths } : {})
          }
        }
      : {})
  };

  await mkdir(evidenceDir, { recursive: true });
  await writeFile(join(runDir, "task.md"), taskText !== undefined ? `${taskText}\n` : PLACEHOLDER_TASK, "utf8");
  await writeFile(join(evidenceDir, ".gitkeep"), "", "utf8");
  await writeFile(join(runDir, "task.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  await writeFile(join(runDir, "run-metadata.json"), `${JSON.stringify(metadata, null, 2)}\n`, "utf8");

  console.log(
    JSON.stringify(
      {
        runDir,
        workspace,
        files: ["task.md", "task.json", "run-metadata.json", "evidence/"]
      },
      null,
      2
    )
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
