import { lstat, mkdir, readFile, readdir, rename, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  validateSupervisorAdmissionBinding,
  validateSupervisorAdmissionEligibility,
  validateSupervisorAdmissionRecord,
  validateSupervisorAdmissionSource,
  type SupervisorAdmissionBinding,
  type SupervisorAdmissionEligibility,
  type SupervisorAdmissionRecord,
  type SupervisorAdmissionSource
} from "../../contracts/v2/supervisor-admission/index.js";
import {
  evidenceAdmissionPolicyFingerprint,
  validateEvidenceAdmissionAudit,
  validateEvidenceAdmissionAttempt,
  validateEvidenceAdmissionResult,
  type EvidenceAdmissionAudit,
  type EvidenceAdmissionAttempt,
  type EvidenceAdmissionResult
} from "../../contracts/proof/evidence-admission/index.js";
import { replaySupervisorAdmission, supervisorAdmissionPolicy } from "./index.js";
import {
  readContainedValidatedJsonFile,
  writeContainedJsonFileExclusive
} from "../run-records/json-files.js";
import { assertPhysicalPathContained } from "../run-records/record-paths.js";

const STORE = "supervisor-evidence-admissions";
const MAX_RECORDS = 128;
const MAX_COMPONENT_BYTES = 1024 * 1024;
const FILES = [
  "source.json",
  "eligibility.json",
  "attempt.json",
  "result.json",
  "audit.json",
  "binding.json"
] as const;

type Failure = { status: "failed"; reason: string; message: string };

function root(runRoot: string): string {
  return resolve(runRoot, STORE);
}

function missing(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error
    && (error as { code?: unknown }).code === "ENOENT";
}

function failed(reason: string, message: string): Failure {
  return { status: "failed", reason, message };
}

async function inspectVisibleRecordDirectories(
  runRoot: string,
  ignoredPendingRecordId?: string
): Promise<{ status: "ok"; entries: string[] } | Failure> {
  const directory = root(runRoot);
  let entries;
  try {
    await assertPhysicalPathContained(runRoot, directory);
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (missing(error)) return { status: "ok", entries: [] };
    return failed("supervisor_admission_invalid", "Supervisor admission store is unreadable");
  }
  const ignoredPendingName = ignoredPendingRecordId === undefined
    ? null
    : `.${ignoredPendingRecordId}.pending`;
  const visibleEntries = entries.filter((entry) =>
    !(entry.isDirectory() && entry.name === ignoredPendingName)
  );
  if (visibleEntries.some((entry) => !entry.isDirectory())) {
    return failed("supervisor_admission_ambiguous", "Supervisor admission store contains an invalid record set");
  }
  if (visibleEntries.some((entry) => !/^supervisor_admission_[a-f0-9]{64}$/.test(entry.name))) {
    return failed("supervisor_admission_ambiguous", "Supervisor admission store contains an invalid record directory");
  }
  if (visibleEntries.length > MAX_RECORDS) {
    return failed("supervisor_admission_ambiguous", "Supervisor admission store contains an invalid record set");
  }
  return { status: "ok", entries: visibleEntries.map((entry) => entry.name) };
}

async function readCanonical<T>(input: {
  runRoot: string;
  directory: string;
  name: typeof FILES[number];
  validator: (value: unknown) => T;
}): Promise<{ status: "ok"; value: T } | { status: "invalid"; message: string }> {
  const path = join(input.directory, input.name);
  try {
    await assertPhysicalPathContained(input.runRoot, path);
    const inspected = await lstat(path);
    if (!inspected.isFile() || inspected.size > MAX_COMPONENT_BYTES) {
      return { status: "invalid", message: "record component exceeds its bound" };
    }
  } catch {
    return { status: "invalid", message: "record component is unreadable" };
  }
  const loaded = await readContainedValidatedJsonFile(input.runRoot, path, input.validator);
  if (loaded.status !== "ok") {
    return { status: "invalid", message: loaded.status === "missing" ? "record component is missing" : loaded.message };
  }
  try {
    const text = await readFile(path, "utf8");
    return text === `${JSON.stringify(loaded.value, null, 2)}\n`
      ? loaded
      : { status: "invalid", message: "record component is not canonical JSON" };
  } catch {
    return { status: "invalid", message: "record component is unreadable" };
  }
}

async function loadRecord(runRoot: string, recordId: string): Promise<
  | { status: "ok"; record: SupervisorAdmissionRecord }
  | Failure
> {
  const directory = join(root(runRoot), recordId);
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
  const source = await readCanonical({ runRoot, directory, name: "source.json", validator: validateSupervisorAdmissionSource });
  const eligibility = await readCanonical({
    runRoot,
    directory,
    name: "eligibility.json",
    validator: validateSupervisorAdmissionEligibility
  });
  const attempt = await readCanonical({ runRoot, directory, name: "attempt.json", validator: validateEvidenceAdmissionAttempt });
  const result = await readCanonical({ runRoot, directory, name: "result.json", validator: validateEvidenceAdmissionResult });
  const audit = await readCanonical({ runRoot, directory, name: "audit.json", validator: validateEvidenceAdmissionAudit });
  const binding = await readCanonical({
    runRoot,
    directory,
    name: "binding.json",
    validator: validateSupervisorAdmissionBinding
  });
  if ([source, eligibility, attempt, result, audit, binding].some((value) => value.status !== "ok")) {
    return failed("supervisor_admission_invalid", "Supervisor admission record contains an invalid component");
  }
  try {
    const replayed = replaySupervisorAdmission((source as { status: "ok"; value: SupervisorAdmissionSource }).value);
    const record = validateSupervisorAdmissionRecord({
      recordId,
      source: (source as { status: "ok"; value: SupervisorAdmissionSource }).value,
      eligibility: (eligibility as { status: "ok"; value: SupervisorAdmissionEligibility }).value,
      attempt: (attempt as { status: "ok"; value: EvidenceAdmissionAttempt }).value,
      result: (result as { status: "ok"; value: EvidenceAdmissionResult }).value,
      audit: (audit as { status: "ok"; value: EvidenceAdmissionAudit }).value,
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
    }, replayed);
    if (record.recordId !== recordId) {
      return failed("supervisor_admission_ambiguous", "Supervisor admission directory does not match its record");
    }
    return { status: "ok", record };
  } catch {
    return failed("supervisor_admission_invalid", "Supervisor admission record failed canonical replay");
  }
}

export type LoadSupervisorAdmissionRecordsResult =
  | { status: "ok"; records: SupervisorAdmissionRecord[] }
  | Failure;

export async function loadSupervisorAdmissionRecords(
  runRoot: string,
  expectedRunId: string,
  expectedSource?: Pick<
    SupervisorAdmissionSource,
    | "runId"
    | "manifestHash"
    | "normContextIdentity"
    | "profileSelector"
    | "profileSourceIdentity"
    | "profileSourceFingerprint"
    | "activeRunBinding"
    | "evidenceTargetPlan"
  >,
  ignoredPendingRecordId?: string
): Promise<LoadSupervisorAdmissionRecordsResult> {
  const visible = await inspectVisibleRecordDirectories(runRoot, ignoredPendingRecordId);
  if (visible.status !== "ok") return visible;
  if (visible.entries.length > 0 && expectedSource === undefined) {
    return failed("supervisor_admission_run_mismatch", "Supervisor admission immutable run binding is required");
  }
  const records: SupervisorAdmissionRecord[] = [];
  for (const recordId of [...visible.entries].sort((left, right) => left.localeCompare(right))) {
    const loaded = await loadRecord(runRoot, recordId);
    if (loaded.status !== "ok") return loaded;
    if (loaded.record.binding.runId !== expectedRunId
        || loaded.record.source.runId !== expectedSource!.runId
        || loaded.record.source.manifestHash !== expectedSource!.manifestHash
        || loaded.record.source.normContextIdentity !== expectedSource!.normContextIdentity
        || loaded.record.source.profileSelector !== expectedSource!.profileSelector
        || loaded.record.source.profileSourceIdentity !== expectedSource!.profileSourceIdentity
        || loaded.record.source.profileSourceFingerprint !== expectedSource!.profileSourceFingerprint
        || JSON.stringify(loaded.record.source.activeRunBinding)
          !== JSON.stringify(expectedSource!.activeRunBinding)
        || loaded.record.source.evidenceTargetPlan.fingerprint
          !== expectedSource!.evidenceTargetPlan.fingerprint) {
      return failed("supervisor_admission_run_mismatch", "Supervisor admission record does not match the immutable run binding");
    }
    records.push(loaded.record);
  }
  return { status: "ok", records };
}

export function selectCurrentSupervisorAdmission(
  records: readonly SupervisorAdmissionRecord[],
  source: SupervisorAdmissionSource
): { status: "ok"; record: SupervisorAdmissionRecord | null; historicalRecordCount: number } | Failure {
  const matching = records.filter((record) =>
    record.source.sourceId === source.sourceId
      && JSON.stringify(record.source.confirmedWorkspaceRevision)
        === JSON.stringify(source.confirmedWorkspaceRevision)
  );
  if (matching.length > 1) {
    return failed("supervisor_admission_duplicate_current", "multiple Supervisor admissions claim the current source");
  }
  return {
    status: "ok",
    record: matching[0] ?? null,
    historicalRecordCount: records.length - matching.length
  };
}

export async function storeSupervisorAdmissionRecord(input: {
  runRoot: string;
  source: SupervisorAdmissionSource;
  eligibility?: SupervisorAdmissionEligibility;
  attempt?: EvidenceAdmissionAttempt;
  result?: EvidenceAdmissionResult;
  audit?: EvidenceAdmissionAudit;
  binding?: SupervisorAdmissionBinding;
  beforePublish?: (recordId: string) => Promise<{ status: "ok" } | Failure>;
  afterPublish?: (recordId: string) => Promise<{ status: "ok" } | Failure>;
}): Promise<
  | { status: "ok"; reused: boolean; record: SupervisorAdmissionRecord; path: string }
  | Failure
> {
  if (input.attempt !== undefined
      && input.attempt.policyFingerprint !== evidenceAdmissionPolicyFingerprint(supervisorAdmissionPolicy())) {
    return failed("supervisor_admission_policy_mismatch", "Supervisor admission uses a different policy");
  }
  let replayed: SupervisorAdmissionRecord;
  try {
    replayed = replaySupervisorAdmission(input.source);
    const supplied = [input.eligibility, input.attempt, input.result, input.audit, input.binding];
    if (supplied.some((component) => component !== undefined)) {
      if (supplied.some((component) => component === undefined)) {
        return failed("supervisor_admission_source_mismatch", "Supervisor admission output pair is incomplete");
      }
      validateSupervisorAdmissionRecord({
        ...replayed,
        eligibility: input.eligibility,
        attempt: input.attempt,
        result: input.result,
        audit: input.audit,
        binding: input.binding
      }, replayed);
    }
  } catch {
    return failed("supervisor_admission_source_mismatch", "Supervisor admission output does not match canonical source replay");
  }
  const components = [
    replayed.source,
    replayed.eligibility,
    replayed.attempt,
    replayed.result,
    replayed.audit,
    replayed.binding
  ];
  if (components.some(
    (component) => Buffer.byteLength(`${JSON.stringify(component, null, 2)}\n`, "utf8") > MAX_COMPONENT_BYTES
  )) {
    return failed("supervisor_admission_component_too_large", "Supervisor admission component exceeds its bound");
  }
  const directory = join(root(input.runRoot), replayed.recordId);
  const existing = await loadRecord(input.runRoot, replayed.recordId);
  if (existing.status === "ok") {
    return JSON.stringify(existing.record) === JSON.stringify(replayed)
      ? { status: "ok", reused: true, record: existing.record, path: directory }
      : failed("supervisor_admission_conflict", "a different Supervisor admission record already exists");
  }
  if (existing.reason !== "supervisor_admission_missing") return existing;
  const capacity = await inspectVisibleRecordDirectories(input.runRoot);
  if (capacity.status !== "ok") return capacity;
  if (capacity.entries.length >= MAX_RECORDS) {
    return failed("supervisor_admission_ambiguous", "Supervisor admission store contains an invalid record set");
  }
  const stagingDirectory = join(root(input.runRoot), `.${replayed.recordId}.pending`);
  let publicationStarted = false;
  try {
    await assertPhysicalPathContained(input.runRoot, root(input.runRoot));
    await mkdir(root(input.runRoot), { recursive: true });
    await assertPhysicalPathContained(input.runRoot, stagingDirectory);
    await mkdir(stagingDirectory);
    await writeContainedJsonFileExclusive(input.runRoot, join(stagingDirectory, "source.json"), replayed.source);
    await writeContainedJsonFileExclusive(input.runRoot, join(stagingDirectory, "eligibility.json"), replayed.eligibility);
    await writeContainedJsonFileExclusive(input.runRoot, join(stagingDirectory, "attempt.json"), replayed.attempt);
    await writeContainedJsonFileExclusive(input.runRoot, join(stagingDirectory, "result.json"), replayed.result);
    await writeContainedJsonFileExclusive(input.runRoot, join(stagingDirectory, "audit.json"), replayed.audit);
    await writeContainedJsonFileExclusive(input.runRoot, join(stagingDirectory, "binding.json"), replayed.binding);
    const beforePublish = await input.beforePublish?.(replayed.recordId) ?? { status: "ok" as const };
    if (beforePublish.status !== "ok") {
      await rm(stagingDirectory, { recursive: true, force: true });
      return beforePublish;
    }
    const beforePublicationCapacity = await inspectVisibleRecordDirectories(input.runRoot, replayed.recordId);
    if (beforePublicationCapacity.status !== "ok") {
      await rm(stagingDirectory, { recursive: true, force: true });
      return beforePublicationCapacity;
    }
    if (beforePublicationCapacity.entries.length >= MAX_RECORDS) {
      await rm(stagingDirectory, { recursive: true, force: true });
      return failed("supervisor_admission_ambiguous", "Supervisor admission store contains an invalid record set");
    }
    publicationStarted = true;
    await rename(stagingDirectory, directory);
  } catch {
    await rm(stagingDirectory, { recursive: true, force: true });
    return publicationStarted
      ? failed("supervisor_admission_write_unknown", "Supervisor admission publication outcome is unknown")
      : failed("supervisor_admission_write_failed", "Supervisor admission record could not be staged completely");
  }
  try {
    const afterPublish = await input.afterPublish?.(replayed.recordId) ?? { status: "ok" as const };
    if (afterPublish.status !== "ok") {
      return failed("supervisor_admission_write_unknown", "Supervisor admission publication could not be confirmed");
    }
  } catch {
    return failed("supervisor_admission_write_unknown", "Supervisor admission publication could not be confirmed");
  }
  const confirmed = await loadRecord(input.runRoot, replayed.recordId);
  if (confirmed.status !== "ok") {
    return failed("supervisor_admission_write_unknown", "Supervisor admission record could not be confirmed");
  }
  return JSON.stringify(confirmed.record) === JSON.stringify(replayed)
    ? { status: "ok", reused: false, record: confirmed.record, path: directory }
    : failed("supervisor_admission_write_unknown", "Supervisor admission record could not be confirmed");
}

export type SupervisorAdmissionStatusSummary = {
  admissionPresent: boolean;
  historicalRecordCount: number;
  attemptId: string | null;
  eligibility: "eligible" | "ineligible" | null;
  decision: "admitted" | "partial" | "rejected" | "ineligible" | null;
  admittedCount: number;
  rejectedCount: number;
  auditStatus: "passed" | "failed" | null;
  proofArtifactsWritten: false;
};

export function supervisorAdmissionStatusSummary(
  record: SupervisorAdmissionRecord | null,
  historicalRecordCount = 0
): SupervisorAdmissionStatusSummary {
  return {
    admissionPresent: record !== null,
    historicalRecordCount,
    attemptId: record?.attempt.attemptId ?? null,
    eligibility: record?.eligibility.eligible ? "eligible" : record ? "ineligible" : null,
    decision: record?.result.decision ?? null,
    admittedCount: record?.result.admittedEvidencePointers.length ?? 0,
    rejectedCount: record?.result.rejectedEvidenceItems.length ?? 0,
    auditStatus: record?.audit.status ?? null,
    proofArtifactsWritten: false
  };
}
