import type { RepairControlActionResult } from "./action.js";
import type { RepairControlExecutionResult } from "./execution.js";
import type { RepairControlDriverResult } from "./driver.js";

function bounded(value: string): string {
  return value.replace(/\s+/g, " ").slice(0, 240);
}

export function renderRepairControlActionResult(action: RepairControlActionResult): string {
  const { result } = action;
  const fields = [
    `operation=${action.operation}`,
    `status=${result.status}`
  ];
  if ("reason" in result) fields.push(`reason=${bounded(result.reason)}`);
  if ("message" in result) fields.push(`message=${bounded(result.message)}`);
  if (result.loopId !== undefined) fields.push(`loopId=${result.loopId}`);
  if (result.committedSequence !== undefined) {
    fields.push(`committedSequence=${result.committedSequence}`);
  }
  if (result.previousStateKind !== undefined) {
    fields.push(`previousStateKind=${result.previousStateKind ?? "none"}`);
  }
  if (result.nextStateKind !== undefined) fields.push(`nextStateKind=${result.nextStateKind}`);
  if (result.status === "committed") {
    fields.push(
      `intentKinds=${result.intentKinds.length === 0 ? "none" : result.intentKinds.join(",")}; process guidance only; not executed`
    );
  }
  fields.push(
    `durableMutation=${result.durableMutation}`,
    `releaseSettlement=${result.releaseSettlement}`,
    `recoveryRequired=${result.recoveryRequired}`,
    `proofEvidence=${result.proofEvidence}`,
    `proofTruth=${result.proofTruth}`,
    `finalizationAllowed=${result.finalizationAllowed}`,
    `executionPerformed=${action.executionPerformed}`
  );
  if (result.status === "approval_required") fields.push("nextControl=/np approve");
  return fields.join("\n");
}

function canonicalIdentity(result: RepairControlExecutionResult): string {
  const identity = result.requiredCanonicalIdentity;
  if (identity === null) return "none";
  if (identity.kind === "repair_packet") return `${identity.kind}:${identity.gateId}`;
  if (identity.kind === "repair_delivery") {
    return [identity.kind, identity.repairPacketId, identity.deliveryId].filter(Boolean).join(":");
  }
  if (identity.kind === "repair_result") {
    return [
      identity.kind,
      identity.deliveryId,
      identity.repairPacketId,
      identity.roundNumber
    ].join(":");
  }
  if (identity.kind === "repair_dispatch") {
    return `${identity.kind}:${identity.repairPacketId}:${identity.dispatch.kind}`;
  }
  return `${identity.kind}:${identity.repairResultRecordId}`;
}

export function renderRepairControlExecutionResult(result: RepairControlExecutionResult): string {
  const fields = [
    `operation=${result.operation}`,
    `status=${result.status}`,
    `reason=${bounded(result.reason)}`,
    `message=${bounded(result.message)}`,
    `readinessKind=${result.readinessKind ?? "none"}`,
    `actionKind=${result.actionKind ?? "none"}`,
    `requiredCanonicalIdentity=${canonicalIdentity(result)}`,
    `executionPerformed=${result.executionPerformed}`,
    `generationCommitted=${result.generationCommitted}`,
    `canonicalMutation=${result.canonicalMutation ?? "none"}`,
    `quarantineRequired=${result.quarantineRequired}`,
    `recoveryRequired=${result.recoveryRequired}`,
    `proofEvidence=${result.proofEvidence}`,
    `proofTruth=${result.proofTruth}`,
    `finalizationAllowed=${result.finalizationAllowed}`
  ];
  if (result.nextControl !== undefined) fields.push(`nextControl=${result.nextControl}`);
  return fields.join("\n");
}

export function renderRepairControlDriverResult(result: RepairControlDriverResult): string {
  const fields = [
    `operation=${result.operation}`,
    `status=${result.status}`,
    `stopReason=${result.stopReason}`,
    `message=${bounded(result.message)}`,
    `stepsPerformed=${result.stepsPerformed}`,
    `generationsCommitted=${result.generationsCommitted}`,
    `actionsExecuted=${result.actionsExecuted}`,
    `actionsReused=${result.actionsReused}`,
    `finalReadinessKind=${result.finalReadinessKind ?? "none"}`,
    `finalStateKind=${result.finalStateKind ?? "none"}`,
    `finalCommittedSequence=${result.finalCommittedSequence ?? "none"}`,
    `quarantineRequired=${result.quarantineRequired}`,
    `recoveryRequired=${result.recoveryRequired}`,
    `mutationPerformed=${result.mutationPerformed}`,
    `executionPerformed=${result.executionPerformed}`,
    `proofEvidence=${result.proofEvidence}`,
    `proofTruth=${result.proofTruth}`,
    `finalizationAllowed=${result.finalizationAllowed}`
  ];
  if (result.nextOperatorControl !== null) {
    fields.push(`nextOperatorControl=${result.nextOperatorControl}`);
  }
  return fields.join("\n");
}
