import { lstat, mkdir, readFile, readdir, rename, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  validateSupervisorAdmissionBinding,
  validateSupervisorAdmissionEligibility,
  validateSupervisorAdmissionRecord,
  supervisorAdmissionRecordId,
  type SupervisorAdmissionBinding,
  type SupervisorAdmissionEligibility,
  type SupervisorAdmissionRecord
} from "../../contracts/v2/supervisor-admission/index.js";
import {
  evidenceAdmissionPolicyFingerprint,
  validateEvidenceAdmissionAudit,
  validateEvidenceAdmissionAttempt,
  validateEvidenceAdmissionOutputPair,
  validateEvidenceAdmissionResult,
  type EvidenceAdmissionAudit,
  type EvidenceAdmissionAttempt,
  type EvidenceAdmissionResult
} from "../../contracts/proof/evidence-admission/index.js";
import { supervisorAdmissionPolicy } from "./index.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import { assertPhysicalPathContained } from "../run-records/record-paths.js";

const STORE = "supervisor-evidence-admissions";
const MAX_RECORDS = 128;
const MAX_COMPONENT_BYTES = 1024 * 1024;
const FILES = ["eligibility.json", "attempt.json", "result.json", "audit.json", "binding.json"] as const;

function root(runRoot: string): string {
  return resolve(runRoot, STORE);
}

function missing(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error
    && (error as { code?: unknown }).code === "ENOENT";
}

function failed(reason: string, message: string): { status: "failed"; reason: string; message: string } {
  return { status: "failed", reason, message };
}

async function loadRecord(runRoot: string, attemptId: string): Promise<
  | { status: "ok"; record: SupervisorAdmissionRecord }
  | { status: "failed"; reason: string; message: string }
> {
  const directory = join(root(runRoot), attemptId);
  let entries;
  try {
    await assertPhysicalPathContained(runRoot, directory);
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    return missing(error)
      ? failed("supervisor_admission_missing", "Supervisor admission record is missing")
      : failed("supervisor_admission_invalid", "Supervisor admission record directory is unreadable");
  }
  if (entries.length !== FILES.length
      || entries.some((entry) => !entry.isFile() || !FILES.includes(entry.name as typeof FILES[number]))) {
    return failed("supervisor_admission_partial", "Supervisor admission record directory is partial or contains unknown files");
  }
  const read = async <T>(name: typeof FILES[number], validator: (value: unknown) => T) => {
    const path = join(directory, name);
    try {
      await assertPhysicalPathContained(runRoot, path);
      const inspected = await lstat(path);
      if (!inspected.isFile() || inspected.size > MAX_COMPONENT_BYTES) {
        return { status: "invalid" as const, message: "record component exceeds its bound" };
      }
    } catch {
      return { status: "invalid" as const, message: "record component is unreadable" };
    }
    const loaded = await readContainedValidatedJsonFile(runRoot, path, validator);
    if (loaded.status !== "ok") return loaded;
    try {
      const text = await readFile(path, "utf8");
      return text === `${JSON.stringify(loaded.value, null, 2)}\n`
        ? loaded
        : { status: "invalid" as const, message: "record component is not canonical JSON" };
    } catch {
      return { status: "invalid" as const, message: "record component is unreadable" };
    }
  };
  const eligibility = await read("eligibility.json", validateSupervisorAdmissionEligibility);
  const attempt = await read("attempt.json", validateEvidenceAdmissionAttempt);
  const result = await read("result.json", validateEvidenceAdmissionResult);
  const audit = await read("audit.json", validateEvidenceAdmissionAudit);
  const binding = await read("binding.json", validateSupervisorAdmissionBinding);
  if ([eligibility, attempt, result, audit, binding].some((value) => value.status !== "ok")) {
    return failed("supervisor_admission_invalid", "Supervisor admission record contains an invalid component");
  }
  try {
    const output = validateEvidenceAdmissionOutputPair(
      (attempt as { status: "ok"; value: EvidenceAdmissionAttempt }).value,
      (result as { status: "ok"; value: EvidenceAdmissionResult }).value,
      (audit as { status: "ok"; value: EvidenceAdmissionAudit }).value
    );
    if (output.attempt.policyFingerprint !== evidenceAdmissionPolicyFingerprint(supervisorAdmissionPolicy())) {
      return failed("supervisor_admission_policy_mismatch", "Supervisor admission record uses a different policy");
    }
    if (output.attempt.attemptId !== attemptId) {
      return failed("supervisor_admission_ambiguous", "Supervisor admission directory does not match its attempt");
    }
    const record = validateSupervisorAdmissionRecord({
      recordId: supervisorAdmissionRecordId(output.attempt.attemptId),
      eligibility: (eligibility as { status: "ok"; value: SupervisorAdmissionEligibility }).value,
      attempt: output.attempt,
      result: output.result,
      audit: output.audit,
      binding: (binding as { status: "ok"; value: SupervisorAdmissionBinding }).value,
      proofEvidence: false,
      proofTruth: false,
      canMutateRunInputs: false,
      canEvaluateProof: false,
      canCloseObligations: false,
      canWriteVerdict: false,
      canWriteLedger: false,
      canPublishArtifacts: false,
      canEnforcePolicy: false
    });
    return { status: "ok", record };
  } catch {
    return failed("supervisor_admission_invalid", "Supervisor admission record failed semantic validation");
  }
}

export type LoadSupervisorAdmissionRecordsResult =
  | { status: "ok"; records: SupervisorAdmissionRecord[] }
  | { status: "failed"; reason: string; message: string };

export async function loadSupervisorAdmissionRecords(
  runRoot: string,
  expectedRunId: string
): Promise<LoadSupervisorAdmissionRecordsResult> {
  const directory = root(runRoot);
  let entries;
  try {
    await assertPhysicalPathContained(runRoot, directory);
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (missing(error)) return { status: "ok", records: [] };
    return failed("supervisor_admission_invalid", "Supervisor admission store is unreadable");
  }
  if (entries.length > MAX_RECORDS || entries.some((entry) => !entry.isDirectory())) {
    return failed("supervisor_admission_ambiguous", "Supervisor admission store contains an invalid record set");
  }
  const records: SupervisorAdmissionRecord[] = [];
  for (const entry of [...entries].sort((a, b) => a.name.localeCompare(b.name))) {
    if (!/^evidence_admission_attempt_[a-f0-9]{64}$/.test(entry.name)) {
      return failed("supervisor_admission_ambiguous", "Supervisor admission store contains an invalid attempt directory");
    }
    const loaded = await loadRecord(runRoot, entry.name);
    if (loaded.status !== "ok") return loaded;
    if (loaded.record.binding.runId !== expectedRunId) {
      return failed("supervisor_admission_run_mismatch", "Supervisor admission record belongs to another run");
    }
    records.push(loaded.record);
  }
  return { status: "ok", records };
}

export async function storeSupervisorAdmissionRecord(input: {
  runRoot: string;
  eligibility: SupervisorAdmissionEligibility;
  attempt: EvidenceAdmissionAttempt;
  result: EvidenceAdmissionResult;
  audit: EvidenceAdmissionAudit;
  binding: SupervisorAdmissionBinding;
}): Promise<
  | { status: "ok"; reused: boolean; record: SupervisorAdmissionRecord; path: string }
  | { status: "failed"; reason: string; message: string }
> {
  const output = validateEvidenceAdmissionOutputPair(input.attempt, input.result, input.audit);
  if (output.attempt.policyFingerprint !== evidenceAdmissionPolicyFingerprint(supervisorAdmissionPolicy())) {
    return failed("supervisor_admission_policy_mismatch", "Supervisor admission uses a different policy");
  }
  const record = validateSupervisorAdmissionRecord({
    recordId: supervisorAdmissionRecordId(output.attempt.attemptId),
    eligibility: input.eligibility,
    attempt: output.attempt,
    result: output.result,
    audit: output.audit,
    binding: input.binding,
    proofEvidence: false,
    proofTruth: false,
    canMutateRunInputs: false,
    canEvaluateProof: false,
    canCloseObligations: false,
    canWriteVerdict: false,
    canWriteLedger: false,
    canPublishArtifacts: false,
    canEnforcePolicy: false
  });
  if ([record.eligibility, record.attempt, record.result, record.audit, record.binding].some(
    (component) => Buffer.byteLength(`${JSON.stringify(component, null, 2)}\n`, "utf8") > MAX_COMPONENT_BYTES
  )) {
    return failed("supervisor_admission_component_too_large", "Supervisor admission component exceeds its bound");
  }
  const directory = join(root(input.runRoot), output.attempt.attemptId);
  const existing = await loadRecord(input.runRoot, output.attempt.attemptId);
  if (existing.status === "ok") {
    return JSON.stringify(existing.record) === JSON.stringify(record)
      ? { status: "ok", reused: true, record: existing.record, path: directory }
      : failed("supervisor_admission_conflict", "a different Supervisor admission record already exists");
  }
  if (existing.reason !== "supervisor_admission_missing") return existing;
  const stagingDirectory = join(root(input.runRoot), `.${output.attempt.attemptId}.pending`);
  try {
    await assertPhysicalPathContained(input.runRoot, root(input.runRoot));
    await mkdir(root(input.runRoot), { recursive: true });
    await assertPhysicalPathContained(input.runRoot, stagingDirectory);
    await mkdir(stagingDirectory);
    await writeContainedJsonFileExclusive(input.runRoot, join(stagingDirectory, "eligibility.json"), record.eligibility);
    await writeContainedJsonFileExclusive(input.runRoot, join(stagingDirectory, "attempt.json"), record.attempt);
    await writeContainedJsonFileExclusive(input.runRoot, join(stagingDirectory, "result.json"), record.result);
    await writeContainedJsonFileExclusive(input.runRoot, join(stagingDirectory, "audit.json"), record.audit);
    await writeContainedJsonFileExclusive(input.runRoot, join(stagingDirectory, "binding.json"), record.binding);
    await rename(stagingDirectory, directory);
  } catch {
    await rm(stagingDirectory, { recursive: true, force: true });
    return failed("supervisor_admission_write_failed", "Supervisor admission record could not be stored completely");
  }
  const confirmed = await loadRecord(input.runRoot, output.attempt.attemptId);
  if (confirmed.status !== "ok") return confirmed;
  return JSON.stringify(confirmed.record) === JSON.stringify(record)
    ? { status: "ok", reused: false, record: confirmed.record, path: directory }
    : failed("supervisor_admission_write_failed", "Supervisor admission record could not be confirmed");
}

export type SupervisorAdmissionStatusSummary = {
  admissionPresent: boolean;
  attemptId: string | null;
  eligibility: "eligible" | "ineligible" | null;
  decision: "admitted" | "partial" | "rejected" | "ineligible" | null;
  admittedCount: number;
  rejectedCount: number;
  auditStatus: "passed" | "failed" | null;
  proofArtifactsWritten: false;
};

export function supervisorAdmissionStatusSummary(
  records: readonly SupervisorAdmissionRecord[]
): SupervisorAdmissionStatusSummary {
  const record = records.at(-1);
  return {
    admissionPresent: record !== undefined,
    attemptId: record?.attempt.attemptId ?? null,
    eligibility: record?.eligibility.eligible ? "eligible" : record ? "ineligible" : null,
    decision: record?.result.decision ?? null,
    admittedCount: record?.result.admittedEvidencePointers.length ?? 0,
    rejectedCount: record?.result.rejectedEvidenceItems.length ?? 0,
    auditStatus: record?.audit.status ?? null,
    proofArtifactsWritten: false
  };
}
