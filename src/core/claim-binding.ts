import type { ClaimMapClaim, ClaimMapContract, ClaimSupportStatus } from "../contracts/proof/claim-map-contracts.js";
import type { RunInputs } from "../contracts/base/types.js";
import { isEvidencePresent } from "./evidence-helpers.js";
import type { ProofGapKind } from "./proof-gaps.js";

export type ClaimBindingStatus = "bound" | "missing" | "unsupported" | "unsupported_causal";

export type ClaimBindingRecord = {
  claimId: string;
  claimType: string;
  domain: string;
  supportStatus: ClaimSupportStatus;
  requiredEvidenceIds: string[];
  providedEvidenceIds: string[];
  missingEvidenceIds: string[];
  bindingStatus: ClaimBindingStatus;
  causal?: boolean;
};

export type ClaimBindingProofGap = {
  kind: ProofGapKind;
  reason: string;
  claimId: string;
  requiredEvidenceId?: string;
  requiredEvidenceIds?: string[];
};

export type ClaimBindingResult = {
  bindings: ClaimBindingRecord[];
  proofGaps: ClaimBindingProofGap[];
};

export type ClaimBindingOptions = {
  claimMapEvidenceId: string;
};

function uniqueStrings(values: string[]): string[] {
  return [...new Set(values)].filter((value) => value.length > 0);
}

function missingEvidenceForClaim(claim: ClaimMapClaim, inputs: RunInputs, claimMapEvidenceId: string): string[] {
  if (claim.requiredEvidenceIds.length === 0) return [claimMapEvidenceId];
  return uniqueStrings(
    claim.requiredEvidenceIds.filter(
      (evidenceId) => !claim.providedEvidenceIds.includes(evidenceId) || !isEvidencePresent(inputs, evidenceId)
    )
  );
}

function bindingStatusFor(claim: ClaimMapClaim, missingEvidenceIds: string[]): ClaimBindingStatus {
  if (missingEvidenceIds.length > 0) return "missing";
  if (claim.causal === true && claim.supportStatus === "unsupported") return "unsupported_causal";
  if (claim.causal === true && claim.supportStatus === "rejected") return "bound";
  if (claim.supportStatus !== "supported") return "unsupported";
  return "bound";
}

function requestedEvidenceForClaim(
  claim: ClaimMapClaim,
  bindingStatus: ClaimBindingStatus,
  missingEvidenceIds: string[],
  claimMapEvidenceId: string
): string[] {
  if (missingEvidenceIds.length > 0) return missingEvidenceIds;
  if (bindingStatus === "unsupported_causal") return [claimMapEvidenceId];
  if (claim.requiredEvidenceIds.length > 0) return claim.requiredEvidenceIds;
  return [claimMapEvidenceId];
}

function proofGapForClaim(
  claim: ClaimMapClaim,
  bindingStatus: ClaimBindingStatus,
  requestedEvidenceIds: string[]
): ClaimBindingProofGap | undefined {
  if (bindingStatus === "bound") return undefined;

  const uniqueIds = uniqueStrings(requestedEvidenceIds);
  const reason = bindingStatus === "unsupported_causal"
    ? `Causal claim ${claim.id} must be supported or rejected in the claim map.`
    : `Claim ${claim.id} is not supported by required evidence [${uniqueIds.join(", ")}].`;

  return {
    kind: "missing_evidence",
    reason,
    claimId: claim.id,
    ...(uniqueIds.length === 1 ? { requiredEvidenceId: uniqueIds[0] } : {}),
    ...(uniqueIds.length > 1 ? { requiredEvidenceIds: uniqueIds } : {})
  };
}

export function bindClaimsToEvidence(
  claimMap: ClaimMapContract,
  inputs: RunInputs,
  options: ClaimBindingOptions
): ClaimBindingResult {
  const bindings: ClaimBindingRecord[] = [];
  const proofGaps: ClaimBindingProofGap[] = [];

  for (const claim of claimMap.claims) {
    const missingEvidenceIds = missingEvidenceForClaim(claim, inputs, options.claimMapEvidenceId);
    const bindingStatus = bindingStatusFor(claim, missingEvidenceIds);
    const requestedEvidenceIds = requestedEvidenceForClaim(
      claim,
      bindingStatus,
      missingEvidenceIds,
      options.claimMapEvidenceId
    );
    const proofGap = proofGapForClaim(claim, bindingStatus, requestedEvidenceIds);

    bindings.push({
      claimId: claim.id,
      claimType: claim.claimType,
      domain: claim.domain,
      supportStatus: claim.supportStatus,
      requiredEvidenceIds: [...claim.requiredEvidenceIds],
      providedEvidenceIds: [...claim.providedEvidenceIds],
      missingEvidenceIds,
      bindingStatus,
      ...(claim.causal !== undefined ? { causal: claim.causal } : {})
    });
    if (proofGap) proofGaps.push(proofGap);
  }

  return {
    bindings,
    proofGaps
  };
}
