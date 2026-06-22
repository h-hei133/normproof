import type { RunInputs, EvidencePointer } from "./types.js";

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
