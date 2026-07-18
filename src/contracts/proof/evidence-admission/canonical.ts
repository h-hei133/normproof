import type { EvidenceAdmissionEligibility } from "./types.js";

export function canonicalEvidenceAdmissionEligibility(
  eligibility: EvidenceAdmissionEligibility
): EvidenceAdmissionEligibility {
  return {
    ...eligibility,
    reasonIds: [...eligibility.reasonIds].sort()
  };
}
