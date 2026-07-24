import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";
import type { RunNormContext } from "../../../runtime/run-norm-context/index.js";
import type { TaskManifest } from "../../../manifest/task-manifest.js";
import {
  inspectPublicationLifecycleState
} from "../../../runtime/proof-publication-store/index.js";
import {
  confirmApplicationCurrentPublicationDurability,
  recoverApplicationPublicationDurability,
  runApplicationProofPublication
} from "./application.js";
import type { ProofPublicationStoreResult } from "../../../contracts/proof-publication-store/index.js";
import { deepFreeze } from "../../../utils/deep-freeze.js";
import type { SupervisorSession } from "../session.js";
import { applyPublicationProjection } from "../session.js";
import { confirmSessionOwnership } from "../session-lifecycle/live-ownership.js";
import {
  settleDirectChildForPublication,
  type DirectChildSettlementStatus
} from "../session-lifecycle/shutdown.js";
import { isProcessDefinitelyAbsent } from "../session-lifecycle/lease.js";
import {
  resolvePublicationAuthority,
  type SupervisorPublicationProjection
} from "./authority.js";

export type { SupervisorPublicationProjection };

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

function inspectionStatusFromLifecycle(
  lifecycle: Awaited<ReturnType<typeof inspectPublicationLifecycleState>>
): SupervisorPublicationCommandResult["inspectionStatus"] {
  if (lifecycle.status === "valid") return "valid";
  if (lifecycle.status === "clean") return "none";
  return "invalid";
}

export async function refreshPublicationProjection(
  session: SupervisorSession
): Promise<SupervisorSession> {
  if (session.runRoot === null) return session;
  const lifecycle = await inspectPublicationLifecycleState({
    runRoot: session.runRoot,
    runId: session.runId
  });
  // Fresh startup may restore valid. A session already recovery-restricted must not
  // wash a structurally valid current into proof authority without durability confirmation.
  const phase = session.publicationRecoveryRequired ? "recovery" : "startup";
  return applyProjection(
    session,
    resolvePublicationAuthority({
      storeOutcome: null,
      lifecycle,
      requested: null,
      phase
    })
  );
}

async function settleOwnedChild(input: {
  ownership: DeliveryOwnershipState;
  settlement?: DirectChildSettlementHooks;
}): Promise<DirectChildSettlementStatus> {
  if (input.settlement === undefined) {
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
}): Promise<
  | { ok: true; ownership: DeliveryOwnershipState }
  | { ok: false; session: SupervisorSession; message: string }
> {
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
  const confirmed = await confirmSessionOwnership({
    runRoot: session.runRoot,
    ownership: input.ownership
  });
  if (confirmed.status !== "ok") return { ok: false, session, message: "ownership_unconfirmed" };
  return { ok: true, ownership: input.ownership };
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

  const application = await runApplicationProofPublication({
    session,
    ownership: gate.ownership,
    manifestPath: input.manifestPath,
    taskManifest: input.taskManifest,
    taskManifestHash: input.taskManifestHash,
    runNormContext: input.runNormContext
  });

  if (application.status === "failed") {
    const outcome =
      application.reason === "child_settlement_unconfirmed" ? "restricted" as const : "failed" as const;
    if (application.reason === "child_settlement_unconfirmed") {
      session = applyProjection(session, {
        publicationState: "recovery_required",
        publicationCandidateIdentity: null,
        publicationInputIdentity: null,
        publicationCommitRecordIdentity: null,
        publicationVerdictStatus: null,
        publicationRecoveryRequired: true,
        publicationReason: "child_settlement_unconfirmed",
        mutationsBlocked: true
      });
    }
    return pack({
      operation: "publish",
      operationOutcome: outcome,
      store: null,
      inspectionStatus: "not_inspected",
      message: application.reason,
      session,
      durableMutationPerformed: false
    });
  }

  const storeOutcome = application.store;
  const lifecycle = await inspectPublicationLifecycleState({
    runRoot: session.runRoot!,
    runId: session.runId
  });
  const projection = resolvePublicationAuthority({
    storeOutcome,
    lifecycle,
    requested: application.requested,
    phase: "post_mutation"
  });
  session = applyProjection(session, projection);

  const inspectionStatus = inspectionStatusFromLifecycle(lifecycle);

  if (storeOutcome.status === "published" && projection.publicationState === "valid") {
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

  const durabilityRecovery = lifecycle.status === "unresolved"
    && lifecycle.durability !== undefined
    && (lifecycle.durability.classification === "uncertainty_matching_current"
      || lifecycle.durability.classification === "uncertainty_without_current"
      || lifecycle.durability.classification === "settlement_without_current");
  if (durabilityRecovery) {
    const gate = await preflightGate({
      session,
      ownership: input.ownership,
      settlement: input.settlement,
      requireSettlement: true
    });
    if (!gate.ok) {
      return pack({
        operation: "recover_publication",
        operationOutcome: gate.message === "child_settlement_unconfirmed" ? "restricted" : "blocked",
        store: null,
        inspectionStatus: "invalid",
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
        inspectionStatus: "invalid",
        message: "recovery_inputs_incomplete",
        session,
        durableMutationPerformed: false
      });
    }
    const confirmed = await recoverApplicationPublicationDurability({
      session,
      ownership: gate.ownership,
      manifestPath: input.manifestPath,
      taskManifest: input.taskManifest,
      taskManifestHash: input.taskManifestHash,
      runNormContext: input.runNormContext
    });
    if (confirmed.status !== "confirmed") {
      session = applyProjection(session, {
        publicationState: "recovery_required",
        publicationCandidateIdentity: null,
        publicationInputIdentity: null,
        publicationCommitRecordIdentity: null,
        publicationVerdictStatus: null,
        publicationRecoveryRequired: true,
        publicationReason: confirmed.reason,
        mutationsBlocked: true
      });
      return pack({
        operation: "recover_publication",
        operationOutcome: "failed",
        store: null,
        inspectionStatus: "invalid",
        message: confirmed.reason,
        session,
        durableMutationPerformed: false
      });
    }
    session = applyProjection(
      session,
      resolvePublicationAuthority({
        storeOutcome: null,
        lifecycle: {
          status: "valid",
          publication: confirmed.publication,
          durability: { classification: "settled_current" }
        },
        phase: "startup"
      })
    );
    return pack({
      operation: "recover_publication",
      operationOutcome: "succeeded",
      store: null,
      inspectionStatus: "valid",
      message: "publication_recovered",
      session,
      durableMutationPerformed: true
    });
  }

  // Structurally valid current: require explicit durability confirmation (no rewrite).
  if (lifecycle.status === "valid") {
    if (input.ownership === null) {
      session = applyProjection(session, resolvePublicationAuthority({
        storeOutcome: null,
        lifecycle,
        phase: "recovery"
      }));
      return pack({
        operation: "recover_publication",
        operationOutcome: "blocked",
        store: null,
        inspectionStatus: "valid",
        message: "ownership_missing",
        session,
        durableMutationPerformed: false
      });
    }
    // Control-only recovery of an already-current publication requires ownership
    // presence and direct-child absence. Full live-child lease binding is not required
    // after publication has settled the child.
    if (input.ownership.childProcessId !== undefined
        && !isProcessDefinitelyAbsent(input.ownership.childProcessId)) {
      session = applyProjection(session, {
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
        operation: "recover_publication",
        operationOutcome: "restricted",
        store: null,
        inspectionStatus: "valid",
        message: "child_settlement_unconfirmed",
        session,
        durableMutationPerformed: false
      });
    }
    const confirmed = await confirmApplicationCurrentPublicationDurability({
      session,
      ownership: input.ownership,
      manifestPath: input.manifestPath,
      taskManifest: input.taskManifest,
      taskManifestHash: input.taskManifestHash,
      runNormContext: input.runNormContext
    });
    if (confirmed.status !== "confirmed") {
      session = applyProjection(session, {
        publicationState: "recovery_required",
        publicationCandidateIdentity: null,
        publicationInputIdentity: null,
        publicationCommitRecordIdentity: null,
        publicationVerdictStatus: null,
        publicationRecoveryRequired: true,
        publicationReason: confirmed.reason,
        mutationsBlocked: true
      });
      return pack({
        operation: "recover_publication",
        operationOutcome: "failed",
        store: null,
        inspectionStatus: "valid",
        message: confirmed.reason,
        session,
        durableMutationPerformed: false
      });
    }
    // After durability confirmation, project as startup-valid authority.
    session = applyProjection(
      session,
      resolvePublicationAuthority({
        storeOutcome: null,
        lifecycle: { status: "valid", publication: confirmed.publication },
        phase: "startup"
      })
    );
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

  const gate = await preflightGate({
    session: {
      ...session,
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

  if (published.storeStatus === "published" && published.session.publicationState === "valid") {
    return {
      ...published,
      operation: "recover_publication",
      message: published.message === "publication_reused"
        ? "publication_already_current"
        : "publication_recovered"
    };
  }

  if (published.storeStatus === "not_published" && published.inspectionStatus === "none") {
    const residualLifecycle = await inspectPublicationLifecycleState({
      runRoot: session.runRoot,
      runId: session.runId
    });
    if (residualLifecycle.status === "clean") {
      const cleared = applyProjection(
        session,
        resolvePublicationAuthority({
          storeOutcome: {
            status: "not_published",
            reason: published.storeReason ?? "publication_absence_confirmed",
            recoveryRequired: false
          },
          lifecycle: residualLifecycle,
          phase: "post_mutation"
        })
      );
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
        ? "recovery_required"
        : published.session.publicationState === "none"
          ? "recovery_required"
          : published.session.publicationState,
      publicationCandidateIdentity: null,
      publicationInputIdentity: null,
      publicationCommitRecordIdentity: null,
      publicationVerdictStatus: null
    }
  };
}
