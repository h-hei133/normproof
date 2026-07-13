import { randomBytes } from "node:crypto";
import { readFile, rm } from "node:fs/promises";
import { readContainedValidatedJsonFile, writeContainedJsonFileAtomic, writeContainedJsonFileExclusive } from "../run-records/json-files.js";
import { resolveContainedRecordPath } from "../run-records/record-paths.js";
import { rejectUnknown, requireBoolean, requireCompactId, requireInt, requireIsoTimestamp, requireObj, requireStr, requireTrue } from "../../contracts/v2/common.js";

type AdmissionRecord = {
  loopId: string;
  acquisitionToken: string;
  holderProcessId: number;
  holderProcessStartIdentity: string | null;
  acquiredAt: string;
  operational: true;
  recoveryRequired: boolean;
};

type AdmissionResult<T> =
  | { status: "settled"; value: T; releaseSettlement: "confirmed" }
  | { status: "release_unconfirmed"; value: T; releaseSettlement: "unconfirmed"; message: string }
  | { status: "ownership_lost"; value: T; releaseSettlement: "ownership_lost"; message: string }
  | { status: "retained"; value?: T; releaseSettlement: "retained_for_recovery"; message: string }
  | { status: "failed"; reason: "repair_control_busy" | "repair_control_recovery_required" | "repair_control_admission_failed"; message: string };

export type RepairControlAdmissionIo = {
  remove?: typeof rm;
  writeAtomic?: typeof writeContainedJsonFileAtomic;
};

const ADMISSION_KEYS = new Set(["loopId", "acquisitionToken", "holderProcessId", "holderProcessStartIdentity", "acquiredAt", "operational", "recoveryRequired"]);

function admissionPath(runRoot: string, loopId: string): string {
  return resolveContainedRecordPath(runRoot, "repair-control", loopId, ".admission.json");
}

function validateAdmissionRecord(value: unknown): AdmissionRecord {
  const obj = requireObj(value, "repair control admission marker");
  rejectUnknown(obj, ADMISSION_KEYS, "repair control admission marker");
  const holderProcessId = requireInt(obj.holderProcessId, "repair control admission marker.holderProcessId");
  if (holderProcessId <= 0) throw new Error("repair control admission marker.holderProcessId must be positive");
  const acquisitionToken = requireStr(obj.acquisitionToken, "repair control admission marker.acquisitionToken");
  if (!/^[a-f0-9]{64}$/.test(acquisitionToken)) throw new Error("repair control admission marker.acquisitionToken is invalid");
  return {
    loopId: requireCompactId(obj.loopId, "repair control admission marker.loopId"),
    acquisitionToken,
    holderProcessId,
    holderProcessStartIdentity: obj.holderProcessStartIdentity === null
      ? null
      : requireStr(obj.holderProcessStartIdentity, "repair control admission marker.holderProcessStartIdentity"),
    acquiredAt: requireIsoTimestamp(obj.acquiredAt, "repair control admission marker.acquiredAt"),
    operational: requireTrue(obj.operational, "repair control admission marker.operational"),
    recoveryRequired: requireBoolean(obj.recoveryRequired, "repair control admission marker.recoveryRequired")
  };
}

async function processStartIdentity(processId: number): Promise<string | null> {
  if (process.platform !== "linux") return null;
  try {
    const stat = await readFile(`/proc/${processId}/stat`, "utf8");
    const closing = stat.lastIndexOf(")");
    const fields = stat.slice(closing + 2).trim().split(/\s+/);
    return fields[19] ?? null;
  } catch {
    return null;
  }
}

async function markAdmissionRecovery(input: {
  runRoot: string;
  loopId: string;
  acquisitionToken: string;
  io?: RepairControlAdmissionIo;
}): Promise<{ status: "confirmed" } | { status: "unconfirmed" | "ownership_lost"; message: string }> {
  const path = admissionPath(input.runRoot, input.loopId);
  const marker = await readContainedValidatedJsonFile(input.runRoot, path, validateAdmissionRecord);
  if (marker.status !== "ok") {
    return { status: "unconfirmed", message: marker.status === "invalid" ? marker.message : "repair control admission marker is missing during retention" };
  }
  const ownershipLost = marker.value.loopId !== input.loopId || marker.value.acquisitionToken !== input.acquisitionToken;
  try {
    await (input.io?.writeAtomic ?? writeContainedJsonFileAtomic)(
      input.runRoot,
      path,
      { ...marker.value, recoveryRequired: true }
    );
  } catch (error) {
    return { status: ownershipLost ? "ownership_lost" : "unconfirmed", message: String(error) };
  }
  return ownershipLost
    ? { status: "ownership_lost", message: "repair control admission marker ownership changed before retention" }
    : { status: "confirmed" };
}

async function releaseAdmission(input: {
  runRoot: string;
  loopId: string;
  acquisitionToken: string;
  io?: RepairControlAdmissionIo;
}): Promise<{ status: "confirmed" } | { status: "unconfirmed" | "ownership_lost"; message: string }> {
  const path = admissionPath(input.runRoot, input.loopId);
  const marker = await readContainedValidatedJsonFile(input.runRoot, path, validateAdmissionRecord);
  if (marker.status !== "ok") {
    return { status: "unconfirmed", message: marker.status === "invalid" ? marker.message : "repair control admission marker is missing during release" };
  }
  if (marker.value.loopId !== input.loopId || marker.value.acquisitionToken !== input.acquisitionToken) {
    await (input.io?.writeAtomic ?? writeContainedJsonFileAtomic)(
      input.runRoot,
      path,
      { ...marker.value, recoveryRequired: true }
    ).catch(() => undefined);
    return { status: "ownership_lost", message: "repair control admission marker ownership changed before release" };
  }
  try {
    await (input.io?.remove ?? rm)(path);
  } catch (error) {
    return { status: "unconfirmed", message: String(error) };
  }
  const confirmed = await readContainedValidatedJsonFile(input.runRoot, path, validateAdmissionRecord);
  if (confirmed.status !== "missing") {
    return { status: "unconfirmed", message: "repair control admission marker removal was not confirmed" };
  }
  return { status: "confirmed" };
}

export async function inspectRepairControlAdmission(input: {
  runRoot: string;
  loopId: string;
}): Promise<{ status: "absent" | "busy" | "recovery_required" }> {
  const marker = await readContainedValidatedJsonFile(
    input.runRoot,
    admissionPath(input.runRoot, input.loopId),
    validateAdmissionRecord
  );
  if (marker.status === "missing") return { status: "absent" };
  if (marker.status === "invalid" || marker.value.loopId !== input.loopId) return { status: "recovery_required" };
  if (marker.value.recoveryRequired) return { status: "recovery_required" };
  const currentIdentity = await processStartIdentity(marker.value.holderProcessId);
  if (
    marker.value.holderProcessStartIdentity === null ||
    currentIdentity === null ||
    marker.value.holderProcessStartIdentity !== currentIdentity
  ) return { status: "recovery_required" };
  return { status: "busy" };
}

/** Serializes one loop's mutations and always returns an explicit release settlement. */
export async function withRepairControlAdmission<T>(input: {
  runRoot: string;
  loopId: string;
  mutate: () => Promise<T>;
  durableMutation?: (value: T) => "committed" | "not_committed" | "unknown";
  io?: RepairControlAdmissionIo;
}): Promise<AdmissionResult<T>> {
  const path = admissionPath(input.runRoot, input.loopId);
  const initial = await inspectRepairControlAdmission({ runRoot: input.runRoot, loopId: input.loopId });
  if (initial.status === "busy") {
    return { status: "failed", reason: "repair_control_busy", message: "repair control loop admission is held" };
  }
  if (initial.status === "recovery_required") {
    return { status: "failed", reason: "repair_control_recovery_required", message: "repair control admission marker requires manual recovery" };
  }
  const marker: AdmissionRecord = {
    loopId: input.loopId,
    acquisitionToken: randomBytes(32).toString("hex"),
    holderProcessId: process.pid,
    holderProcessStartIdentity: await processStartIdentity(process.pid),
    acquiredAt: new Date().toISOString(),
    operational: true,
    recoveryRequired: false
  };
  try {
    await writeContainedJsonFileExclusive(input.runRoot, path, marker);
  } catch (error) {
    const raced = await inspectRepairControlAdmission({ runRoot: input.runRoot, loopId: input.loopId });
    return raced.status === "recovery_required"
      ? { status: "failed", reason: "repair_control_recovery_required", message: "repair control admission marker requires manual recovery" }
      : { status: "failed", reason: "repair_control_busy", message: String(error) };
  }
  let value: T;
  try {
    value = await input.mutate();
  } catch (error) {
    await markAdmissionRecovery({ ...input, acquisitionToken: marker.acquisitionToken });
    return { status: "retained", releaseSettlement: "retained_for_recovery", message: String(error) };
  }
  if (input.durableMutation?.(value) === "unknown") {
    await markAdmissionRecovery({ ...input, acquisitionToken: marker.acquisitionToken });
    return { status: "retained", value, releaseSettlement: "retained_for_recovery", message: "mutation outcome requires manual recovery" };
  }
  if (input.durableMutation?.(value) === "committed") {
    const retained = await markAdmissionRecovery({ ...input, acquisitionToken: marker.acquisitionToken });
    if (retained.status === "ownership_lost") {
      return { status: "ownership_lost", value, releaseSettlement: "ownership_lost", message: retained.message };
    }
    if (retained.status === "unconfirmed") {
      return { status: "release_unconfirmed", value, releaseSettlement: "unconfirmed", message: retained.message };
    }
  }
  const release = await releaseAdmission({ runRoot: input.runRoot, loopId: input.loopId, acquisitionToken: marker.acquisitionToken, io: input.io });
  if (release.status === "confirmed") return { status: "settled", value, releaseSettlement: "confirmed" };
  return release.status === "ownership_lost"
    ? { status: "ownership_lost", value, releaseSettlement: "ownership_lost", message: release.message }
    : { status: "release_unconfirmed", value, releaseSettlement: "unconfirmed", message: release.message };
}
