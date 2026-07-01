import { readFile } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
import { parseTaskManifest } from "../../../manifest/task-manifest.js";
import { writeVerificationRunsEvidence } from "../capture/verification-capture.js";

function resolveWorkspace(runDir: string, workspace: string): string {
  return isAbsolute(workspace) ? workspace : resolve(runDir, workspace);
}

async function main(): Promise<void> {
  const runDirArg = process.argv[2];

  if (!runDirArg) {
    throw new Error("Usage: verify-manifest.ts <runDir>");
  }

  const runDir = resolve(runDirArg);
  const manifest = parseTaskManifest(await readFile(join(runDir, "task.json"), "utf8"), "task.json");

  if (manifest.verification.commands.length === 0) {
    throw new Error("task.json: verification.commands must contain at least one command for verify:manifest");
  }

  const workspace = resolveWorkspace(runDir, manifest.workspace);
  const runs = await writeVerificationRunsEvidence(runDir, workspace, manifest.verification.commands);
  const exitCode = runs.find((run) => run.exitCode !== 0)?.exitCode ?? 0;

  console.log(
    JSON.stringify(
      {
        runDir,
        workspace,
        exitCode,
        files: [
          "evidence/verification-command.txt",
          "evidence/verification-output.txt",
          "evidence/verification-exit-code.txt",
          "evidence/verification-runs.json"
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
