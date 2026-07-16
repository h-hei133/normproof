export {
  deriveCompletionCandidateIdentity,
  hashCanonicalCompletionClaim,
  loadCompletionClaimRecords,
  loadCurrentCompletionClaim,
  storeCompletionClaim,
  validateCompletionClaimRecordMeta
} from "./claim-store.js";
export type {
  CompletionCandidateBinding,
  CompletionClaimIntakeResult,
  CompletionClaimRecordMeta,
  LoadedCompletionClaimRecord
} from "./claim-store.js";
