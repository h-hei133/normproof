import {
  commitRepairControlTransitionCommit,
  initializeRepairControlLoopCommit,
  type InitializedRepairControlRecords
} from "./commit.js";
import type { RepairControlMutationResult } from "./settlement.js";
import type { RepairControlLoopDefinition, RepairControlTransitionRecord } from "./records.js";

export async function initializeRepairControlLoop(input: {
  runRoot: string;
  runId: string;
  initialGateId: string;
  policy: RepairControlLoopDefinition["policy"];
  createdAt: string;
}): Promise<RepairControlMutationResult<InitializedRepairControlRecords>> {
  return initializeRepairControlLoopCommit(input);
}

export async function commitRepairControlTransition(input: {
  runRoot: string;
  record: RepairControlTransitionRecord;
  expectedHeadHash: string;
}) {
  return commitRepairControlTransitionCommit(input);
}

export { restoreRepairControlLoop } from "./restoration.js";
export type { RepairControlMutationResult } from "./settlement.js";
export type { RestoredRepairControlLoop } from "./restoration.js";
