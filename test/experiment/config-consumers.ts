import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { captureConfigSources } from "../../src/adapters/sidecar-file/config-sources.js";
import { collectConfigConsumers } from "../../src/engine/proof/expression/config-consumers.js";
import { configEvidence } from "../../src/engine/proof/expression/config-evidence.js";
import { compileNormProfile, evaluateCompiledRun } from "../../src/engine/proof/norm-engine.js";
import { parseNormProfile } from "../../src/manifest/norm-profile.js";
import { parseTaskManifest } from "../../src/manifest/task-manifest.js";
import type { CanonicalCollection } from "../../src/contracts/proof/canonical-records.js";

export const CONFIG_CORPUS = resolve(import.meta.dirname, "../fixtures/config-consumers");
export const CONFIG_CASES = ["positive", "missing-reader", "alias", "shadow", "both-branches", "one-branch", "no-branch", "parse-failure", "unsupported"] as const;

export async function judgeConfigCollection(collection: CanonicalCollection) {
  const profile = parseNormProfile(await readFile(resolve(CONFIG_CORPUS, "profile.json"), "utf8"), "profile.json");
  const task = parseTaskManifest(JSON.stringify({
    version: "0.5", taskId: "config-consumers", normProfile: profile.id, mode: "read_only",
    goal: "Every captured configuration field has a production reader.", workspace: ".",
    allowsMutation: false, verification: { required: false, commands: [] }
  }), "task.json");
  const evidence = configEvidence(collection);
  const inputs = Object.freeze({ runId: "config-consumers", taskText: task.goal, taskAllowsMutation: false,
    evidences: Object.freeze({ [evidence.pointer.id]: evidence.pointer }) });
  return evaluateCompiledRun(inputs, compileNormProfile(profile, task), task, evidence.reader);
}

export async function runConfigCase(root: string) {
  const captured = await captureConfigSources(root);
  const collection = captured.status === "captured" ? collectConfigConsumers(captured.sources, "runtime-config.ts") : captured;
  const result = await judgeConfigCollection(collection);
  return { collection, ...result };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  for (const name of CONFIG_CASES) {
    const result = await runConfigCase(resolve(CONFIG_CORPUS, name));
    console.log(JSON.stringify({ case: name, collection: result.collection.status,
      ...(result.collection.status === "collected" ? {
        declarations: result.collection.value.records.filter(record => record.role === "declaration").length,
        readers: result.collection.value.records.filter(record => record.role === "reader").length
      } : { reason: result.collection.reason, hasRecords: "value" in result.collection }),
      verdict: result.verdict.status, obligations: result.verdict.obligations.map(({ status, reason }) => ({ status, reason })) }));
  }
}
