/**
 * Controlled application publication path.
 * Sole production module that seals captured inputs and invokes durable publication.
 * Callers supply only Supervisor-owned execution context — never pre-built proof fields.
 */
import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";
import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import type { ProofPublicationStoreResult } from "../../../contracts/proof-publication-store/index.js";
import {
  confirmSealedCurrentPublicationDurability,
  publishSealedProofPublication,
  reconstructSealedPublicationExpectation,
  sealCapturedPublicationInputs
} from "../../../runtime/proof-publication-store/production.js";
import type { CurrentProofPublication } from "../../../runtime/proof-publication-store/index.js";
import { deepFreeze } from "../../../utils/deep-freeze.js";
import type { SupervisorSession } from "../session.js";
import { confirmSessionOwnership } from "../session-lifecycle/live-ownership.js";
import { isProcessDefinitelyAbsent } from "../session-lifecycle/lease.js";
import { capturePublicationInputs } from "./sealed-inputs.js";
import { identityFromCanonicalValue } from "../../../core/canonical-json.js";
import type { RequestedPublicationIdentities } from "./authority.js";

export type ApplicationPublicationResult =
  | Readonly<{
      status: "failed";
      reason: string;
      store: null;
      requested: null;
    }>
  | Readonly<{
      status: "completed";
      reason: null;
      store: ProofPublicationStoreResult;
      requested: RequestedPublicationIdentities;
    }>;

function inputFingerprint(captured: {
  identityFields: unknown;
  runInputs: unknown;
  compiledObligations: unknown;
  task: unknown;
  finalCheckpoint: unknown;
}): string {
  return identityFromCanonicalValue("publication-input-fingerprint", {
    identityFields: captured.identityFields,
    runInputs: captured.runInputs,
    compiledObligations: captured.compiledObligations,
    task: captured.task,
    finalCheckpoint: captured.finalCheckpoint
  });
}

/**
 * Capture canonical proof inputs inside the controlled operation, seal, and publish.
 * Reconstructs expected identities before the store; final authorization binds them.
 * Uses session ownership (child must already be absent or never present).
 */
export async function runApplicationProofPublication(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState;
  manifestPath: string;
  taskManifest: TaskManifest;
  taskManifestHash: string;
  runNormContext: Readonly<RunNormContext>;
}): Promise<ApplicationPublicationResult> {
  const { session } = input;
  if (session.runRoot === null) {
    return deepFreeze({
      status: "failed",
      reason: "not_configured",
      store: null,
      requested: null
    });
  }

  const ownership = await confirmSessionOwnership({
    runRoot: session.runRoot,
    ownership: input.ownership
  });
  if (ownership.status !== "ok") {
    return deepFreeze({
      status: "failed",
      reason: "ownership_unconfirmed",
      store: null,
      requested: null
    });
  }
  if (input.ownership.childProcessId !== undefined
      && !isProcessDefinitelyAbsent(input.ownership.childProcessId)) {
    return deepFreeze({
      status: "failed",
      reason: "child_settlement_unconfirmed",
      store: null,
      requested: null
    });
  }

  const captured = await capturePublicationInputs({
    session,
    ownership: input.ownership,
    manifestPath: input.manifestPath,
    taskManifest: input.taskManifest,
    taskManifestHash: input.taskManifestHash,
    runNormContext: input.runNormContext
  });
  if (captured.status !== "ok") {
    return deepFreeze({
      status: "failed",
      reason: captured.reason,
      store: null,
      requested: null
    });
  }
  const beforeFingerprint = inputFingerprint(captured.inputs);

  const ownershipFinal = await confirmSessionOwnership({
    runRoot: session.runRoot,
    ownership: input.ownership
  });
  if (ownershipFinal.status !== "ok") {
    return deepFreeze({
      status: "failed",
      reason: "ownership_changed",
      store: null,
      requested: null
    });
  }
  if (input.ownership.childProcessId !== undefined
      && !isProcessDefinitelyAbsent(input.ownership.childProcessId)) {
    return deepFreeze({
      status: "failed",
      reason: "child_settlement_unconfirmed",
      store: null,
      requested: null
    });
  }

  const recaptured = await capturePublicationInputs({
    session,
    ownership: input.ownership,
    manifestPath: input.manifestPath,
    taskManifest: input.taskManifest,
    taskManifestHash: input.taskManifestHash,
    runNormContext: input.runNormContext
  });
  if (recaptured.status !== "ok" || inputFingerprint(recaptured.inputs) !== beforeFingerprint) {
    return deepFreeze({
      status: "failed",
      reason: "canonical_state_changed",
      store: null,
      requested: null
    });
  }

  // Reconstruct expected audited identities before the sole store writer.
  const expected = await reconstructSealedPublicationExpectation({
    ...captured.inputs
  });
  if (expected.status !== "ready") {
    return deepFreeze({
      status: "failed",
      reason: expected.reason,
      store: null,
      requested: null
    });
  }
  const expectedIdentities = expected.expected;

  const sealed = sealCapturedPublicationInputs({
    ...captured.inputs,
    confirmBeforeCommit: async ({ publicationInputIdentity, publicationCandidateIdentity }) => {
      if (publicationInputIdentity !== expectedIdentities.publicationInputIdentity
          || publicationCandidateIdentity !== expectedIdentities.publicationCandidateIdentity) {
        return "stale";
      }
      const ownershipCommit = await confirmSessionOwnership({
        runRoot: session.runRoot!,
        ownership: input.ownership
      });
      if (ownershipCommit.status !== "ok") return "stale";
      if (input.ownership.childProcessId !== undefined
          && !isProcessDefinitelyAbsent(input.ownership.childProcessId)) {
        return "blocked";
      }
      const finalCapture = await capturePublicationInputs({
        session,
        ownership: input.ownership,
        manifestPath: input.manifestPath,
        taskManifest: input.taskManifest,
        taskManifestHash: input.taskManifestHash,
        runNormContext: input.runNormContext
      });
      if (finalCapture.status !== "ok") return "stale";
      if (inputFingerprint(finalCapture.inputs) !== beforeFingerprint) return "stale";
      return "authorized";
    }
  });

  const store = await publishSealedProofPublication({
    runRoot: session.runRoot,
    captured: sealed
  });

  const requested: RequestedPublicationIdentities = store.status === "published"
    ? {
        runId: store.commitRecord.runId,
        publicationInputIdentity: store.commitRecord.publicationInputIdentity,
        publicationCandidateIdentity: store.commitRecord.publicationCandidateIdentity,
        commitRecordIdentity: store.commitRecord.commitRecordIdentity
      }
    : {
        runId: session.runId,
        publicationInputIdentity: expectedIdentities.publicationInputIdentity,
        publicationCandidateIdentity: expectedIdentities.publicationCandidateIdentity,
        commitRecordIdentity: expectedIdentities.commitRecordIdentity
      };

  return deepFreeze({
    status: "completed",
    reason: null,
    store,
    requested
  });
}

export type ApplicationDurabilityResult =
  | Readonly<{ status: "confirmed"; publication: CurrentProofPublication; durableMutationPerformed: boolean }>
  | Readonly<{ status: "unconfirmed"; reason: string; durableMutationPerformed: boolean }>;

/**
 * Recovery durability confirmation for a structurally valid current publication.
 * Always recaptures, reconstructs expected candidate, store-confirms durability,
 * then reconfirms session ownership, child absence, recapture fingerprint, and
 * exact identity/artifact match before reporting confirmed.
 */
export async function recoverApplicationPublicationDurability(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState;
  manifestPath?: string;
  taskManifest?: TaskManifest;
  taskManifestHash?: string;
  runNormContext?: Readonly<RunNormContext>;
}): Promise<ApplicationDurabilityResult> {
  const { session } = input;
  if (session.runRoot === null) {
    return { status: "unconfirmed", reason: "not_configured", durableMutationPerformed: false };
  }
  if (input.ownership.childProcessId !== undefined
      && !isProcessDefinitelyAbsent(input.ownership.childProcessId)) {
    return {
      status: "unconfirmed",
      reason: "child_settlement_unconfirmed",
      durableMutationPerformed: false
    };
  }

  if (input.manifestPath === undefined
      || input.taskManifest === undefined
      || input.taskManifestHash === undefined
      || input.runNormContext === undefined) {
    return {
      status: "unconfirmed",
      reason: "recovery_inputs_incomplete",
      durableMutationPerformed: false
    };
  }

  const sessionOwnership = await confirmSessionOwnership({
    runRoot: session.runRoot,
    ownership: input.ownership
  });
  if (sessionOwnership.status !== "ok") {
    return {
      status: "unconfirmed",
      reason: "ownership_unconfirmed",
      durableMutationPerformed: false
    };
  }

  const recaptureSession: SupervisorSession = {
    ...session,
    mutationsBlocked: false,
    publicationRecoveryRequired: false,
    durableStateValid: true
  };
  const captured = await capturePublicationInputs({
    session: recaptureSession,
    ownership: input.ownership,
    manifestPath: input.manifestPath,
    taskManifest: input.taskManifest,
    taskManifestHash: input.taskManifestHash,
    runNormContext: input.runNormContext
  });
  if (captured.status !== "ok") {
    return {
      status: "unconfirmed",
      reason: `recapture_${captured.reason}`,
      durableMutationPerformed: false
    };
  }
  const fingerprint = inputFingerprint(captured.inputs);
  const reconstructed = await reconstructSealedPublicationExpectation({
    ...captured.inputs
  });
  if (reconstructed.status !== "ready") {
    return {
      status: "unconfirmed",
      reason: reconstructed.reason,
      durableMutationPerformed: false
    };
  }

  const authorizeBeforeCurrentCreation = async (authorization: Readonly<{
    runId: string;
    publicationInputIdentity: string;
    publicationCandidateIdentity: string;
    commitRecordIdentity: string;
    canonicalInputFingerprint: string;
  }>): Promise<"authorized" | "stale" | "blocked"> => {
    if (authorization.runId !== session.runId
        || authorization.runId !== input.ownership.runId
        || authorization.publicationInputIdentity
          !== reconstructed.expected.publicationInputIdentity
        || authorization.publicationCandidateIdentity
          !== reconstructed.expected.publicationCandidateIdentity
        || authorization.commitRecordIdentity !== reconstructed.expected.commitRecordIdentity
        || authorization.canonicalInputFingerprint
          !== reconstructed.expected.canonicalInputFingerprint) {
      return "stale";
    }
    const ownershipBeforeCurrent = await confirmSessionOwnership({
      runRoot: session.runRoot!,
      ownership: input.ownership
    });
    if (ownershipBeforeCurrent.status !== "ok") return "stale";
    if (input.ownership.childProcessId !== undefined
        && !isProcessDefinitelyAbsent(input.ownership.childProcessId)) {
      return "blocked";
    }
    const finalCapture = await capturePublicationInputs({
      session: recaptureSession,
      ownership: input.ownership,
      manifestPath: input.manifestPath!,
      taskManifest: input.taskManifest!,
      taskManifestHash: input.taskManifestHash!,
      runNormContext: input.runNormContext!
    });
    if (finalCapture.status !== "ok"
        || inputFingerprint(finalCapture.inputs)
          !== reconstructed.expected.canonicalInputFingerprint) {
      return "stale";
    }
    return "authorized";
  };

  // Once the mutation-owning durability operation is entered, later confirmation
  // failures must not report that durable mutation was absent.
  const durable = await confirmSealedCurrentPublicationDurability({
    runRoot: session.runRoot,
    runId: session.runId,
    expected: reconstructed.expected,
    authorizeBeforeCurrentCreation
  });
  const durableMutationPerformed = true;
  if (durable.status !== "confirmed") {
    return {
      status: "unconfirmed",
      reason: durable.reason,
      durableMutationPerformed
    };
  }

  // Final ownership and canonical freshness after store durability work.
  const ownershipAgain = await confirmSessionOwnership({
    runRoot: session.runRoot,
    ownership: input.ownership
  });
  if (ownershipAgain.status !== "ok") {
    return {
      status: "unconfirmed",
      reason: "ownership_changed_after_durability",
      durableMutationPerformed
    };
  }
  if (input.ownership.childProcessId !== undefined
      && !isProcessDefinitelyAbsent(input.ownership.childProcessId)) {
    return {
      status: "unconfirmed",
      reason: "child_settlement_unconfirmed",
      durableMutationPerformed
    };
  }
  const finalCapture = await capturePublicationInputs({
    session: recaptureSession,
    ownership: input.ownership,
    manifestPath: input.manifestPath,
    taskManifest: input.taskManifest,
    taskManifestHash: input.taskManifestHash,
    runNormContext: input.runNormContext
  });
  if (finalCapture.status !== "ok" || inputFingerprint(finalCapture.inputs) !== fingerprint) {
    return {
      status: "unconfirmed",
      reason: "canonical_state_changed_after_durability",
      durableMutationPerformed
    };
  }
  const pub = durable.publication;
  if (pub.candidate.publicationCandidateIdentity
        !== reconstructed.expected.publicationCandidateIdentity
      || pub.candidate.publicationInputIdentity
        !== reconstructed.expected.publicationInputIdentity
      || pub.commitRecord.commitRecordIdentity
        !== reconstructed.expected.commitRecordIdentity
      || pub.commitRecord.artifacts.verdict.sha256
        !== reconstructed.expected.verdictSha256
      || pub.commitRecord.artifacts.ledger.sha256
        !== reconstructed.expected.ledgerSha256
      || pub.commitRecord.artifacts.finalProofSummary.sha256
        !== reconstructed.expected.finalProofSummarySha256) {
    return {
      status: "unconfirmed",
      reason: "publication_identity_mismatch_after_durability",
      durableMutationPerformed
    };
  }

  return { status: "confirmed", publication: pub, durableMutationPerformed };
}

/** Compatibility name for control-only confirmation of an already-current record. */
export async function confirmApplicationCurrentPublicationDurability(input: Parameters<
  typeof recoverApplicationPublicationDurability
>[0]): ReturnType<typeof recoverApplicationPublicationDurability> {
  return recoverApplicationPublicationDurability(input);
}
