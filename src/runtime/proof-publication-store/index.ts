/**
 * Production proof-publication facade.
 * Does not export raw exact-byte writers, directory mutation ops, or unaudited store entry.
 */
export {
  inspectProofPublication,
  inspectPublicationInputOrphans,
  type CurrentProofPublication,
  type PublicationOrphanInspection
} from "./inspection.js";
export {
  publishSealedProofPublication,
  type SealedProofPublicationInput
} from "./production.js";
export {
  CURRENT_PROOF_PUBLICATION_PATH,
  PROOF_PUBLICATION_ROOT,
  PROOF_PUBLICATION_PENDING,
  PROOF_PUBLICATION_COMMITTED,
  PROOF_PUBLICATION_MUTATION,
  proofPublicationPaths
} from "./paths.js";
export {
  detectProofPublicationPlatformCapability,
  type ProofPublicationPlatformCapability
} from "./platform.js";
