import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import { parseTaskManifestBytes } from "../../../runtime/agent-task/index.js";
import { assertPhysicalPathContained } from "../../../runtime/run-records/record-paths.js";
import { canonicalJsonValue, identityFromCanonicalValue } from "../../../core/canonical-json.js";
import { deepFreeze } from "../../../utils/deep-freeze.js";

export type CanonicalProofTaskRead =
  | Readonly<{
      status: "ok";
      task: Readonly<TaskManifest>;
      manifestHash: string;
      taskFingerprint: string;
    }>
  | Readonly<{
      status: "failed";
      reason: "manifest_read_failed" | "canonical_manifest_invalid";
    }>;

export function canonicalProofTaskFingerprint(task: TaskManifest, manifestHash: string): string {
  return identityFromCanonicalValue("canonical-proof-task", { manifestHash, task });
}

export async function readCanonicalProofTask(input: {
  manifestPath: string;
  workspaceRoot?: string;
}): Promise<CanonicalProofTaskRead> {
  const manifestPath = resolve(input.manifestPath);
  if (input.workspaceRoot !== undefined) {
    try {
      await assertPhysicalPathContained(resolve(input.workspaceRoot), manifestPath);
    } catch (error) {
      void error;
      return deepFreeze({ status: "failed", reason: "manifest_read_failed" });
    }
  }
  let bytes: string;
  try {
    bytes = await readFile(manifestPath, "utf8");
  } catch (error) {
    void error;
    return deepFreeze({ status: "failed", reason: "manifest_read_failed" });
  }
  try {
    const parsed = parseTaskManifestBytes(bytes, manifestPath);
    const task = deepFreeze(canonicalJsonValue(parsed.manifest) as TaskManifest);
    return deepFreeze({
      status: "ok",
      task,
      manifestHash: parsed.manifestHash,
      taskFingerprint: canonicalProofTaskFingerprint(task, parsed.manifestHash)
    });
  } catch (error) {
    void error;
    return deepFreeze({ status: "failed", reason: "canonical_manifest_invalid" });
  }
}
