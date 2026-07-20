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
import { confirmControlOwnership } from "../session-lifecycle/live-ownership.js";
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
 * Does not accept caller-built proof fields, RunInputs, evaluators, or filesystem ops.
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

  const ownership = await confirmControlOwnership({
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

  const ownershipFinal = await confirmControlOwnership({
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

  const sealed = sealCapturedPublicationInputs({
    ...captured.inputs,
    confirmBeforeCommit: async ({ publicationInputIdentity, publicationCandidateIdentity }) => {
      const ownershipCommit = await confirmControlOwnership({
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
      void publicationCandidateIdentity;
      void publicationInputIdentity;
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
        publicationInputIdentity: null,
        publicationCandidateIdentity: null,
        commitRecordIdentity: null
      };

  return deepFreeze({
    status: "completed",
    reason: null,
    store,
    requested
  });
}

/**
 * Recovery durability confirmation for a structurally valid current publication.
 * Recaptures Supervisor state when config is complete, reconstructs the expected
 * candidate independently, then store-confirms durability without rewriting current.
 */
export async function confirmApplicationCurrentPublicationDurability(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState;
  manifestPath?: string;
  taskManifest?: TaskManifest;
  taskManifestHash?: string;
  runNormContext?: Readonly<RunNormContext>;
}): Promise<
  | { status: "confirmed"; publication: CurrentProofPublication }
  | { status: "unconfirmed"; reason: string }
> {
  const { session } = input;
  if (session.runRoot === null) {
    return { status: "unconfirmed", reason: "not_configured" };
  }
  if (input.ownership.childProcessId !== undefined
      && !isProcessDefinitelyAbsent(input.ownership.childProcessId)) {
    return { status: "unconfirmed", reason: "child_settlement_unconfirmed" };
  }

  let expected: Readonly<{
    publicationCandidateIdentity: string;
    publicationInputIdentity: string;
    commitRecordIdentity: string;
    verdictSha256: string;
    ledgerSha256: string;
    finalProofSummarySha256: string;
  }> | undefined;

  const configComplete = input.manifestPath !== undefined
    && input.taskManifest !== undefined
    && input.taskManifestHash !== undefined
    && input.runNormContext !== undefined;

  if (configComplete) {
    // Recapture canonical Supervisor state (relaxed restriction only for confirmation read).
    const recaptureSession: SupervisorSession = {
      ...session,
      mutationsBlocked: false,
      publicationRecoveryRequired: false,
      durableStateValid: true
    };
    const captured = await capturePublicationInputs({
      session: recaptureSession,
      ownership: input.ownership,
      manifestPath: input.manifestPath!,
      taskManifest: input.taskManifest!,
      taskManifestHash: input.taskManifestHash!,
      runNormContext: input.runNormContext!
    });
    if (captured.status !== "ok") {
      return { status: "unconfirmed", reason: `recapture_${captured.reason}` };
    }
    const reconstructed = await reconstructSealedPublicationExpectation({
      ...captured.inputs
    });
    if (reconstructed.status !== "ready") {
      return { status: "unconfirmed", reason: reconstructed.reason };
    }
    expected = reconstructed.expected;
  }

  return confirmSealedCurrentPublicationDurability({
    runRoot: session.runRoot,
    runId: session.runId,
    ...(expected !== undefined ? { expected } : {})
  });
}
