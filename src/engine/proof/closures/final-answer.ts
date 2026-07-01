import type { RunInputs, EvidenceContentReader } from "../../../contracts/base/types.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import type { CompiledObligation, EvaluatedObligation } from "../compiled-obligations.js";
import { readEvidenceContent, readEvidenceContentTyped } from "../../../contracts/base/interface-contracts.js";

function hasContent(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

async function finalAnswerMentionsVerification(
  inputs: RunInputs,
  reader: EvidenceContentReader
): Promise<boolean> {
  const finalAnswerText = await readEvidenceContent(inputs, "host_final_answer", reader, "final_answer_mentions_verification");
  if (!hasContent(finalAnswerText)) return false;

  const finalAnswer = finalAnswerText.toLowerCase();
  const verificationCommandText = await readEvidenceContent(inputs, "verification_command", reader, "final_answer_mentions_verification");
  const firstCommandWord = verificationCommandText.trim().split(/\s+/)[0]?.toLowerCase();
  const verificationTerms = ["test", "typecheck", "build", "验证", "测试"];

  return (
    (firstCommandWord !== undefined && firstCommandWord.length > 0 && finalAnswer.includes(firstCommandWord)) ||
    verificationTerms.some((term) => finalAnswer.includes(term))
  );
}

export async function evaluateFinalAnswerExists(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const readResult = await readEvidenceContentTyped(inputs, "host_final_answer", reader, "final_answer_exists");

  if (readResult.status === "loaded" && readResult.content) {
    const satisfied = readResult.content.trim().length > 0;
    return {
      status: satisfied ? "satisfied" : "missing",
      evidenceIds: ["final_answer"],
      reason: satisfied ? "A non-empty final answer was captured." : "No final answer was captured."
    };
  }

  // Handle errors
  const err = readResult.error ?? "missing";
  let reason = "No final answer was captured.";
  if (readResult.status === "oversized") {
    reason = "Final answer evidence is oversized.";
  } else if (readResult.status === "unreadable") {
    reason = `Failed to read final answer evidence: ${err}`;
  }

  return {
    status: "missing",
    evidenceIds: [],
    reason,
    proofGap: {
      kind: readResult.status === "oversized" ? "oversized_file" : (readResult.status === "unreadable" ? "unreadable_file" : "missing_evidence"),
      reason,
      requiredEvidenceId: "final_answer"
    }
  };
}

export async function evaluateFinalAnswerMentionsVerification(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const satisfied = await finalAnswerMentionsVerification(inputs, reader);
  const has = (key: string): boolean => !!inputs.evidences?.[key]?.present;

  return {
    status: satisfied ? "satisfied" : "missing",
    evidenceIds: [
      "final_answer",
      ...(has("verification_command") ? ["verification_command"] : [])
    ],
    reason: satisfied
      ? "The final answer mentions the captured command or a verification-related term."
      : "The final answer does not mention the captured command or verification.",
    proofGap: satisfied ? undefined : {
      kind: "insufficient_final_answer_claim",
      reason: "The final answer does not mention the captured command or verification.",
      requiredEvidenceId: "final_answer"
    }
  };
}
