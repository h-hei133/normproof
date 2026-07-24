import { resolveContainedRecordPath } from "../run-records/record-paths.js";

export const CURRENT_PROOF_PUBLICATION_PATH = "current-proof-publication.json";
export const PROOF_PUBLICATION_ROOT = "proof-publications";
export const PROOF_PUBLICATION_PENDING = "pending";
export const PROOF_PUBLICATION_COMMITTED = "committed";
export const PROOF_PUBLICATION_MUTATION = ".publication-mutation";
/** Non-proof residual: commit durability uncertainty surviving process restart. */
export const COMMIT_DURABILITY_UNCERTAINTY = ".commit-durability-uncertainty.json";
export const COMMIT_DURABILITY_SETTLEMENT = ".commit-durability-settlement.json";

export function proofPublicationPaths(runRoot: string, candidateIdentity?: string) {
  const root = resolveContainedRecordPath(runRoot, PROOF_PUBLICATION_ROOT);
  const pendingRoot = resolveContainedRecordPath(root, PROOF_PUBLICATION_PENDING);
  const committedRoot = resolveContainedRecordPath(root, PROOF_PUBLICATION_COMMITTED);
  return {
    root,
    pendingRoot,
    committedRoot,
    mutation: resolveContainedRecordPath(pendingRoot, PROOF_PUBLICATION_MUTATION),
    durabilityUncertainty: resolveContainedRecordPath(pendingRoot, COMMIT_DURABILITY_UNCERTAINTY),
    durabilitySettlement: resolveContainedRecordPath(pendingRoot, COMMIT_DURABILITY_SETTLEMENT),
    current: resolveContainedRecordPath(runRoot, CURRENT_PROOF_PUBLICATION_PATH),
    ...(candidateIdentity === undefined ? {} : {
      pending: resolveContainedRecordPath(pendingRoot, candidateIdentity),
      committed: resolveContainedRecordPath(committedRoot, candidateIdentity)
    })
  };
}
