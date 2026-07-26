/**
 * Internal test and application-adapter surface only.
 * Supervisor production code may import production.js for the controlled application path;
 * tests import this module. Not the public facade.
 */
export {
  inspectProofPublication,
  inspectProofPublicationWithBackend,
  inspectPublicationLifecycleState,
  inspectPublicationLifecycleStateWithBackend,
  inspectPublicationInputOrphans,
  inspectRequestedCommittedPublication,
  inspectRetainedCommittedCandidate,
  type CurrentProofPublication,
  type PublicationLifecycleState,
  type PublicationOrphanInspection
} from "./inspection.js";
export {
  isMissingPath,
  isPlatformUnsupported,
  isOrdinaryDirectoryEntry,
  isRegularFileEntry,
  sameEntryChange,
  sameEntryIdentity,
  type ProofPublicationOperations,
  type ProofPublicationEntrySnapshot,
  type ProofPublicationRootOperations,
  type ProofPublicationRootAnchor,
  type BoundedDirectoryListing
} from "./operations.js";
export {
  publishProofPublication,
  confirmDurableCurrentPublication,
  confirmDurableCurrentPublicationWithMutationDisposition,
  recoverCommitDurability,
  recoverCommitDurabilityWithMutationDisposition,
  armProofPublicationInternalFault,
  observeProofPublicationInternal,
  type PreCreateCommitAuthorization,
  type DurabilityConfirmationWithMutationDisposition,
  type ProofPublicationInternalFault,
  type ProofPublicationInternalObservationEvent
} from "./store.js";
export {
  validateCommitDurabilityRecord,
  sameDurabilityIdentity,
  type CommitDurabilityRecord,
  type CommitDurabilitySettlementRecord,
  type CommitDurabilityUncertaintyRecord
} from "./durability.js";
export {
  publishSealedProofPublication,
  sealCapturedPublicationInputs,
  confirmSealedCurrentPublicationDurability,
  reconstructSealedPublicationExpectation,
  type CapturedPublicationInputs,
  type FinalPublicationAuthorization
} from "./production.js";
export { bindInternalSealedPublicationOperations } from "./internal-operations.js";
export * from "./paths.js";
export * from "./platform.js";
