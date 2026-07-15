import {
  advanceRepairControl,
  approveRepairControl,
  startRepairControl,
  stopRepairControl,
  type RepairControlOperationResult,
  type RepairControlPolicy
} from "../../../runtime/repair-control/index.js";
import type { ControlInputClass } from "../input-classifier.js";

export type RepairControlOperation = "start" | "next" | "approve" | "stop";

export type RepairControlActionResult = {
  operation: RepairControlOperation;
  result: RepairControlOperationResult;
  executionPerformed: false;
};

type RepairControlActionInput = {
  control: ControlInputClass;
  runRoot: string | null;
  runId: string;
  policy?: Readonly<RepairControlPolicy>;
};

function failed(
  operation: RepairControlOperation,
  reason: string,
  message: string
): RepairControlActionResult {
  return {
    operation,
    executionPerformed: false,
    result: {
      status: "failed",
      reason,
      message,
      durableMutation: "not_committed",
      releaseSettlement: "not_acquired",
      recoveryRequired: false,
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    }
  };
}

function operationName(control: ControlInputClass): RepairControlOperation | null {
  if (control.command !== "/np") return null;
  const name = control.args[0];
  return name === "start" || name === "next" || name === "approve" || name === "stop"
    ? name
    : null;
}

export async function executeRepairControlAction(
  input: RepairControlActionInput
): Promise<RepairControlActionResult | undefined> {
  const operation = operationName(input.control);
  if (operation === null) return undefined;
  if (input.control.args.length !== 1) {
    return failed(
      operation,
      "repair_control_command_invalid",
      "repair control commands accept no additional arguments"
    );
  }
  if (input.runRoot === null) {
    return failed(
      operation,
      "repair_control_not_configured",
      "repair control requires a current run root"
    );
  }
  if (operation === "start" && input.policy === undefined) {
    return failed(
      operation,
      "repair_control_not_configured",
      "validated repair control policy is not configured"
    );
  }

  const common = { runRoot: input.runRoot, runId: input.runId };
  const result = operation === "start"
    ? await startRepairControl({ ...common, policy: input.policy! })
    : operation === "next"
      ? await advanceRepairControl(common)
      : operation === "approve"
        ? await approveRepairControl(common)
        : await stopRepairControl(common);
  return { operation, result, executionPerformed: false };
}
