export * from "./types.js";
export * from "./validators.js";

export const PROOF_PUBLICATION_LIMITS = Object.freeze({
  artifactCount: 3,
  maximumArtifactBytes: 4 * 1024 * 1024,
  maximumTotalArtifactBytes: 8 * 1024 * 1024,
  maximumCommitRecordBytes: 16 * 1024,
  maximumPendingEntries: 3,
  maximumCommittedEntries: 3,
  maximumPublicationDirectories: 128
});
