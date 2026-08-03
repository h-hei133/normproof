import type { Writable } from "node:stream";
import {
  buildAndStoreRepairFromLatestGate,
} from "../../../runtime/agent-repair/index.js";
import {
  reconcileRepairResult,
  loadBoundReconciliationForResult,
  type ReconcileRepairResult
} from "../../../runtime/agent-reconciliation/index.js";
import {
  observeRepairControlReadiness,
  type RepairControlReadinessKind,
  type RepairControlReadinessResult,
  type RepairControlRequiredCanonicalIdentity
} from "../../../runtime/repair-control/index.js";
import type { PathPolicy } from "../../../runtime/checkpoint/index.js";
import type { VerificationAllowlist } from "../../../runtime/verification/index.js";
import type { SupervisorOperation } from "../command/command-model.js";
import type { SupervisorSession } from "../session.js";
import type { AgentSessionTransport } from "../session-lifecycle/agent-session/session.js";
import {
  sendPacketToChild,
  type PacketSendSummary
} from "../packet-delivery/send.js";
import {
  loadBoundDeliveryRecords,
  type DeliveryOwnershipState
} from "../../../runtime/agent-delivery/index.js";

export type RepairControlExecutionStatus =
  | "executed"
  | "already_satisfied"
  | "blocked"
  | "failed"
  | "unknown";

export type RepairControlExecutionActionKind =
  | "prepare_repair"
  | "send_repair"
  | "reconcile_result";

export type RepairControlExecutionResult = {
  operation: "execute";
  status: RepairControlExecutionStatus;
  reason: string;
  message: string;
  readinessKind: RepairControlReadinessKind | null;
  actionKind: RepairControlExecutionActionKind | null;
  requiredCanonicalIdentity: RepairControlRequiredCanonicalIdentity | null;
  executionPerformed: boolean;
  generationCommitted: false;
  canonicalMutation:
    | "repair_created"
    | "repair_reused"
    | "repair_sent"
    | "repair_delivery_reused_sent"
    | "repair_delivery_reused_unknown"
    | "reconciliation_stored"
    | "reconciliation_reused"
    | "reconciliation_attempt_stored"
    | "reconciliation_attempt_reused"
    | null;
  nextControl?: "/np next" | "/np approve" | "/np handoff repair";
  quarantineRequired: boolean;
  recoveryRequired: boolean;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type RepairControlIntentExecution = {
  result: RepairControlExecutionResult;
  sessionUpdate?:
    | { kind: "repair"; repairPacketId: string }
    | { kind: "delivery"; delivery: PacketSendSummary }
    | {
        kind: "reconciliation";
        resultRecordId: string;
        status: Extract<ReconcileRepairResult, { status: "ok" }>["record"]["status"];
        checkpointId: string | null;
        gateStatus: Extract<ReconcileRepairResult, { status: "ok" }>["record"]["resultingGateStatus"];
        verificationRecordId: string | null;
        lastGateId: string | null;
        repairRoundId: string | null;
      }
    | {
        kind: "reconciliation_attempt";
        attemptId: string;
        status: Extract<ReconcileRepairResult, { status: "attempt_recorded" }>["attempt"]["status"];
        reason: string;
        requestedResultRecordId: string;
        repairRoundId: string | null;
      };
};

export type RepairControlExecutionContext = {
  runRoot: string | null;
  runId: string;
  workspaceRoot: string | null;
  taskManifestHash?: string;
  verification?: {
    allowlist: VerificationAllowlist;
    requiredEvidenceIds: string[];
  };
  pathPolicy?: PathPolicy;
  session: SupervisorSession;
  agentSessionTransport?: AgentSessionTransport | null;
  deliveryOwnership: DeliveryOwnershipState | null;
  childStdin: Writable | null;
  childSettlementSignal?: AbortSignal;
  childInputAvailable: boolean;
  writeDeadlineMs?: number;
};

export type RepairControlIntentExecutionInput = RepairControlExecutionContext & {
  operation: Extract<SupervisorOperation, { kind: "execute" }>;
};

export type SelectedRepairControlIntentExecutionInput = Omit<
  RepairControlExecutionContext,
  "runRoot"
> & {
  runRoot: string;
  readiness: RepairControlReadinessResult;
};

function result(
  fields: Omit<RepairControlExecutionResult,
    | "operation"
    | "generationCommitted"
    | "proofEvidence"
    | "proofTruth"
    | "finalizationAllowed"
  >
): RepairControlExecutionResult {
  return {
    operation: "execute",
    generationCommitted: false,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false,
    ...fields
  };
}

function failed(reason: string, message: string): RepairControlIntentExecution {
  return {
    result: result({
      status: "failed",
      reason,
      message,
      readinessKind: null,
      actionKind: null,
      requiredCanonicalIdentity: null,
      executionPerformed: false,
      canonicalMutation: null,
      quarantineRequired: false,
      recoveryRequired: false
    })
  };
}

function blockedFromReadiness(input: {
  readinessKind: RepairControlReadinessKind;
  reason: string;
  message: string;
  status: "ok" | "failed";
}): RepairControlIntentExecution {
  const nextControl = input.readinessKind === "advance_ready"
    ? "/np next" as const
    : input.readinessKind === "approval_required"
      ? "/np approve" as const
      : undefined;
  return {
    result: result({
      status: input.status === "failed" || input.readinessKind === "failed" ? "failed" : "blocked",
      reason: input.reason,
      message: input.message,
      readinessKind: input.readinessKind,
      actionKind: null,
      requiredCanonicalIdentity: null,
      executionPerformed: false,
      canonicalMutation: null,
      ...(nextControl === undefined ? {} : { nextControl }),
      quarantineRequired: false,
      recoveryRequired: false
    })
  };
}

export async function executeRepairControlIntent(
  input: RepairControlIntentExecutionInput
): Promise<RepairControlIntentExecution> {
  if (input.runRoot === null) {
    return failed("repair_control_not_configured", "repair control requires a current run root");
  }

  const readiness = await observeRepairControlReadiness({
    runRoot: input.runRoot,
    runId: input.runId,
    sessionId: input.session.sessionId
  });
  if (readiness.status === "failed" || readiness.readinessKind !== "execute_ready") {
    return blockedFromReadiness(readiness);
  }

  const { operation: _operation, ...selectedInput } = input;
  return executeSelectedRepairControlIntent({
    ...selectedInput,
    runRoot: input.runRoot,
    readiness
  });
}

export async function executeSelectedRepairControlIntent(
  input: SelectedRepairControlIntentExecutionInput
): Promise<RepairControlIntentExecution> {
  const readiness = input.readiness;

  const identity = readiness.requiredCanonicalIdentity;
  if (readiness.intentKind === "prepare_repair" && identity?.kind === "repair_packet") {
    if (input.workspaceRoot === null) {
      return failed("repair_control_not_configured", "workspace root is required for repair preparation");
    }
    const repairResult = await buildAndStoreRepairFromLatestGate({
      runId: input.runId,
      runRoot: input.runRoot,
      workspaceRoot: input.workspaceRoot,
      expectedGateId: identity.gateId
    });
    if (repairResult.status !== "ok") {
      return {
        result: result({
          status: "failed",
          reason: repairResult.reason,
          message: repairResult.message,
          readinessKind: readiness.readinessKind,
          actionKind: "prepare_repair",
          requiredCanonicalIdentity: identity,
          executionPerformed: false,
          canonicalMutation: null,
          quarantineRequired: false,
          recoveryRequired: false
        })
      };
    }
    const reused = repairResult.reused === true;
    return {
      result: result({
        status: reused ? "already_satisfied" : "executed",
        reason: reused ? "exact_repair_already_exists" : "repair_created",
        message: reused
          ? "the exact repair packet already exists"
          : "one exact-bound repair packet was created",
        readinessKind: readiness.readinessKind,
        actionKind: "prepare_repair",
        requiredCanonicalIdentity: identity,
        executionPerformed: !reused,
        canonicalMutation: reused ? "repair_reused" : "repair_created",
        nextControl: "/np next",
        quarantineRequired: false,
        recoveryRequired: false
      }),
      sessionUpdate: { kind: "repair", repairPacketId: repairResult.packet.repairPacketId }
    };
  }

  if (readiness.intentKind === "send_repair" && identity?.kind === "repair_delivery") {
    if (readiness.reason === "repair_handoff_required") {
      return {
        result: result({
          status: "blocked",
          reason: "repair_handoff_required",
          message: "the current repair dispatch is stale; an explicit operator handoff is required",
          readinessKind: readiness.readinessKind,
          actionKind: "send_repair",
          requiredCanonicalIdentity: identity,
          executionPerformed: false,
          canonicalMutation: null,
          nextControl: "/np handoff repair",
          quarantineRequired: false,
          recoveryRequired: false
        })
      };
    }
    if (input.agentSessionTransport?.inputOwnership === "terminal_bytes") {
      return {
        result: result({
          status: "blocked",
          reason: "repair_handoff_required",
          message: "native terminal repair delivery requires an explicit operator handoff",
          readinessKind: readiness.readinessKind,
          actionKind: "send_repair",
          requiredCanonicalIdentity: identity,
          executionPerformed: false,
          canonicalMutation: null,
          nextControl: "/np handoff repair",
          quarantineRequired: false,
          recoveryRequired: false
        })
      };
    }
    if (input.workspaceRoot === null || input.taskManifestHash === undefined) {
      return failed(
        "repair_control_not_configured",
        "workspace root and task manifest hash are required for repair delivery"
      );
    }
    const deliveryResult = await sendPacketToChild({
      packetType: "repair",
      expectedRepairPacketId: identity.repairPacketId,
      session: input.session,
      runRoot: input.runRoot,
      workspaceRoot: input.workspaceRoot,
      manifestHash: input.taskManifestHash,
      ownership: input.deliveryOwnership,
      stdin: input.childStdin,
      settlementSignal: input.childSettlementSignal,
      childInputAvailable: input.childInputAvailable,
      writeDeadlineMs: input.writeDeadlineMs
    });
    if (
      deliveryResult.status === "failed"
      && (
        deliveryResult.reason === "packet_already_sent"
        || deliveryResult.reason === "packet_delivery_unknown"
      )
    ) {
      const deliveries = await loadBoundDeliveryRecords(input.runRoot, input.runId);
      if (deliveries.status !== "ok") {
        return {
          result: result({
            status: "failed",
            reason: deliveries.reason,
            message: deliveries.message,
            readinessKind: readiness.readinessKind,
            actionKind: "send_repair",
            requiredCanonicalIdentity: identity,
            executionPerformed: false,
            canonicalMutation: null,
            quarantineRequired: false,
            recoveryRequired: false
          })
        };
      }
      const matching = deliveries.records.filter(({ attempt }) =>
        attempt.packetType === "repair"
        && attempt.packetId === identity.repairPacketId
        && attempt.sessionId === input.session.sessionId
        && (identity.deliveryId === undefined || attempt.deliveryId === identity.deliveryId)
      );
      const expectedOutcome = deliveryResult.reason === "packet_already_sent" ? "sent" : "unknown";
      const canonical = matching.length === 1 && matching[0]!.outcome === expectedOutcome
        ? matching[0]
        : undefined;
      if (canonical === undefined) {
        return {
          result: result({
            status: "failed",
            reason: "delivery_reuse_not_proven",
            message: "canonical delivery records do not prove one exact reusable outcome",
            readinessKind: readiness.readinessKind,
            actionKind: "send_repair",
            requiredCanonicalIdentity: identity,
            executionPerformed: false,
            canonicalMutation: null,
            quarantineRequired: false,
            recoveryRequired: false
          })
        };
      }
      const unknownReuse = canonical.outcome === "unknown";
      const delivery: PacketSendSummary = {
        deliveryId: canonical.attempt.deliveryId,
        packetType: "repair",
        deliveryStatus: unknownReuse ? "unknown" : "sent"
      };
      return {
        result: result({
          status: unknownReuse ? "unknown" : "already_satisfied",
          reason: unknownReuse ? "exact_delivery_unknown" : "exact_delivery_already_sent",
          message: unknownReuse
            ? "the exact repair delivery has an unknown canonical outcome"
            : "the exact repair delivery was already sent",
          readinessKind: readiness.readinessKind,
          actionKind: "send_repair",
          requiredCanonicalIdentity: identity,
          executionPerformed: false,
          canonicalMutation: unknownReuse
            ? "repair_delivery_reused_unknown"
            : "repair_delivery_reused_sent",
          ...(unknownReuse ? {} : { nextControl: "/np next" as const }),
          quarantineRequired: unknownReuse,
          recoveryRequired: unknownReuse
        }),
        sessionUpdate: { kind: "delivery", delivery }
      };
    }
    const unknown = deliveryResult.status === "failed"
      && deliveryResult.delivery?.deliveryStatus === "unknown";
    const performed = deliveryResult.delivery !== undefined;
    return {
      result: result({
        status: deliveryResult.status === "ok" ? "executed" : unknown ? "unknown" : "failed",
        reason: deliveryResult.status === "ok" ? "repair_sent" : deliveryResult.reason,
        message: deliveryResult.status === "ok"
          ? "one exact-bound repair packet was sent"
          : deliveryResult.message,
        readinessKind: readiness.readinessKind,
        actionKind: "send_repair",
        requiredCanonicalIdentity: identity,
        executionPerformed: performed,
        canonicalMutation: deliveryResult.status === "ok" ? "repair_sent" : null,
        ...(deliveryResult.status === "ok" ? { nextControl: "/np next" as const } : {}),
        quarantineRequired: unknown,
        recoveryRequired: unknown
      }),
      ...(deliveryResult.delivery === undefined
        ? {}
        : { sessionUpdate: { kind: "delivery" as const, delivery: deliveryResult.delivery } })
    };
  }

  if (readiness.intentKind === "reconcile_result" && identity?.kind === "reconciliation") {
    if (
      input.workspaceRoot === null
      || input.taskManifestHash === undefined
      || input.verification === undefined
    ) {
      return failed(
        "repair_control_not_configured",
        "workspace, manifest hash, and verification configuration are required for reconciliation"
      );
    }
    const confirmed = await observeRepairControlReadiness({
      runRoot: input.runRoot,
      runId: input.runId,
      sessionId: input.session.sessionId
    });
    const bindingUnchanged = confirmed.status === "ok"
      && confirmed.readinessKind === "execute_ready"
      && confirmed.intentKind === "reconcile_result"
      && confirmed.requiredCanonicalIdentity?.kind === "reconciliation"
      && confirmed.requiredCanonicalIdentity.repairResultRecordId === identity.repairResultRecordId;
    if (!bindingUnchanged) {
      const existing = await loadBoundReconciliationForResult({
        runRoot: input.runRoot,
        runId: input.runId,
        resultRecordId: identity.repairResultRecordId
      });
      if (existing.status === "ok") {
        const reconciliationResult: ReconcileRepairResult = {
          status: "ok",
          record: existing.bound.record,
          path: existing.bound.path,
          reused: true,
          proofEvidence: false,
          proofTruth: false,
          finalizationAllowed: false
        };
        return {
          result: result({
            status: "already_satisfied",
            reason: "exact_reconciliation_already_exists",
            message: "the exact reconciliation already exists",
            readinessKind: readiness.readinessKind,
            actionKind: "reconcile_result",
            requiredCanonicalIdentity: identity,
            executionPerformed: false,
            canonicalMutation: "reconciliation_reused",
            nextControl: "/np next",
            quarantineRequired: false,
            recoveryRequired: false
          }),
          sessionUpdate: {
            kind: "reconciliation",
            resultRecordId: reconciliationResult.record.resultRecordId,
            status: reconciliationResult.record.status,
            checkpointId: reconciliationResult.record.postRepairCheckpointId,
            gateStatus: reconciliationResult.record.resultingGateStatus,
            verificationRecordId: reconciliationResult.record.verificationRecordIds.at(-1) ?? null,
            lastGateId: reconciliationResult.record.resultingGateId,
            repairRoundId: reconciliationResult.record.repairRoundId
          }
        };
      }
      return {
        result: result({
          status: "failed",
          reason: existing.status === "failed" ? existing.reason : "reconciliation_binding_changed",
          message: existing.status === "failed"
            ? existing.message
            : "repair-control reconciliation binding changed before execution",
          readinessKind: readiness.readinessKind,
          actionKind: "reconcile_result",
          requiredCanonicalIdentity: identity,
          executionPerformed: false,
          canonicalMutation: null,
          quarantineRequired: false,
          recoveryRequired: false
        })
      };
    }
    const reconciliationResult = await reconcileRepairResult({
      runRoot: input.runRoot,
      workspaceRoot: input.workspaceRoot,
      runId: input.runId,
      resultRecordId: identity.repairResultRecordId,
      taskManifestHash: input.taskManifestHash,
      pathPolicy: input.pathPolicy,
      allowlist: input.verification.allowlist,
      requiredEvidenceIds: input.verification.requiredEvidenceIds
    });
    if (reconciliationResult.status === "ok") {
      return {
        result: result({
          status: reconciliationResult.reused ? "already_satisfied" : "executed",
          reason: reconciliationResult.reused
            ? "exact_reconciliation_already_exists"
            : "reconciliation_stored",
          message: reconciliationResult.reused
            ? "the exact reconciliation already exists"
            : "one exact-bound reconciliation was stored",
          readinessKind: readiness.readinessKind,
          actionKind: "reconcile_result",
          requiredCanonicalIdentity: identity,
          executionPerformed: !reconciliationResult.reused,
          canonicalMutation: reconciliationResult.reused
            ? "reconciliation_reused"
            : "reconciliation_stored",
          nextControl: "/np next",
          quarantineRequired: false,
          recoveryRequired: false
        }),
        sessionUpdate: {
          kind: "reconciliation",
          resultRecordId: reconciliationResult.record.resultRecordId,
          status: reconciliationResult.record.status,
          checkpointId: reconciliationResult.record.postRepairCheckpointId,
          gateStatus: reconciliationResult.record.resultingGateStatus,
          verificationRecordId: reconciliationResult.record.verificationRecordIds.at(-1) ?? null,
          lastGateId: reconciliationResult.record.resultingGateId,
          repairRoundId: reconciliationResult.record.repairRoundId
        }
      };
    }
    if (reconciliationResult.status === "attempt_recorded") {
      const reused = reconciliationResult.reused;
      return {
        result: result({
          status: reused ? "already_satisfied" : "executed",
          reason: reconciliationResult.attempt.reason,
          message: reused
            ? "the exact reconciliation attempt already exists"
            : "one exact-bound reconciliation attempt was stored",
          readinessKind: readiness.readinessKind,
          actionKind: "reconcile_result",
          requiredCanonicalIdentity: identity,
          executionPerformed: !reused,
          canonicalMutation: reused
            ? "reconciliation_attempt_reused"
            : "reconciliation_attempt_stored",
          quarantineRequired: false,
          recoveryRequired: false
        }),
        sessionUpdate: {
          kind: "reconciliation_attempt",
          attemptId: reconciliationResult.attempt.attemptId,
          status: reconciliationResult.attempt.status,
          reason: reconciliationResult.attempt.reason,
          requestedResultRecordId: reconciliationResult.attempt.requestedResultRecordId,
          repairRoundId: reconciliationResult.attempt.repairRoundId
        }
      };
    }
    return {
      result: result({
        status: reconciliationResult.status,
        reason: reconciliationResult.reason,
        message: reconciliationResult.message,
        readinessKind: readiness.readinessKind,
        actionKind: "reconcile_result",
        requiredCanonicalIdentity: identity,
        executionPerformed: false,
        canonicalMutation: null,
        quarantineRequired: false,
        recoveryRequired: false
      })
    };
  }

  return {
    result: result({
      status: "failed",
      reason: "readiness_binding_invalid",
      message: "fresh readiness does not contain one executable exact-bound action",
      readinessKind: readiness.readinessKind,
      actionKind: null,
      requiredCanonicalIdentity: identity,
      executionPerformed: false,
      canonicalMutation: null,
      quarantineRequired: false,
      recoveryRequired: false
    })
  };
}
