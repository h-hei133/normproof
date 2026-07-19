import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";
import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import {
  inspectProofPublication,
  inspectPublicationLifecycleState,
  type CurrentProofPublication,
  type PublicationLifecycleState
} from "../../../runtime/proof-publication-store/index.js";
import { runApplicationProofPublication } from "./application.js";
import type { ProofPublicationStoreResult } from "../../../contracts/proof-publication-store/index.js";
import { deepFreeze } from "../../../utils/deep-freeze.js";
import type { SupervisorSession } from "../session.js";
import { applyPublicationProjection } from "../session.js";
import { confirmControlOwnership } from "../session-lifecycle/live-ownership.js";
import {
  settleDirectChildForPublication,
  type DirectChildSettlementStatus
} from "../session-lifecycle/shutdown.js";
import { isProcessDefinitelyAbsent } from "../session-lifecycle/lease.js";
import { capturePublicationInputs } from "./sealed-inputs.js";
import { identityFromCanonicalValue } from "../../../core/canonical-json.js";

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

export type DirectChildSettlementHooks = Readonly<{
  closeInput: () => void;
  sendSignal: (signal: "SIGTERM" | "SIGKILL") => boolean;
  settleControlOperation?: () => Promise<boolean>;
  attachExitObserver?: (
    notify: (code: number | null, signal: NodeJS.Signals | null) => void
  ) => () => void;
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

function projectionFromLifecycle(
  state: PublicationLifecycleState
): SupervisorPublicationProjection {
  if (state.status === "valid") {
    return projectionFromInspection({ status: "valid", publication: state.publication });
  }
  if (state.status === "clean") {
    return projectionFromInspection({ status: "none" });
  }
  if (state.status === "recoverable") {
    return deepFreeze({
      publicationState: "recovery_required",
      publicationCandidateIdentity: state.candidateIdentity === ".publication-mutation"
        ? null
        : state.candidateIdentity,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null,
      publicationVerdictStatus: null,
      publicationRecoveryRequired: true,
      publicationReason: `recoverable_${state.kind}`,
      mutationsBlocked: true
    });
  }
  return deepFreeze({
    publicationState: state.status === "invalid" ? "invalid" : "recovery_required",
    publicationCandidateIdentity: null,
    publicationInputIdentity: null,
    publicationCommitRecordIdentity: null,
    publicationVerdictStatus: null,
    publicationRecoveryRequired: true,
    publicationReason: state.reason,
    mutationsBlocked: true
  });
}

export async function refreshPublicationProjection(
  session: SupervisorSession
): Promise<SupervisorSession> {
  if (session.runRoot === null) return session;
  const state = await inspectPublicationLifecycleState({
    runRoot: session.runRoot,
    runId: session.runId
  });
  return applyProjection(session, projectionFromLifecycle(state));
}

async function settleOwnedChild(input: {
  ownership: DeliveryOwnershipState;
  settlement?: DirectChildSettlementHooks;
}): Promise<DirectChildSettlementStatus> {
  if (input.settlement === undefined) {
    // Without lifecycle hooks, only identity absence can prove settlement.
    if (input.ownership.childProcessId === undefined) return "already_absent";
    return isProcessDefinitelyAbsent(input.ownership.childProcessId)
      ? "already_absent"
      : "unconfirmed";
  }
  return settleDirectChildForPublication({
    childProcessId: input.ownership.childProcessId,
    closeInput: input.settlement.closeInput,
    sendSignal: input.settlement.sendSignal,
    settleControlOperation: input.settlement.settleControlOperation,
    attachExitObserver: input.settlement.attachExitObserver
  });
}

async function preflightGate(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState | null;
  settlement?: DirectChildSettlementHooks;
  requireSettlement: boolean;
}): Promise<{ ok: true; ownership: DeliveryOwnershipState } | { ok: false; session: SupervisorSession; message: string }> {
  const { session } = input;
  if (session.runRoot === null || session.workspaceRoot === null) {
    return { ok: false, session, message: "not_configured" };
  }
  if (input.ownership === null) return { ok: false, session, message: "ownership_missing" };
  if (!session.durableStateValid || session.childInputQuarantined) {
    return { ok: false, session, message: "session_restricted" };
  }
  if (input.requireSettlement) {
    const settlement = await settleOwnedChild({
      ownership: input.ownership,
      settlement: input.settlement
    });
    if (settlement === "unconfirmed") {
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
  }
  const confirmed = await confirmControlOwnership({
    runRoot: session.runRoot,
    ownership: input.ownership
  });
  if (confirmed.status !== "ok") return { ok: false, session, message: "ownership_unconfirmed" };
  return { ok: true, ownership: input.ownership };
}

function inputFingerprint(
  inputs: Awaited<ReturnType<typeof capturePublicationInputs>> & { status: "ok" }
): string {
  return identityFromCanonicalValue("publication-freshness", {
    identityFields: inputs.inputs.identityFields,
    runInputs: inputs.inputs.runInputs,
    compiledObligations: inputs.inputs.compiledObligations,
    task: inputs.inputs.task,
    finalCheckpoint: inputs.inputs.finalCheckpoint
  });
}

export async function executeSupervisorPublish(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState | null;
  manifestPath?: string;
  taskManifest?: TaskManifest;
  taskManifestHash?: string;
  runNormContext?: Readonly<RunNormContext>;
  settlement?: DirectChildSettlementHooks;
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

  const gate = await preflightGate({
    session,
    ownership: input.ownership,
    settlement: input.settlement,
    requireSettlement: true
  });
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
      || input.taskManifestHash === undefined || input.runNormContext === undefined) {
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
    ownership: gate.ownership,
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
  const beforeFingerprint = inputFingerprint(captured);

  // Final ownership + freshness confirmation immediately before sealed store mutation.
  // Bound to exact publication input identity by recomputing capture and comparing fingerprints.
  const ownershipFinal = await confirmControlOwnership({
    runRoot: session.runRoot!,
    ownership: gate.ownership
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
  if (gate.ownership.childProcessId !== undefined
      && !isProcessDefinitelyAbsent(gate.ownership.childProcessId)) {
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
    return pack({
      operation: "publish",
      operationOutcome: "restricted",
      store: null,
      inspectionStatus: "not_inspected",
      message: "child_settlement_unconfirmed",
      session: next,
      durableMutationPerformed: false
    });
  }

  const recaptured = await capturePublicationInputs({
    session,
    ownership: gate.ownership,
    manifestPath: input.manifestPath,
    taskManifest: input.taskManifest,
    taskManifestHash: input.taskManifestHash,
    runNormContext: input.runNormContext
  });
  if (recaptured.status !== "ok" || inputFingerprint(recaptured) !== beforeFingerprint) {
    return pack({
      operation: "publish",
      operationOutcome: "failed",
      store: null,
      inspectionStatus: "not_inspected",
      message: "canonical_state_changed",
      session,
      durableMutationPerformed: false
    });
  }

  const storeOutcome = await runApplicationProofPublication({
    runRoot: session.runRoot!,
    fields: captured.inputs,
    confirmBeforeCommit: async ({ publicationInputIdentity, publicationCandidateIdentity }) => {
      const ownershipCommit = await confirmControlOwnership({
        runRoot: session.runRoot!,
        ownership: gate.ownership
      });
      if (ownershipCommit.status !== "ok") return "stale";
      if (gate.ownership.childProcessId !== undefined
          && !isProcessDefinitelyAbsent(gate.ownership.childProcessId)) {
        return "blocked";
      }
      const finalCapture = await capturePublicationInputs({
        session,
        ownership: gate.ownership,
        manifestPath: input.manifestPath!,
        taskManifest: input.taskManifest!,
        taskManifestHash: input.taskManifestHash!,
        runNormContext: input.runNormContext!
      });
      if (finalCapture.status !== "ok") return "stale";
      if (inputFingerprint(finalCapture) !== beforeFingerprint) return "stale";
      void publicationCandidateIdentity;
      void publicationInputIdentity;
      return "authorized";
    }
  });

  // Always derive session projection from store-owned lifecycle residual inspection.
  const lifecycle = await inspectPublicationLifecycleState({
    runRoot: session.runRoot!,
    runId: session.runId
  });
  session = applyProjection(session, projectionFromLifecycle(lifecycle));

  const inspectionStatus =
    lifecycle.status === "valid"
      ? "valid" as const
      : lifecycle.status === "clean"
        ? "none" as const
        : "invalid" as const;

  if (storeOutcome.status === "published" && lifecycle.status === "valid") {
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
  if (storeOutcome.status === "unknown" || lifecycle.status !== "clean") {
    // Residual, recoverable, unresolved, or invalid → immediate recovery restriction.
    if (!session.publicationRecoveryRequired) {
      session = applyProjection(session, {
        ...projectionFromLifecycle(
          lifecycle.status === "clean"
            ? { status: "unresolved", reason: storeOutcome.reason }
            : lifecycle
        ),
        publicationRecoveryRequired: true,
        mutationsBlocked: true,
        publicationReason: session.publicationReason ?? storeOutcome.reason
      });
    }
    return pack({
      operation: "publish",
      operationOutcome: storeOutcome.status === "unknown" ? "restricted" : "failed",
      store: storeOutcome,
      inspectionStatus,
      message: storeOutcome.reason,
      session,
      durableMutationPerformed: storeOutcome.status !== "not_published"
    });
  }
  return pack({
    operation: "publish",
    operationOutcome: "failed",
    store: storeOutcome,
    inspectionStatus,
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
  settlement?: DirectChildSettlementHooks;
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

  const lifecycle = await inspectPublicationLifecycleState({
    runRoot: session.runRoot,
    runId: session.runId
  });
  if (lifecycle.status === "valid") {
    session = applyProjection(session, projectionFromLifecycle(lifecycle));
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

  // One bounded recovery attempt: temporarily allow sealed publish path after settlement.
  const gate = await preflightGate({
    session: {
      ...session,
      // recovery may run while restricted
      durableStateValid: session.durableStateValid,
      childInputQuarantined: session.childInputQuarantined
    },
    ownership: input.ownership,
    settlement: input.settlement,
    requireSettlement: true
  });
  if (!gate.ok) {
    return pack({
      operation: "recover_publication",
      operationOutcome: gate.message === "child_settlement_unconfirmed" ? "restricted" : "blocked",
      store: null,
      inspectionStatus: lifecycle.status === "clean" ? "none" : "invalid",
      message: gate.message,
      session: gate.session,
      durableMutationPerformed: false
    });
  }
  if (input.manifestPath === undefined || input.taskManifest === undefined
      || input.taskManifestHash === undefined || input.runNormContext === undefined) {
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
      inspectionStatus: lifecycle.status === "clean" ? "none" : "invalid",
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
      publicationState: "none",
      mutationsBlocked: false
    },
    settlement: input.settlement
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

  // Clear recovery only when absence is positively proven non-authoritative:
  // inspection none + no residual pending/mutation/committed content.
  if (published.storeStatus === "not_published" && published.inspectionStatus === "none") {
    const lifecycle = await inspectPublicationLifecycleState({
      runRoot: session.runRoot,
      runId: session.runId
    });
    const residual = lifecycle.status !== "clean";
    if (!residual) {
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
  }

  return {
    ...published,
    operation: "recover_publication",
    operationOutcome: published.storeStatus === "unknown" ? "restricted" : "failed",
    recoveryRequired: true,
    session: {
      ...published.session,
      publicationRecoveryRequired: true,
      mutationsBlocked: true,
      publicationState: published.session.publicationState === "valid"
        ? "valid"
        : "recovery_required"
    }
  };
}
