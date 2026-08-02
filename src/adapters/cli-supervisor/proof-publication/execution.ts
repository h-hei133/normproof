import type { DeliveryOwnershipState } from "../../../runtime/agent-delivery/index.js";
import {
  fingerprintRunNormValue,
  type RunNormContext
} from "../../../runtime/run-norm-context/index.js";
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
import { canonicalJsonText } from "../../../core/canonical-json.js";
import type { SupervisorSession } from "../session.js";
import { applyPublicationProjection } from "../session.js";
import { confirmSessionOwnership } from "../session-lifecycle/live-ownership.js";
import {
  settleAgentSessionForPublication,
  type AgentSessionSettlement
} from "../session-lifecycle/shutdown.js";
import {
  isProcessDefinitelyAbsent,
  type ProcessPresenceInspection
} from "../session-lifecycle/lease.js";
import type { AgentSessionCleanup } from "../session-lifecycle/agent-session/session.js";
import {
  confirmedProcessAbsence,
  unconfirmedTermination
} from "../session-lifecycle/agent-session/settlement.js";
import {
  resolvePublicationAuthority,
  type SupervisorPublicationProjection
} from "./authority.js";
import { createActiveRunBinding } from "../session-lifecycle/active-run-binding/index.js";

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

export type AgentSessionSettlementHooks = Readonly<{
  closeInput: () => void;
  sendSignal: (signal: "SIGTERM" | "SIGKILL") => boolean;
  inspectPresence?: () => ProcessPresenceInspection;
  exitObservationConfirmsAbsence?: boolean;
  cleanup?: () => AgentSessionCleanup;
  settleControlOperation?: () => Promise<boolean>;
  attachExitObserver?: (
    notify: (code: number | null, signal: NodeJS.Signals | null) => void
  ) => () => void;
}>;

type PublicationApplicationRequest = Readonly<{
  session: SupervisorSession;
  ownership: DeliveryOwnershipState | null;
  manifestPath?: string;
  taskManifest?: TaskManifest;
  taskManifestHash?: string;
  runNormContext?: Readonly<RunNormContext>;
}>;

type StaticPublicationSettlementRequest = Readonly<{
  session: SupervisorSession & { runRoot: string };
  ownership: DeliveryOwnershipState;
}>;

type StaticPublicationCommandRequest = StaticPublicationSettlementRequest & Readonly<{
  session: SupervisorSession & { runRoot: string; workspaceRoot: string };
}>;

type StaticPublicationApplicationRequest = StaticPublicationCommandRequest & Readonly<{
  manifestPath: string;
  taskManifest: TaskManifest;
  taskManifestHash: string;
  runNormContext: Readonly<RunNormContext>;
}>;

function validateStaticPublicationSettlementRequest(
  input: Pick<PublicationApplicationRequest, "session" | "ownership">,
  allowRecoveryRestriction: boolean
):
  | { ok: true; request: StaticPublicationSettlementRequest }
  | { ok: false; message: string } {
  if (input.session.runRoot === null) {
    return { ok: false, message: "not_configured" };
  }
  if (input.ownership === null) return { ok: false, message: "ownership_missing" };
  if (input.ownership.runId !== input.session.runId
      || input.ownership.sessionId !== input.session.sessionId) {
    return { ok: false, message: "ownership_unconfirmed" };
  }
  if (!input.session.durableStateValid || input.session.childInputQuarantined
      || (!allowRecoveryRestriction && input.session.mutationsBlocked)) {
    return { ok: false, message: "session_restricted" };
  }
  return {
    ok: true,
    request: {
      session: input.session as StaticPublicationSettlementRequest["session"],
      ownership: input.ownership
    }
  };
}

function validateStaticPublicationCommandRequest(
  input: Pick<PublicationApplicationRequest, "session" | "ownership">,
  allowRecoveryRestriction: boolean
):
  | { ok: true; request: StaticPublicationCommandRequest }
  | { ok: false; message: string } {
  if (input.session.workspaceRoot === null) {
    return { ok: false, message: "not_configured" };
  }
  const settlement = validateStaticPublicationSettlementRequest(input, allowRecoveryRestriction);
  if (!settlement.ok) return settlement;
  return {
    ok: true,
    request: {
      ...settlement.request,
      session: input.session as StaticPublicationCommandRequest["session"]
    }
  };
}

function hasApplicationReconstructionInputs(
  input: PublicationApplicationRequest
): input is PublicationApplicationRequest & Readonly<{
  manifestPath: string;
  taskManifest: TaskManifest;
  taskManifestHash: string;
  runNormContext: Readonly<RunNormContext>;
}> {
  return input.manifestPath !== undefined && input.taskManifest !== undefined
    && input.taskManifestHash !== undefined && input.runNormContext !== undefined;
}

function validateStaticPublicationApplicationRequest(
  input: PublicationApplicationRequest,
  incompleteMessage: "not_configured" | "recovery_inputs_incomplete",
  allowRecoveryRestriction: boolean,
  prefixRecaptureFailure: boolean
):
  | { ok: true; request: StaticPublicationApplicationRequest }
  | { ok: false; message: string } {
  const command = validateStaticPublicationCommandRequest(input, allowRecoveryRestriction);
  if (!command.ok) return command;
  if (!hasApplicationReconstructionInputs(input)) {
    return { ok: false, message: incompleteMessage };
  }
  const applicationFailure = (reason: string) =>
    prefixRecaptureFailure ? `recapture_${reason}` : reason;
  if (input.session.activeRunBinding === null || input.session.profileResourceRoot === null) {
    return { ok: false, message: applicationFailure("not_configured") };
  }
  if (input.taskManifest.taskId !== input.session.runId
      || input.runNormContext.runId !== input.session.runId
      || input.runNormContext.manifestHash !== input.taskManifestHash) {
    return { ok: false, message: applicationFailure("canonical_binding_invalid") };
  }
  const expectedBinding = createActiveRunBinding({
    runId: input.session.runId,
    manifestHash: input.taskManifestHash,
    normContext: input.runNormContext
  });
  if (canonicalJsonText(expectedBinding) !== canonicalJsonText(input.session.activeRunBinding)
      || fingerprintRunNormValue(input.runNormContext.compiledObligations)
        !== input.runNormContext.compiledObligationsFingerprint) {
    return { ok: false, message: applicationFailure("run_norm_context_mismatch") };
  }
  return {
    ok: true,
    request: {
      ...command.request,
      manifestPath: input.manifestPath,
      taskManifest: input.taskManifest,
      taskManifestHash: input.taskManifestHash,
      runNormContext: input.runNormContext
    }
  };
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

async function settleAgentSession(input: {
  ownership: DeliveryOwnershipState;
  agentSessionSettlement?: AgentSessionSettlementHooks;
}): Promise<AgentSessionSettlement> {
  if (input.agentSessionSettlement === undefined) {
    if (input.ownership.childProcessId === undefined) return confirmedProcessAbsence();
    return isProcessDefinitelyAbsent(input.ownership.childProcessId)
      ? confirmedProcessAbsence()
      : unconfirmedTermination();
  }
  return settleAgentSessionForPublication({
    childProcessId: input.ownership.childProcessId,
    closeInput: input.agentSessionSettlement.closeInput,
    sendSignal: input.agentSessionSettlement.sendSignal,
    inspectPresence: input.agentSessionSettlement.inspectPresence,
    exitObservationConfirmsAbsence: input.agentSessionSettlement.exitObservationConfirmsAbsence,
    cleanup: input.agentSessionSettlement.cleanup,
    settleControlOperation: input.agentSessionSettlement.settleControlOperation,
    attachExitObserver: input.agentSessionSettlement.attachExitObserver
  });
}

async function settlementPreflight(input: {
  session: StaticPublicationSettlementRequest["session"];
  ownership: DeliveryOwnershipState;
  agentSessionSettlement?: AgentSessionSettlementHooks;
}): Promise<
  | { ok: true; ownership: DeliveryOwnershipState }
  | { ok: false; session: SupervisorSession; message: string }
> {
  const { session } = input;
  const settlement = await settleAgentSession({
    ownership: input.ownership,
    agentSessionSettlement: input.agentSessionSettlement
  });
  if (settlement.status === "unconfirmed") {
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
  const confirmed = await confirmSessionOwnership({
    runRoot: session.runRoot,
    ownership: input.ownership
  });
  if (confirmed.status !== "ok") return { ok: false, session, message: "ownership_unconfirmed" };
  return { ok: true, ownership: input.ownership };
}

async function executeApplicationPublicationAfterSettlement(
  request: StaticPublicationApplicationRequest
): Promise<SupervisorPublicationCommandResult> {
  let session: SupervisorSession = request.session;
  const application = await runApplicationProofPublication({
    session,
    ownership: request.ownership,
    manifestPath: request.manifestPath,
    taskManifest: request.taskManifest,
    taskManifestHash: request.taskManifestHash,
    runNormContext: request.runNormContext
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
    runRoot: request.session.runRoot,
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

export async function executeSupervisorPublish(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState | null;
  manifestPath?: string;
  taskManifest?: TaskManifest;
  taskManifestHash?: string;
  runNormContext?: Readonly<RunNormContext>;
  agentSessionSettlement?: AgentSessionSettlementHooks;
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

  const staticRequest = validateStaticPublicationApplicationRequest(
    input,
    "not_configured",
    false,
    false
  );
  if (!staticRequest.ok) {
    return pack({
      operation: "publish",
      operationOutcome: "blocked",
      store: null,
      inspectionStatus: "not_inspected",
      message: staticRequest.message,
      session,
      durableMutationPerformed: false
    });
  }

  const gate = await settlementPreflight({
    session: staticRequest.request.session,
    ownership: staticRequest.request.ownership,
    agentSessionSettlement: input.agentSessionSettlement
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

  return executeApplicationPublicationAfterSettlement({
    ...staticRequest.request,
    ownership: gate.ownership
  });
}

export async function executeSupervisorRecoverPublication(input: {
  session: SupervisorSession;
  ownership: DeliveryOwnershipState | null;
  manifestPath?: string;
  taskManifest?: TaskManifest;
  taskManifestHash?: string;
  runNormContext?: Readonly<RunNormContext>;
  agentSessionSettlement?: AgentSessionSettlementHooks;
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
    const staticRequest = validateStaticPublicationApplicationRequest(
      input,
      "recovery_inputs_incomplete",
      true,
      true
    );
    if (!staticRequest.ok) {
      session = applyProjection(
        session,
        resolvePublicationAuthority({
          storeOutcome: null,
          lifecycle,
          phase: "recovery"
        })
      );
      return pack({
        operation: "recover_publication",
        operationOutcome: "blocked",
        store: null,
        inspectionStatus: "invalid",
        message: staticRequest.message,
        session,
        durableMutationPerformed: false
      });
    }
    const gate = await settlementPreflight({
      session: staticRequest.request.session,
      ownership: staticRequest.request.ownership,
      agentSessionSettlement: input.agentSessionSettlement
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
    const confirmed = await recoverApplicationPublicationDurability({
      session,
      ownership: gate.ownership,
      manifestPath: staticRequest.request.manifestPath,
      taskManifest: staticRequest.request.taskManifest,
      taskManifestHash: staticRequest.request.taskManifestHash,
      runNormContext: staticRequest.request.runNormContext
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
        durableMutationPerformed: confirmed.durableMutationPerformed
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
      durableMutationPerformed: confirmed.durableMutationPerformed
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
        durableMutationPerformed: confirmed.durableMutationPerformed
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
      durableMutationPerformed: confirmed.durableMutationPerformed
    });
  }

  if (lifecycle.status === "clean" && !hasApplicationReconstructionInputs(input)) {
    const staticSettlement = validateStaticPublicationSettlementRequest(input, true);
    if (!staticSettlement.ok) {
      return pack({
        operation: "recover_publication",
        operationOutcome: "blocked",
        store: null,
        inspectionStatus: "none",
        message: staticSettlement.message,
        session,
        durableMutationPerformed: false
      });
    }
    const gate = await settlementPreflight({
      session: staticSettlement.request.session,
      ownership: staticSettlement.request.ownership,
      agentSessionSettlement: input.agentSessionSettlement
    });
    if (!gate.ok) {
      return pack({
        operation: "recover_publication",
        operationOutcome: gate.message === "child_settlement_unconfirmed" ? "restricted" : "blocked",
        store: null,
        inspectionStatus: "none",
        message: gate.message,
        session: gate.session,
        durableMutationPerformed: false
      });
    }
    const confirmedAbsence = await inspectPublicationLifecycleState({
      runRoot: staticSettlement.request.session.runRoot,
      runId: session.runId
    });
    if (confirmedAbsence.status !== "clean") {
      return pack({
        operation: "recover_publication",
        operationOutcome: "blocked",
        store: null,
        inspectionStatus: inspectionStatusFromLifecycle(confirmedAbsence),
        message: "recovery_inputs_incomplete",
        session,
        durableMutationPerformed: false
      });
    }
    const cleared = applyProjection(
      session,
      resolvePublicationAuthority({
        storeOutcome: {
          status: "not_published",
          reason: "publication_absence_confirmed",
          recoveryRequired: false
        },
        lifecycle: confirmedAbsence,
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

  const staticRequest = validateStaticPublicationApplicationRequest(
    input,
    "recovery_inputs_incomplete",
    true,
    false
  );
  if (!staticRequest.ok) {
    if (lifecycle.status === "unresolved"
        || lifecycle.status === "invalid"
        || lifecycle.status === "recoverable") {
      session = applyProjection(
        session,
        resolvePublicationAuthority({
          storeOutcome: null,
          lifecycle,
          phase: "recovery"
        })
      );
    }
    return pack({
      operation: "recover_publication",
      operationOutcome: "blocked",
      store: null,
      inspectionStatus: lifecycle.status === "clean" ? "none" : "invalid",
      message: staticRequest.message,
      session,
      durableMutationPerformed: false
    });
  }

  const gate = await settlementPreflight({
    session: staticRequest.request.session,
    ownership: staticRequest.request.ownership,
    agentSessionSettlement: input.agentSessionSettlement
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

  const published = await executeApplicationPublicationAfterSettlement({
    ...staticRequest.request,
    ownership: gate.ownership,
    session: {
      ...staticRequest.request.session,
      publicationRecoveryRequired: false,
      publicationState: "none",
      mutationsBlocked: false
    }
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
