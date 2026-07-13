import { rm } from "node:fs/promises";
import { readContainedValidatedJsonFile, writeContainedJsonFileExclusive } from "../run-records/json-files.js";
import { resolveContainedRecordPath } from "../run-records/record-paths.js";

type AdmissionResult<T> =
  | { status: "ok"; value: T }
  | { status: "failed"; reason: "repair_control_busy" | "repair_control_admission_failed"; message: string };

function admissionPath(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId, ".admission.json");
}

/**
 * Serializes one loop's durable mutations. The marker is operational state,
 * excluded from owned records, and deliberately fails closed when left behind.
 */
export async function withRepairControlAdmission<T>(input: {
  runRoot: string;
  loopId: string;
  mutate: () => Promise<T>;
}): Promise<AdmissionResult<T>> {
  const path = admissionPath(input.runRoot, input.loopId);
  const existing = await readContainedValidatedJsonFile(input.runRoot, path, (value) => value);
  if (existing.status !== "missing") {
    return {
      status: "failed",
      reason: "repair_control_busy",
      message: "repair control loop admission is already held or requires manual recovery"
    };
  }
  try {
    await writeContainedJsonFileExclusive(input.runRoot, path, { held: true });
  } catch (error) {
    return { status: "failed", reason: "repair_control_busy", message: String(error) };
  }
  try {
    return { status: "ok", value: await input.mutate() };
  } catch (error) {
    return { status: "failed", reason: "repair_control_admission_failed", message: String(error) };
  } finally {
    await rm(path, { force: true });
  }
}
