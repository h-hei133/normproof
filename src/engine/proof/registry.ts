import type { ClosureEvaluator } from "./closures/types.js";
import { evaluateFinalAnswerExists, evaluateFinalAnswerMentionsVerification } from "./closures/final-answer.js";
import { evaluateMutationPolicy, evaluateChangedFilesAccounted, evaluateVerificationCommandCaptured, evaluateNoNewFileMutationWhenMutationForbidden, evaluateControlledMutationEvidence } from "./closures/mutation.js";
import { evaluateVerificationPassed, evaluateManifestVerificationExecuted } from "./closures/verification.js";
import { evaluatePackageScriptsEvidence } from "./closures/package-scripts.js";
import { evaluateEvidencePresenceOnly } from "./closures/presence.js";
import {
  evaluateDataAnalysisCausalClaims,
  evaluateDataAnalysisClaimMap,
  evaluateDataAnalysisReviewEvidence
} from "./closures/data-analysis-review.js";
import {
  evaluatePaperWritingCitationsBound,
  evaluatePaperWritingClaimEvidenceMap,
  evaluatePaperWritingUnsupportedClaims,
  evaluatePaperWritingMajorClaims,
  evaluatePaperWritingNoveltyClaims,
  evaluatePaperWritingReviewEvidence
} from "./closures/paper-writing-review.js";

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
  data_analysis_causal_claims: evaluateDataAnalysisCausalClaims,
  paper_writing_review_evidence: evaluatePaperWritingReviewEvidence,
  paper_writing_major_claims: evaluatePaperWritingMajorClaims,
  paper_writing_claim_evidence_map: evaluatePaperWritingClaimEvidenceMap,
  paper_writing_unsupported_claims: evaluatePaperWritingUnsupportedClaims,
  paper_writing_citations_bound: evaluatePaperWritingCitationsBound,
  paper_writing_novelty_claims: evaluatePaperWritingNoveltyClaims
};

export { verificationCommandMatch } from "./closures/verification.js";
