/**
 * Internal test-only injection surface. Not part of the production facade.
 * Do not import from Supervisor adapters.
 */
export {
  inspectProofPublication,
  inspectPublicationInputOrphans,
  inspectRequestedCommittedPublication,
  hasPublicationInputConflict,
  type CurrentProofPublication,
  type PublicationOrphanInspection
} from "./inspection.js";
export {
  proofPublicationOperations,
  isMissingPath,
  isPlatformUnsupported,
  type ProofPublicationOperations,
  type ProofPublicationRootAnchor,
  type BoundedDirectoryListing
} from "./operations.js";
export { publishProofPublication } from "./store.js";
export {
  publishSealedProofPublication,
  type SealedProofPublicationInput
} from "./production.js";
export * from "./paths.js";
export * from "./platform.js";
