import { resolveContainedRecordPath } from "../run-records/record-paths.js";

export function loopRoot(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId);
}

export function loopPath(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId, "loop.json");
}

export function headPath(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId, "head.json");
}

export function roundPath(runRoot: string, loopId: string, roundStorageId: string): string {
  return resolveContainedRecordPath(
    runRoot,
    "repair-control",
    loopId,
    "rounds",
    `${roundStorageId}.json`
  );
}

export function transitionPath(runRoot: string, loopId: string, sequence: number): string {
  return resolveContainedRecordPath(
    runRoot,
    "repair-control",
    loopId,
    "transitions",
    `${String(sequence).padStart(8, "0")}.json`
  );
}
