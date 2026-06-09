import { mkdir, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";

const PLACEHOLDER_TASK = "TODO: describe the task this run should prove.\n";

type InitRunArgs = {
  runDir: string;
  workspace: string;
  taskText?: string;
};

type RunMetadata = {
  runId: string;
  workspace: string;
  createdAt: string;
  normproofMilestone: "v0.4";
  taskText?: string;
};

function parseArgs(argv: string[]): InitRunArgs {
  const runDir = argv[2];

  if (!runDir) {
    throw new Error("Usage: init-run.ts <runDir> --workspace <workspace> [--task <task text>]");
  }

  const workspaceFlagIndex = argv.indexOf("--workspace");
  const workspace = workspaceFlagIndex >= 0 ? argv[workspaceFlagIndex + 1] : process.cwd();

  if (!workspace) {
    throw new Error("Missing workspace after --workspace.");
  }

  const taskFlagIndex = argv.indexOf("--task");
  const taskText = taskFlagIndex >= 0 ? argv[taskFlagIndex + 1] : undefined;

  if (taskFlagIndex >= 0 && taskText === undefined) {
    throw new Error("Missing task text after --task.");
  }

  return {
    runDir: resolve(runDir),
    workspace: resolve(workspace),
    taskText
  };
}

async function main(): Promise<void> {
  const { runDir, workspace, taskText } = parseArgs(process.argv);
  const evidenceDir = join(runDir, "evidence");
  const metadata: RunMetadata = {
    runId: basename(runDir),
    workspace,
    createdAt: new Date().toISOString(),
    normproofMilestone: "v0.4",
    ...(taskText !== undefined ? { taskText } : {})
  };

  await mkdir(evidenceDir, { recursive: true });
  await writeFile(join(runDir, "task.md"), taskText !== undefined ? `${taskText}\n` : PLACEHOLDER_TASK, "utf8");
  await writeFile(join(evidenceDir, ".gitkeep"), "", "utf8");
  await writeFile(join(runDir, "run-metadata.json"), `${JSON.stringify(metadata, null, 2)}\n`, "utf8");

  console.log(
    JSON.stringify(
      {
        runDir,
        workspace,
        files: ["task.md", "run-metadata.json", "evidence/"]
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
