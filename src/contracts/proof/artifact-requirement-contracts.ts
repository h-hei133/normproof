import type { EvidenceAuthority } from "../base/types.js";

/** Artifact requirement status mirroring evidence presence. */
export type ArtifactRequirementStatus = "required" | "present" | "missing" | "invalid";

export type ArtifactRequirement = {
  artifactId: string;
  kind: string;
  requiredEvidenceId: string;
  requiredAuthority: EvidenceAuthority;
  observedAuthority?: EvidenceAuthority;
  relatedGateIds: string[];
  relatedObligationIds: string[];
  status: ArtifactRequirementStatus;
  reason: string;
};

/** Summary of artifact requirements for compact reporting. */
export type ArtifactRequirementSummary = {
  total: number;
  present: number;
  missing: number;
  invalid: number;
  artifactIds: string[];
};
