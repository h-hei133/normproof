import type { EvidenceAuthority, ObligationStatus } from "./types.js";

export type RequiredWhen =
  | "always"
  | "task.allowsMutation == true"
  | "task.allowsMutation == false"
  | "task.verification.commands.length > 0"
  | "task.mode == read_only"
  | "task.mode == controlled_mutation"
  | "task.goal includes package.json scripts";

export type CompiledObligationSource = "norm-profile";

export type CompiledObligationSeverity = "blocking";

export type CompiledObligationProfileRef = {
  id: string;
  version: string;
};

export type CompiledProofGap = {
  kind: "missing_evidence" | "verification_failed" | "contradictory_evidence";
  reason: string;
};

export type CompiledObligation = {
  id: string;
  templateId: string;
  title: string;
  source: CompiledObligationSource;
  type: string;
  severity: CompiledObligationSeverity;
  status: ObligationStatus;
  reason: string;
  requiredWhen: RequiredWhen;
  requiredEvidence: string[];
  evidenceRefs: string[];
  requiredAuthority: EvidenceAuthority;
  proofGap?: CompiledProofGap;
  profile: CompiledObligationProfileRef;
};

export type CompiledObligationDocument = {
  profile: CompiledObligationProfileRef;
  obligations: CompiledObligation[];
  sourceSummary: Record<CompiledObligationSource, number>;
};
