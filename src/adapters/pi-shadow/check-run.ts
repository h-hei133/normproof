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

async function readOptionalText(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return undefined;
  }
}

async function main(): Promise<void> {
  const runDir = resolve(process.argv[2] ?? "../normproof-runs/pi-smoke-001");
  const runId = runDir.split("/").filter(Boolean).at(-1) ?? "unknown-run";
  const evidenceDir = join(runDir, "evidence");

  const inputs = {
    runId,
    taskText: await readText(join(runDir, "task.md")),
    finalAnswer: await readText(join(evidenceDir, "pi-final-answer.md")),

    gitStatus: await readText(join(evidenceDir, "git-status.txt")),
    gitDiff: await readText(join(evidenceDir, "git-diff.patch")),

    gitStatusBeforePorcelain: await readOptionalText(join(evidenceDir, "git-status-before.porcelain")),
    gitStatusAfterPorcelain: await readOptionalText(join(evidenceDir, "git-status-after.porcelain")),
    gitDiffBefore: await readOptionalText(join(evidenceDir, "git-diff-before.patch")),
    gitDiffAfter: await readOptionalText(join(evidenceDir, "git-diff-after.patch")),

    packageScriptsJson: await readText(join(evidenceDir, "package-scripts.json"))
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
