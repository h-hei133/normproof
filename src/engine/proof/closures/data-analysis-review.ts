import { parseClaimMapContractText, type ClaimMapContract } from "../../../contracts/proof/claim-map-contracts.js";
import type { RunInputs, EvidenceContentReader } from "../../../contracts/base/types.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import { bindClaimsToEvidence, type ClaimBindingProofGap, type ClaimBindingRecord } from "../../../core/claim-binding.js";
import type { CompiledObligation, CompiledProofGap, EvaluatedObligation } from "../compiled-obligations.js";
import { isEvidencePresent, lookupEvidencePointer } from "../../../core/evidence-helpers.js";

function proofGapForEvidence(reason: string, evidenceIds: string[]) {
  const uniqueIds = [...new Set(evidenceIds)].filter((id) => id.length > 0);
  return {
    kind: "missing_evidence" as const,
    reason,
    ...(uniqueIds.length === 1 ? { requiredEvidenceId: uniqueIds[0] } : {}),
    ...(uniqueIds.length > 1 ? { requiredEvidenceIds: uniqueIds } : {})
  };
}

function invalidClaimMap(reason: string): EvaluatedObligation {
  return {
    status: "missing",
    evidenceIds: [],
    reason,
    proofGap: {
      kind: "invalid_content",
      reason,
      requiredEvidenceId: "claim_map"
    }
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

async function readClaimMap(
  inputs: RunInputs,
  reader: EvidenceContentReader
): Promise<{ claimMap?: ClaimMapContract; error?: EvaluatedObligation }> {
  const pointer = lookupEvidencePointer(inputs, "claim_map");
  if (!pointer || !isEvidencePresent(inputs, "claim_map")) {
    return { error: missingClaimMap("Claim map evidence is required for data analysis review.") };
  }

  const readResult = await reader(pointer);
  if (readResult.error || readResult.content === null) {
    return {
      error: {
        status: "missing",
        evidenceIds: [],
        reason: readResult.error ?? "Claim map evidence could not be read.",
        proofGap: {
          kind: "unreadable_file",
          reason: readResult.error ?? "Claim map evidence could not be read.",
          requiredEvidenceId: "claim_map"
        }
      }
    };
  }

  const claimMap = parseClaimMapContractText(readResult.content);
  if (!claimMap) {
    return { error: invalidClaimMap("Claim map must match the generic claim map contract.") };
  }

  return { claimMap };
}

function toCompiledProofGap(gap: ClaimBindingProofGap): CompiledProofGap {
  return {
    kind: gap.kind,
    reason: gap.reason,
    claimId: gap.claimId,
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
  return [
    "claim_map",
    ...new Set(
      bindings
        .flatMap((binding) => binding.providedEvidenceIds)
        .filter((evidenceId) => isEvidencePresent(inputs, evidenceId))
    )
  ];
}

export async function evaluateDataAnalysisReviewEvidence(
  compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  _reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const missingEvidence = compiled.requiredEvidence.filter((evidenceId) => !isEvidencePresent(inputs, evidenceId));
  if (missingEvidence.length > 0) {
    const reason = `Required data analysis review evidence [${missingEvidence.join(", ")}] is missing for obligation ${compiled.id}.`;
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
    reason: `Required data analysis review evidence [${compiled.requiredEvidence.join(", ")}] for ${compiled.id} is present.`
  };
}

export async function evaluateDataAnalysisClaimMap(
  compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const readResult = await readClaimMap(inputs, reader);
  if (readResult.error) return readResult.error;

  const bindingResult = bindClaimsToEvidence(readResult.claimMap!, inputs, { claimMapEvidenceId: "claim_map" });
  const bindings = bindingResult.bindings.filter((binding) => binding.causal !== true);
  const problemBindings = bindings.filter((binding) => binding.bindingStatus !== "bound");
  if (problemBindings.length > 0) {
    const proofGaps = scopedProofGaps(bindingResult.proofGaps, problemBindings);
    const reason = proofGaps[0]?.reason ?? "A claim is not supported by required evidence.";
    return {
      status: "missing",
      evidenceIds: evidenceIdsForClaimBindings(bindings, inputs),
      reason,
      ...(proofGaps[0] ? { proofGap: proofGaps[0] } : {}),
      ...(proofGaps.length > 0 ? { proofGaps } : {}),
      claimBindings: bindings
    };
  }

  return {
    status: "satisfied",
    evidenceIds: evidenceIdsForClaimBindings(bindings, inputs),
    reason: "Non-causal claims in the claim map trace to declared supporting evidence.",
    claimBindings: bindings
  };
}

export async function evaluateDataAnalysisCausalClaims(
  compiled: CompiledObligation,
  inputs: RunInputs,
  _task: TaskManifest,
  reader: EvidenceContentReader
): Promise<EvaluatedObligation> {
  const readResult = await readClaimMap(inputs, reader);
  if (readResult.error) return readResult.error;

  const bindingResult = bindClaimsToEvidence(readResult.claimMap!, inputs, { claimMapEvidenceId: "claim_map" });
  const causalBindings = bindingResult.bindings.filter((binding) => binding.causal === true);
  const problemBindings = causalBindings.filter((binding) => binding.bindingStatus !== "bound");
  if (problemBindings.length > 0) {
    const proofGaps = scopedProofGaps(bindingResult.proofGaps, problemBindings);
    const reason = proofGaps[0]?.reason ?? "A causal claim is not supported or rejected in the claim map.";
    return {
      status: "missing",
      evidenceIds: evidenceIdsForClaimBindings(causalBindings, inputs),
      reason,
      ...(proofGaps[0] ? { proofGap: proofGaps[0] } : {}),
      ...(proofGaps.length > 0 ? { proofGaps } : {}),
      claimBindings: causalBindings
    };
  }

  return {
    status: "satisfied",
    evidenceIds: ["claim_map"],
    reason: "Causal claims in the claim map are supported or rejected.",
    claimBindings: causalBindings
  };
}
