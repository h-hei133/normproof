import type { EvidenceAuthority, ObligationStatus } from "../../contracts/base/types.js";
import type { ClaimBindingRecord } from "../claim-binding.js";
import type { ProofGapKind } from "../proof-gaps.js";

export type ProofInputProfileRef = {
  id: string;
  version: string;
};

export type ProofInputRequiredWhen =
  | "always"
  | "task.allowsMutation == true"
  | "task.allowsMutation == false"
  | "task.verification.commands.length > 0"
  | "task.mode == read_only"
  | "task.mode == controlled_mutation"
  | "task.goal includes package.json scripts";

export type ProofInputCompiledObligationSource = "norm-profile";

/**
 * Blocking obligations decide the verdict; advisory obligations are reported without blocking.
 * Mirrors `CompiledObligationSeverity` in the engine, which owns the compiled shape.
 */
export type ProofInputCompiledObligationSeverity = "blocking" | "advisory";

export type ProofInputCompiledProofGap = {
  kind: ProofGapKind;
  reason: string;
  claimId?: string;
  requiredEvidenceId?: string;
  requiredEvidenceIds?: string[];
  capturedEvidenceId?: string;
};

export type ProofInputVerificationCommandBinding = {
  declaredCommand: string;
  evidenceId?: string;
  capturedCommand?: string;
  normalizedCapturedCommand?: string;
  matched: boolean;
  bindingStatus: "bound" | "missing" | "mismatched" | "failed";
  exitCode?: string;
  outputCaptured: boolean;
  reason: string;
  proofGap?: ProofInputCompiledProofGap;
};

export type ProofInputVerificationCommandMatch = {
  declaredCommands: string[];
  capturedCommand?: string;
  normalizedCapturedCommand?: string;
  matched: boolean;
  matchedDeclaredCommand?: string;
  allDeclaredCommandsPassed?: boolean;
  commandBindings?: ProofInputVerificationCommandBinding[];
  proofGap?: ProofInputCompiledProofGap;
};

export type ProofInputCompiledObligation = {
  id: string;
  templateId: string;
  title: string;
  source: ProofInputCompiledObligationSource;
  severity: ProofInputCompiledObligationSeverity;
  status: ObligationStatus;
  reason: string;
  requiredWhen: ProofInputRequiredWhen;
  requiredEvidence: string[];
  evidenceRefs: string[];
  requiredAuthority: EvidenceAuthority;
  proofGap?: ProofInputCompiledProofGap;
  proofGaps?: ProofInputCompiledProofGap[];
  claimBindings?: ClaimBindingRecord[];
  profile: ProofInputProfileRef;
  closureId: string;
};

export type ProofInputCompiledObligationDocument = {
  profile: ProofInputProfileRef;
  obligations: ProofInputCompiledObligation[];
  sourceSummary: Record<ProofInputCompiledObligationSource, number>;
  verificationCommandMatch?: ProofInputVerificationCommandMatch;
};
