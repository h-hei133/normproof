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

type AdmissionInspection =
  | { status: "absent" }
  | { status: "active" | "recovery_required"; marker: AdmissionRecord }
  | { status: "invalid" | "inspection_failed"; message: string; marker?: AdmissionRecord };

export type AdmissionResult<T> =
  | { status: "settled"; value: T; releaseSettlement: "confirmed"; recoveryRequired: false }
  | {
      status: "release_unconfirmed" | "retention_unconfirmed" | "ownership_lost";
      value?: T;
      durableMutation: "committed" | "not_committed" | "unknown";
      releaseSettlement: "unconfirmed" | "ownership_lost";
      recoveryRequired: true;
      creationError?: string;
      inspectionError?: string;
      message: string;
      mutationError?: string;
      retentionError?: string;
    }
  | {
      status: "retained";
      value?: T;
      durableMutation: "committed" | "not_committed" | "unknown";
      releaseSettlement: "retained_for_recovery";
      recoveryRequired: true;
      message: string;
      creationError?: string;
      inspectionError?: string;
      mutationError?: string;
      retentionError?: string;
    }
  | {
      status: "failed";
      reason: "repair_control_busy" | "repair_control_admission_failed";
      message: string;
      durableMutation: "not_committed";
      releaseSettlement: "not_acquired";
      recoveryRequired: false;
      creationError?: string;
      inspectionError?: string;
      retentionError?: string;
    }
  | {
      status: "failed";
      reason: "repair_control_recovery_required";
      message: string;
      durableMutation: "not_committed";
      releaseSettlement: "existing_recovery_retained";
      recoveryRequired: true;
      creationError?: string;
      inspectionError?: string;
      retentionError?: string;
    }
  | {
      status: "failed";
      reason: "repair_control_admission_failed";
      message: string;
      durableMutation: "not_committed";
      releaseSettlement: "acquisition_recovery_retained" | "acquisition_recovery_unconfirmed";
      recoveryRequired: true;
      creationError?: string;
      inspectionError?: string;
      retentionError?: string;
    }
  | {
      status: "failed";
      reason: "repair_control_admission_ownership_lost";
      message: string;
      durableMutation: "not_committed";
      releaseSettlement: "ownership_lost";
      recoveryRequired: true;
      creationError?: string;
      inspectionError?: string;
      retentionError?: string;
    };

export type RepairControlAdmissionIo = {
  remove?: typeof rm;
  writeAtomic?: typeof writeContainedJsonFileAtomic;
  writeExclusive?: typeof writeContainedJsonFileExclusive;
  processStartIdentity?: (processId: number) => Promise<string | null>;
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

async function inspectAdmissionMarker(input: {
  runRoot: string;
  loopId: string;
  io?: Pick<RepairControlAdmissionIo, "processStartIdentity">;
}): Promise<AdmissionInspection> {
  const marker = await readContainedValidatedJsonFile(
    input.runRoot,
    admissionPath(input.runRoot, input.loopId),
    validateAdmissionRecord
  );
  if (marker.status === "missing") return { status: "absent" };
  if (marker.status === "invalid") return { status: "invalid", message: marker.message };
  if (marker.value.loopId !== input.loopId || marker.value.recoveryRequired) {
    return { status: "recovery_required", marker: marker.value };
  }
  let currentIdentity: string | null;
  try {
    currentIdentity = await (input.io?.processStartIdentity ?? processStartIdentity)(marker.value.holderProcessId);
  } catch (error) {
    return { status: "inspection_failed", marker: marker.value, message: String(error) };
  }
  if (
    marker.value.holderProcessStartIdentity === null ||
    currentIdentity === null ||
    marker.value.holderProcessStartIdentity !== currentIdentity
  ) return { status: "recovery_required", marker: marker.value };
  return { status: "active", marker: marker.value };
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
  if (ownershipLost) {
    return { status: "ownership_lost", message: "repair control admission marker ownership changed before retention" };
  }
  try {
    await (input.io?.writeAtomic ?? writeContainedJsonFileAtomic)(
      input.runRoot,
      path,
      { ...marker.value, recoveryRequired: true }
    );
  } catch (error) {
    const writeError = String(error);
    const afterFailure = await readContainedValidatedJsonFile(input.runRoot, path, validateAdmissionRecord);
    if (
      afterFailure.status === "ok" &&
      (afterFailure.value.loopId !== input.loopId || afterFailure.value.acquisitionToken !== input.acquisitionToken)
    ) {
      return {
        status: "ownership_lost",
        message: writeError
      };
    }
    return { status: "unconfirmed", message: writeError };
  }
  const confirmed = await readContainedValidatedJsonFile(input.runRoot, path, validateAdmissionRecord);
  if (confirmed.status === "missing") {
    return { status: "unconfirmed", message: "repair control admission marker is missing after retention write" };
  }
  if (confirmed.status === "invalid") {
    return { status: "unconfirmed", message: confirmed.message };
  }
  if (
    confirmed.value.loopId !== input.loopId ||
    confirmed.value.acquisitionToken !== input.acquisitionToken
  ) {
    return { status: "ownership_lost", message: "repair control admission marker ownership changed after retention write" };
  }
  if (!confirmed.value.operational || !confirmed.value.recoveryRequired) {
    return { status: "unconfirmed", message: "repair control admission marker recovery flag was not confirmed" };
  }
  return { status: "confirmed" };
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
  io?: Pick<RepairControlAdmissionIo, "processStartIdentity">;
}): Promise<
  | { status: "absent" | "busy" }
  | { status: "recovery_required"; inspectionError?: string }
> {
  const inspection = await inspectAdmissionMarker(input);
  if (inspection.status === "absent") return { status: "absent" };
  if (inspection.status === "active") return { status: "busy" };
  return {
    status: "recovery_required",
    ...(inspection.status === "invalid" || inspection.status === "inspection_failed"
      ? { inspectionError: inspection.message }
      : {})
  };
}

/** Serializes one loop's mutations and always returns an explicit release settlement. */
export async function withRepairControlAdmission<T>(input: {
  runRoot: string;
  loopId: string;
  mutate: () => Promise<T>;
  durableMutation?: (value: T) => "committed" | "not_committed" | "unknown";
  recoveryRequired?: (value: T) => boolean;
  io?: RepairControlAdmissionIo;
}): Promise<AdmissionResult<T>> {
  const path = admissionPath(input.runRoot, input.loopId);
  const initial = await inspectRepairControlAdmission({ runRoot: input.runRoot, loopId: input.loopId, io: input.io });
  if (initial.status === "busy") {
    return {
      status: "failed",
      reason: "repair_control_busy",
      message: "repair control loop admission is held",
      durableMutation: "not_committed",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    };
  }
  if (initial.status === "recovery_required") {
    return {
      status: "failed",
      reason: "repair_control_recovery_required",
      message: "repair control admission marker requires manual recovery",
      durableMutation: "not_committed",
      releaseSettlement: "existing_recovery_retained",
      recoveryRequired: true,
      ...(initial.inspectionError === undefined ? {} : { inspectionError: initial.inspectionError })
    };
  }

  let marker: AdmissionRecord;
  try {
    marker = {
      loopId: input.loopId,
      acquisitionToken: randomBytes(32).toString("hex"),
      holderProcessId: process.pid,
      holderProcessStartIdentity: await (input.io?.processStartIdentity ?? processStartIdentity)(process.pid),
      acquiredAt: new Date().toISOString(),
      operational: true,
      recoveryRequired: false
    };
  } catch (error) {
    return {
      status: "failed",
      reason: "repair_control_admission_failed",
      message: String(error),
      durableMutation: "not_committed",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    };
  }

  try {
    await (input.io?.writeExclusive ?? writeContainedJsonFileExclusive)(input.runRoot, path, marker);
  } catch (error) {
    const creationError = String(error);
    const raced = await inspectAdmissionMarker({ runRoot: input.runRoot, loopId: input.loopId, io: input.io });
    const inspectionError = raced.status === "invalid" || raced.status === "inspection_failed"
      ? raced.message
      : undefined;

    if (raced.status !== "absent" && raced.marker?.acquisitionToken === marker.acquisitionToken) {
      const retained = await markAdmissionRecovery({ ...input, acquisitionToken: marker.acquisitionToken });
      const retentionError = retained.status === "confirmed" ? undefined : retained.message;
      if (retained.status === "confirmed") {
        return {
          status: "failed",
          reason: "repair_control_admission_failed",
          message: creationError,
          creationError,
          ...(inspectionError === undefined ? {} : { inspectionError }),
          durableMutation: "not_committed",
          releaseSettlement: "acquisition_recovery_retained",
          recoveryRequired: true,
          ...(retentionError === undefined ? {} : { retentionError })
        };
      }
      if (retained.status === "ownership_lost") {
        return {
          status: "failed",
          reason: "repair_control_admission_ownership_lost",
          message: creationError,
          creationError,
          ...(inspectionError === undefined ? {} : { inspectionError }),
          durableMutation: "not_committed",
          releaseSettlement: "ownership_lost",
          recoveryRequired: true,
          ...(retentionError === undefined ? {} : { retentionError })
        };
      }
      return {
        status: "failed",
        reason: "repair_control_admission_failed",
        message: creationError,
        creationError,
        ...(inspectionError === undefined ? {} : { inspectionError }),
        durableMutation: "not_committed",
        releaseSettlement: "acquisition_recovery_unconfirmed",
        recoveryRequired: true,
        ...(retentionError === undefined ? {} : { retentionError })
      };
    }

    if (raced.status === "active") {
      return {
        status: "failed",
        reason: "repair_control_busy",
        message: creationError,
        creationError,
        ...(inspectionError === undefined ? {} : { inspectionError }),
        durableMutation: "not_committed",
        releaseSettlement: "not_acquired",
        recoveryRequired: false
      };
    }
    if (raced.status === "recovery_required" || raced.status === "inspection_failed" && raced.marker !== undefined) {
      return {
        status: "failed",
        reason: "repair_control_recovery_required",
        message: creationError,
        creationError,
        ...(inspectionError === undefined ? {} : { inspectionError }),
        durableMutation: "not_committed",
        releaseSettlement: "existing_recovery_retained",
        recoveryRequired: true,
        ...(inspectionError === undefined ? {} : { retentionError: inspectionError })
      };
    }
    if (raced.status === "invalid" || raced.status === "inspection_failed") {
      return {
        status: "failed",
        reason: "repair_control_admission_failed",
        message: creationError,
        creationError,
        ...(inspectionError === undefined ? {} : { inspectionError }),
        durableMutation: "not_committed",
        releaseSettlement: "acquisition_recovery_unconfirmed",
        recoveryRequired: true,
        ...(inspectionError === undefined ? {} : { retentionError: inspectionError })
      };
    }
    return {
      status: "failed",
      reason: "repair_control_admission_failed",
      message: creationError,
      creationError,
      durableMutation: "not_committed",
      releaseSettlement: "not_acquired",
      recoveryRequired: false
    };
  }

  let value: T;
  try {
    value = await input.mutate();
  } catch (error) {
    const mutationError = String(error);
    const retained = await markAdmissionRecovery({ ...input, acquisitionToken: marker.acquisitionToken });
    if (retained.status === "confirmed") {
      return {
        status: "retained",
        durableMutation: "unknown",
        releaseSettlement: "retained_for_recovery",
        recoveryRequired: true,
        message: "mutation exception requires manual recovery",
        mutationError
      };
    }
    return {
      status: retained.status === "ownership_lost" ? "ownership_lost" : "retention_unconfirmed",
      durableMutation: "unknown",
      releaseSettlement: retained.status === "ownership_lost" ? "ownership_lost" : "unconfirmed",
      recoveryRequired: true,
      message: "mutation exception recovery guard could not be confirmed",
      mutationError,
      retentionError: retained.message
    };
  }
  const durableMutation = input.durableMutation?.(value) ?? "not_committed";
  if (durableMutation === "unknown" || input.recoveryRequired?.(value) === true) {
    const retained = await markAdmissionRecovery({ ...input, acquisitionToken: marker.acquisitionToken });
    if (retained.status === "confirmed") {
      return {
        status: "retained",
        value,
        durableMutation,
        releaseSettlement: "retained_for_recovery",
        recoveryRequired: true,
        message: "mutation outcome requires manual recovery"
      };
    }
    return {
      status: retained.status === "ownership_lost" ? "ownership_lost" : "retention_unconfirmed",
      value,
      durableMutation,
      releaseSettlement: retained.status === "ownership_lost" ? "ownership_lost" : "unconfirmed",
      recoveryRequired: true,
      message: "mutation recovery guard could not be confirmed",
      retentionError: retained.message
    };
  }
  const retained = await markAdmissionRecovery({ ...input, acquisitionToken: marker.acquisitionToken });
  if (retained.status !== "confirmed") {
    return {
      status: retained.status === "ownership_lost" ? "ownership_lost" : "release_unconfirmed",
      value,
      durableMutation,
      releaseSettlement: retained.status === "ownership_lost" ? "ownership_lost" : "unconfirmed",
      recoveryRequired: true,
      message: "release recovery guard could not be confirmed",
      retentionError: retained.message
    };
  }
  const release = await releaseAdmission({ runRoot: input.runRoot, loopId: input.loopId, acquisitionToken: marker.acquisitionToken, io: input.io });
  if (release.status === "confirmed") {
    return { status: "settled", value, releaseSettlement: "confirmed", recoveryRequired: false };
  }
  return {
    status: release.status === "ownership_lost" ? "ownership_lost" : "release_unconfirmed",
    value,
    durableMutation,
    releaseSettlement: release.status === "ownership_lost" ? "ownership_lost" : "unconfirmed",
    recoveryRequired: true,
    message: "repair control admission release could not be confirmed",
    retentionError: release.message
  };
}
