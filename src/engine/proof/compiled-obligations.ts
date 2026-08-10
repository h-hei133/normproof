import type { EvidenceAuthority, ObligationStatus } from "../../contracts/base/types.js";
import type { ObligationExpression } from "../../contracts/proof/obligation-expression.js";
import type { ClaimBindingRecord } from "../../core/claim-binding.js";
import type { ProofGapKind } from "../../core/proof-gaps.js";

/**
 * When an obligation applies.
 *
 * Block 3 replaced a seven-literal enumeration with an applicability expression. The enumeration is
 * still accepted at the profile parse boundary and translated mechanically, so a pack that names a
 * built-in condition keeps working; what changed is that a *new* condition no longer needs a branch
 * in `norm-engine.ts`.
 */
export type RequiredWhen = ObligationExpression;

export type CompiledObligationSource = "norm-profile";

/**
 * Blocking obligations decide the verdict; advisory obligations are reported without blocking.
 * A run whose blocking obligations all hold but which carries open advisory obligations is
 * `partial`.
 */
export type CompiledObligationSeverity = "blocking" | "advisory";

export type CompiledObligationProfileRef = {
  id: string;
  version: string;
};

export type EvaluatedObligation = {
  status: ObligationStatus;
  evidenceIds: string[];
  reason: string;
  proofGap?: CompiledProofGap;
  proofGaps?: CompiledProofGap[];
  claimBindings?: ClaimBindingRecord[];
};

export type CompiledProofGap = {
  kind: ProofGapKind;
  reason: string;
  claimId?: string;
  requiredEvidenceId?: string;
  requiredEvidenceIds?: string[];
  capturedEvidenceId?: string;
};

export type VerificationCommandBinding = {
  declaredCommand: string;
  evidenceId?: string;
  capturedCommand?: string;
  normalizedCapturedCommand?: string;
  matched: boolean;
  bindingStatus: "bound" | "missing" | "mismatched" | "failed";
  exitCode?: string;
  outputCaptured: boolean;
  reason: string;
  proofGap?: CompiledProofGap;
};

export type VerificationCommandMatch = {
  declaredCommands: string[];
  capturedCommand?: string;
  normalizedCapturedCommand?: string;
  matched: boolean;
  matchedDeclaredCommand?: string;
  allDeclaredCommandsPassed?: boolean;
  commandBindings?: VerificationCommandBinding[];
  proofGap?: CompiledProofGap;
};

export type CompiledObligation = {
  id: string;
  templateId: string;
  title: string;
  source: CompiledObligationSource;
  severity: CompiledObligationSeverity;
  status: ObligationStatus;
  reason: string;
  requiredWhen: RequiredWhen;
  requiredEvidence: string[];
  evidenceRefs: string[];
  requiredAuthority: EvidenceAuthority;
  proofGap?: CompiledProofGap;
  proofGaps?: CompiledProofGap[];
  claimBindings?: ClaimBindingRecord[];
  profile: CompiledObligationProfileRef;
  /** A rule compiled into the engine. Exactly one of this and `expression` is set. */
  closureId?: string;
  /** A rule stated declaratively in the pack. Exactly one of this and `closureId` is set. */
  expression?: ObligationExpression;
};

export type CompiledObligationDocument = {
  profile: CompiledObligationProfileRef;
  obligations: CompiledObligation[];
  sourceSummary: Record<CompiledObligationSource, number>;
  verificationCommandMatch?: VerificationCommandMatch;
};
