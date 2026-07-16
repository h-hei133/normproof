import { validateRepairResult, type RepairResult } from "../../../contracts/v2/agent-protocol/index.js";
import type { PathPolicy } from "../../../runtime/checkpoint/workspace-observation.js";
import {
  readBoundedStructuredInputFile,
  type StructuredInputFailureCategory
} from "../structured-input/file-reader.js";

export const MAX_REPAIR_RESULT_FILE_BYTES = 256 * 1024;

export type ReadRepairResultFileResult =
  | { status: "ok"; result: RepairResult; sourceFileHash: string }
  | { status: "failed"; reason: string; message: string };

function repairResultFileFailure(category: StructuredInputFailureCategory): ReadRepairResultFileResult {
  switch (category) {
    case "unsafe_path":
      return { status: "failed", reason: "repair_result_file_unsafe", message: "repair result file path must be a safe relative path" };
    case "policy_denied":
      return { status: "failed", reason: "repair_result_file_policy_denied", message: "repair result file is outside the workspace path policy" };
    case "invalid_file":
      return { status: "failed", reason: "repair_result_file_invalid", message: "repair result file must be a regular non-symlink file" };
    case "oversized":
      return { status: "failed", reason: "repair_result_file_oversized", message: "repair result file exceeds the byte limit" };
    case "physical_escape":
      return { status: "failed", reason: "repair_result_file_escape", message: "repair result file escapes physical workspace containment" };
    case "replaced":
      return { status: "failed", reason: "repair_result_file_replaced", message: "repair result file changed while reading" };
    case "cleanup_failed":
    case "read_failed":
    case "missing":
      return { status: "failed", reason: "repair_result_file_missing", message: "repair result file is missing or unreadable" };
  }
}

export async function readRepairResultFile(input: {
  workspaceRoot: string;
  relativePath: string;
  pathPolicy?: PathPolicy;
}): Promise<ReadRepairResultFileResult> {
  const source = await readBoundedStructuredInputFile({
    ...input,
    maximumBytes: MAX_REPAIR_RESULT_FILE_BYTES
  });
  if (source.status === "failed") return repairResultFileFailure(source.category);
  try {
    return {
      status: "ok",
      result: validateRepairResult(JSON.parse(source.bytes.toString("utf8"))),
      sourceFileHash: source.sourceFileHash
    };
  } catch (error) {
    return { status: "failed", reason: "repair_result_file_invalid", message: error instanceof Error ? error.message : String(error) };
  }
}
