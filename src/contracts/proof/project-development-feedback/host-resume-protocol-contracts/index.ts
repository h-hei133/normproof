export const PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION = "0.72" as const;
export const PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_RESPONSE_CONSISTENCY_AUDIT_VERSION = "0.73" as const;
export const HOST_RESUME_PROTOCOL_CONTRACT_NAME = "ProjectDevelopmentHostResumeProtocol" as const;

export type HostResumeResponseStatus = "completed" | "partially_completed" | "declined" | "blocked";
export type HostResumeResponseItemStatus = "satisfied" | "partially_satisfied" | "declined" | "blocked";
export type HostResumeProtocolResultStatus = "resume_completed" | "resume_partial" | "resume_declined" | "resume_blocked";
export type HostResumeResponseConsistencyAuditStatus = "passed" | "failed";

export type HostResumeSessionEnvelope = {
  contract: typeof HOST_RESUME_PROTOCOL_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION;
  resumeSessionId: string;
  sessionId: string;
  runId: string;
  loopId: string;
  sourceResultId: string;
  sourcePacketId: string;
  sourceSummaryId: string;
  instructionIds: string[];
  createdAt: string;
  noRuntimeProofBehavior: true;
};

export type HostResumeInstructionEnvelope = {
  instructionId: string;
  actionKind: string;
  expectedEvidenceIds: string[];
  reason: string;
  blocking: boolean;
  rawContentAllowed: false;
};

export type HostResumeResponseItem = {
  instructionId: string;
  itemStatus: HostResumeResponseItemStatus;
  declaredEvidenceIds: string[];
  note: string;
  rawContentAllowed: false;
};

export type HostResumeResponseEnvelope = {
  contract: typeof HOST_RESUME_PROTOCOL_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION;
  responseId: string;
  resumeSessionId: string;
  sessionId: string;
  runId: string;
  loopId: string;
  respondedInstructionIds: string[];
  responseStatus: HostResumeResponseStatus;
  items: HostResumeResponseItem[];
  createdAt: string;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type HostResumeProtocolResult = {
  contract: typeof HOST_RESUME_PROTOCOL_CONTRACT_NAME;
  version: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION;
  resultId: string;
  responseId: string;
  status: HostResumeProtocolResultStatus;
  satisfiedInstructionIds: string[];
  remainingInstructionIds: string[];
  declinedInstructionIds: string[];
  blockedInstructionIds: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

export type HostResumeResponseConsistencyAuditResult = {
  auditVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_RESPONSE_CONSISTENCY_AUDIT_VERSION;
  status: HostResumeResponseConsistencyAuditStatus;
  responseId: string;
  resumeSessionId: string;
  responseStatus: HostResumeResponseStatus;
  observedItemStatuses: HostResumeResponseItemStatus[];
  inconsistentInstructionIds: string[];
  notes: string[];
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  noRuntimeProofBehavior: true;
};

const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

const SESSION_KEYS = new Set([
  "contract",
  "version",
  "resumeSessionId",
  "sessionId",
  "runId",
  "loopId",
  "sourceResultId",
  "sourcePacketId",
  "sourceSummaryId",
  "instructionIds",
  "createdAt",
  "noRuntimeProofBehavior"
]);

const INSTRUCTION_KEYS = new Set([
  "instructionId",
  "actionKind",
  "expectedEvidenceIds",
  "reason",
  "blocking",
  "rawContentAllowed"
]);

const RESPONSE_KEYS = new Set([
  "contract",
  "version",
  "responseId",
  "resumeSessionId",
  "sessionId",
  "runId",
  "loopId",
  "respondedInstructionIds",
  "responseStatus",
  "items",
  "createdAt",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const RESPONSE_ITEM_KEYS = new Set([
  "instructionId",
  "itemStatus",
  "declaredEvidenceIds",
  "note",
  "rawContentAllowed"
]);

const RESULT_KEYS = new Set([
  "contract",
  "version",
  "resultId",
  "responseId",
  "status",
  "satisfiedInstructionIds",
  "remainingInstructionIds",
  "declinedInstructionIds",
  "blockedInstructionIds",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "noRuntimeProofBehavior"
]);

const VALID_RESPONSE_STATUSES: ReadonlySet<string> = new Set(["completed", "partially_completed", "declined", "blocked"]);
const VALID_RESPONSE_ITEM_STATUSES: ReadonlySet<string> = new Set([
  "satisfied",
  "partially_satisfied",
  "declined",
  "blocked"
]);
const VALID_RESULT_STATUSES: ReadonlySet<string> = new Set([
  "resume_completed",
  "resume_partial",
  "resume_declined",
  "resume_blocked"
]);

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
  if (typeof value !== "string" || value.length === 0) throw new Error(`${name} must be non-empty string`);
  return value;
}

function requireCompactText(value: unknown, name: string, maxLength = 2_000): string {
  const text = requireStr(value, name);
  if (text.length > maxLength) throw new Error(`${name} must be compact`);
  return text;
}

function requireCompactId(value: unknown, name: string): string {
  const id = requireStr(value, name);
  if (!COMPACT_IDENTIFIER.test(id)) throw new Error(`${name} must be a compact identifier`);
  return id;
}

function requireBool(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${name} must be boolean`);
  return value;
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
  const item = requireStr(value, name);
  if (!allowed.has(item)) throw new Error(`${name} must be one of ${[...allowed].join(", ")}`);
  return item as T;
}

function requireIsoTimestampWithTz(value: unknown, name: string): string {
  const str = requireStr(value, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(str)) throw new Error(`${name} must be an ISO timestamp string with a timezone marker`);
  return str;
}

function requireVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION {
  const version = requireStr(value, name);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION) {
    throw new Error(`${name} must be ${PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION;
}

function requireContract(value: unknown, name: string): typeof HOST_RESUME_PROTOCOL_CONTRACT_NAME {
  const contract = requireStr(value, name);
  if (contract !== HOST_RESUME_PROTOCOL_CONTRACT_NAME) throw new Error(`${name} must be ${HOST_RESUME_PROTOCOL_CONTRACT_NAME}`);
  return HOST_RESUME_PROTOCOL_CONTRACT_NAME;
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

export function validateHostResumeSessionEnvelope(data: unknown): HostResumeSessionEnvelope {
  const obj = requireObj(data, "HostResumeSessionEnvelope");
  assertCompactEnvelope(obj, "HostResumeSessionEnvelope");
  rejectUnknown(obj, SESSION_KEYS, "HostResumeSessionEnvelope");
  const instructionIds = requireCompactIdArray(obj.instructionIds, "HostResumeSessionEnvelope.instructionIds");
  if (instructionIds.length === 0) throw new Error("HostResumeSessionEnvelope.instructionIds must be non-empty");
  rejectDuplicateIds(instructionIds, "HostResumeSessionEnvelope.instructionIds");
  const session: HostResumeSessionEnvelope = {
    contract: requireContract(obj.contract, "HostResumeSessionEnvelope.contract"),
    version: requireVersion(obj.version, "HostResumeSessionEnvelope.version"),
    resumeSessionId: requireCompactId(obj.resumeSessionId, "HostResumeSessionEnvelope.resumeSessionId"),
    sessionId: requireCompactId(obj.sessionId, "HostResumeSessionEnvelope.sessionId"),
    runId: requireCompactId(obj.runId, "HostResumeSessionEnvelope.runId"),
    loopId: requireCompactId(obj.loopId, "HostResumeSessionEnvelope.loopId"),
    sourceResultId: requireCompactId(obj.sourceResultId, "HostResumeSessionEnvelope.sourceResultId"),
    sourcePacketId: requireCompactId(obj.sourcePacketId, "HostResumeSessionEnvelope.sourcePacketId"),
    sourceSummaryId: requireCompactId(obj.sourceSummaryId, "HostResumeSessionEnvelope.sourceSummaryId"),
    instructionIds,
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "HostResumeSessionEnvelope.createdAt"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "HostResumeSessionEnvelope.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(session, "HostResumeSessionEnvelope");
  return session;
}

export function validateHostResumeInstructionEnvelope(data: unknown): HostResumeInstructionEnvelope {
  const obj = requireObj(data, "HostResumeInstructionEnvelope");
  assertCompactEnvelope(obj, "HostResumeInstructionEnvelope");
  rejectUnknown(obj, INSTRUCTION_KEYS, "HostResumeInstructionEnvelope");
  const expectedEvidenceIds = requireCompactIdArray(
    obj.expectedEvidenceIds,
    "HostResumeInstructionEnvelope.expectedEvidenceIds"
  );
  if (expectedEvidenceIds.length === 0) throw new Error("HostResumeInstructionEnvelope.expectedEvidenceIds must be non-empty");
  rejectDuplicateIds(expectedEvidenceIds, "HostResumeInstructionEnvelope.expectedEvidenceIds");
  const instruction: HostResumeInstructionEnvelope = {
    instructionId: requireCompactId(obj.instructionId, "HostResumeInstructionEnvelope.instructionId"),
    actionKind: requireCompactId(obj.actionKind, "HostResumeInstructionEnvelope.actionKind"),
    expectedEvidenceIds,
    reason: requireCompactText(obj.reason, "HostResumeInstructionEnvelope.reason"),
    blocking: requireBool(obj.blocking, "HostResumeInstructionEnvelope.blocking"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "HostResumeInstructionEnvelope.rawContentAllowed")
  };
  assertCompactEnvelope(instruction, "HostResumeInstructionEnvelope");
  return instruction;
}

function validateHostResumeResponseItem(data: unknown, index: number): HostResumeResponseItem {
  const obj = requireObj(data, `HostResumeResponseEnvelope.items[${index}]`);
  assertCompactEnvelope(obj, `HostResumeResponseEnvelope.items[${index}]`);
  rejectUnknown(obj, RESPONSE_ITEM_KEYS, `HostResumeResponseEnvelope.items[${index}]`);
  const itemStatus = requireEnum<HostResumeResponseItemStatus>(
    obj.itemStatus,
    VALID_RESPONSE_ITEM_STATUSES,
    `HostResumeResponseEnvelope.items[${index}].itemStatus`
  );
  const declaredEvidenceIds = requireCompactIdArray(
    obj.declaredEvidenceIds,
    `HostResumeResponseEnvelope.items[${index}].declaredEvidenceIds`
  );
  rejectDuplicateIds(declaredEvidenceIds, `HostResumeResponseEnvelope.items[${index}].declaredEvidenceIds`);
  if (itemStatus === "satisfied" && declaredEvidenceIds.length === 0) {
    throw new Error(`HostResumeResponseEnvelope.items[${index}].declaredEvidenceIds must be non-empty when satisfied`);
  }
  const item: HostResumeResponseItem = {
    instructionId: requireCompactId(obj.instructionId, `HostResumeResponseEnvelope.items[${index}].instructionId`),
    itemStatus,
    declaredEvidenceIds,
    note: requireCompactText(obj.note, `HostResumeResponseEnvelope.items[${index}].note`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `HostResumeResponseEnvelope.items[${index}].rawContentAllowed`)
  };
  assertCompactEnvelope(item, `HostResumeResponseEnvelope.items[${index}]`);
  return item;
}

function assertResponseMatchesSession(response: HostResumeResponseEnvelope, session: HostResumeSessionEnvelope): void {
  if (response.resumeSessionId !== session.resumeSessionId) throw new Error("HostResumeResponseEnvelope.resumeSessionId must match session");
  if (response.sessionId !== session.sessionId) throw new Error("HostResumeResponseEnvelope.sessionId must match session");
  if (response.runId !== session.runId) throw new Error("HostResumeResponseEnvelope.runId must match session");
  if (response.loopId !== session.loopId) throw new Error("HostResumeResponseEnvelope.loopId must match session");

  const declaredInstructions = new Set(session.instructionIds);
  for (const instructionId of response.respondedInstructionIds) {
    if (!declaredInstructions.has(instructionId)) {
      throw new Error(`HostResumeResponseEnvelope.respondedInstructionIds contains undeclared instructionId: ${instructionId}`);
    }
  }
  for (const item of response.items) {
    if (!declaredInstructions.has(item.instructionId)) {
      throw new Error(`HostResumeResponseEnvelope.items instructionId is not declared by session: ${item.instructionId}`);
    }
  }

  const itemInstructionIds = response.items.map((item) => item.instructionId);
  const itemInstructionSet = new Set(itemInstructionIds);
  for (const instructionId of response.respondedInstructionIds) {
    if (!itemInstructionSet.has(instructionId)) {
      throw new Error(`HostResumeResponseEnvelope.respondedInstructionIds must have matching response item: ${instructionId}`);
    }
  }
  const respondedInstructionSet = new Set(response.respondedInstructionIds);
  for (const instructionId of itemInstructionIds) {
    if (!respondedInstructionSet.has(instructionId)) {
      throw new Error(`HostResumeResponseEnvelope.items must be listed in respondedInstructionIds: ${instructionId}`);
    }
  }
}

export function validateHostResumeResponseEnvelope(
  data: unknown,
  sessionData: unknown
): HostResumeResponseEnvelope {
  if (sessionData === undefined) throw new Error("HostResumeResponseEnvelope source session is required");
  const obj = requireObj(data, "HostResumeResponseEnvelope");
  assertCompactEnvelope(obj, "HostResumeResponseEnvelope");
  rejectUnknown(obj, RESPONSE_KEYS, "HostResumeResponseEnvelope");
  if (!Array.isArray(obj.items)) throw new Error("HostResumeResponseEnvelope.items must be array");
  const items = obj.items.map((item, index) => validateHostResumeResponseItem(item, index));
  rejectDuplicateIds(items.map((item) => item.instructionId), "HostResumeResponseEnvelope.items");
  const respondedInstructionIds = requireCompactIdArray(
    obj.respondedInstructionIds,
    "HostResumeResponseEnvelope.respondedInstructionIds"
  );
  rejectDuplicateIds(respondedInstructionIds, "HostResumeResponseEnvelope.respondedInstructionIds");
  const response: HostResumeResponseEnvelope = {
    contract: requireContract(obj.contract, "HostResumeResponseEnvelope.contract"),
    version: requireVersion(obj.version, "HostResumeResponseEnvelope.version"),
    responseId: requireCompactId(obj.responseId, "HostResumeResponseEnvelope.responseId"),
    resumeSessionId: requireCompactId(obj.resumeSessionId, "HostResumeResponseEnvelope.resumeSessionId"),
    sessionId: requireCompactId(obj.sessionId, "HostResumeResponseEnvelope.sessionId"),
    runId: requireCompactId(obj.runId, "HostResumeResponseEnvelope.runId"),
    loopId: requireCompactId(obj.loopId, "HostResumeResponseEnvelope.loopId"),
    respondedInstructionIds,
    responseStatus: requireEnum<HostResumeResponseStatus>(
      obj.responseStatus,
      VALID_RESPONSE_STATUSES,
      "HostResumeResponseEnvelope.responseStatus"
    ),
    items,
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "HostResumeResponseEnvelope.createdAt"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "HostResumeResponseEnvelope.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "HostResumeResponseEnvelope.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "HostResumeResponseEnvelope.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(response, "HostResumeResponseEnvelope");
  assertResponseMatchesSession(response, validateHostResumeSessionEnvelope(sessionData));
  return response;
}

export function validateHostResumeProtocolResult(data: unknown): HostResumeProtocolResult {
  const obj = requireObj(data, "HostResumeProtocolResult");
  assertCompactEnvelope(obj, "HostResumeProtocolResult");
  rejectUnknown(obj, RESULT_KEYS, "HostResumeProtocolResult");
  const result: HostResumeProtocolResult = {
    contract: requireContract(obj.contract, "HostResumeProtocolResult.contract"),
    version: requireVersion(obj.version, "HostResumeProtocolResult.version"),
    resultId: requireCompactId(obj.resultId, "HostResumeProtocolResult.resultId"),
    responseId: requireCompactId(obj.responseId, "HostResumeProtocolResult.responseId"),
    status: requireEnum<HostResumeProtocolResultStatus>(obj.status, VALID_RESULT_STATUSES, "HostResumeProtocolResult.status"),
    satisfiedInstructionIds: requireCompactIdArray(obj.satisfiedInstructionIds, "HostResumeProtocolResult.satisfiedInstructionIds"),
    remainingInstructionIds: requireCompactIdArray(obj.remainingInstructionIds, "HostResumeProtocolResult.remainingInstructionIds"),
    declinedInstructionIds: requireCompactIdArray(obj.declinedInstructionIds, "HostResumeProtocolResult.declinedInstructionIds"),
    blockedInstructionIds: requireCompactIdArray(obj.blockedInstructionIds, "HostResumeProtocolResult.blockedInstructionIds"),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, "HostResumeProtocolResult.currentBehaviorUnchanged"),
    proofSurfaceBehaviorUnchanged: requireTrue(
      obj.proofSurfaceBehaviorUnchanged,
      "HostResumeProtocolResult.proofSurfaceBehaviorUnchanged"
    ),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "HostResumeProtocolResult.noRuntimeProofBehavior")
  };
  rejectDuplicateIds(result.satisfiedInstructionIds, "HostResumeProtocolResult.satisfiedInstructionIds");
  rejectDuplicateIds(result.remainingInstructionIds, "HostResumeProtocolResult.remainingInstructionIds");
  rejectDuplicateIds(result.declinedInstructionIds, "HostResumeProtocolResult.declinedInstructionIds");
  rejectDuplicateIds(result.blockedInstructionIds, "HostResumeProtocolResult.blockedInstructionIds");
  rejectDuplicateIds(
    [
      ...result.satisfiedInstructionIds,
      ...result.remainingInstructionIds,
      ...result.declinedInstructionIds,
      ...result.blockedInstructionIds
    ],
    "HostResumeProtocolResult.instruction buckets"
  );
  assertCompactEnvelope(result, "HostResumeProtocolResult");
  return result;
}

export function parseHostResumeSessionEnvelopeText(text: string): HostResumeSessionEnvelope {
  return validateHostResumeSessionEnvelope(parseJsonText(text, "HostResumeSessionEnvelope"));
}

export function parseHostResumeInstructionEnvelopeText(text: string): HostResumeInstructionEnvelope {
  return validateHostResumeInstructionEnvelope(parseJsonText(text, "HostResumeInstructionEnvelope"));
}

export function parseHostResumeResponseEnvelopeText(text: string, sessionData: unknown): HostResumeResponseEnvelope {
  return validateHostResumeResponseEnvelope(parseJsonText(text, "HostResumeResponseEnvelope"), sessionData);
}

export function parseHostResumeProtocolResultText(text: string): HostResumeProtocolResult {
  return validateHostResumeProtocolResult(parseJsonText(text, "HostResumeProtocolResult"));
}

export function projectHostResumeProtocolResult(
  sessionData: unknown,
  responseData: unknown
): HostResumeProtocolResult {
  const session = validateHostResumeSessionEnvelope(sessionData);
  const response = validateHostResumeResponseEnvelope(responseData, session);
  const satisfiedInstructionIds = uniqueInOrder(
    response.items.filter((item) => item.itemStatus === "satisfied").map((item) => item.instructionId)
  );
  const declinedInstructionIds = uniqueInOrder(
    response.items.filter((item) => item.itemStatus === "declined").map((item) => item.instructionId)
  );
  const blockedInstructionIds = uniqueInOrder(
    response.items.filter((item) => item.itemStatus === "blocked").map((item) => item.instructionId)
  );
  const closedInstructionIds = new Set([
    ...satisfiedInstructionIds,
    ...declinedInstructionIds,
    ...blockedInstructionIds
  ]);
  const remainingInstructionIds = session.instructionIds.filter((instructionId) => !closedInstructionIds.has(instructionId));
  let status: HostResumeProtocolResultStatus = "resume_partial";
  if (satisfiedInstructionIds.length === session.instructionIds.length) {
    status = "resume_completed";
  } else if (blockedInstructionIds.length > 0) {
    status = "resume_blocked";
  } else if (response.items.length > 0 && response.items.every((item) => item.itemStatus === "declined")) {
    status = "resume_declined";
  }

  return validateHostResumeProtocolResult({
    contract: HOST_RESUME_PROTOCOL_CONTRACT_NAME,
    version: PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_PROTOCOL_VERSION,
    resultId: `host_resume_protocol_result_${response.responseId}`,
    responseId: response.responseId,
    status,
    satisfiedInstructionIds,
    remainingInstructionIds,
    declinedInstructionIds,
    blockedInstructionIds,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  });
}

export function auditHostResumeResponseConsistency(
  sessionData: unknown,
  responseData: unknown
): HostResumeResponseConsistencyAuditResult {
  const session = validateHostResumeSessionEnvelope(sessionData);
  const response = validateHostResumeResponseEnvelope(responseData, session);
  const observedItemStatuses = uniqueInOrder(response.items.map((item) => item.itemStatus)) as HostResumeResponseItemStatus[];
  const satisfiedInstructionIds = uniqueInOrder(
    response.items.filter((item) => item.itemStatus === "satisfied").map((item) => item.instructionId)
  );
  const partiallySatisfiedInstructionIds = uniqueInOrder(
    response.items.filter((item) => item.itemStatus === "partially_satisfied").map((item) => item.instructionId)
  );
  const blockedInstructionIds = uniqueInOrder(
    response.items.filter((item) => item.itemStatus === "blocked").map((item) => item.instructionId)
  );
  const declinedInstructionIds = uniqueInOrder(
    response.items.filter((item) => item.itemStatus === "declined").map((item) => item.instructionId)
  );
  const satisfiedSet = new Set(satisfiedInstructionIds);
  const allInstructionsSatisfied = session.instructionIds.every((instructionId) => satisfiedSet.has(instructionId));
  const inconsistentInstructionIds = new Set<string>();
  const notes: string[] = [];

  if (response.responseStatus === "completed" && !allInstructionsSatisfied) {
    for (const instructionId of session.instructionIds) {
      if (!satisfiedSet.has(instructionId)) inconsistentInstructionIds.add(instructionId);
    }
    notes.push("completed responseStatus requires every session instruction to be satisfied");
  }

  if (
    response.responseStatus === "partially_completed" &&
    satisfiedInstructionIds.length === 0 &&
    partiallySatisfiedInstructionIds.length === 0
  ) {
    for (const instructionId of session.instructionIds) inconsistentInstructionIds.add(instructionId);
    notes.push("partially_completed responseStatus requires a satisfied or partially_satisfied item");
  }

  if (response.responseStatus === "declined" && (satisfiedInstructionIds.length > 0 || blockedInstructionIds.length > 0)) {
    for (const instructionId of satisfiedInstructionIds) inconsistentInstructionIds.add(instructionId);
    for (const instructionId of blockedInstructionIds) inconsistentInstructionIds.add(instructionId);
    notes.push("declined responseStatus must not include satisfied or blocked items");
  }

  if (response.responseStatus === "blocked") {
    if (blockedInstructionIds.length === 0) {
      for (const instructionId of response.respondedInstructionIds) inconsistentInstructionIds.add(instructionId);
      notes.push("blocked responseStatus requires at least one blocked item");
    }
    if (allInstructionsSatisfied) {
      for (const instructionId of session.instructionIds) inconsistentInstructionIds.add(instructionId);
      notes.push("blocked responseStatus must not also satisfy every session instruction");
    }
  }

  return {
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_HOST_RESUME_RESPONSE_CONSISTENCY_AUDIT_VERSION,
    status: inconsistentInstructionIds.size === 0 ? "passed" : "failed",
    responseId: response.responseId,
    resumeSessionId: response.resumeSessionId,
    responseStatus: response.responseStatus,
    observedItemStatuses,
    inconsistentInstructionIds: uniqueInOrder([...inconsistentInstructionIds]),
    notes,
    currentBehaviorUnchanged: true,
    proofSurfaceBehaviorUnchanged: true,
    noRuntimeProofBehavior: true
  };
}
