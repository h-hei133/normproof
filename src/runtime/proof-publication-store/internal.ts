/**
 * Internal test-only injection surface. Not part of the production facade.
 * Do not import from Supervisor production modules.
 */
export {
  inspectProofPublication,
  inspectPublicationLifecycleState,
  inspectPublicationInputOrphans,
  inspectRequestedCommittedPublication,
  hasPublicationInputConflict,
  type CurrentProofPublication,
  type PublicationLifecycleState,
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
  sealCapturedPublicationInputs,
  type CapturedPublicationInputs,
  type FinalPublicationAuthorization
} from "./production.js";
export * from "./paths.js";
export * from "./platform.js";
