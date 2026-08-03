import { createRepairControlTransitionRecord } from "../records.js";
import { deriveElapsedMs } from "../measurements.js";
import type {
  RepairControlActionIntent,
  RepairControlEvent,
  RepairControlStateKind
} from "../model.js";
import { observeRepairControlLoop } from "../observation.js";
import {
  deriveRepairControlDecisionAt,
  type RepairControlCanonicalDecision
} from "../readiness/derive.js";
import { restoreRepairControlLoop } from "../restoration.js";
import { commitRepairControlTransition } from "../store.js";
import { isTerminalRepairControlState, transitionRepairControl } from "../transition.js";

export type RepairControlOperationInput = {
  runRoot: string;
  runId: string;
  sessionId?: string;
};

type SafeFacts = {
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

type SafeDurableMutation = "committed" | "not_committed" | "unknown";
type SafeReleaseSettlement =
  | "confirmed"
  | "not_acquired"
  | "existing_recovery_retained"
  | "acquisition_recovery_retained"
  | "acquisition_recovery_unconfirmed"
  | "unconfirmed"
  | "ownership_lost"
  | "retained_for_recovery";

export type RepairControlOperationResult =
  | (SafeFacts & {
      status: "committed";
      loopId: string;
      committedSequence: number;
      previousStateKind: RepairControlStateKind | null;
      nextStateKind: RepairControlStateKind;
      intentKinds: Array<RepairControlActionIntent["type"]>;
      durableMutation: SafeDurableMutation;
      releaseSettlement: SafeReleaseSettlement;
      recoveryRequired: boolean;
    })
  | (SafeFacts & {
      status: "not_ready" | "approval_required" | "terminal" | "failed";
      reason: string;
      message: string;
      loopId?: string;
      committedSequence?: number;
      previousStateKind?: RepairControlStateKind | null;
      nextStateKind?: RepairControlStateKind;
      durableMutation: SafeDurableMutation;
      releaseSettlement: SafeReleaseSettlement;
      recoveryRequired: boolean;
    });

const SAFE_REPAIR_CONTROL_FACTS = {
  proofEvidence: false,
  proofTruth: false,
  finalizationAllowed: false
} as const;

type Restored = Awaited<ReturnType<typeof restoreRepairControlLoop>> & { status: "ok" };

function noMutation(
  status: "not_ready" | "approval_required" | "terminal" | "failed",
  reason: string,
  message: string,
  facts: Partial<RepairControlOperationResult> = {}
): RepairControlOperationResult {
  return {
    ...SAFE_REPAIR_CONTROL_FACTS,
    status,
    reason,
    message,
    durableMutation: "not_committed",
    releaseSettlement: "not_acquired",
    recoveryRequired: false,
    ...facts
  } as RepairControlOperationResult;
}

async function restoreStable(input: RepairControlOperationInput): Promise<Restored | RepairControlOperationResult> {
  const observed = await observeRepairControlLoop({ runRoot: input.runRoot, runId: input.runId });
  if (observed.status === "absent") {
    return noMutation("failed", "repair_control_absent", "repair control loop is absent");
  }
  if (observed.status !== "ok") {
    return noMutation("failed", observed.reason, observed.message);
  }
  const restored = await restoreRepairControlLoop({
    runRoot: input.runRoot,
    runId: input.runId,
    loopId: observed.loopId
  });
  if (restored.status !== "ok") {
    return noMutation("failed", restored.reason, restored.message, { loopId: observed.loopId });
  }
  return restored as Restored;
}

async function commitOne(
  input: RepairControlOperationInput,
  restored: Restored,
  event: RepairControlEvent,
  createdAt: string
): Promise<RepairControlOperationResult> {
  const current = restored.restored;
  const elapsedLimitReached = deriveElapsedMs(current.definition.createdAt, createdAt)
    >= current.definition.policy.maximumElapsedMs;
  const transitioned = transitionRepairControl({
    state: current.state,
    event,
    policy: current.definition.policy,
    counters: current.counters,
    elapsedLimitReached
  });
  if (transitioned.status !== "ok") {
    return noMutation("failed", transitioned.reason, transitioned.message, {
      loopId: current.definition.loopId,
      committedSequence: current.committedSequence,
      previousStateKind: current.state.kind,
      nextStateKind: current.state.kind
    });
  }
  const record = createRepairControlTransitionRecord({
    loopId: current.definition.loopId,
    runId: input.runId,
    sequence: current.committedSequence + 1,
    previousState: current.state,
    event,
    nextState: transitioned.state,
    actionIntents: transitioned.actionIntents,
    outcomes: transitioned.outcomes,
    counters: transitioned.counters,
    stopReason: transitioned.terminalReason,
    createdAt
  });
  const committed = await commitRepairControlTransition({
    runRoot: input.runRoot,
    record,
    expectedHeadHash: current.expectedCommittedHeadHash
  });
  if (committed.status !== "ok") {
    return {
      ...SAFE_REPAIR_CONTROL_FACTS,
      status: "failed",
      reason: committed.reason,
      message: committed.message,
      loopId: current.definition.loopId,
      committedSequence: current.committedSequence,
      previousStateKind: current.state.kind,
      nextStateKind: current.state.kind,
      durableMutation: committed.durableMutation,
      releaseSettlement: committed.releaseSettlement,
      recoveryRequired: committed.recoveryRequired
    };
  }
  return {
    ...SAFE_REPAIR_CONTROL_FACTS,
    status: "committed",
    loopId: current.definition.loopId,
    committedSequence: record.sequence,
    previousStateKind: current.state.kind,
    nextStateKind: transitioned.state.kind,
    intentKinds: transitioned.actionIntents.map((intent) => intent.type),
    durableMutation: committed.durableMutation,
    releaseSettlement: committed.releaseSettlement,
    recoveryRequired: committed.recoveryRequired
  };
}

function decisionFacts(decision: RepairControlCanonicalDecision) {
  const current = decision.restored?.restored;
  return current === undefined
    ? {}
    : {
        loopId: current.definition.loopId,
        committedSequence: current.committedSequence,
        previousStateKind: current.state.kind,
        nextStateKind: current.state.kind
      };
}

export async function advanceRepairControl(input: RepairControlOperationInput): Promise<RepairControlOperationResult> {
  return advanceRepairControlAt(input, new Date().toISOString());
}

export async function advanceRepairControlAt(
  input: RepairControlOperationInput,
  createdAt: string
): Promise<RepairControlOperationResult> {
  const decision = await deriveRepairControlDecisionAt(input, createdAt);
  if (decision.status === "failed") {
    return noMutation("failed", decision.reason, decision.message, decisionFacts(decision));
  }
  if (
    decision.readinessKind === "execute_ready"
    || decision.readinessKind === "waiting_external"
  ) {
    return noMutation("not_ready", decision.reason, decision.message, decisionFacts(decision));
  }
  if (decision.readinessKind === "approval_required") {
    return noMutation("approval_required", decision.reason, decision.message, decisionFacts(decision));
  }
  if (decision.readinessKind === "terminal") {
    return noMutation("terminal", decision.reason, decision.message, decisionFacts(decision));
  }
  if (decision.restored === null || decision.event === null) {
    return noMutation(
      "failed",
      "repair_control_decision_invalid",
      "repair control canonical decision is incomplete",
      decisionFacts(decision)
    );
  }
  return commitOne(input, decision.restored, decision.event, decision.operationTime);
}

export async function approveRepairControl(input: RepairControlOperationInput): Promise<RepairControlOperationResult> {
  return approveRepairControlAt(input, new Date().toISOString());
}

export async function approveRepairControlAt(
  input: RepairControlOperationInput,
  createdAt: string
): Promise<RepairControlOperationResult> {
  const restored = await restoreStable(input);
  if (restored.status !== "ok") return restored;
  const current = restored.restored;
  if (current.state.kind !== "approval_required") {
    return noMutation("failed", "approval_not_required", "repair control is not awaiting approval", {
      loopId: current.definition.loopId,
      committedSequence: current.committedSequence,
      previousStateKind: current.state.kind,
      nextStateKind: current.state.kind
    });
  }
  const event: RepairControlEvent = deriveElapsedMs(current.definition.createdAt, createdAt)
    >= current.definition.policy.maximumElapsedMs
    ? { type: "elapsed_limit_reached" }
    : { type: "approval_granted" };
  return commitOne(input, restored, event, createdAt);
}

export async function stopRepairControl(input: RepairControlOperationInput): Promise<RepairControlOperationResult> {
  return stopRepairControlAt(input, new Date().toISOString());
}

export async function stopRepairControlAt(
  input: RepairControlOperationInput,
  createdAt: string
): Promise<RepairControlOperationResult> {
  const restored = await restoreStable(input);
  if (restored.status !== "ok") return restored;
  const current = restored.restored;
  if (isTerminalRepairControlState(current.state)) {
    return noMutation("terminal", "repair_control_terminal", "repair control loop is terminal", {
      loopId: current.definition.loopId,
      committedSequence: current.committedSequence,
      previousStateKind: current.state.kind,
      nextStateKind: current.state.kind
    });
  }
  return commitOne(input, restored, { type: "stop_requested" }, createdAt);
}
