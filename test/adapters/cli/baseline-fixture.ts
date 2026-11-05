import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { runInit } from "../../../src/adapters/cli/init.js";
import { runSidecarCli } from "../../../src/adapters/sidecar-file/cli.js";
import type { Baseline } from "../../../src/contracts/proof/baseline.js";

export const functionSource = (count: number): string =>
  Array.from({ length: count }, (_, i) => `export function f${i}() { return ${i}; }\n`).join("");

export async function baselineWorkspace(): Promise<string> {
  await mkdir("tmp", { recursive: true });
  const root = await mkdtemp(resolve("tmp/baseline-"));
  await mkdir(root + "/src");
  await writeFile(root + "/src/a.ts", functionSource(24));
  await writeFile(root + "/src/b.ts", functionSource(3));
  await runInit({ workspaceRoot: root });
  return root;
}

export const baselineText = (root: string): Promise<string> => readFile(root + "/.normproof/baseline.json", "utf8");
export const readAccepted = async (root: string): Promise<Baseline> => JSON.parse(await baselineText(root));

export async function judgeBaseline(root: string) {
  await runSidecarCli({
    inputPath: root + "/.normproof/judge-input.json",
    outputDir: root + "/.normproof/out",
    evidenceManifestPath: root + "/.normproof/evidence-manifest.json",
    profileRootDir: root + "/.normproof"
  });
  const verdict = JSON.parse(await readFile(root + "/.normproof/out/verdict.json", "utf8"));
  const obligation = verdict.obligations.find((item: { id: string }) => item.id === "declared_functions_within_module_ceiling");
  return { verdictStatus: verdict.status, obligation };
}
