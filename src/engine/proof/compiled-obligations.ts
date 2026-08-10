import type { EvidenceAuthority, ObligationStatus } from "../../contracts/base/types.js";
import type { ClaimBindingRecord } from "../../core/claim-binding.js";
import type { ProofGapKind } from "../../core/proof-gaps.js";

export type RequiredWhen =
  | "always"
  | "task.allowsMutation == true"
  | "task.allowsMutation == false"
  | "task.verification.commands.length > 0"
  | "task.mode == read_only"
  | "task.mode == controlled_mutation"
  | "task.goal includes package.json scripts";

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
  closureId: string;
};

export type CompiledObligationDocument = {
  profile: CompiledObligationProfileRef;
  obligations: CompiledObligation[];
  sourceSummary: Record<CompiledObligationSource, number>;
  verificationCommandMatch?: VerificationCommandMatch;
};
