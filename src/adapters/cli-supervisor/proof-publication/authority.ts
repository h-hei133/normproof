/**
 * Pure publication authority resolver.
 * Combines store outcome, lifecycle observation, requested identities, and phase.
 * Unknown store outcomes never project as valid proof authority.
 */
import type { ProofPublicationStoreResult } from "../../../contracts/proof-publication-store/index.js";
import type {
  CurrentProofPublication,
  PublicationLifecycleState
} from "../../../runtime/proof-publication-store/index.js";
import { deepFreeze } from "../../../utils/deep-freeze.js";
import type { SupervisorSession } from "../session.js";

export type PublicationAuthorityPhase = "startup" | "post_mutation" | "recovery";

export type RequestedPublicationIdentities = Readonly<{
  runId: string;
  publicationInputIdentity: string | null;
  publicationCandidateIdentity: string | null;
  commitRecordIdentity: string | null;
}>;

export type SupervisorPublicationProjection = Readonly<{
  publicationState: SupervisorSession["publicationState"];
  publicationCandidateIdentity: string | null;
  publicationInputIdentity: string | null;
  publicationCommitRecordIdentity: string | null;
  publicationVerdictStatus: string | null;
  publicationRecoveryRequired: boolean;
  publicationReason: string | null;
  mutationsBlocked: boolean;
}>;

function cleared(
  reason: string | null,
  options: { recoveryRequired: boolean; state?: SupervisorSession["publicationState"] }
): SupervisorPublicationProjection {
  return deepFreeze({
    publicationState: options.state
      ?? (options.recoveryRequired ? "recovery_required" : "none"),
    publicationCandidateIdentity: null,
    publicationInputIdentity: null,
    publicationCommitRecordIdentity: null,
    publicationVerdictStatus: null,
    publicationRecoveryRequired: options.recoveryRequired,
    publicationReason: reason,
    mutationsBlocked: options.recoveryRequired
  });
}

function validFromPublication(
  publication: CurrentProofPublication
): SupervisorPublicationProjection {
  return deepFreeze({
    publicationState: "valid",
    publicationCandidateIdentity: publication.candidate.publicationCandidateIdentity,
    publicationInputIdentity: publication.candidate.publicationInputIdentity,
    publicationCommitRecordIdentity: publication.commitRecord.commitRecordIdentity,
    publicationVerdictStatus: publication.candidate.verdict.status,
    publicationRecoveryRequired: false,
    publicationReason: null,
    mutationsBlocked: true
  });
}

function identitiesMatch(
  publication: CurrentProofPublication,
  store: Extract<ProofPublicationStoreResult, { status: "published" }>,
  requested: RequestedPublicationIdentities | null | undefined
): boolean {
  const record = store.commitRecord;
  const candidate = publication.candidate;
  if (publication.commitRecord.commitRecordIdentity !== record.commitRecordIdentity) {
    return false;
  }
  if (candidate.publicationCandidateIdentity !== record.publicationCandidateIdentity) {
    return false;
  }
  if (candidate.publicationInputIdentity !== record.publicationInputIdentity) {
    return false;
  }
  if (requested === null || requested === undefined) {
    return true;
  }
  if (requested.runId !== record.runId) return false;
  if (requested.publicationCandidateIdentity !== null
      && requested.publicationCandidateIdentity !== record.publicationCandidateIdentity) {
    return false;
  }
  if (requested.publicationInputIdentity !== null
      && requested.publicationInputIdentity !== record.publicationInputIdentity) {
    return false;
  }
  if (requested.commitRecordIdentity !== null
      && requested.commitRecordIdentity !== record.commitRecordIdentity) {
    return false;
  }
  return true;
}

function fromLifecycleAlone(
  lifecycle: PublicationLifecycleState
): SupervisorPublicationProjection {
  if (lifecycle.status === "valid") {
    return validFromPublication(lifecycle.publication);
  }
  if (lifecycle.status === "clean") {
    return cleared(null, { recoveryRequired: false, state: "none" });
  }
  if (lifecycle.status === "recoverable") {
    const candidateIdentity = lifecycle.candidateIdentity === ".publication-mutation"
      ? null
      : lifecycle.candidateIdentity;
    return deepFreeze({
      publicationState: "recovery_required" as const,
      publicationCandidateIdentity: candidateIdentity,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null,
      publicationVerdictStatus: null,
      publicationRecoveryRequired: true,
      publicationReason: `recoverable_${lifecycle.kind}`,
      mutationsBlocked: true
    });
  }
  return cleared(lifecycle.reason, {
    recoveryRequired: true,
    state: lifecycle.status === "invalid" ? "invalid" : "recovery_required"
  });
}

/**
 * Resolve session publication authority from store outcome and lifecycle observation.
 * Pure: no I/O. Exhaustively classifies published / not_published / unknown / startup.
 */
export function resolvePublicationAuthority(input: {
  storeOutcome: ProofPublicationStoreResult | null;
  lifecycle: PublicationLifecycleState;
  requested?: RequestedPublicationIdentities | null;
  phase: PublicationAuthorityPhase;
}): SupervisorPublicationProjection {
  const { storeOutcome, lifecycle, requested, phase } = input;

  // Unknown durability never projects proof identities or a valid verdict.
  if (storeOutcome?.status === "unknown") {
    return cleared(storeOutcome.reason, {
      recoveryRequired: true,
      state: "recovery_required"
    });
  }

  if (storeOutcome?.status === "published") {
    if (lifecycle.status === "valid"
        && identitiesMatch(lifecycle.publication, storeOutcome, requested)) {
      return validFromPublication(lifecycle.publication);
    }
    return cleared(
      lifecycle.status === "valid"
        ? "publication_identity_mismatch"
        : ("reason" in lifecycle ? lifecycle.reason : "publication_not_confirmed"),
      { recoveryRequired: true, state: "recovery_required" }
    );
  }

  if (storeOutcome?.status === "not_published") {
    if (lifecycle.status === "clean") {
      return cleared(storeOutcome.reason, { recoveryRequired: false, state: "none" });
    }
    // Any residual or uncertain lifecycle after not-published stays restricted.
    const base = fromLifecycleAlone(lifecycle);
    return deepFreeze({
      ...base,
      publicationState: base.publicationState === "valid"
        ? "recovery_required"
        : base.publicationState,
      publicationCandidateIdentity: base.publicationState === "valid"
        ? null
        : base.publicationCandidateIdentity,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null,
      publicationVerdictStatus: null,
      publicationRecoveryRequired: true,
      publicationReason: base.publicationReason ?? storeOutcome.reason,
      mutationsBlocked: true
    });
  }

  // No store outcome: startup restoration or recovery observation only.
  if (phase === "startup" && lifecycle.status === "valid") {
    return validFromPublication(lifecycle.publication);
  }
  if (phase === "recovery" && lifecycle.status === "valid") {
    // Caller must complete durability confirmation before treating as authority.
    // Resolver alone never elevates recovery-phase valid without store published.
    return cleared("durability_confirmation_required", {
      recoveryRequired: true,
      state: "recovery_required"
    });
  }
  return fromLifecycleAlone(lifecycle);
}
