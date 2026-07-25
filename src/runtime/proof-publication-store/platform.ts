import { linuxProofPublicationOperations } from "./linux-operations.js";
import type { ProofPublicationOperations } from "./operations.js";

/** Narrow proof-publication filesystem capability probe. */
export type ProofPublicationPlatformCapability = Readonly<{
  supported: boolean;
  reason: string | null;
  anchoredRootAccess: boolean;
  noFollowChildAccess: boolean;
  noReplaceCommittedMaterialization: boolean;
  fileSync: boolean;
  directorySync: boolean;
  stableIdentityConfirmation: boolean;
}>;

export function detectProofPublicationPlatformCapability(): ProofPublicationPlatformCapability {
  const supported = process.platform === "linux";
  return Object.freeze({
    supported,
    reason: supported ? null : "platform_capability_unsupported",
    anchoredRootAccess: supported,
    noFollowChildAccess: supported,
    noReplaceCommittedMaterialization: supported,
    fileSync: supported,
    directorySync: supported,
    stableIdentityConfirmation: supported
  });
}

function unsupported(): never {
  const error = new Error("platform_capability_unsupported") as Error & { code?: string };
  error.code = "PLATFORM_UNSUPPORTED";
  throw error;
}

const unsupportedOperations: ProofPublicationOperations = Object.freeze({
  openRoot: async () => unsupported(),
  stat: async () => unsupported(),
  makeDirectory: async () => unsupported(),
  list: async () => unsupported(),
  read: async () => unsupported(),
  createExclusiveFile: async () => unsupported(),
  writeExclusive: async () => unsupported(),
  writeExclusiveSynced: async () => unsupported(),
  promoteDirectoryNoReplace: async () => unsupported(),
  removeLeaf: async () => unsupported(),
  syncDirectory: async () => unsupported(),
  syncFile: async () => unsupported()
});

export function selectProofPublicationOperations(
  capability: ProofPublicationPlatformCapability = detectProofPublicationPlatformCapability()
): ProofPublicationOperations {
  return capability.supported
    ? linuxProofPublicationOperations
    : unsupportedOperations;
}
