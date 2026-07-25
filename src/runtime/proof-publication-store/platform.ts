import { linuxProofPublicationOperations } from "./linux-operations.js";
import {
  ProofPublicationRootChangedError,
  ProofPublicationRootOpenError,
  type ProofPublicationOperations,
  type ProofPublicationRootAnchor,
  type ProofPublicationRootOperations
} from "./operations.js";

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
  openRoot: async () => unsupported()
});

export function selectProofPublicationOperations(
  capability: ProofPublicationPlatformCapability = detectProofPublicationPlatformCapability()
): ProofPublicationOperations {
  return capability.supported
    ? linuxProofPublicationOperations
    : unsupportedOperations;
}

export const proofPublicationOperations: ProofPublicationOperations =
  selectProofPublicationOperations();

export function decorateProofPublicationOperations(
  operations: ProofPublicationOperations,
  decorate: (operations: ProofPublicationRootOperations) => ProofPublicationRootOperations
): ProofPublicationOperations {
  return Object.freeze({
    openRoot: async (path: string): Promise<ProofPublicationRootAnchor> => {
      const root = await operations.openRoot(path);
      try {
        return Object.freeze({
          operations: Object.freeze(decorate(root.operations)),
          confirmRoot: (target: string) => root.confirmRoot(target),
          close: () => root.close()
        });
      } catch (error) {
        await root.close().catch(() => undefined);
        throw error;
      }
    }
  });
}

/** Open a root, run work through its scoped operations, confirm identity, then close. */
export async function withOpenedProofPublicationRoot<T>(input: {
  runRoot: string;
  operations: ProofPublicationOperations;
  execute: (root: ProofPublicationRootAnchor) => Promise<T>;
}): Promise<T> {
  let root: ProofPublicationRootAnchor;
  try {
    root = await input.operations.openRoot(input.runRoot);
  } catch (error) {
    throw new ProofPublicationRootOpenError(error);
  }

  let outcome: Readonly<{ status: "completed"; value: T }>
    | Readonly<{ status: "failed"; error: unknown }>;
  try {
    outcome = { status: "completed", value: await input.execute(root) };
  } catch (error) {
    outcome = { status: "failed", error };
  }

  let confirmed = false;
  try {
    confirmed = await root.confirmRoot(input.runRoot);
  } catch {
    confirmed = false;
  }
  await root.close().catch(() => undefined);

  if (!confirmed) throw new ProofPublicationRootChangedError();
  if (outcome.status === "failed") throw outcome.error;
  return outcome.value;
}
