import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";
import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import {
  inspectProofPublication,
  publishSealedProofPublication,
  type CurrentProofPublication
} from "../../../runtime/proof-publication-store/index.js";
import type { ProofPublicationStoreResult } from "../../../contracts/proof-publication-store/index.js";
import { deepFreeze } from "../../../utils/deep-freeze.js";
import type { SupervisorSession } from "../session.js";
import { applyPublicationProjection } from "../session.js";
import { confirmControlOwnership } from "../session-lifecycle/live-ownership.js";
import { capturePublicationInputs } from "./sealed-inputs.js";
import { readdir } from "node:fs/promises";
import { join } from "node:path";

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

export type SupervisorPublicationCommandResult = Readonly<{
  operation: "publish" | "recover_publication";
  operationOutcome: "succeeded" | "failed" | "blocked" | "restricted";
  storeStatus: ProofPublicationStoreResult["status"] | "not_attempted";
  storeReason: string | null;
  inspectionStatus: "none" | "valid" | "invalid" | "not_inspected";
  mutationRestriction: "none" | "published_terminal" | "recovery_required";
  recoveryRequired: boolean;
  message: string;
  session: SupervisorSession;
  durableMutationPerformed: boolean;
}>;

function projectionFromInspection(
  inspection: Awaited<ReturnType<typeof inspectProofPublication>>,
  fallbackReason: string | null = null
): SupervisorPublicationProjection {
  if (inspection.status === "valid") {
    const publication = inspection.publication as CurrentProofPublication;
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
  if (inspection.status === "none") {
    return deepFreeze({
      publicationState: "none",
      publicationCandidateIdentity: null,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null,
      publicationVerdictStatus: null,
      publicationRecoveryRequired: false,
      publicationReason: fallbackReason,
      mutationsBlocked: false
    });
  }
  return deepFreeze({
    publicationState: "invalid",
    publicationCandidateIdentity: null,
    publicationInputIdentity: null,
    publicationCommitRecordIdentity: null,
    publicationVerdictStatus: null,
    publicationRecoveryRequired: true,
    publicationReason: inspection.reason,
    mutationsBlocked: true
  });
}

function applyProjection(
  session: SupervisorSession,
  projection: SupervisorPublicationProjection
): SupervisorSession {
  return applyPublicationProjection(session, projection);
}

function pack(input: {
  operation: "publish" | "recover_publication";
  operationOutcome: SupervisorPublicationCommandResult["operationOutcome"];
  store: ProofPublicationStoreResult | null;
  inspectionStatus: SupervisorPublicationCommandResult["inspectionStatus"];
  message: string;
  session: SupervisorSession;
  durableMutationPerformed: boolean;
}): SupervisorPublicationCommandResult {
  const restriction =
    input.session.publicationState === "valid"
      ? "published_terminal"
      : input.session.publicationRecoveryRequired
        ? "recovery_required"
        : "none";
  return deepFreeze({
    operation: input.operation,
    operationOutcome: input.operationOutcome,
    storeStatus: input.store?.status ?? "not_attempted",
    storeReason: input.store && "reason" in input.store ? input.store.reason : null,
    inspectionStatus: input.inspectionStatus,
    mutationRestriction: restriction,
    recoveryRequired: input.session.publicationRecoveryRequired,
    message: input.message,
    session: input.session,
    durableMutationPerformed: input.durableMutationPerformed
  });
}

export async function refreshPublicationProjection(
  session: SupervisorSession
): Promise<SupervisorSession> {
  if (session.runRoot === null) return session;
  const inspection = await inspectProofPublication({
    runRoot: session.runRoot,
    runId: session.runId
  });
  let projection = projectionFromInspection(inspection);
  if (inspection.status === "none") {
    try {
      await readdir(join(session.runRoot, "proof-publications", "pending", ".publication-mutation"));
      projection = deepFreeze({
        ...projection,
        publicationState: "recovery_required" as const,
        publicationRecoveryRequired: true,
        publicationReason: "publication_mutation_residual",
        mutationsBlocked: true
      });
    } catch {
      // no residual mutation
    }
  }
  return applyProjection(session, projection);
}

async function settleGate(
  session: SupervisorSession,
  ownership: DeliveryOwnershipState | null,
  childSettled: boolean | undefined
): Promise<{ ok: true } | { ok: false; session: SupervisorSession; message: string }> {
  if (session.runRoot === null || session.workspaceRoot === null) {
    return { ok: false, session, message: "not_configured" };
  }
  if (ownership === null) return { ok: false, session, message: "ownership_missing" };
  if (!session.durableStateValid || session.childInputQuarantined) {
    return { ok: false, session, message: "session_restricted" };
  }
  if (childSettled !== true && ownership.childProcessId !== undefined) {
    const next = applyProjection(session, {
      publicationState: "recovery_required",
      publicationCandidateIdentity: null,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null,
      publicationVerdictStatus: null,
      publicationRecoveryRequired: true,
      publicationReason: "child_settlement_unconfirmed",
      mutationsBlocked: true
    });
    return { ok: false, session: next, message: "child_settlement_unconfirmed" };
  }
  const confirmed = await confirmControlOwnership({ runRoot: session.runRoot, ownership });
  if (confirmed.status !== "ok") return { ok: false, session, message: "ownership_unconfirmed" };
  return { ok: true };
}

export async function executeSupervisorPublish(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState | null;
  manifestPath?: string;
  taskManifest?: TaskManifest;
  taskManifestHash?: string;
  runNormContext?: Readonly<RunNormContext>;
  childSettled?: boolean;
}): Promise<SupervisorPublicationCommandResult> {
  let session = input.session;
  if (session.publicationState === "valid") {
    return pack({
      operation: "publish",
      operationOutcome: "blocked",
      store: null,
      inspectionStatus: "valid",
      message: "already_proof_published",
      session,
      durableMutationPerformed: false
    });
  }
  if (session.publicationRecoveryRequired) {
    return pack({
      operation: "publish",
      operationOutcome: "restricted",
      store: null,
      inspectionStatus: "not_inspected",
      message: "publication_recovery_required",
      session,
      durableMutationPerformed: false
    });
  }
  const gate = await settleGate(session, input.ownership, input.childSettled);
  if (!gate.ok) {
    return pack({
      operation: "publish",
      operationOutcome: gate.message === "child_settlement_unconfirmed" ? "restricted" : "blocked",
      store: null,
      inspectionStatus: "not_inspected",
      message: gate.message,
      session: gate.session,
      durableMutationPerformed: false
    });
  }
  if (input.manifestPath === undefined || input.taskManifest === undefined
      || input.taskManifestHash === undefined || input.runNormContext === undefined
      || input.ownership === null) {
    return pack({
      operation: "publish",
      operationOutcome: "blocked",
      store: null,
      inspectionStatus: "not_inspected",
      message: "not_configured",
      session,
      durableMutationPerformed: false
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
    return pack({
      operation: "publish",
      operationOutcome: "failed",
      store: null,
      inspectionStatus: "not_inspected",
      message: captured.reason,
      session,
      durableMutationPerformed: false
    });
  }

  // Final ownership confirmation immediately before commit-point mutation inside store.
  const ownershipFinal = await confirmControlOwnership({
    runRoot: session.runRoot!,
    ownership: input.ownership
  });
  if (ownershipFinal.status !== "ok") {
    return pack({
      operation: "publish",
      operationOutcome: "failed",
      store: null,
      inspectionStatus: "not_inspected",
      message: "ownership_changed",
      session,
      durableMutationPerformed: false
    });
  }

  const storeOutcome = await publishSealedProofPublication({
    runRoot: session.runRoot!,
    ...captured.inputs
  });
  const inspection = await inspectProofPublication({
    runRoot: session.runRoot!,
    runId: session.runId
  });

  if (storeOutcome.status === "published" && inspection.status === "valid") {
    session = applyProjection(session, projectionFromInspection(inspection));
    return pack({
      operation: "publish",
      operationOutcome: "succeeded",
      store: storeOutcome,
      inspectionStatus: "valid",
      message: storeOutcome.reused ? "publication_reused" : "publication_committed",
      session,
      durableMutationPerformed: !storeOutcome.reused
    });
  }
  if (storeOutcome.status === "unknown") {
    session = applyProjection(session, {
      publicationState: "recovery_required",
      publicationCandidateIdentity: null,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null,
      publicationVerdictStatus: null,
      publicationRecoveryRequired: true,
      publicationReason: storeOutcome.reason,
      mutationsBlocked: true
    });
    return pack({
      operation: "publish",
      operationOutcome: "restricted",
      store: storeOutcome,
      inspectionStatus: inspection.status === "valid" ? "valid" : inspection.status === "none" ? "none" : "invalid",
      message: storeOutcome.reason,
      session,
      durableMutationPerformed: true
    });
  }
  session = applyProjection(session, projectionFromInspection(inspection, storeOutcome.reason));
  return pack({
    operation: "publish",
    operationOutcome: "failed",
    store: storeOutcome,
    inspectionStatus: inspection.status === "valid" ? "valid" : inspection.status === "none" ? "none" : "invalid",
    message: storeOutcome.reason,
    session,
    durableMutationPerformed: false
  });
}

export async function executeSupervisorRecoverPublication(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState | null;
  manifestPath?: string;
  taskManifest?: TaskManifest;
  taskManifestHash?: string;
  runNormContext?: Readonly<RunNormContext>;
  childSettled?: boolean;
}): Promise<SupervisorPublicationCommandResult> {
  let session = input.session;
  if (session.runRoot === null) {
    return pack({
      operation: "recover_publication",
      operationOutcome: "blocked",
      store: null,
      inspectionStatus: "not_inspected",
      message: "not_configured",
      session,
      durableMutationPerformed: false
    });
  }

  const inspection = await inspectProofPublication({
    runRoot: session.runRoot,
    runId: session.runId
  });
  if (inspection.status === "valid") {
    session = applyProjection(session, projectionFromInspection(inspection));
    return pack({
      operation: "recover_publication",
      operationOutcome: "succeeded",
      store: null,
      inspectionStatus: "valid",
      message: "publication_already_current",
      session,
      durableMutationPerformed: false
    });
  }

  const gate = await settleGate(session, input.ownership, input.childSettled);
  if (!gate.ok) {
    return pack({
      operation: "recover_publication",
      operationOutcome: gate.message === "child_settlement_unconfirmed" ? "restricted" : "blocked",
      store: null,
      inspectionStatus: inspection.status === "none" ? "none" : "invalid",
      message: gate.message,
      session: gate.session,
      durableMutationPerformed: false
    });
  }
  if (input.manifestPath === undefined || input.taskManifest === undefined
      || input.taskManifestHash === undefined || input.runNormContext === undefined
      || input.ownership === null) {
    session = applyProjection(session, {
      publicationState: "recovery_required",
      publicationCandidateIdentity: null,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null,
      publicationVerdictStatus: null,
      publicationRecoveryRequired: true,
      publicationReason: "recovery_inputs_incomplete",
      mutationsBlocked: true
    });
    return pack({
      operation: "recover_publication",
      operationOutcome: "blocked",
      store: null,
      inspectionStatus: inspection.status === "none" ? "none" : "invalid",
      message: "recovery_inputs_incomplete",
      session,
      durableMutationPerformed: false
    });
  }

  const published = await executeSupervisorPublish({
    ...input,
    session: {
      ...session,
      publicationRecoveryRequired: false,
      publicationState: session.publicationState === "valid" ? "valid" : "none",
      mutationsBlocked: false
    },
    childSettled: true
  });

  if (published.storeStatus === "published") {
    return {
      ...published,
      operation: "recover_publication",
      message: published.message === "publication_reused"
        ? "publication_already_current"
        : "publication_recovered"
    };
  }

  if (published.storeStatus === "not_published" && published.inspectionStatus === "none") {
    const cleared = applyProjection(session, {
      publicationState: "none",
      publicationCandidateIdentity: null,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null,
      publicationVerdictStatus: null,
      publicationRecoveryRequired: false,
      publicationReason: published.storeReason,
      mutationsBlocked: false
    });
    return pack({
      operation: "recover_publication",
      operationOutcome: "succeeded",
      store: null,
      inspectionStatus: "none",
      message: "publication_absence_confirmed",
      session: cleared,
      durableMutationPerformed: false
    });
  }

  return {
    ...published,
    operation: "recover_publication",
    operationOutcome: published.storeStatus === "unknown" ? "restricted" : "failed",
    recoveryRequired: true,
    session: {
      ...published.session,
      publicationRecoveryRequired: true,
      mutationsBlocked: true
    }
  };
}
