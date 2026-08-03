import {
  rejectRawAndSecretCarriers,
  rejectUnknown,
  requireCompactId,
  requireFalse,
  requireHash,
  requireInt,
  requireIsoTimestamp,
  requireObj,
  requireStr,
  requireStringArray
} from "../../contracts/v2/common.js";
import {
  deriveRepairControlLoopId,
  deriveRoundStorageId,
  hashRepairControlValue
} from "./identity.js";
import {
  REPAIR_CONTROL_STOP_REASONS,
  validateRepairControlActionIntent,
  validateRepairControlCounters,
  validateRepairControlEvent,
  validateRepairControlOutcomes,
  validateRepairControlState,
  type RepairControlActionIntent,
  type RepairControlCounters,
  type RepairControlEvent,
  type RepairControlOutcomes,
  type RepairControlState,
  type RepairControlStopReason
} from "./model.js";
import {
  validateRepairDispatchBinding,
  type RepairDispatchBinding
} from "../agent-reconciliation/dispatch.js";
import {
  hashRepairControlPolicy,
  validateRepairControlPolicy,
  type RepairControlPolicy
} from "./policy.js";

export type RepairControlLoopDefinition = {
  loopId: string;
  runId: string;
  initialGateId: string;
  initialGateDecisionId: string;
  policy: RepairControlPolicy;
  policyHash: string;
  createdAt: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type RepairControlRoundRecord = {
  roundStorageId: string;
  loopId: string;
  runId: string;
  roundNumber: number;
  sourceGateId: string;
  sourceGateDecisionId: string;
  sourceGateEquivalenceFingerprint: string;
  sourceSubstantiveProgressFingerprint: string;
  repairRoundId: string | null;
  repairPacketId: string | null;
  deliveryId: string | null;
  dispatch?: RepairDispatchBinding;
  dispatchSessionId?: string;
  repairResultRecordId: string | null;
  reconciliationId: string | null;
  resultingGateId: string | null;
  resultingGateDecisionId: string | null;
  resultingGateEquivalenceFingerprint: string | null;
  resultingSubstantiveProgressFingerprint: string | null;
  workspaceDeltaContextHash: string | null;
  verificationDurationDeltaMs: number;
  createdAt: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type RepairControlTransitionRecord = {
  loopId: string;
  runId: string;
  sequence: number;
  previousStateId: string;
  previousState: RepairControlState;
  eventId: string;
  event: RepairControlEvent;
  nextStateId: string;
  nextState: RepairControlState;
  actionIntents: RepairControlActionIntent[];
  outcomes: RepairControlOutcomes;
  counters: RepairControlCounters;
  stopReason: RepairControlStopReason | null;
  transitionHash: string;
  createdAt: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type RepairControlCommittedHead = {
  loopId: string;
  runId: string;
  latestCommittedSequence: number;
  latestTransitionHash: string | null;
  latestStateId: string;
  latestCountersHash: string;
  updatedAt: string;
  headHash: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

const LOOP_KEYS = new Set([
  "loopId",
  "runId",
  "initialGateId",
  "initialGateDecisionId",
  "policy",
  "policyHash",
  "createdAt",
  "proofEvidence",
  "proofTruth",
  "finalizationAllowed"
]);

export function validateRepairControlLoopDefinition(value: unknown): RepairControlLoopDefinition {
  rejectRawAndSecretCarriers(value, "RepairControlLoopDefinition");
  const obj = requireObj(value, "RepairControlLoopDefinition");
  rejectUnknown(obj, LOOP_KEYS, "RepairControlLoopDefinition");
  const policy = validateRepairControlPolicy(obj.policy);
  const record: RepairControlLoopDefinition = {
    loopId: requireCompactId(obj.loopId, "RepairControlLoopDefinition.loopId"),
    runId: requireCompactId(obj.runId, "RepairControlLoopDefinition.runId"),
    initialGateId: requireCompactId(
      obj.initialGateId,
      "RepairControlLoopDefinition.initialGateId"
    ),
    initialGateDecisionId: requireCompactId(
      obj.initialGateDecisionId,
      "RepairControlLoopDefinition.initialGateDecisionId"
    ),
    policy,
    policyHash: requireHash(obj.policyHash, "RepairControlLoopDefinition.policyHash"),
    createdAt: requireIsoTimestamp(obj.createdAt, "RepairControlLoopDefinition.createdAt"),
    proofEvidence: requireFalse(
      obj.proofEvidence,
      "RepairControlLoopDefinition.proofEvidence"
    ),
    proofTruth: requireFalse(obj.proofTruth, "RepairControlLoopDefinition.proofTruth"),
    finalizationAllowed: requireFalse(
      obj.finalizationAllowed,
      "RepairControlLoopDefinition.finalizationAllowed"
    )
  };
  if (record.policyHash !== hashRepairControlPolicy(policy)) {
    throw new Error("repair control policy hash mismatch");
  }
  if (
    record.loopId !==
    deriveRepairControlLoopId({
      runId: record.runId,
      initialGateId: record.initialGateId,
      initialGateDecisionId: record.initialGateDecisionId,
      policy
    })
  ) {
    throw new Error("repair control loop identity mismatch");
  }
  return record;
}

export function createRepairControlLoopDefinition(input: {
  runId: string;
  initialGateId: string;
  initialGateDecisionId: string;
  policy: RepairControlPolicy;
  createdAt: string;
}): RepairControlLoopDefinition {
  const policy = validateRepairControlPolicy(input.policy);
  return validateRepairControlLoopDefinition({
    loopId: deriveRepairControlLoopId({ ...input, policy }),
    runId: input.runId,
    initialGateId: input.initialGateId,
    initialGateDecisionId: input.initialGateDecisionId,
    policy,
    policyHash: hashRepairControlPolicy(policy),
    createdAt: input.createdAt,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  });
}

function canonicalIds(value: unknown, label: string): string[] {
  const parsed = requireStringArray(value, label);
  for (const id of parsed) requireCompactId(id, `${label}[]`);
  const canonical = [...new Set(parsed)].sort((a, b) => a.localeCompare(b));
  if (JSON.stringify(parsed) !== JSON.stringify(canonical)) {
    throw new Error(`${label} must be unique and sorted`);
  }
  return canonical;
}

const ROUND_KEYS = new Set([
  "roundStorageId",
  "loopId",
  "runId",
  "roundNumber",
  "sourceGateId",
  "sourceGateDecisionId",
  "sourceGateEquivalenceFingerprint",
  "sourceSubstantiveProgressFingerprint",
  "repairRoundId",
  "repairPacketId",
  "deliveryId",
  "dispatch",
  "dispatchSessionId",
  "repairResultRecordId",
  "reconciliationId",
  "resultingGateId",
  "resultingGateDecisionId",
  "resultingGateEquivalenceFingerprint",
  "resultingSubstantiveProgressFingerprint",
  "workspaceDeltaContextHash",
  "verificationDurationDeltaMs",
  "createdAt",
  "proofEvidence",
  "proofTruth",
  "finalizationAllowed"
]);

function nullableId(value: unknown, label: string): string | null {
  return value === null ? null : requireCompactId(value, label);
}

export function validateRepairControlRoundRecord(value: unknown): RepairControlRoundRecord {
  rejectRawAndSecretCarriers(value, "RepairControlRoundRecord");
  const obj = requireObj(value, "RepairControlRoundRecord");
  rejectUnknown(obj, ROUND_KEYS, "RepairControlRoundRecord");
  const roundNumber = requireInt(obj.roundNumber, "RepairControlRoundRecord.roundNumber");
  if (roundNumber <= 0) throw new Error("repair control round number must be positive");
  const deliveryId = nullableId(obj.deliveryId, "RepairControlRoundRecord.deliveryId");
  const dispatch = obj.dispatch === undefined
    ? deliveryId === null
      ? null
      : { kind: "supervisor_delivery" as const, deliveryId }
    : validateRepairDispatchBinding(obj.dispatch);
  if (
    (dispatch !== null && dispatch.kind === "supervisor_delivery" && dispatch.deliveryId !== deliveryId)
    || (dispatch !== null && dispatch.kind === "operator_handoff" && deliveryId !== null)
  ) {
    throw new Error("RepairControlRoundRecord dispatch and delivery identities conflict");
  }
  const dispatchSessionId = obj.dispatchSessionId === undefined
    ? undefined
    : requireCompactId(obj.dispatchSessionId, "RepairControlRoundRecord.dispatchSessionId");
  if (dispatch !== null && dispatch.kind === "operator_handoff" && dispatchSessionId === undefined) {
    throw new Error("operator handoff round requires a dispatch session identity");
  }
  const record: RepairControlRoundRecord = {
    roundStorageId: requireCompactId(
      obj.roundStorageId,
      "RepairControlRoundRecord.roundStorageId"
    ),
    loopId: requireCompactId(obj.loopId, "RepairControlRoundRecord.loopId"),
    runId: requireCompactId(obj.runId, "RepairControlRoundRecord.runId"),
    roundNumber,
    sourceGateId: requireCompactId(obj.sourceGateId, "RepairControlRoundRecord.sourceGateId"),
    sourceGateDecisionId: requireCompactId(
      obj.sourceGateDecisionId,
      "RepairControlRoundRecord.sourceGateDecisionId"
    ),
    sourceGateEquivalenceFingerprint: requireCompactId(
      obj.sourceGateEquivalenceFingerprint,
      "RepairControlRoundRecord.sourceGateEquivalenceFingerprint"
    ),
    sourceSubstantiveProgressFingerprint: requireCompactId(
      obj.sourceSubstantiveProgressFingerprint,
      "RepairControlRoundRecord.sourceSubstantiveProgressFingerprint"
    ),
    repairRoundId: nullableId(obj.repairRoundId, "RepairControlRoundRecord.repairRoundId"),
    repairPacketId: nullableId(obj.repairPacketId, "RepairControlRoundRecord.repairPacketId"),
    deliveryId,
    ...(dispatch === null ? {} : { dispatch }),
    ...(dispatchSessionId === undefined ? {} : { dispatchSessionId }),
    repairResultRecordId: nullableId(
      obj.repairResultRecordId,
      "RepairControlRoundRecord.repairResultRecordId"
    ),
    reconciliationId: nullableId(
      obj.reconciliationId,
      "RepairControlRoundRecord.reconciliationId"
    ),
    resultingGateId: nullableId(
      obj.resultingGateId,
      "RepairControlRoundRecord.resultingGateId"
    ),
    resultingGateDecisionId: nullableId(
      obj.resultingGateDecisionId,
      "RepairControlRoundRecord.resultingGateDecisionId"
    ),
    resultingGateEquivalenceFingerprint: nullableId(
      obj.resultingGateEquivalenceFingerprint,
      "RepairControlRoundRecord.resultingGateEquivalenceFingerprint"
    ),
    resultingSubstantiveProgressFingerprint: nullableId(
      obj.resultingSubstantiveProgressFingerprint,
      "RepairControlRoundRecord.resultingSubstantiveProgressFingerprint"
    ),
    workspaceDeltaContextHash:
      obj.workspaceDeltaContextHash === null
        ? null
        : requireHash(
            obj.workspaceDeltaContextHash,
            "RepairControlRoundRecord.workspaceDeltaContextHash"
          ),
    verificationDurationDeltaMs: requireInt(
      obj.verificationDurationDeltaMs,
      "RepairControlRoundRecord.verificationDurationDeltaMs"
    ),
    createdAt: requireIsoTimestamp(obj.createdAt, "RepairControlRoundRecord.createdAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "RepairControlRoundRecord.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "RepairControlRoundRecord.proofTruth"),
    finalizationAllowed: requireFalse(
      obj.finalizationAllowed,
      "RepairControlRoundRecord.finalizationAllowed"
    )
  };
  if (record.roundStorageId !== deriveRoundStorageId(record.loopId, record.roundNumber)) {
    throw new Error("repair control round storage identity mismatch");
  }
  if ((record.resultingGateId === null) !== (record.resultingGateDecisionId === null)) {
    throw new Error("resulting Gate identities must be both present or both null");
  }
  const resultingSemanticFields = [
    record.resultingGateId,
    record.resultingGateDecisionId,
    record.resultingGateEquivalenceFingerprint,
    record.resultingSubstantiveProgressFingerprint,
    record.workspaceDeltaContextHash
  ];
  if (resultingSemanticFields.some((value) => value === null) && resultingSemanticFields.some((value) => value !== null)) {
    throw new Error("resulting Gate semantic bindings must be all present or all null");
  }
  if (record.verificationDurationDeltaMs < 0) {
    throw new Error("round verification duration delta must be non-negative");
  }
  return record;
}

const TRANSITION_KEYS = new Set([
  "loopId",
  "runId",
  "sequence",
  "previousStateId",
  "previousState",
  "eventId",
  "event",
  "nextStateId",
  "nextState",
  "actionIntents",
  "outcomes",
  "counters",
  "stopReason",
  "transitionHash",
  "createdAt",
  "proofEvidence",
  "proofTruth",
  "finalizationAllowed"
]);

export function deriveRepairControlStateId(state: RepairControlState): string {
  return `repair_state_${hashRepairControlValue(validateRepairControlState(state))}`;
}

export function deriveRepairControlEventId(event: RepairControlEvent): string {
  return `repair_event_${hashRepairControlValue(validateRepairControlEvent(event))}`;
}

export function deriveRepairControlCountersHash(counters: RepairControlCounters): string {
  return hashRepairControlValue(validateRepairControlCounters(counters));
}

const HEAD_KEYS = new Set([
  "loopId",
  "runId",
  "latestCommittedSequence",
  "latestTransitionHash",
  "latestStateId",
  "latestCountersHash",
  "updatedAt",
  "headHash",
  "proofEvidence",
  "proofTruth",
  "finalizationAllowed"
]);

function committedHeadHashMaterial(
  record: Omit<RepairControlCommittedHead, "headHash">
) {
  return record;
}

export function validateRepairControlCommittedHead(
  value: unknown
): RepairControlCommittedHead {
  rejectRawAndSecretCarriers(value, "RepairControlCommittedHead");
  const obj = requireObj(value, "RepairControlCommittedHead");
  rejectUnknown(obj, HEAD_KEYS, "RepairControlCommittedHead");
  const latestCommittedSequence = requireInt(
    obj.latestCommittedSequence,
    "RepairControlCommittedHead.latestCommittedSequence"
  );
  if (latestCommittedSequence < 0) {
    throw new Error("committed transition sequence must be non-negative");
  }
  const latestTransitionHash =
    obj.latestTransitionHash === null
      ? null
      : requireHash(
          obj.latestTransitionHash,
          "RepairControlCommittedHead.latestTransitionHash"
        );
  if ((latestCommittedSequence === 0) !== (latestTransitionHash === null)) {
    throw new Error("sequence-zero head must have no transition hash");
  }
  const base = {
    loopId: requireCompactId(obj.loopId, "RepairControlCommittedHead.loopId"),
    runId: requireCompactId(obj.runId, "RepairControlCommittedHead.runId"),
    latestCommittedSequence,
    latestTransitionHash,
    latestStateId: requireCompactId(
      obj.latestStateId,
      "RepairControlCommittedHead.latestStateId"
    ),
    latestCountersHash: requireHash(
      obj.latestCountersHash,
      "RepairControlCommittedHead.latestCountersHash"
    ),
    updatedAt: requireIsoTimestamp(obj.updatedAt, "RepairControlCommittedHead.updatedAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "RepairControlCommittedHead.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "RepairControlCommittedHead.proofTruth"),
    finalizationAllowed: requireFalse(
      obj.finalizationAllowed,
      "RepairControlCommittedHead.finalizationAllowed"
    )
  };
  const headHash = requireHash(obj.headHash, "RepairControlCommittedHead.headHash");
  if (headHash !== hashRepairControlValue(committedHeadHashMaterial(base))) {
    throw new Error("repair control committed head hash mismatch");
  }
  return { ...base, headHash };
}

export function createRepairControlCommittedHead(input: {
  loopId: string;
  runId: string;
  latestCommittedSequence: number;
  latestTransitionHash: string | null;
  state: RepairControlState;
  counters: RepairControlCounters;
  updatedAt: string;
}): RepairControlCommittedHead {
  const base = {
    loopId: input.loopId,
    runId: input.runId,
    latestCommittedSequence: input.latestCommittedSequence,
    latestTransitionHash: input.latestTransitionHash,
    latestStateId: deriveRepairControlStateId(input.state),
    latestCountersHash: deriveRepairControlCountersHash(input.counters),
    updatedAt: input.updatedAt,
    proofEvidence: false as const,
    proofTruth: false as const,
    finalizationAllowed: false as const
  };
  return validateRepairControlCommittedHead({
    ...base,
    headHash: hashRepairControlValue(committedHeadHashMaterial(base))
  });
}

function transitionHashMaterial(record: Omit<RepairControlTransitionRecord, "transitionHash">) {
  return {
    loopId: record.loopId,
    runId: record.runId,
    sequence: record.sequence,
    previousStateId: record.previousStateId,
    previousState: record.previousState,
    eventId: record.eventId,
    event: record.event,
    nextStateId: record.nextStateId,
    nextState: record.nextState,
    actionIntents: record.actionIntents,
    outcomes: record.outcomes,
    counters: record.counters,
    stopReason: record.stopReason,
    createdAt: record.createdAt,
    proofEvidence: record.proofEvidence,
    proofTruth: record.proofTruth,
    finalizationAllowed: record.finalizationAllowed
  };
}

export function validateRepairControlTransitionRecord(
  value: unknown
): RepairControlTransitionRecord {
  rejectRawAndSecretCarriers(value, "RepairControlTransitionRecord");
  const obj = requireObj(value, "RepairControlTransitionRecord");
  rejectUnknown(obj, TRANSITION_KEYS, "RepairControlTransitionRecord");
  const previousState = validateRepairControlState(obj.previousState);
  const event = validateRepairControlEvent(obj.event);
  const nextState = validateRepairControlState(obj.nextState);
  if (!Array.isArray(obj.actionIntents)) {
    throw new Error("RepairControlTransitionRecord.actionIntents must be an array");
  }
  const actionIntents = obj.actionIntents.map(validateRepairControlActionIntent);
  const outcomes = validateRepairControlOutcomes(obj.outcomes);
  const stopReason =
    obj.stopReason === null
      ? null
      : (REPAIR_CONTROL_STOP_REASONS.includes(obj.stopReason as RepairControlStopReason)
          ? (obj.stopReason as RepairControlStopReason)
          : (() => {
              throw new Error("RepairControlTransitionRecord.stopReason is invalid");
            })());
  const sequence = requireInt(obj.sequence, "RepairControlTransitionRecord.sequence");
  if (sequence <= 0) throw new Error("repair control transition sequence must be positive");
  const base = {
    loopId: requireCompactId(obj.loopId, "RepairControlTransitionRecord.loopId"),
    runId: requireCompactId(obj.runId, "RepairControlTransitionRecord.runId"),
    sequence,
    previousStateId: requireCompactId(
      obj.previousStateId,
      "RepairControlTransitionRecord.previousStateId"
    ),
    previousState,
    eventId: requireCompactId(obj.eventId, "RepairControlTransitionRecord.eventId"),
    event,
    nextStateId: requireCompactId(
      obj.nextStateId,
      "RepairControlTransitionRecord.nextStateId"
    ),
    nextState,
    actionIntents,
    outcomes,
    counters: validateRepairControlCounters(obj.counters),
    stopReason,
    createdAt: requireIsoTimestamp(obj.createdAt, "RepairControlTransitionRecord.createdAt"),
    proofEvidence: requireFalse(obj.proofEvidence, "RepairControlTransitionRecord.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "RepairControlTransitionRecord.proofTruth"),
    finalizationAllowed: requireFalse(
      obj.finalizationAllowed,
      "RepairControlTransitionRecord.finalizationAllowed"
    )
  };
  if (base.previousStateId !== deriveRepairControlStateId(previousState)) {
    throw new Error("previous state identity mismatch");
  }
  if (base.eventId !== deriveRepairControlEventId(event)) {
    throw new Error("event identity mismatch");
  }
  if (base.nextStateId !== deriveRepairControlStateId(nextState)) {
    throw new Error("next state identity mismatch");
  }
  if (nextState.kind === "stopped") {
    if (stopReason === null || stopReason !== nextState.reason) {
      throw new Error("stopped transition requires its matching stop reason");
    }
    const stopIntents = actionIntents.filter((intent) => intent.type === "stop");
    if (stopIntents.length !== 1 || stopIntents[0]!.reason !== stopReason) {
      throw new Error("stopped transition requires one matching stop intent");
    }
  } else if (stopReason !== null) {
    throw new Error("non-stopped transition must not contain a stop reason");
  }
  if (nextState.kind === "approval_required") {
    if (outcomes.workflow !== "approval_required" || stopReason !== null) {
      throw new Error("approval-required transition is a non-terminal workflow pause");
    }
  }
  if (event.type === "reconciliation_settled" &&
    (event.workflowOutcome === "blocked" || event.workflowOutcome === "failed") &&
    outcomes.workflow !== event.workflowOutcome
  ) {
    throw new Error("reconciliation workflow outcome must be preserved independently of stopped state");
  }
  if (event.type === "delivery_settled") {
    if (event.outcome === "unknown" && stopReason !== "ambiguous_delivery") {
      throw new Error("unknown delivery must stop as ambiguous delivery");
    }
    if (event.outcome === "partially_persisted" && stopReason !== "durable_state_invalid") {
      throw new Error("partially persisted delivery must stop as durable-state-invalid");
    }
    if (event.outcome === "succeeded" && outcomes.durableValidation !== "valid") {
      throw new Error("succeeded delivery requires valid durable validation");
    }
  }
  const transitionHash = requireHash(
    obj.transitionHash,
    "RepairControlTransitionRecord.transitionHash"
  );
  if (transitionHash !== hashRepairControlValue(transitionHashMaterial(base))) {
    throw new Error("repair control transition hash mismatch");
  }
  return { ...base, transitionHash };
}

export function createRepairControlTransitionRecord(input: {
  loopId: string;
  runId: string;
  sequence: number;
  previousState: RepairControlState;
  event: RepairControlEvent;
  nextState: RepairControlState;
  actionIntents: RepairControlActionIntent[];
  outcomes: RepairControlOutcomes;
  counters: RepairControlCounters;
  stopReason: RepairControlStopReason | null;
  createdAt: string;
}): RepairControlTransitionRecord {
  const previousState = validateRepairControlState(input.previousState);
  const event = validateRepairControlEvent(input.event);
  const nextState = validateRepairControlState(input.nextState);
  const actionIntents = input.actionIntents.map(validateRepairControlActionIntent);
  const outcomes = validateRepairControlOutcomes(input.outcomes);
  const counters = validateRepairControlCounters(input.counters);
  const base = {
    loopId: requireCompactId(input.loopId, "loopId"),
    runId: requireCompactId(input.runId, "runId"),
    sequence: input.sequence,
    previousStateId: deriveRepairControlStateId(previousState),
    previousState,
    eventId: deriveRepairControlEventId(event),
    event,
    nextStateId: deriveRepairControlStateId(nextState),
    nextState,
    actionIntents,
    outcomes,
    counters,
    stopReason: input.stopReason,
    createdAt: input.createdAt,
    proofEvidence: false as const,
    proofTruth: false as const,
    finalizationAllowed: false as const
  };
  return validateRepairControlTransitionRecord({
    ...base,
    transitionHash: hashRepairControlValue(transitionHashMaterial(base))
  });
}
