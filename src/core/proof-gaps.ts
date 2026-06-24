export type ProofGapKind =
  | "missing_evidence"
  | "missing_verification_command"
  | "missing_verification_output"
  | "missing_verification_exit_code"
  | "captured_command_mismatch"
  | "declared_command_not_executed"
  | "verification_failed"
  | "untrusted_evidence"
  | "mutation_not_accounted"
  | "unexpected_mutation"
  | "unauthorized_mutation"
  | "insufficient_final_answer_claim"
  | "weak_evidence"
  | "stale_evidence"
  | "irrelevant_evidence"
  | "contradictory_evidence"
  | "untrusted_source"
  | "artifact_unbound"
  | "human_authority_required"
  | "missing_file"
  | "unreadable_file"
  | "oversized_file"
  | "invalid_content";

export type ProofGap = {
  obligationId: string;
  kind: ProofGapKind;
  reason: string;
  claimId?: string;
  evidenceId?: string;
  requiredEvidenceId?: string;
  requiredEvidenceIds?: string[];
  requiredEvidenceKind?: string;
  declaredCommand?: string;
};

export function proofGap(
  kind: ProofGapKind,
  reason: string,
  context: Omit<ProofGap, "kind" | "reason"> | { obligationId: string }
): ProofGap {
  return {
    ...context,
    kind,
    reason
  };
}
