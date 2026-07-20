/**
 * Internal test and application-adapter surface only.
 * Supervisor production code may import production.js for the controlled application path;
 * tests import this module. Not the public facade.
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
export {
  publishProofPublication,
  confirmDurableCurrentPublication
} from "./store.js";
export {
  publishSealedProofPublication,
  sealCapturedPublicationInputs,
  confirmSealedCurrentPublicationDurability,
  reconstructSealedPublicationExpectation,
  type CapturedPublicationInputs,
  type FinalPublicationAuthorization
} from "./production.js";
export * from "./paths.js";
export * from "./platform.js";
