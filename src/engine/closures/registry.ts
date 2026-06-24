import type { ClosureEvaluator } from "./types.js";
import { evaluateFinalAnswerExists, evaluateFinalAnswerMentionsVerification } from "./final-answer.js";
import { evaluateMutationPolicy, evaluateChangedFilesAccounted, evaluateVerificationCommandCaptured, evaluateNoNewFileMutationWhenMutationForbidden, evaluateControlledMutationEvidence } from "./mutation.js";
import { evaluateVerificationPassed, evaluateManifestVerificationExecuted } from "./verification.js";
import { evaluatePackageScriptsEvidence } from "./package-scripts.js";
import { evaluateEvidencePresenceOnly } from "./presence.js";
import {
  evaluateDataAnalysisCausalClaims,
  evaluateDataAnalysisClaimMap,
  evaluateDataAnalysisReviewEvidence
} from "./data-analysis-review.js";

export const CLOSURE_EVALUATORS: Record<string, ClosureEvaluator> = {
  final_answer_exists: evaluateFinalAnswerExists,
  mutation_policy_respected: evaluateMutationPolicy,
  changed_files_accounted: evaluateChangedFilesAccounted,
  verification_command_captured: evaluateVerificationCommandCaptured,
  verification_passed: evaluateVerificationPassed,
  final_answer_mentions_verification: evaluateFinalAnswerMentionsVerification,
  no_new_file_mutation_when_mutation_forbidden: evaluateNoNewFileMutationWhenMutationForbidden,
  controlled_mutation_evidence_present: evaluateControlledMutationEvidence,
  package_scripts_evidence_available: evaluatePackageScriptsEvidence,
  manifest_verification_executed: evaluateManifestVerificationExecuted,
  evidence_presence_only: evaluateEvidencePresenceOnly,
  data_analysis_review_evidence: evaluateDataAnalysisReviewEvidence,
  data_analysis_claim_map: evaluateDataAnalysisClaimMap,
  data_analysis_causal_claims: evaluateDataAnalysisCausalClaims
};

export { verificationCommandMatch } from "./verification.js";
