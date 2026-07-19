/**
 * Narrow proof-publication filesystem capability probe.
 * Unsupported platforms fail closed before mutation.
 */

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
  const linux = process.platform === "linux";
  const supported = linux;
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
