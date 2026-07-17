export {
  loadCompletionClaimRecordFiles,
  loadCompletionClaimRecords,
  loadCurrentCompletionClaim,
  storeCompletionClaim,
  validateCompletionClaimRecords,
  validateCompletionClaimRecordMeta
} from "./claim-store.js";
export {
  deriveCompletionCandidateFromSnapshot,
  deriveCompletionCandidateIdentity,
  hashCanonicalCompletionClaim,
  selectCurrentCompletionClaim
} from "./candidate.js";
export type { CompletionCandidateBinding } from "./candidate.js";
export type {
  CompletionClaimIntakeResult,
  CompletionClaimRecordLoadResult,
  CompletionClaimStoreBoundary,
  CompletionClaimRecordMeta,
  LoadedCompletionClaimRecord
} from "./claim-store.js";
