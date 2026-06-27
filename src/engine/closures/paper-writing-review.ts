import type { ClaimMapClaim, ClaimMapContract } from "../../contracts/claim-map-contracts.js";
import { parseClaimMapContractText } from "../../contracts/claim-map-contracts.js";
import type { CitationMapContract } from "../../contracts/citation-map-contracts.js";
import { parseCitationMapContractText, validateCitationMapContract } from "../../contracts/citation-map-contracts.js";
import type { EvidenceContentReader, RunInputs } from "../../contracts/types.js";
import { bindClaimsToEvidence, type ClaimBindingProofGap, type ClaimBindingRecord } from "../../core/claim-binding.js";
import { isEvidencePresent, lookupEvidencePointer } from "../../core/evidence-helpers.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import type { CompiledObligation, CompiledProofGap, EvaluatedObligation } from "../compiled-obligations.js";

const NON_PROOF_SUPPORT_EVIDENCE_IDS = new Set([
  "citation_map",
  "paper_draft",
  "host_final_answer",
  "final_answer",
  "pi_final_answer",
  "novelty_statement"
]);

function proofGapForEvidence(reason: string, evidenceIds: string[]): CompiledProofGap {
  const uniqueIds = [...new Set(evidenceIds)].filter((id) => id.length > 0);
  return {
    kind: "missing_evidence",
    reason,
    ...(uniqueIds.length === 1 ? { requiredEvidenceId: uniqueIds[0] } : {}),
    ...(uniqueIds.length > 1 ? { requiredEvidenceIds: uniqueIds } : {})
  };
}

function missingClaimMap(reason: string): EvaluatedObligation {
  return {
    status: "missing",
    evidenceIds: [],
    reason,
    proofGap: {
      kind: "missing_evidence",
      reason,
      requiredEvidenceId: "claim_map"
    }
  };
}

function invalidClaimMap(reason: string): EvaluatedObligation {
  return {
    status: "missing",
    evidenceIds: ["claim_map"],
    reason,
    proofGap: {
      kind: "invalid_content",
      reason,
      requiredEvidenceId: "claim_map"
    }
  };
}

function invalidCitationMap(reason: string): EvaluatedObligation {
  return {
    status: "missing",
    evidenceIds: ["claim_map", "citation_map"],
    reason,
    proofGap: {
      kind: "invalid_content",
      reason,
      requiredEvidenceId: "citation_map"
    }
  };
}

function toCompiledProofGap(gap: ClaimBindingProofGap): CompiledProofGap {
  return {
    kind: gap.kind,
    reason: gap.reason,
    ...(gap.claimId ? { claimId: gap.claimId } : {}),
    ...(gap.requiredEvidenceId ? { requiredEvidenceId: gap.requiredEvidenceId } : {}),
    ...(gap.requiredEvidenceIds ? { requiredEvidenceIds: gap.requiredEvidenceIds } : {})
  };
}

function scopedProofGaps(
  proofGaps: ClaimBindingProofGap[],
  bindings: ClaimBindingRecord[]
): CompiledProofGap[] {
  const claimIds = new Set(bindings.map((binding) => binding.claimId));
  return proofGaps.filter((gap) => claimIds.has(gap.claimId)).map(toCompiledProofGap);
}

function evidenceIdsForClaimBindings(bindings: ClaimBindingRecord[], inputs: RunInputs): string[] {
  const evidenceIds = bindings.flatMap((binding) => [
    ...binding.requiredEvidenceIds,
    ...binding.providedEvidenceIds,
    ...binding.missingEvidenceIds
  ]);
  const presentEvidenceIds = evidenceIds.filter((evidenceId) => isEvidencePresent(inputs, evidenceId));
  return [...new Set(["claim_map", ...presentEvidenceIds])];
}

async function readClaimMap(
  inputs: RunInputs,
  reader: EvidenceContentReader
): Promise<{ claimMap?: ClaimMapContract; error?: EvaluatedObligation }> {
  const pointer = lookupEvidencePointer(inputs, "claim_map");
  if (!pointer || !isEvidencePresent(inputs, "claim_map")) {
    return { error: missingClaimMap("Claim map evidence is required for paper writing review.") };
  }

  const readResult = await reader(pointer);
  if (readResult.error || readResult.content === null) {
    const reason = readResult.error ?? "Claim map evidence could not be read.";
    return {
      error: {
        status: "missing",
        evidenceIds: [],
        reason,
        proofGap: {
          kind: "unreadable_file",
          reason,
          requiredEvidenceId: "claim_map"
        }
      }
    };
  }

  const claimMap = parseClaimMapContractText(readResult.content);
  if (!claimMap) {
    return { error: invalidClaimMap("Claim map must match generic claim map contract version 1.") };
  }

  return { claimMap };
}


async function readCitationMap(
  inputs: RunInputs,
  reader: EvidenceContentReader
): Promise<{ citationMap?: CitationMapContract; error?: EvaluatedObligation }> {
  const pointer = lookupEvidencePointer(inputs, "citation_map");
  if (!pointer || !isEvidencePresent(inputs, "citation_map")) {
    const reason = "Citation map evidence is required to bind citations to paper writing claims.";
    return {
      error: {
        status: "missing",
        evidenceIds: ["claim_map"],
        reason,
        proofGap: {
          kind: "missing_evidence",
          reason,
          requiredEvidenceId: "citation_map"
        }
      }
    };
  }

  const readResult = await reader(pointer);
  if (readResult.error || readResult.content === null) {
    const reason = readResult.error ?? "Citation map evidence could not be read.";
    return {
      error: {
        status: "missing",
        evidenceIds: ["claim_map"],
        reason,
        proofGap: {
          kind: "unreadable_file",
          reason,
          requiredEvidenceId: "citation_map"
        }
      }
    };
  }

  try {
    const citationMap = validateCitationMapContract(JSON.parse(readResult.content));
    return { citationMap };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return { error: invalidCitationMap(`Citation map is invalid: ${errorMsg}`) };
  }
}

function isMajorClaim(claim: ClaimMapClaim): boolean {
  return claim.claimType === "major" || claim.riskTags?.includes("major") === true;
}

function isNoveltyClaim(claim: ClaimMapClaim): boolean {
  return claim.claimType === "novelty" || claim.riskTags?.includes("novelty") === true;
}

function citationMapBindsClaim(citationMap: CitationMapContract, citationId: string, claimId: string): boolean {
  return citationMap.citations.some((citation) => citation.id === citationId && citation.claimIds.includes(claimId));
}

function uniqueStrings(values: string[]): string[] {
  return values.filter((value, index) => value.length > 0 && values.indexOf(value) === index);
}

function concreteSupportEvidenceIds(claim: ClaimMapClaim): string[] {
  return claim.requiredEvidenceIds.filter((evidenceId) => !NON_PROOF_SUPPORT_EVIDENCE_IDS.has(evidenceId));
}

function weakSupportProofGap(claim: ClaimMapClaim): CompiledProofGap {
  const reason =
    `Claim ${claim.id} needs concrete support evidence; citation lists, draft text, final answer text, and novelty statements are not proof.`;
  return {
    kind: "missing_evidence",
    reason,
    claimId: claim.id,
    requiredEvidenceId: "source_snippets"
  };
}

export async function evaluatePaperWritingReviewEvidence(
  compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  _reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const missingEvidence = compiled.requiredEvidence.filter((evidenceId) => !isEvidencePresent(inputs, evidenceId));
  if (missingEvidence.length > 0) {
    const reason = `Required paper writing review evidence [${missingEvidence.join(", ")}] is missing for obligation ${compiled.id}.`;
    return {
      status: "missing",
      evidenceIds: compiled.requiredEvidence.filter((evidenceId) => isEvidencePresent(inputs, evidenceId)),
      reason,
      proofGap: proofGapForEvidence(reason, missingEvidence)
    };
  }

  return {
    status: "satisfied",
    evidenceIds: compiled.requiredEvidence,
    reason: `Required paper writing review evidence [${compiled.requiredEvidence.join(", ")}] for ${compiled.id} is present.`
  };
}

export async function evaluatePaperWritingMajorClaims(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const readResult = await readClaimMap(inputs, reader);
  if (readResult.error) return readResult.error;

  const majorClaims = readResult.claimMap!.claims.filter(isMajorClaim);
  if (majorClaims.length === 0) {
    const reason = "At least one major paper writing claim must be declared in the compact claim map.";
    return {
      status: "missing",
      evidenceIds: ["claim_map"],
      reason,
      proofGap: {
        kind: "missing_evidence",
        reason,
        requiredEvidenceId: "claim_map"
      }
    };
  }

  return {
    status: "satisfied",
    evidenceIds: ["claim_map"],
    reason: "Major paper writing claims are declared in the compact claim map."
  };
}

export async function evaluatePaperWritingClaimEvidenceMap(
  compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const readResult = await readClaimMap(inputs, reader);
  if (readResult.error) return readResult.error;

  const bindingResult = bindClaimsToEvidence(readResult.claimMap!, inputs, { claimMapEvidenceId: "claim_map" });
  const claimById = new Map(readResult.claimMap!.claims.map((claim) => [claim.id, claim]));
  const problemBindings = bindingResult.bindings.filter(
    (binding) =>
      binding.bindingStatus !== "bound" &&
      binding.bindingStatus !== "unsupported" &&
      binding.bindingStatus !== "unsupported_causal"
  );
  const weakSupportBindings = bindingResult.bindings.filter((binding) => {
    const claim = claimById.get(binding.claimId);
    return binding.bindingStatus === "bound" && claim !== undefined && concreteSupportEvidenceIds(claim).length === 0;
  });
  if (problemBindings.length > 0 || weakSupportBindings.length > 0) {
    const weakSupportGaps = weakSupportBindings
      .map((binding) => claimById.get(binding.claimId))
      .filter((claim): claim is ClaimMapClaim => claim !== undefined)
      .map(weakSupportProofGap);
    const proofGaps = [...scopedProofGaps(bindingResult.proofGaps, problemBindings), ...weakSupportGaps];
    const reason = proofGaps[0]?.reason ?? "A paper writing claim is not supported by required evidence.";
    return {
      status: "missing",
      evidenceIds: evidenceIdsForClaimBindings(bindingResult.bindings, inputs),
      reason,
      ...(proofGaps[0] ? { proofGap: proofGaps[0] } : {}),
      ...(proofGaps.length > 0 ? { proofGaps } : {}),
      claimBindings: bindingResult.bindings
    };
  }

  return {
    status: "satisfied",
    evidenceIds: evidenceIdsForClaimBindings(bindingResult.bindings, inputs),
    reason: "Paper writing claims trace to declared supporting evidence.",
    claimBindings: bindingResult.bindings
  };
}

export async function evaluatePaperWritingUnsupportedClaims(
  compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const readResult = await readClaimMap(inputs, reader);
  if (readResult.error) return readResult.error;

  const bindingResult = bindClaimsToEvidence(readResult.claimMap!, inputs, { claimMapEvidenceId: "claim_map" });
  const claimById = new Map(readResult.claimMap!.claims.map((claim) => [claim.id, claim]));
  const unsupportedBindings = bindingResult.bindings.filter(
    (binding) =>
      binding.bindingStatus === "unsupported" ||
      binding.bindingStatus === "unsupported_causal" ||
      binding.supportStatus === "unsupported"
  );

  if (unsupportedBindings.length > 0) {
    const proofGaps = unsupportedBindings.map((binding): CompiledProofGap => {
      const claim = claimById.get(binding.claimId);
      const concreteEvidence = claim ? concreteSupportEvidenceIds(claim) : [];
      const requiredEvidenceId = concreteEvidence.length > 0 ? concreteEvidence[0] : "source_snippets";
      const reason = `Claim ${binding.claimId} is marked unsupported and must stay not_proven.`;
      return {
        kind: "missing_evidence",
        reason,
        claimId: binding.claimId,
        requiredEvidenceId,
      };
    });

    const reason = proofGaps[0].reason;
    return {
      status: "missing",
      evidenceIds: evidenceIdsForClaimBindings(unsupportedBindings, inputs),
      reason,
      proofGap: proofGaps[0],
      proofGaps,
      claimBindings: bindingResult.bindings
    };
  }

  return {
    status: "satisfied",
    evidenceIds: ["claim_map"],
    reason: "No paper writing claims are marked unsupported.",
    claimBindings: bindingResult.bindings
  };
}



export async function evaluatePaperWritingCitationsBound(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const claimMapResult = await readClaimMap(inputs, reader);
  if (claimMapResult.error) return claimMapResult.error;
  const citationMapResult = await readCitationMap(inputs, reader);
  if (citationMapResult.error) return citationMapResult.error;

  const proofGaps: CompiledProofGap[] = [];
  const claimsWithCitationIds = claimMapResult.claimMap!.claims.filter((claim) => (claim.citationIds ?? []).length > 0);
  if (claimsWithCitationIds.length === 0) {
    const reason = "At least one compact citation id must be bound to a paper writing claim.";
    return {
      status: "missing",
      evidenceIds: ["claim_map", "citation_map"],
      reason,
      proofGap: {
        kind: "missing_evidence",
        reason,
        requiredEvidenceId: "citation_map"
      }
    };
  }

  for (const claim of claimsWithCitationIds) {
    for (const citationId of claim.citationIds ?? []) {
      if (!citationMapBindsClaim(citationMapResult.citationMap!, citationId, claim.id)) {
        const reason = `Citation ${citationId} must be bound to claim ${claim.id} in citation_map.`;
        proofGaps.push({
          kind: "missing_evidence",
          reason,
          claimId: claim.id,
          requiredEvidenceId: "citation_map"
        });
      }
    }
  }

  if (proofGaps.length > 0) {
    return {
      status: "missing",
      evidenceIds: ["claim_map", "citation_map"],
      reason: proofGaps[0].reason,
      proofGap: proofGaps[0],
      proofGaps
    };
  }

  return {
    status: "satisfied",
    evidenceIds: ["claim_map", "citation_map"],
    reason: "Citation ids are compactly bound to paper writing claims."
  };
}

export async function evaluatePaperWritingNoveltyClaims(
  _compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const readResult = await readClaimMap(inputs, reader);
  if (readResult.error) return readResult.error;

  const noveltyClaims = readResult.claimMap!.claims.filter(isNoveltyClaim);
  if (noveltyClaims.length === 0) {
    return {
      status: "satisfied",
      evidenceIds: ["claim_map"],
      reason: "No novelty claims require support or limitation marking."
    };
  }

  const bindingResult = bindClaimsToEvidence(readResult.claimMap!, inputs, { claimMapEvidenceId: "claim_map" });
  const bindingByClaimId = new Map(bindingResult.bindings.map((binding) => [binding.claimId, binding]));
  const proofGaps: CompiledProofGap[] = [];

  for (const claim of noveltyClaims) {
    const binding = bindingByClaimId.get(claim.id);
    const supportEvidenceIds = claim.requiredEvidenceIds.filter((id) => id !== "novelty_statement");
    const hasSupportedNoveltyEvidence =
      claim.supportStatus === "supported" &&
      binding?.bindingStatus === "bound" &&
      supportEvidenceIds.length > 0;
    const hasLimitationMarker = claim.limitationRequired === true && isEvidencePresent(inputs, "limitations_section");
    if (hasSupportedNoveltyEvidence || hasLimitationMarker) continue;

    const requestedEvidenceIds = uniqueStrings([...supportEvidenceIds, "limitations_section"]);
    const reason = `Novelty claim ${claim.id} needs explicit support evidence or a limitation marker; novelty statements alone are not proof.`;
    proofGaps.push({
      kind: "missing_evidence",
      reason,
      claimId: claim.id,
      ...(requestedEvidenceIds.length === 1 ? { requiredEvidenceId: requestedEvidenceIds[0] } : {}),
      ...(requestedEvidenceIds.length > 1 ? { requiredEvidenceIds: requestedEvidenceIds } : {})
    });
  }

  if (proofGaps.length > 0) {
    return {
      status: "missing",
      evidenceIds: ["claim_map", ...noveltyClaims.flatMap((claim) => claim.requiredEvidenceIds).filter((id) => isEvidencePresent(inputs, id))],
      reason: proofGaps[0].reason,
      proofGap: proofGaps[0],
      proofGaps
    };
  }

  return {
    status: "satisfied",
    evidenceIds: uniqueStrings([
      "claim_map",
      ...noveltyClaims.flatMap((claim) => claim.requiredEvidenceIds).filter((id) => isEvidencePresent(inputs, id)),
      ...(isEvidencePresent(inputs, "limitations_section") ? ["limitations_section"] : [])
    ]),
    reason: "Novelty claims are supported by explicit evidence or marked with limitations."
  };
}
