import { loadLatestTrustedGateBinding } from "../../agent-gate/gate-store.js";
import { initializeRepairControlLoop } from "../store.js";
import { observeRepairControlLoop } from "../observation.js";
import { validateRepairControlPolicy, type RepairControlPolicy } from "../policy.js";
import type { RepairControlOperationResult } from "./advance.js";

const SAFE_REPAIR_CONTROL_FACTS = {
  proofEvidence: false,
  proofTruth: false,
  finalizationAllowed: false
} as const;

export async function startRepairControl(input: {
  runRoot: string;
  runId: string;
  policy?: Readonly<RepairControlPolicy>;
}): Promise<RepairControlOperationResult> {
  return startRepairControlAt(input, new Date().toISOString());
}

export async function startRepairControlAt(input: {
  runRoot: string;
  runId: string;
  policy?: Readonly<RepairControlPolicy>;
}, createdAt: string): Promise<RepairControlOperationResult> {
  const observed = await observeRepairControlLoop({ runRoot: input.runRoot, runId: input.runId });
  if (observed.status !== "absent") {
    return {
      ...SAFE_REPAIR_CONTROL_FACTS,
      status: "failed",
      reason: observed.status === "ok" ? "repair_control_exists" : observed.reason,
      message: observed.status === "ok" ? "repair control loop already exists" : observed.message,
      durableMutation: "not_committed",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    };
  }
  if (input.policy === undefined) {
    return {
      ...SAFE_REPAIR_CONTROL_FACTS,
      status: "failed",
      reason: "repair_control_policy_missing",
      message: "validated repair control policy is required",
      durableMutation: "not_committed",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    };
  }
  let policy: RepairControlPolicy;
  try {
    policy = validateRepairControlPolicy(input.policy);
  } catch (error) {
    return {
      ...SAFE_REPAIR_CONTROL_FACTS,
      status: "failed",
      reason: "repair_control_policy_invalid",
      message: String(error),
      durableMutation: "not_committed",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    };
  }
  const gate = await loadLatestTrustedGateBinding({ runRoot: input.runRoot, runId: input.runId });
  if (gate.status !== "ok") {
    return {
      ...SAFE_REPAIR_CONTROL_FACTS,
      status: "failed",
      reason: gate.reason,
      message: gate.status === "missing" ? "trusted Gate is missing" : gate.message,
      durableMutation: "not_committed",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    };
  }
  if (gate.record.packet.status !== "repair_required") {
    return {
      ...SAFE_REPAIR_CONTROL_FACTS,
      status: "failed",
      reason: "gate_not_repair_required",
      message: "latest trusted Gate does not require repair",
      durableMutation: "not_committed",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    };
  }
  const initialized = await initializeRepairControlLoop({
    runRoot: input.runRoot,
    runId: input.runId,
    initialGateId: gate.record.meta.gateId,
    policy,
    createdAt
  });
  if (initialized.status !== "ok") {
    return {
      ...SAFE_REPAIR_CONTROL_FACTS,
      status: "failed",
      reason: initialized.reason,
      message: initialized.message,
      durableMutation: initialized.durableMutation,
      releaseSettlement: initialized.releaseSettlement,
      recoveryRequired: initialized.recoveryRequired
    };
  }
  return {
    ...SAFE_REPAIR_CONTROL_FACTS,
    status: "committed",
    loopId: initialized.record.definition.loopId,
    committedSequence: 0,
    previousStateKind: null,
    nextStateKind: "initialized",
    intentKinds: [],
    durableMutation: initialized.durableMutation,
    releaseSettlement: initialized.releaseSettlement,
    recoveryRequired: initialized.recoveryRequired
  };
}
