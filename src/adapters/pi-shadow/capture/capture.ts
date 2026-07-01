import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

type Phase = "before" | "after";

function parseArgs(argv: string[]): {
  phase: Phase;
  runDir: string;
  workspace: string;
} {
  const phase = argv[2];

  if (phase !== "before" && phase !== "after") {
    throw new Error("Usage: capture.ts <before|after> <runDir> --workspace <workspace>");
  }

  const runDir = argv[3];
  if (!runDir) {
    throw new Error("Missing runDir.");
  }

  const workspaceFlagIndex = argv.indexOf("--workspace");
  const workspace =
    workspaceFlagIndex >= 0 ? argv[workspaceFlagIndex + 1] : process.cwd();

  if (!workspace) {
    throw new Error("Missing workspace after --workspace.");
  }

  return {
    phase,
    runDir: resolve(runDir),
    workspace: resolve(workspace)
  };
}

async function git(workspace: string, args: string[]): Promise<string> {
  const result = await execFileAsync("git", args, {
    cwd: workspace,
    maxBuffer: 1024 * 1024 * 10
  });

  return result.stdout;
}

function changedFilesText(diffNameOnly: string, statusPorcelain: string): string {
  const paths = [
    ...diffNameOnly.split(/\r?\n/).map((line) => line.trim()).filter(Boolean),
    ...statusPorcelain
      .split(/\r?\n/)
      .filter((line) => line.startsWith("?? "))
      .map((line) => line.slice(3).trim())
      .filter(Boolean)
  ];
  const uniquePaths = [...new Set(paths)];

  return uniquePaths.length > 0 ? `${uniquePaths.join("\n")}\n` : "";
}

async function main(): Promise<void> {
  const { phase, runDir, workspace } = parseArgs(process.argv);
  const evidenceDir = join(runDir, "evidence");

  await mkdir(evidenceDir, { recursive: true });

  const status = await git(workspace, ["status", "--porcelain=v1"]);
  const statusHuman = await git(workspace, ["status"]);
  const diff = await git(workspace, ["diff", "--"]);
  const diffStat = await git(workspace, ["diff", "--stat", "--"]);
  const diffNameOnly = await git(workspace, ["diff", "--name-only", "--"]);

  await writeFile(join(evidenceDir, `git-status-${phase}.txt`), statusHuman, "utf8");
  await writeFile(join(evidenceDir, `git-status-${phase}.porcelain`), status, "utf8");
  await writeFile(join(evidenceDir, `git-diff-${phase}.patch`), diff, "utf8");
  await writeFile(join(evidenceDir, `git-diff-${phase}.stat`), diffStat, "utf8");
  await writeFile(join(evidenceDir, "changed-files.txt"), changedFilesText(diffNameOnly, status), "utf8");

  console.log(
    JSON.stringify(
      {
        phase,
        runDir,
        workspace,
        files: [
          `evidence/git-status-${phase}.txt`,
          `evidence/git-status-${phase}.porcelain`,
          `evidence/git-diff-${phase}.patch`,
          `evidence/git-diff-${phase}.stat`,
          "evidence/changed-files.txt"
        ]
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
