import type { TaskManifest } from "../../../manifest/task-manifest.js";
import { proofPreviewTaskFingerprint } from "../../../runtime/proof-preview/index.js";
import { readCanonicalProofTask } from "../proof-evaluation/canonical-task.js";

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
  const read = await readCanonicalProofTask(input);
  if (read.status !== "ok") return read;
  return Object.freeze({
    ...read,
    taskFingerprint: proofPreviewTaskFingerprint(read.task, read.manifestHash)
  });
}
