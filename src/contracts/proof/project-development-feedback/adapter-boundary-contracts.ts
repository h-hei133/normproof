import {
  HOST_FEEDBACK_CONTRACT_VERSION,
  validateGateFeedbackPacket,
  validateHostStepRequest,
  type GateFeedbackPacket,
  type HostStepEvidenceAuthority,
  type HostStepRequest
} from "../host-feedback-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION
} from "../project-development-feedback-profile-contracts.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION = "0.51";

export type HostFeedbackSessionStatus = "open" | "terminal" | "abandoned";
export type HostFeedbackEvidencePointerStatus = "present" | "missing" | "unavailable";

export type HostFeedbackSession = {
  boundaryVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION;
  sessionId: string;
  runId: string;
  loopId: string;
  profileId: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID;
  profileVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION;
  hostFeedbackContractVersion: typeof HOST_FEEDBACK_CONTRACT_VERSION;
  status: HostFeedbackSessionStatus;
  createdAt: string;
  noRuntimeProofBehavior: true;
};

export type HostFeedbackEvidencePointer = {
  evidenceId: string;
  kind: string;
  authority: HostStepEvidenceAuthority;
  present: boolean;
  status: HostFeedbackEvidencePointerStatus;
  compactSummary: string;
  rawContentAllowed: false;
};

export type HostFeedbackStepSubmission = {
  boundaryVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION;
  submissionId: string;
  sessionId: string;
  submissionIndex: number;
  request: HostStepRequest;
  evidencePointers: HostFeedbackEvidencePointer[];
  createdAt: string;
  noRuntimeProofBehavior: true;
};

export type HostFeedbackStepResult = {
  boundaryVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION;
  resultId: string;
  sessionId: string;
  submissionId: string;
  submissionIndex: number;
  packet: GateFeedbackPacket;
  terminal: boolean;
  resumeAllowed: boolean;
  requiredEvidenceBeforeRetry: string[];
  createdAt: string;
  noRuntimeProofBehavior: true;
};

export type HostFeedbackRetrySubmission = {
  boundaryVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION;
  retrySubmissionId: string;
  sessionId: string;
  previousResultId: string;
  submission: HostFeedbackStepSubmission;
  satisfiesEvidenceIds: string[];
  createdAt: string;
  noRuntimeProofBehavior: true;
};

const SESSION_KEYS = new Set([
  "boundaryVersion",
  "sessionId",
  "runId",
  "loopId",
  "profileId",
  "profileVersion",
  "hostFeedbackContractVersion",
  "status",
  "createdAt",
  "noRuntimeProofBehavior"
]);
const EVIDENCE_POINTER_KEYS = new Set(["evidenceId", "kind", "authority", "present", "status", "compactSummary", "rawContentAllowed"]);
const STEP_SUBMISSION_KEYS = new Set([
  "boundaryVersion",
  "submissionId",
  "sessionId",
  "submissionIndex",
  "request",
  "evidencePointers",
  "createdAt",
  "noRuntimeProofBehavior"
]);
const STEP_RESULT_KEYS = new Set([
  "boundaryVersion",
  "resultId",
  "sessionId",
  "submissionId",
  "submissionIndex",
  "packet",
  "terminal",
  "resumeAllowed",
  "requiredEvidenceBeforeRetry",
  "createdAt",
  "noRuntimeProofBehavior"
]);
const RETRY_SUBMISSION_KEYS = new Set([
  "boundaryVersion",
  "retrySubmissionId",
  "sessionId",
  "previousResultId",
  "submission",
  "satisfiesEvidenceIds",
  "createdAt",
  "noRuntimeProofBehavior"
]);

const VALID_SESSION_STATUSES: ReadonlySet<string> = new Set(["open", "terminal", "abandoned"]);
const VALID_AUTHORITIES: ReadonlySet<string> = new Set(["A0", "A1", "A2", "A3", "A4"]);
const VALID_POINTER_STATUSES: ReadonlySet<string> = new Set(["present", "missing", "unavailable"]);
const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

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

function rejectUnknown(obj: Record<string, unknown>, allowed: ReadonlySet<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name} unknown field: ${key}`);
  }
}

function requireObj(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${name} must be an object`);
  return value as Record<string, unknown>;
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

function requireInteger(value: unknown, name: string): number {
  if (typeof value !== "number") throw new Error(`${name} must be a number`);
  if (!Number.isFinite(value)) throw new Error(`${name} must be finite`);
  if (!Number.isInteger(value)) throw new Error(`${name} must be an integer`);
  if (value < 0) throw new Error(`${name} must be non-negative`);
  return value;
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
  if (!ISO_TIMESTAMP_WITH_TZ.test(str)) {
    throw new Error(`${name} must be an ISO timestamp string with a timezone marker`);
  }
  return str;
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

function assertBoundaryVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION {
  const version = requireStr(value, `${name}.boundaryVersion`);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION) {
    throw new Error(`${name}.boundaryVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_ADAPTER_BOUNDARY_VERSION;
}

function assertCompactEnvelope(value: unknown, name: string): void {
  const json = JSON.stringify(value);
  if (json.length > 100_000) throw new Error(`${name} must be compact`);
  rejectSentinels(json, name);
}

function sameIds(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((item, index) => item === right[index]);
}

function assertEvidencePointerCoverage(submission: HostFeedbackStepSubmission): void {
  const expected = new Map(submission.request.evidenceSummary.map((entry) => [entry.evidenceId, entry]));
  for (const entry of submission.request.evidenceSummary) {
    if (!submission.evidencePointers.some((pointer) => pointer.evidenceId === entry.evidenceId)) {
      throw new Error(`HostFeedbackStepSubmission.evidencePointers missing pointer for ${entry.evidenceId}`);
    }
  }
  for (const pointer of submission.evidencePointers) {
    const entry = expected.get(pointer.evidenceId);
    if (!entry) throw new Error(`HostFeedbackStepSubmission.evidencePointers unexpected pointer for ${pointer.evidenceId}`);
    if (pointer.present !== entry.present) {
      throw new Error(`HostFeedbackStepSubmission.evidencePointers present mismatch for ${pointer.evidenceId}`);
    }
    if ((entry.status === "present" || entry.status === "missing") && pointer.status !== entry.status) {
      throw new Error(`HostFeedbackStepSubmission.evidencePointers status mismatch for ${pointer.evidenceId}`);
    }
    if (pointer.authority !== entry.authority) {
      throw new Error(`HostFeedbackStepSubmission.evidencePointers authority mismatch for ${pointer.evidenceId}`);
    }
    if (pointer.kind !== entry.sourceKind) {
      throw new Error(`HostFeedbackStepSubmission.evidencePointers kind mismatch for ${pointer.evidenceId}`);
    }
  }
}

export function validateHostFeedbackSession(data: unknown): HostFeedbackSession {
  const obj = requireObj(data, "HostFeedbackSession");
  rejectUnknown(obj, SESSION_KEYS, "HostFeedbackSession");
  const profileId = requireCompactId(obj.profileId, "HostFeedbackSession.profileId");
  if (profileId !== PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID) {
    throw new Error(`HostFeedbackSession.profileId must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID}`);
  }
  const profileVersion = requireStr(obj.profileVersion, "HostFeedbackSession.profileVersion");
  if (profileVersion !== PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION) {
    throw new Error(`HostFeedbackSession.profileVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION}`);
  }
  const hostFeedbackContractVersion = requireStr(obj.hostFeedbackContractVersion, "HostFeedbackSession.hostFeedbackContractVersion");
  if (hostFeedbackContractVersion !== HOST_FEEDBACK_CONTRACT_VERSION) {
    throw new Error(`HostFeedbackSession.hostFeedbackContractVersion must be ${HOST_FEEDBACK_CONTRACT_VERSION}`);
  }
  const session: HostFeedbackSession = {
    boundaryVersion: assertBoundaryVersion(obj.boundaryVersion, "HostFeedbackSession"),
    sessionId: requireCompactId(obj.sessionId, "HostFeedbackSession.sessionId"),
    runId: requireCompactId(obj.runId, "HostFeedbackSession.runId"),
    loopId: requireCompactId(obj.loopId, "HostFeedbackSession.loopId"),
    profileId: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
    profileVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
    hostFeedbackContractVersion: HOST_FEEDBACK_CONTRACT_VERSION,
    status: requireEnum<HostFeedbackSessionStatus>(obj.status, VALID_SESSION_STATUSES, "HostFeedbackSession.status"),
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "HostFeedbackSession.createdAt"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "HostFeedbackSession.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(session, "HostFeedbackSession");
  return session;
}

export function validateHostFeedbackEvidencePointer(data: unknown): HostFeedbackEvidencePointer {
  const obj = requireObj(data, "HostFeedbackEvidencePointer");
  rejectUnknown(obj, EVIDENCE_POINTER_KEYS, "HostFeedbackEvidencePointer");
  const pointer: HostFeedbackEvidencePointer = {
    evidenceId: requireCompactId(obj.evidenceId, "HostFeedbackEvidencePointer.evidenceId"),
    kind: requireCompactId(obj.kind, "HostFeedbackEvidencePointer.kind"),
    authority: requireEnum<HostStepEvidenceAuthority>(obj.authority, VALID_AUTHORITIES, "HostFeedbackEvidencePointer.authority"),
    present: requireBool(obj.present, "HostFeedbackEvidencePointer.present"),
    status: requireEnum<HostFeedbackEvidencePointerStatus>(obj.status, VALID_POINTER_STATUSES, "HostFeedbackEvidencePointer.status"),
    compactSummary: requireCompactText(obj.compactSummary, "HostFeedbackEvidencePointer.compactSummary"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "HostFeedbackEvidencePointer.rawContentAllowed")
  };
  if (pointer.present && pointer.status !== "present") {
    throw new Error("HostFeedbackEvidencePointer present true requires status present");
  }
  if (!pointer.present && pointer.status === "present") {
    throw new Error("HostFeedbackEvidencePointer present false requires status missing or unavailable");
  }
  assertCompactEnvelope(pointer, "HostFeedbackEvidencePointer");
  return pointer;
}

export function validateHostFeedbackStepSubmission(data: unknown, session?: HostFeedbackSession): HostFeedbackStepSubmission {
  const obj = requireObj(data, "HostFeedbackStepSubmission");
  rejectUnknown(obj, STEP_SUBMISSION_KEYS, "HostFeedbackStepSubmission");
  if (!Array.isArray(obj.evidencePointers)) throw new Error("HostFeedbackStepSubmission.evidencePointers must be array");
  const request = validateHostStepRequest(obj.request);
  const evidencePointers = obj.evidencePointers.map((entry, index) => {
    try {
      return validateHostFeedbackEvidencePointer(entry);
    } catch (error) {
      throw new Error(`HostFeedbackStepSubmission.evidencePointers[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  rejectDuplicateIds(evidencePointers.map((pointer) => pointer.evidenceId), "HostFeedbackStepSubmission.evidencePointers");
  const submission: HostFeedbackStepSubmission = {
    boundaryVersion: assertBoundaryVersion(obj.boundaryVersion, "HostFeedbackStepSubmission"),
    submissionId: requireCompactId(obj.submissionId, "HostFeedbackStepSubmission.submissionId"),
    sessionId: requireCompactId(obj.sessionId, "HostFeedbackStepSubmission.sessionId"),
    submissionIndex: requireInteger(obj.submissionIndex, "HostFeedbackStepSubmission.submissionIndex"),
    request,
    evidencePointers,
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "HostFeedbackStepSubmission.createdAt"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "HostFeedbackStepSubmission.noRuntimeProofBehavior")
  };
  if (session) {
    if (submission.sessionId !== session.sessionId) throw new Error("HostFeedbackStepSubmission.sessionId must match session");
    if (submission.request.runId !== session.runId) throw new Error("HostFeedbackStepSubmission request.runId must match session.runId");
    if (submission.request.loopId !== session.loopId) throw new Error("HostFeedbackStepSubmission request.loopId must match session.loopId");
    assertEvidencePointerCoverage(submission);
  }
  assertCompactEnvelope(submission, "HostFeedbackStepSubmission");
  return submission;
}

export function validateHostFeedbackStepResult(
  data: unknown,
  session?: HostFeedbackSession,
  submission?: HostFeedbackStepSubmission
): HostFeedbackStepResult {
  const obj = requireObj(data, "HostFeedbackStepResult");
  rejectUnknown(obj, STEP_RESULT_KEYS, "HostFeedbackStepResult");
  const packet = validateGateFeedbackPacket(obj.packet);
  const requiredEvidenceBeforeRetry = requireCompactIdArray(
    obj.requiredEvidenceBeforeRetry,
    "HostFeedbackStepResult.requiredEvidenceBeforeRetry"
  );
  const result: HostFeedbackStepResult = {
    boundaryVersion: assertBoundaryVersion(obj.boundaryVersion, "HostFeedbackStepResult"),
    resultId: requireCompactId(obj.resultId, "HostFeedbackStepResult.resultId"),
    sessionId: requireCompactId(obj.sessionId, "HostFeedbackStepResult.sessionId"),
    submissionId: requireCompactId(obj.submissionId, "HostFeedbackStepResult.submissionId"),
    submissionIndex: requireInteger(obj.submissionIndex, "HostFeedbackStepResult.submissionIndex"),
    packet,
    terminal: requireBool(obj.terminal, "HostFeedbackStepResult.terminal"),
    resumeAllowed: requireBool(obj.resumeAllowed, "HostFeedbackStepResult.resumeAllowed"),
    requiredEvidenceBeforeRetry,
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "HostFeedbackStepResult.createdAt"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "HostFeedbackStepResult.noRuntimeProofBehavior")
  };
  if (!sameIds(result.requiredEvidenceBeforeRetry, packet.resumePolicy.requiredEvidenceBeforeRetry)) {
    throw new Error("HostFeedbackStepResult.requiredEvidenceBeforeRetry must match packet resumePolicy");
  }
  if (result.resumeAllowed !== packet.resumePolicy.resumeAllowed) {
    throw new Error("HostFeedbackStepResult.resumeAllowed must match packet resumePolicy");
  }
  const expectedTerminal = packet.status === "continue_allowed" || packet.status === "blocked";
  if (result.terminal !== expectedTerminal) {
    throw new Error("HostFeedbackStepResult terminal invariant mismatch");
  }
  if (session) {
    if (result.sessionId !== session.sessionId) throw new Error("HostFeedbackStepResult.sessionId must match session");
    if (result.packet.runId !== session.runId) throw new Error("HostFeedbackStepResult packet.runId must match session.runId");
    if (result.packet.loopId !== session.loopId) throw new Error("HostFeedbackStepResult packet.loopId must match session.loopId");
  }
  if (submission) {
    if (result.sessionId !== submission.sessionId) {
      throw new Error("HostFeedbackStepResult.sessionId must match submission");
    }
    if (result.submissionId !== submission.submissionId) throw new Error("HostFeedbackStepResult.submissionId must match submission");
    if (result.submissionIndex !== submission.submissionIndex) {
      throw new Error("HostFeedbackStepResult.submissionIndex must match submission");
    }
    if (result.packet.requestId !== submission.request.requestId) {
      throw new Error("HostFeedbackStepResult packet.requestId must match submission requestId");
    }
    if (result.packet.runId !== submission.request.runId) {
      throw new Error("HostFeedbackStepResult packet.runId must match submission request runId");
    }
    if (result.packet.loopId !== submission.request.loopId) {
      throw new Error("HostFeedbackStepResult packet.loopId must match submission request loopId");
    }
  }
  assertCompactEnvelope(result, "HostFeedbackStepResult");
  return result;
}

export function validateHostFeedbackRetrySubmission(
  data: unknown,
  session?: HostFeedbackSession,
  previousResult?: HostFeedbackStepResult
): HostFeedbackRetrySubmission {
  const obj = requireObj(data, "HostFeedbackRetrySubmission");
  rejectUnknown(obj, RETRY_SUBMISSION_KEYS, "HostFeedbackRetrySubmission");
  const retrySessionId = requireCompactId(obj.sessionId, "HostFeedbackRetrySubmission.sessionId");
  const scopedSession = session && session.sessionId === retrySessionId ? session : undefined;
  const submission = validateHostFeedbackStepSubmission(obj.submission, scopedSession);
  const satisfiesEvidenceIds = requireCompactIdArray(obj.satisfiesEvidenceIds, "HostFeedbackRetrySubmission.satisfiesEvidenceIds");
  rejectDuplicateIds(satisfiesEvidenceIds, "HostFeedbackRetrySubmission.satisfiesEvidenceIds");
  const retry: HostFeedbackRetrySubmission = {
    boundaryVersion: assertBoundaryVersion(obj.boundaryVersion, "HostFeedbackRetrySubmission"),
    retrySubmissionId: requireCompactId(obj.retrySubmissionId, "HostFeedbackRetrySubmission.retrySubmissionId"),
    sessionId: retrySessionId,
    previousResultId: requireCompactId(obj.previousResultId, "HostFeedbackRetrySubmission.previousResultId"),
    submission,
    satisfiesEvidenceIds,
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "HostFeedbackRetrySubmission.createdAt"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "HostFeedbackRetrySubmission.noRuntimeProofBehavior")
  };
  if (session && retry.sessionId !== session.sessionId) throw new Error("HostFeedbackRetrySubmission.sessionId must match session");
  if (retry.submission.sessionId !== retry.sessionId) throw new Error("HostFeedbackRetrySubmission submission.sessionId must match retry sessionId");
  if (previousResult) {
    if (retry.sessionId !== previousResult.sessionId) {
      throw new Error("HostFeedbackRetrySubmission.sessionId must match previous result");
    }
    if (retry.previousResultId !== previousResult.resultId) {
      throw new Error("HostFeedbackRetrySubmission.previousResultId must match previous result");
    }
    const allowed = new Set(previousResult.requiredEvidenceBeforeRetry);
    for (const evidenceId of retry.satisfiesEvidenceIds) {
      if (!allowed.has(evidenceId)) {
        throw new Error(`HostFeedbackRetrySubmission satisfiesEvidenceIds not required by previous result: ${evidenceId}`);
      }
    }
    if (retry.submission.request.runId !== previousResult.packet.runId) {
      throw new Error("HostFeedbackRetrySubmission submission request.runId must match previous result packet.runId");
    }
    if (retry.submission.request.loopId !== previousResult.packet.loopId) {
      throw new Error("HostFeedbackRetrySubmission submission request.loopId must match previous result packet.loopId");
    }
  }
  assertCompactEnvelope(retry, "HostFeedbackRetrySubmission");
  return retry;
}

function parseJsonText(text: string, name: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${name} must be valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function parseHostFeedbackSessionText(text: string): HostFeedbackSession {
  return validateHostFeedbackSession(parseJsonText(text, "HostFeedbackSession"));
}

export function parseHostFeedbackStepSubmissionText(text: string, session?: HostFeedbackSession): HostFeedbackStepSubmission {
  return validateHostFeedbackStepSubmission(parseJsonText(text, "HostFeedbackStepSubmission"), session);
}

export function parseHostFeedbackStepResultText(
  text: string,
  session?: HostFeedbackSession,
  submission?: HostFeedbackStepSubmission
): HostFeedbackStepResult {
  return validateHostFeedbackStepResult(parseJsonText(text, "HostFeedbackStepResult"), session, submission);
}

export function parseHostFeedbackRetrySubmissionText(
  text: string,
  session?: HostFeedbackSession,
  previousResult?: HostFeedbackStepResult
): HostFeedbackRetrySubmission {
  return validateHostFeedbackRetrySubmission(parseJsonText(text, "HostFeedbackRetrySubmission"), session, previousResult);
}
