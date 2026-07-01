import type { RunInputs, EvidencePointer, ObligationStatus } from "../contracts/base/types.js";
import type { ProofGapKind } from "./proof-gaps.js";
import type { ProofInputCompiledProofGap } from "./proof/proof-inputs.js";

/**
 * Normalizes an evidence ID to underscore format.
 */
export function normalizeEvidenceId(id: string): string {
  return id.replace(/-/g, "_");
}

/**
 * Checks if a given evidence ID matches another, resolving common aliases (like host_final_answer and final_answer).
 */
export function matchesEvidenceId(evId1: string, evId2: string): boolean {
  const norm1 = normalizeEvidenceId(evId1);
  const norm2 = normalizeEvidenceId(evId2);

  const isFinal1 = norm1 === "final_answer" || norm1 === "host_final_answer" || norm1 === "pi_final_answer";
  const isFinal2 = norm2 === "final_answer" || norm2 === "host_final_answer" || norm2 === "pi_final_answer";

  if (isFinal1 && isFinal2) {
    return true;
  }
  return norm1 === norm2;
}

/**
 * Looks up an evidence pointer in RunInputs by ID, resolving hyphen/underscore/alias variants.
 */
export function lookupEvidencePointer(inputs: RunInputs, evId: string): EvidencePointer | undefined {
  if (!inputs.evidences) return undefined;

  // Try direct lookup
  if (inputs.evidences[evId]) {
    return inputs.evidences[evId];
  }

  // Try normalized matching
  for (const [key, ptr] of Object.entries(inputs.evidences)) {
    if (matchesEvidenceId(key, evId)) {
      return ptr;
    }
  }

  return undefined;
}

/**
 * Checks if a specific evidence is present and has content.
 */
export function isEvidencePresent(inputs: RunInputs, evId: string): boolean {
  const ptr = lookupEvidencePointer(inputs, evId);
  if (!ptr) return false;
  return ptr.present && ptr.byteSize > 0;
}

/**
 * Maps a raw evidence error string to a structured proof gap kind and reason.
 */
export function mapEvidenceErrorToGap(rawEvId: string, err: string): ProofInputCompiledProofGap {
  let kind: ProofGapKind = "missing_evidence";
  let reason = `Required evidence ${rawEvId} failed: ${err}`;

  if (err === "missing") {
    kind = "missing_file";
    reason = `Required evidence file ${rawEvId} is missing.`;
  } else if (err === "oversized") {
    kind = "oversized_file";
    reason = `Required evidence file ${rawEvId} is oversized.`;
  } else if (err.includes("Access denied")) {
    kind = "unreadable_file";
    reason = `Access denied to evidence file ${rawEvId}: ${err}`;
  } else if (err.includes("invalid") || err === "invalid") {
    kind = "invalid_content";
    reason = `Required evidence file ${rawEvId} contains invalid content.`;
  } else {
    kind = "unreadable_file";
    reason = `Failed to read evidence file ${rawEvId}: ${err}`;
  }

  return { kind, reason, requiredEvidenceId: rawEvId };
}

/**
 * Maps an evidence pointer error into a structured status, reason, and proof gap.
 */
export function getEvidenceErrorGap(
  inputs: RunInputs,
  evidenceIds: string[]
): { status: ObligationStatus; reason: string; proofGap: ProofInputCompiledProofGap } | undefined {
  if (!inputs.evidences) return undefined;
  for (const rawEvId of evidenceIds) {
    const meta = lookupEvidencePointer(inputs, rawEvId);
    if (meta && meta.error) {
      const mapped = mapEvidenceErrorToGap(rawEvId, meta.error);
      return {
        status: "missing",
        reason: mapped.reason,
        proofGap: mapped
      };
    }
  }
  return undefined;
}
