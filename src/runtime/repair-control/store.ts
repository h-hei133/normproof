import {
  initializeRepairControlLoopRecords,
  storeRepairControlTransitionRecord,
  type InitializedRepairControlRecords
} from "./persistence.js";
import { restoreRepairControlLoopDuringAdmission } from "./restoration.js";
import type { RepairControlMutationResult } from "./binding.js";
import type { RepairControlLoopDefinition, RepairControlTransitionRecord } from "./records.js";

export async function initializeRepairControlLoop(input: {
  runRoot: string;
  runId: string;
  initialGateId: string;
  policy: RepairControlLoopDefinition["policy"];
  createdAt: string;
}): Promise<RepairControlMutationResult<InitializedRepairControlRecords>> {
  return initializeRepairControlLoopRecords({
    ...input,
    confirmCommitted: async (records) => {
      const restored = await restoreRepairControlLoopDuringAdmission({
        runRoot: input.runRoot,
        runId: input.runId,
        loopId: records.definition.loopId
      });
      return restored.status === "ok" ? { status: "ok" } : restored;
    }
  });
}

export async function commitRepairControlTransition(input: {
  runRoot: string;
  record: RepairControlTransitionRecord;
  expectedHeadHash: string;
}) {
  return storeRepairControlTransitionRecord({
    ...input,
    confirmCommitted: async () => {
      const restored = await restoreRepairControlLoopDuringAdmission({
        runRoot: input.runRoot,
        runId: input.record.runId,
        loopId: input.record.loopId
      });
      return restored.status === "ok" ? { status: "ok" } : restored;
    }
  });
}

export { restoreRepairControlLoop } from "./restoration.js";
export type { RepairControlMutationResult } from "./binding.js";
export type { RestoredRepairControlLoop } from "./restoration.js";
