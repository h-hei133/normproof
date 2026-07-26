import type { CapturedPublicationInputs } from "./production.js";
import type { ProofPublicationOperations } from "./operations.js";

const sealedPublicationOperations = new WeakMap<object, ProofPublicationOperations>();

/** Bind one seal-bearing invocation to internal deterministic operations. */
export function bindInternalSealedPublicationOperations(
  captured: CapturedPublicationInputs,
  operations: ProofPublicationOperations
): () => void {
  if (sealedPublicationOperations.has(captured)) {
    throw new Error("sealed publication operations are already bound");
  }
  sealedPublicationOperations.set(captured, operations);
  return () => {
    if (sealedPublicationOperations.get(captured) === operations) {
      sealedPublicationOperations.delete(captured);
    }
  };
}

export function resolveInternalSealedPublicationOperations(
  captured: CapturedPublicationInputs
): ProofPublicationOperations | undefined {
  return sealedPublicationOperations.get(captured);
}
