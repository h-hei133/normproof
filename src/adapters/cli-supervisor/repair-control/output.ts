import type { RepairControlActionResult } from "./action.js";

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
