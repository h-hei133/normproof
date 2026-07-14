import { readdir } from "node:fs/promises";
import { assertPhysicalPathContained, resolveContainedRecordPath } from "../run-records/record-paths.js";
import { restoreRepairControlLoop } from "./restoration.js";
import type {
  RepairControlCounters,
  RepairControlStateKind,
  RepairControlStopReason
} from "./model.js";
import type { RepairControlPolicy } from "./policy.js";

export type RepairControlObservation = {
  loopId: string;
  committedSequence: number;
  activeRoundNumber: number;
  stateKind: RepairControlStateKind;
  stopReason: RepairControlStopReason | null;
  counters: RepairControlCounters;
  policy: RepairControlPolicy;
  admissionState: "absent";
};

export type RepairControlObservationResult =
  | { status: "absent" }
  | {
      status: "ok";
      loopId: string;
      restored: RepairControlObservation;
    }
  | { status: "failed"; reason: string; message: string };

function isMissingPathError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}

/**
 * Discover and restore the single durable repair-control loop for one run.
 * This operation is read-only: it never acquires admission or commits records.
 */
export async function observeRepairControlLoop(input: {
  runRoot: string;
  runId: string;
}): Promise<RepairControlObservationResult> {
  const repairRoot = resolveContainedRecordPath(input.runRoot, "repair-control");
  let entries;
  try {
    await assertPhysicalPathContained(input.runRoot, repairRoot);
    entries = await readdir(repairRoot, { withFileTypes: true });
  } catch (error) {
    if (isMissingPathError(error)) return { status: "absent" };
    return {
      status: "failed",
      reason: "repair_control_layout_invalid",
      message: String(error)
    };
  }

  for (const entry of entries) {
    const entryPath = resolveContainedRecordPath(repairRoot, entry.name);
    try {
      await assertPhysicalPathContained(input.runRoot, entryPath);
    } catch (error) {
      return {
        status: "failed",
        reason: "repair_control_layout_invalid",
        message: String(error)
      };
    }
    if (!entry.isDirectory()) {
      return {
        status: "failed",
        reason: "repair_control_layout_invalid",
        message: "repair control root contains a non-directory entry"
      };
    }
  }

  if (entries.length === 0) return { status: "absent" };
  if (entries.length > 1) {
    return {
      status: "failed",
      reason: "repair_control_loop_ambiguous",
      message: "multiple repair control loop directories exist"
    };
  }

  const loopId = entries[0]!.name;
  const restored = await restoreRepairControlLoop({
    runRoot: input.runRoot,
    runId: input.runId,
    loopId
  });
  if (restored.status !== "ok") return restored;
  const state = restored.restored.state;
  return {
    status: "ok",
    loopId,
    restored: {
      loopId,
      committedSequence: restored.restored.committedSequence,
      activeRoundNumber: state.roundNumber,
      stateKind: state.kind,
      stopReason: state.kind === "stopped" ? state.reason : null,
      counters: restored.restored.counters,
      policy: restored.restored.definition.policy,
      admissionState: "absent"
    }
  };
}

/** Stable discovery name for supervisor callers; it is the same read-only operation. */
export const discoverRepairControlLoop = observeRepairControlLoop;
