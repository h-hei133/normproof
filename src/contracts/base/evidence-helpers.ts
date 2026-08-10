import type { RunInputs, EvidencePointer } from "./types.js";

/**
 * Evidence-identifier lookup for contract-layer validators.
 *
 * `src/core/evidence-helpers.ts` carries the same three functions plus the proof-gap mapping, and is
 * what the engine and its closures use. The duplication is deliberate rather than accidental:
 * contracts may not import core without inverting the dependency direction, and these three
 * functions are pure identifier matching with no product semantics.
 *
 * Keep them identical. Anything that needs evidence *meaning* — presence rules, authority, proof-gap
 * classification — belongs in core and must not be added here.
 */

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

