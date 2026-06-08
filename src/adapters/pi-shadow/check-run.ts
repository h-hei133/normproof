import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { evaluateRun } from "../../core/truth-kernel.js";

async function readText(path: string): Promise<string> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return "";
  }
}

async function main(): Promise<void> {
  const runDir = resolve(process.argv[2] ?? "../normproof-runs/pi-smoke-001");
  const runId = runDir.split("/").filter(Boolean).at(-1) ?? "unknown-run";

  const inputs = {
    runId,
    taskText: await readText(join(runDir, "task.md")),
    finalAnswer: await readText(join(runDir, "evidence", "pi-final-answer.md")),
    gitStatus: await readText(join(runDir, "evidence", "git-status.txt")),
    gitDiff: await readText(join(runDir, "evidence", "git-diff.patch")),
    packageScriptsJson: await readText(join(runDir, "evidence", "package-scripts.json"))
  };

  const verdict = evaluateRun(inputs);
  const output = JSON.stringify(verdict, null, 2);

  await writeFile(join(runDir, "verdict.json"), `${output}\n`, "utf8");

  console.log(output);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
