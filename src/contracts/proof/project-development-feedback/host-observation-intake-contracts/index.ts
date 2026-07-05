import {
  type HostResumeResponseEnvelope,
  type HostResumeSessionEnvelope,
  validateHostResumeResponseEnvelope,
  validateHostResumeSessionEnvelope
} from "../host-resume-protocol-contracts/index.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION = "0.73" as const;
export const PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_CONSISTENCY_AUDIT_VERSION = "0.74" as const;
export const HOST_OBSERVATION_INTAKE_CONTRACT_NAME = "ProjectDevelopmentHostObservationIntake" as const;

export type HostObservationIntakeStatus = "submitted" | "partial" | "declined" | "blocked";
export type HostObservationKind =
  | "changed_files_declared"
  | "verification_command_declared"
  | "verification_exit_code_declared"
  | "artifact_pointer_declared"
  | "diff_pointer_declared"
  | "ci_status_pointer_declared"
  | "human_approval_pointer_declared";
export type HostObservationAuthority = "A0" | "A1" | "A2" | "A3" | "A4";
export type HostObservationStatus = "present" | "missing" | "declined" | "blocked";
export type HostObservationLinkAuditStatus = "passed" | "partial" | "declined" | "blocked" | "failed";
export type HostObservationIntakeConsistencyAuditStatus = "passed" | "failed";

export type HostObservationItem = {
  observationId: string;
  instructionId: string;
  observationKind: HostObservationKind;
  declaredEvidenceIds: string[];
  authority: HostObservationAuthority;
  status: HostObservationStatus;
  pointer: string;
  summary: string;
  rawContentAllowed: false;
};

export type HostObservationIntakeEnvelope = {
  contract: typeof HOST_OBSERVATION_INTAKE_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION;
  intakeId: string;
  resumeSessionId: string;
  responseId: string;
  sessionId: string;
  runId: string;
  loopId: string;
  observationStatus: HostObservationIntakeStatus;
  observations: HostObservationItem[];
  createdAt: string;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type HostObservationLinkAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION;
  status: HostObservationLinkAuditStatus;
  intakeId: string;
  resumeSessionId: string;
  satisfiedInstructionIds: string[];
  missingInstructionIds: string[];
  declinedInstructionIds: string[];
  blockedInstructionIds: string[];
  observationIds: string[];
  evidenceIds: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type HostObservationIntakeConsistencyAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_CONSISTENCY_AUDIT_VERSION;
  status: HostObservationIntakeConsistencyAuditStatus;
  intakeId: string;
  resumeSessionId: string;
  observationStatus: HostObservationIntakeStatus;
  observedItemStatuses: HostObservationStatus[];
  inconsistentObservationIds: string[];
  notes: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const ITEM_KEYS = new Set([
  "observationId",
  "instructionId",
  "observationKind",
  "declaredEvidenceIds",
  "authority",
  "status",
  "pointer",
  "summary",
  "rawContentAllowed"
]);

const INTAKE_KEYS = new Set([
  "contract",
  "version",
  "intakeId",
  "resumeSessionId",
  "responseId",
  "sessionId",
  "runId",
  "loopId",
  "observationStatus",
  "observations",
  "createdAt",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const VALID_OBSERVATION_STATUSES: ReadonlySet<string> = new Set(["submitted", "partial", "declined", "blocked"]);
const VALID_OBSERVATION_KINDS: ReadonlySet<string> = new Set([
  "changed_files_declared",
  "verification_command_declared",
  "verification_exit_code_declared",
  "artifact_pointer_declared",
  "diff_pointer_declared",
  "ci_status_pointer_declared",
  "human_approval_pointer_declared"
]);
const VALID_AUTHORITIES: ReadonlySet<string> = new Set(["A0", "A1", "A2", "A3", "A4"]);
const VALID_ITEM_STATUSES: ReadonlySet<string> = new Set(["present", "missing", "declined", "blocked"]);

const RAW_CONTENT_CARRIER_KEYS: ReadonlySet<string> = new Set([
  "rawContent",
  "rawText",
  "rawBody",
  "commandOutput",
  "diffContent",
  "fileBody",
  "reportBody",
  "finalAnswer",
  "finalAnswerBody",
  "hostFinalAnswer",
  "evidenceContent",
  "outputText",
  "body"
]);

function textFromCodes(...codes: number[]): string {
  return String.fromCodePoint(...codes);
}

const FORBIDDEN_SENTINELS: readonly string[] = [
  textFromCodes(82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 82, 79, 87, 83, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 70, 73, 76, 69, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 80, 65, 80, 69, 82, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 83, 79, 85, 82, 67, 69, 95, 83, 78, 73, 80, 80, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 82, 69, 86, 73, 69, 87, 95, 78, 79, 84, 69, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(68, 73, 70, 70, 95, 67, 79, 78, 84, 69, 78, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(100, 105, 102, 102, 32, 45, 45, 103, 105, 116),
  textFromCodes(72, 79, 83, 84, 95, 70, 73, 78, 65, 76, 95, 65, 78, 83, 87, 69, 82, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(72, 111, 115, 116, 32, 102, 105, 110, 97, 108, 32, 97, 110, 115, 119, 101, 114, 32, 98, 111, 100, 121),
  textFromCodes(102, 105, 110, 97, 108, 32, 97, 110, 115, 119, 101, 114, 32, 98, 111, 100, 121)
];

function requireObj(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${name} must be an object`);
  return value as Record<string, unknown>;
}

function rejectRawContentCarrierFields(value: unknown, name: string): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => rejectRawContentCarrierFields(item, `${name}[${index}]`));
    return;
  }
  if (typeof value !== "object" || value === null) return;
  for (const [key, nested] of Object.entries(value)) {
    if (RAW_CONTENT_CARRIER_KEYS.has(key)) throw new Error(`${name} raw content carrier field: ${key}`);
    rejectRawContentCarrierFields(nested, `${name}.${key}`);
  }
}

function rejectUnknown(obj: Record<string, unknown>, allowed: ReadonlySet<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name} unknown field: ${key}`);
  }
}

function requireStr(value: unknown, name: string): string {
  if (typeof value !== "string") throw new Error(`${name} must be string`);
  return value;
}

function requireNonEmptyStr(value: unknown, name: string): string {
  const text = requireStr(value, name);
  if (text.length === 0) throw new Error(`${name} must be non-empty string`);
  return text;
}

function requireCompactText(value: unknown, name: string, maxLength = 2_000): string {
  const text = requireNonEmptyStr(value, name);
  if (text.length > maxLength) throw new Error(`${name} must be compact`);
  return text;
}

function requireCompactOptionalText(value: unknown, name: string, maxLength = 2_000): string {
  const text = requireStr(value, name);
  if (text.length > maxLength) throw new Error(`${name} must be compact`);
  return text;
}

function requireCompactId(value: unknown, name: string): string {
  const id = requireNonEmptyStr(value, name);
  if (!COMPACT_IDENTIFIER.test(id)) throw new Error(`${name} must be a compact identifier`);
  return id;
}

function requireTrue(value: unknown, name: string): true {
  if (value !== true) throw new Error(`${name} must be true`);
  return true;
}

function requireFalse(value: unknown, name: string): false {
  if (value !== false) throw new Error(`${name} must be false`);
  return false;
}

function requireEnum<T extends string>(value: unknown, allowed: ReadonlySet<string>, name: string): T {
  const item = requireNonEmptyStr(value, name);
  if (!allowed.has(item)) throw new Error(`${name} must be one of ${[...allowed].join(", ")}`);
  return item as T;
}

function requireIsoTimestampWithTz(value: unknown, name: string): string {
  const str = requireNonEmptyStr(value, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(str)) throw new Error(`${name} must be an ISO timestamp string with a timezone marker`);
  return str;
}

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION {
  const version = requireNonEmptyStr(value, name);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION;
}

function requireContract(value: unknown, name: string): typeof HOST_OBSERVATION_INTAKE_CONTRACT_NAME {
  const contract = requireNonEmptyStr(value, name);
  if (contract !== HOST_OBSERVATION_INTAKE_CONTRACT_NAME) throw new Error(`${name} must be ${HOST_OBSERVATION_INTAKE_CONTRACT_NAME}`);
  return HOST_OBSERVATION_INTAKE_CONTRACT_NAME;
}

function requireCompactIdArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  return value.map((item, index) => requireCompactId(item, `${name}[${index}]`));
}

function rejectDuplicateIds(ids: string[], name: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${name} duplicate id: ${id}`);
    seen.add(id);
  }
}

function rejectSentinels(json: string, name: string): void {
  for (const sentinel of FORBIDDEN_SENTINELS) {
    if (json.includes(sentinel)) throw new Error(`${name} must not contain raw content sentinel`);
  }
}

function assertCompactEnvelope(value: unknown, name: string): void {
  rejectRawContentCarrierFields(value, name);
  const json = JSON.stringify(value);
  if (json.length > 100_000) throw new Error(`${name} must be compact`);
  rejectSentinels(json, name);
}

function uniqueInOrder(items: string[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];
  for (const item of items) {
    if (!seen.has(item)) {
      seen.add(item);
      output.push(item);
    }
  }
  return output;
}

function parseJsonText(text: string, name: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${name} must be valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function validateHostObservationItem(data: unknown): HostObservationItem {
  const obj = requireObj(data, "HostObservationItem");
  assertCompactEnvelope(obj, "HostObservationItem");
  rejectUnknown(obj, ITEM_KEYS, "HostObservationItem");
  const status = requireEnum<HostObservationStatus>(obj.status, VALID_ITEM_STATUSES, "HostObservationItem.status");
  const declaredEvidenceIds = requireCompactIdArray(obj.declaredEvidenceIds, "HostObservationItem.declaredEvidenceIds");
  rejectDuplicateIds(declaredEvidenceIds, "HostObservationItem.declaredEvidenceIds");
  const pointer = requireCompactOptionalText(obj.pointer, "HostObservationItem.pointer");
  if (status === "present" && declaredEvidenceIds.length === 0) {
    throw new Error("HostObservationItem.declaredEvidenceIds must be non-empty when status is present");
  }
  if (status === "present" && pointer.length === 0) {
    throw new Error("HostObservationItem.pointer must be non-empty when status is present");
  }
  const item: HostObservationItem = {
    observationId: requireCompactId(obj.observationId, "HostObservationItem.observationId"),
    instructionId: requireCompactId(obj.instructionId, "HostObservationItem.instructionId"),
    observationKind: requireEnum<HostObservationKind>(obj.observationKind, VALID_OBSERVATION_KINDS, "HostObservationItem.observationKind"),
    declaredEvidenceIds,
    authority: requireEnum<HostObservationAuthority>(obj.authority, VALID_AUTHORITIES, "HostObservationItem.authority"),
    status,
    pointer,
    summary: requireCompactText(obj.summary, "HostObservationItem.summary"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "HostObservationItem.rawContentAllowed")
  };
  assertCompactEnvelope(item, "HostObservationItem");
  return item;
}

function validateHostObservationIntakeShape(data: unknown): HostObservationIntakeEnvelope {
  const obj = requireObj(data, "HostObservationIntakeEnvelope");
  assertCompactEnvelope(obj, "HostObservationIntakeEnvelope");
  rejectUnknown(obj, INTAKE_KEYS, "HostObservationIntakeEnvelope");
  if (!Array.isArray(obj.observations)) throw new Error("HostObservationIntakeEnvelope.observations must be array");
  const observations = obj.observations.map((item, index) => {
    try {
      return validateHostObservationItem(item);
    } catch (error) {
      throw new Error(`HostObservationIntakeEnvelope.observations[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  rejectDuplicateIds(observations.map((item) => item.observationId), "HostObservationIntakeEnvelope.observations");
  const intake: HostObservationIntakeEnvelope = {
    contract: requireContract(obj.contract, "HostObservationIntakeEnvelope.contract"),
    version: requireVersion(obj.version, "HostObservationIntakeEnvelope.version"),
    intakeId: requireCompactId(obj.intakeId, "HostObservationIntakeEnvelope.intakeId"),
    resumeSessionId: requireCompactId(obj.resumeSessionId, "HostObservationIntakeEnvelope.resumeSessionId"),
    responseId: requireCompactId(obj.responseId, "HostObservationIntakeEnvelope.responseId"),
    sessionId: requireCompactId(obj.sessionId, "HostObservationIntakeEnvelope.sessionId"),
    runId: requireCompactId(obj.runId, "HostObservationIntakeEnvelope.runId"),
    loopId: requireCompactId(obj.loopId, "HostObservationIntakeEnvelope.loopId"),
    observationStatus: requireEnum<HostObservationIntakeStatus>(
      obj.observationStatus,
      VALID_OBSERVATION_STATUSES,
      "HostObservationIntakeEnvelope.observationStatus"
    ),
    observations,
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "HostObservationIntakeEnvelope.createdAt"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "HostObservationIntakeEnvelope.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "HostObservationIntakeEnvelope.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "HostObservationIntakeEnvelope.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(intake, "HostObservationIntakeEnvelope");
  return intake;
}

function assertIntakeMatchesSession(intake: HostObservationIntakeEnvelope, session: HostResumeSessionEnvelope): void {
  if (intake.resumeSessionId !== session.resumeSessionId) throw new Error("HostObservationIntakeEnvelope.resumeSessionId must match session");
  if (intake.sessionId !== session.sessionId) throw new Error("HostObservationIntakeEnvelope.sessionId must match session");
  if (intake.runId !== session.runId) throw new Error("HostObservationIntakeEnvelope.runId must match session");
  if (intake.loopId !== session.loopId) throw new Error("HostObservationIntakeEnvelope.loopId must match session");
  const instructionIds = new Set(session.instructionIds);
  for (const observation of intake.observations) {
    if (!instructionIds.has(observation.instructionId)) {
      throw new Error(`HostObservationIntakeEnvelope observation instructionId is not declared by session: ${observation.instructionId}`);
    }
  }
}

export function validateHostObservationIntakeEnvelope(
  data: unknown,
  sessionData: unknown
): HostObservationIntakeEnvelope {
  if (sessionData === undefined) throw new Error("HostObservationIntakeEnvelope source session is required");
  const session = validateHostResumeSessionEnvelope(sessionData);
  const intake = validateHostObservationIntakeShape(data);
  assertIntakeMatchesSession(intake, session);
  return intake;
}

export function parseHostObservationIntakeEnvelopeText(text: string, sessionData: unknown): HostObservationIntakeEnvelope {
  return validateHostObservationIntakeEnvelope(parseJsonText(text, "HostObservationIntakeEnvelope"), sessionData);
}

function idsConsistent(
  session: HostResumeSessionEnvelope,
  intake: HostObservationIntakeEnvelope,
  response?: HostResumeResponseEnvelope
): boolean {
  return intake.resumeSessionId === session.resumeSessionId
    && intake.sessionId === session.sessionId
    && intake.runId === session.runId
    && intake.loopId === session.loopId
    && intake.observations.every((observation) => session.instructionIds.includes(observation.instructionId))
    && (response === undefined || intake.responseId === response.responseId);
}

function failedAudit(session: HostResumeSessionEnvelope, intake: HostObservationIntakeEnvelope): HostObservationLinkAuditResult {
  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION,
    status: "failed",
    intakeId: intake.intakeId,
    resumeSessionId: intake.resumeSessionId,
    satisfiedInstructionIds: [],
    missingInstructionIds: [...session.instructionIds],
    declinedInstructionIds: [],
    blockedInstructionIds: [],
    observationIds: intake.observations.map((item) => item.observationId),
    evidenceIds: [],
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

export function auditHostObservationIntakeLinks(
  sessionData: unknown,
  intakeData: unknown,
  responseData?: unknown
): HostObservationLinkAuditResult {
  const session = validateHostResumeSessionEnvelope(sessionData);
  const intake = validateHostObservationIntakeShape(intakeData);
  const response = responseData === undefined ? undefined : validateHostResumeResponseEnvelope(responseData, session);
  if (!idsConsistent(session, intake, response)) return failedAudit(session, intake);

  const satisfiedInstructionIds = uniqueInOrder(
    intake.observations.filter((item) => item.status === "present").map((item) => item.instructionId)
  );
  const declinedInstructionIds = uniqueInOrder(
    intake.observations.filter((item) => item.status === "declined").map((item) => item.instructionId)
  );
  const blockedInstructionIds = uniqueInOrder(
    intake.observations.filter((item) => item.status === "blocked").map((item) => item.instructionId)
  );
  const satisfiedSet = new Set(satisfiedInstructionIds);
  const missingInstructionIds = session.instructionIds.filter((instructionId) => !satisfiedSet.has(instructionId));
  const observationIds = intake.observations.map((item) => item.observationId);
  const evidenceIds = uniqueInOrder(intake.observations.flatMap((item) => item.declaredEvidenceIds));
  const allInstructionsSatisfied = missingInstructionIds.length === 0;
  let status: HostObservationLinkAuditStatus = "partial";
  if (allInstructionsSatisfied) {
    status = "passed";
  } else if (blockedInstructionIds.length > 0) {
    status = "blocked";
  } else if (intake.observations.length > 0 && intake.observations.every((item) => item.status === "declined")) {
    status = "declined";
  }

  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_VERSION,
    status,
    intakeId: intake.intakeId,
    resumeSessionId: intake.resumeSessionId,
    satisfiedInstructionIds,
    missingInstructionIds,
    declinedInstructionIds,
    blockedInstructionIds,
    observationIds,
    evidenceIds,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}

export function auditHostObservationIntakeConsistency(
  sessionData: unknown,
  intakeData: unknown
): HostObservationIntakeConsistencyAuditResult {
  const session = validateHostResumeSessionEnvelope(sessionData);
  const intake = validateHostObservationIntakeEnvelope(intakeData, session);
  const observedItemStatuses = uniqueInOrder(intake.observations.map((item) => item.status)) as HostObservationStatus[];
  const presentObservations = intake.observations.filter((item) => item.status === "present");
  const blockedObservations = intake.observations.filter((item) => item.status === "blocked");
  const presentInstructionIds = new Set(presentObservations.map((item) => item.instructionId));
  const everyInstructionPresent = session.instructionIds.every((instructionId) => presentInstructionIds.has(instructionId));
  const inconsistentObservationIds = new Set<string>();
  const notes: string[] = [];

  if (intake.observationStatus === "submitted" && presentObservations.length === 0) {
    for (const observation of intake.observations) inconsistentObservationIds.add(observation.observationId);
    notes.push("submitted observationStatus requires at least one present observation");
  }

  if (intake.observationStatus === "partial" && presentObservations.length === 0) {
    for (const observation of intake.observations) inconsistentObservationIds.add(observation.observationId);
    notes.push("partial observationStatus requires at least one present observation");
  }

  if (intake.observationStatus === "declined") {
    for (const observation of intake.observations) {
      if (observation.status === "present" || observation.status === "blocked") {
        inconsistentObservationIds.add(observation.observationId);
      }
    }
    if (inconsistentObservationIds.size > 0) notes.push("declined observationStatus must not include present or blocked observations");
  }

  if (intake.observationStatus === "blocked") {
    if (blockedObservations.length === 0) {
      for (const observation of intake.observations) inconsistentObservationIds.add(observation.observationId);
      notes.push("blocked observationStatus requires at least one blocked observation");
    }
    if (everyInstructionPresent) {
      for (const observation of presentObservations) inconsistentObservationIds.add(observation.observationId);
      notes.push("blocked observationStatus must not also include present observations for every session instruction");
    }
  }

  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_OBSERVATION_INTAKE_CONSISTENCY_AUDIT_VERSION,
    status: inconsistentObservationIds.size === 0 ? "passed" : "failed",
    intakeId: intake.intakeId,
    resumeSessionId: intake.resumeSessionId,
    observationStatus: intake.observationStatus,
    observedItemStatuses,
    inconsistentObservationIds: uniqueInOrder([...inconsistentObservationIds]),
    notes,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}
