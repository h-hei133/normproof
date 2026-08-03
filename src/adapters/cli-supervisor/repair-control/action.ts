import {
  advanceRepairControl,
  approveRepairControl,
  startRepairControl,
  stopRepairControl,
  type RepairControlPolicy
} from "../../../runtime/repair-control/index.js";
import type { SupervisorOperation } from "../command/command-model.js";

export type RepairControlOperation = "start" | "next" | "approve" | "stop";
export type RepairControlOperationInput = Extract<
  SupervisorOperation,
  { kind: "start" | "next" | "approve" | "stop" }
>;

type RepairControlResultByOperation = {
  start: Awaited<ReturnType<typeof startRepairControl>>;
  next: Awaited<ReturnType<typeof advanceRepairControl>>;
  approve: Awaited<ReturnType<typeof approveRepairControl>>;
  stop: Awaited<ReturnType<typeof stopRepairControl>>;
};

export type RepairControlActionResult = {
  [Operation in RepairControlOperation]: {
    operation: Operation;
    result: RepairControlResultByOperation[Operation];
    executionPerformed: false;
  }
}[RepairControlOperation];

type RepairControlActionInput = {
  operation: RepairControlOperationInput;
  runRoot: string | null;
  runId: string;
  sessionId?: string;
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

export async function executeRepairControlAction(
  input: RepairControlActionInput
): Promise<RepairControlActionResult> {
  const operation = input.operation.kind;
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

  const common = {
    runRoot: input.runRoot,
    runId: input.runId,
    ...(input.sessionId === undefined ? {} : { sessionId: input.sessionId })
  };
  switch (operation) {
    case "start":
      return {
        operation,
        result: await startRepairControl({ ...common, policy: input.policy! }),
        executionPerformed: false
      };
    case "next":
      return { operation, result: await advanceRepairControl(common), executionPerformed: false };
    case "approve":
      return { operation, result: await approveRepairControl(common), executionPerformed: false };
    case "stop":
      return { operation, result: await stopRepairControl(common), executionPerformed: false };
  }
}
