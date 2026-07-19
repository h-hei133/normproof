import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import { parseTaskManifestBytes } from "../../../runtime/agent-task/index.js";
import { assertPhysicalPathContained } from "../../../runtime/run-records/record-paths.js";
import {
  buildProofPreviewTask,
  proofPreviewTaskFingerprint
} from "../../../runtime/proof-preview/index.js";

export type CanonicalProofPreviewTaskRead =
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

export async function readCanonicalProofPreviewTask(input: {
  manifestPath: string;
  workspaceRoot?: string;
}): Promise<CanonicalProofPreviewTaskRead> {
  const manifestPath = resolve(input.manifestPath);
  if (input.workspaceRoot !== undefined) {
    try {
      await assertPhysicalPathContained(resolve(input.workspaceRoot), manifestPath);
    } catch (error) {
      void error;
      return Object.freeze({ status: "failed", reason: "manifest_read_failed" });
    }
  }
  let bytes: string;
  try {
    bytes = await readFile(manifestPath, "utf8");
  } catch (error) {
    void error;
    return Object.freeze({ status: "failed", reason: "manifest_read_failed" });
  }
  try {
    const parsed = parseTaskManifestBytes(bytes, manifestPath);
    const task = buildProofPreviewTask(parsed.manifest);
    return Object.freeze({
      status: "ok",
      task,
      manifestHash: parsed.manifestHash,
      taskFingerprint: proofPreviewTaskFingerprint(task, parsed.manifestHash)
    });
  } catch (error) {
    void error;
    return Object.freeze({ status: "failed", reason: "canonical_manifest_invalid" });
  }
}
