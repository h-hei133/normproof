import {
  validateCompletionClaim,
  type CompletionClaim
} from "../../../contracts/v2/agent-protocol/index.js";
import type { PathPolicy } from "../../../runtime/checkpoint/workspace-observation.js";
import {
  readBoundedStructuredInputFile,
  type StructuredInputFailureCategory
} from "../structured-input/file-reader.js";

export const MAX_COMPLETION_CLAIM_FILE_BYTES = 256 * 1024;

export type ReadCompletionClaimFileResult =
  | { status: "ok"; claim: CompletionClaim; sourceFileHash: string }
  | { status: "failed"; reason: string; message: string };

function completionClaimFileFailure(category: StructuredInputFailureCategory): ReadCompletionClaimFileResult {
  switch (category) {
    case "unsafe_path":
      return { status: "failed", reason: "completion_claim_file_unsafe", message: "completion claim file path must be a safe relative path" };
    case "policy_denied":
      return { status: "failed", reason: "completion_claim_file_policy_denied", message: "completion claim file is outside the workspace path policy" };
    case "invalid_file":
      return { status: "failed", reason: "completion_claim_file_invalid", message: "completion claim file must be a regular non-symlink file" };
    case "oversized":
      return { status: "failed", reason: "completion_claim_file_oversized", message: "completion claim file exceeds the byte limit" };
    case "physical_escape":
      return { status: "failed", reason: "completion_claim_file_escape", message: "completion claim file escapes physical workspace containment" };
    case "replaced":
      return { status: "failed", reason: "completion_claim_file_replaced", message: "completion claim file changed while reading" };
    case "cleanup_failed":
    case "read_failed":
    case "missing":
      return { status: "failed", reason: "completion_claim_file_missing", message: "completion claim file is missing or unreadable" };
  }
}

export async function readCompletionClaimFile(input: {
  workspaceRoot: string;
  relativePath: string;
  pathPolicy?: PathPolicy;
}): Promise<ReadCompletionClaimFileResult> {
  const source = await readBoundedStructuredInputFile({
    ...input,
    maximumBytes: MAX_COMPLETION_CLAIM_FILE_BYTES
  });
  if (source.status === "failed") return completionClaimFileFailure(source.category);
  try {
    return {
      status: "ok",
      claim: validateCompletionClaim(JSON.parse(source.bytes.toString("utf8"))),
      sourceFileHash: source.sourceFileHash
    };
  } catch {
    return {
      status: "failed",
      reason: "completion_claim_file_invalid",
      message: "completion claim file does not contain a valid CompletionClaim"
    };
  }
}
