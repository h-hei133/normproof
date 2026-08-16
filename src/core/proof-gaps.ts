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

/**
 * A proof gap as it appears inside compiled proof input, where the obligation is already the enclosing
 * scope and so is not repeated. It carries `capturedEvidenceId` — what was actually captured — which a
 * standalone `ProofGap` has no place for.
 *
 * It lives here rather than beside the compiled proof-input shape that contains it because the modules
 * that build one are evidence modules, not proof-input modules. While it lived there, producing a gap
 * meant importing the aggregate that also imports claim binding, and claim binding imports the evidence
 * helper that produces the gap — a cycle among three modules, none of which needed the other two.
 */
export type ProofInputCompiledProofGap = {
  kind: ProofGapKind;
  reason: string;
  claimId?: string;
  requiredEvidenceId?: string;
  requiredEvidenceIds?: string[];
  capturedEvidenceId?: string;
};
