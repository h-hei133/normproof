import type { ClosureEvaluator } from "./closures/types.js";
import { evaluateFinalAnswerExists, evaluateFinalAnswerMentionsVerification } from "./closures/final-answer.js";
import { evaluateMutationPolicy, evaluateChangedFilesAccounted, evaluateVerificationCommandCaptured, evaluateNoNewFileMutationWhenMutationForbidden, evaluateControlledMutationEvidence } from "./closures/mutation.js";
import { evaluateVerificationPassed, evaluateManifestVerificationExecuted } from "./closures/verification.js";
import { evaluateEvidencePresenceOnly } from "./closures/presence.js";

export const CLOSURE_EVALUATORS: Record<string, ClosureEvaluator> = {
  final_answer_exists: evaluateFinalAnswerExists,
  mutation_policy_respected: evaluateMutationPolicy,
  changed_files_accounted: evaluateChangedFilesAccounted,
  verification_command_captured: evaluateVerificationCommandCaptured,
  verification_passed: evaluateVerificationPassed,
  final_answer_mentions_verification: evaluateFinalAnswerMentionsVerification,
  no_new_file_mutation_when_mutation_forbidden: evaluateNoNewFileMutationWhenMutationForbidden,
  controlled_mutation_evidence_present: evaluateControlledMutationEvidence,
  manifest_verification_executed: evaluateManifestVerificationExecuted,
  evidence_presence_only: evaluateEvidencePresenceOnly,
};

export { verificationCommandMatch } from "./closures/verification.js";
