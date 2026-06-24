import type { RunInputs, EvidenceContentReader, EvidencePointer } from "../../contracts/types.js";
import type { TaskManifest } from "../../manifest/task-manifest.js";
import type { CompiledObligation, EvaluatedObligation } from "../compiled-obligations.js";
import { isEvidencePresent, lookupEvidencePointer } from "../../core/evidence-helpers.js";

type ClaimSupportStatus = "supported" | "unsupported" | "rejected";

type ReviewClaim = {
  id: string;
  text: string;
  requiredEvidence: string[];
  providedEvidence: string[];
  claimType: string;
  causal: boolean;
  supportStatus: ClaimSupportStatus;
};

type ClaimMap = {
  version: string;
  claims: ReviewClaim[];
};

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

function stringArray(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string")
    ? value
    : undefined;
}

function parseClaimMap(content: string): ClaimMap | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return undefined;
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return undefined;
  const root = parsed as Record<string, unknown>;
  if (typeof root.version !== "string" || !Array.isArray(root.claims)) return undefined;

  const claims: ReviewClaim[] = [];
  for (const rawClaim of root.claims) {
    if (typeof rawClaim !== "object" || rawClaim === null || Array.isArray(rawClaim)) return undefined;
    const claim = rawClaim as Record<string, unknown>;
    const requiredEvidence = stringArray(claim.requiredEvidence);
    const providedEvidence = stringArray(claim.providedEvidence);
    const supportStatus = claim.supportStatus;
    if (
      typeof claim.id !== "string" ||
      typeof claim.text !== "string" ||
      requiredEvidence === undefined ||
      providedEvidence === undefined ||
      typeof claim.claimType !== "string" ||
      typeof claim.causal !== "boolean" ||
      (supportStatus !== "supported" && supportStatus !== "unsupported" && supportStatus !== "rejected")
    ) {
      return undefined;
    }
    claims.push({
      id: claim.id,
      text: claim.text,
      requiredEvidence,
      providedEvidence,
      claimType: claim.claimType,
      causal: claim.causal,
      supportStatus
    });
  }

  return { version: root.version, claims };
}

async function readClaimMap(
  inputs: RunInputs,
  reader: EvidenceContentReader
): Promise<{ claimMap?: ClaimMap; pointer?: EvidencePointer; error?: EvaluatedObligation }> {
  const pointer = lookupEvidencePointer(inputs, "claim_map");
  if (!pointer || !isEvidencePresent(inputs, "claim_map")) {
    return { error: missingClaimMap("Claim map evidence is required for data analysis review.") };
  }

  const readResult = await reader(pointer);
  if (readResult.error || readResult.content === null) {
    return {
      pointer,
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

  const claimMap = parseClaimMap(readResult.content);
  if (!claimMap) {
    return { pointer, error: invalidClaimMap("Claim map must match the data analysis review claim contract.") };
  }

  return { claimMap, pointer };
}

function missingEvidenceForClaim(claim: ReviewClaim, inputs: RunInputs): string[] {
  if (claim.requiredEvidence.length === 0) return ["claim_map"];
  return claim.requiredEvidence.filter((evidenceId) =>
    !claim.providedEvidence.includes(evidenceId) || !isEvidencePresent(inputs, evidenceId)
  );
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

  const claims = readResult.claimMap?.claims.filter((claim) => !claim.causal) ?? [];
  for (const claim of claims) {
    const missingEvidence = missingEvidenceForClaim(claim, inputs);
    if (claim.supportStatus !== "supported" || missingEvidence.length > 0) {
      const requestedEvidence = missingEvidence.length > 0 ? missingEvidence : claim.requiredEvidence;
      const reason = `Claim ${claim.id} is not supported by required evidence [${requestedEvidence.join(", ")}].`;
      return {
        status: "missing",
        evidenceIds: ["claim_map", ...claim.providedEvidence.filter((evidenceId) => isEvidencePresent(inputs, evidenceId))],
        reason,
        proofGap: proofGapForEvidence(reason, requestedEvidence)
      };
    }
  }

  return {
    status: "satisfied",
    evidenceIds: ["claim_map", ...new Set(claims.flatMap((claim) => claim.providedEvidence))],
    reason: "Non-causal claims in the claim map trace to declared supporting evidence."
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

  const causalClaims = readResult.claimMap?.claims.filter((claim) => claim.causal) ?? [];
  for (const claim of causalClaims) {
    if (claim.supportStatus !== "supported" && claim.supportStatus !== "rejected") {
      const reason = `Causal claim ${claim.id} must be supported or rejected in the claim map.`;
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
  }

  return {
    status: "satisfied",
    evidenceIds: ["claim_map"],
    reason: "Causal claims in the claim map are supported or rejected."
  };
}
