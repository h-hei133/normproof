import { resolveContainedRecordPath } from "../run-records/record-paths.js";

export const CURRENT_PROOF_PUBLICATION_PATH = "current-proof-publication.json";
export const PROOF_PUBLICATION_ROOT = "proof-publications";
export const PROOF_PUBLICATION_PENDING = "pending";
export const PROOF_PUBLICATION_COMMITTED = "committed";
export const PROOF_PUBLICATION_MUTATION = ".publication-mutation";

export function proofPublicationPaths(runRoot: string, candidateIdentity?: string) {
  const root = resolveContainedRecordPath(runRoot, PROOF_PUBLICATION_ROOT);
  const pendingRoot = resolveContainedRecordPath(root, PROOF_PUBLICATION_PENDING);
  const committedRoot = resolveContainedRecordPath(root, PROOF_PUBLICATION_COMMITTED);
  return {
    root,
    pendingRoot,
    committedRoot,
    mutation: resolveContainedRecordPath(pendingRoot, PROOF_PUBLICATION_MUTATION),
    current: resolveContainedRecordPath(runRoot, CURRENT_PROOF_PUBLICATION_PATH),
    ...(candidateIdentity === undefined ? {} : {
      pending: resolveContainedRecordPath(pendingRoot, candidateIdentity),
      committed: resolveContainedRecordPath(committedRoot, candidateIdentity)
    })
  };
}
