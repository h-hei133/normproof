import {
  HOST_FEEDBACK_CONTRACT_VERSION,
  validateGateFeedbackPacket,
  type GateFeedbackPacket
} from "../../host-feedback-contracts.js";
import {
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
  PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION
} from "../../project-development-feedback-profile-contracts.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION = "0.68" as const;

export type ContextBudgetCurrentLevel =
  | "proof-runtime"
  | "contract-level"
  | "test-harness"
  | "metadata-only"
  | "source-pack"
  | "documentation-lock";

export type ContextStableMode = "reference-only";
export type ContextDeltaMode = "compact-delta";
export type FeedbackDeltaKind = "initial-delta" | "retry-delta";

export type ContextBudgetPolicy = {
  policyId: string;
  currentLevel: ContextBudgetCurrentLevel;
  stableContextMode: ContextStableMode;
  deltaMode: ContextDeltaMode;
  maxCompactBytes: number;
  rawContentAllowed: boolean;
  noRuntimeProofBehavior: boolean;
};

export type StableContextReference = {
  stableContextId: string;
  profileId: string;
  profileVersion: string;
  hostFeedbackContractVersion: string;
  referencedContextIds: string[];
};

export type FeedbackDeltaSummary = {
  deltaId: string;
  deltaKind: FeedbackDeltaKind;
  previousPacketId?: string;
  currentPacketId: string;
  requestId: string;
  runId: string;
  loopId: string;
  stepIndex: number;
  openObligationIds: string[];
  changedEvidenceIds: string[];
  repairInstructionIds: string[];
  omittedContextNoteIds: string[];
};

export type OmittedContextNote = {
  noteId: string;
  reasonCode: string;
  summary: string;
  estimatedBytes: number;
};

export type ProjectDevelopmentFeedbackContextPacket = {
  contextBudgetVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION;
  contextPacketId: string;
  createdAt: string;
  policy: ContextBudgetPolicy;
  stableContext: StableContextReference;
  delta: FeedbackDeltaSummary;
  omittedContextNotes: OmittedContextNote[];
  rawContentAllowed: boolean;
  noRuntimeProofBehavior: boolean;
};

export type ProjectDevelopmentFeedbackContextPacketBuildInput = {
  contextBudgetVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION;
  gateFeedbackPacket: GateFeedbackPacket;
  contextPacketId: string;
  stableContextId: string;
  profileId: string;
  profileVersion: string;
  deltaKind: FeedbackDeltaKind;
  previousPacketId?: string;
  stepIndex: number;
  changedEvidenceIds: string[];
  omittedContextNotes: OmittedContextNote[];
  maxCompactBytes: number;
  createdAt: string;
};

const PACKET_KEYS = new Set([
  "contextBudgetVersion",
  "contextPacketId",
  "createdAt",
  "policy",
  "stableContext",
  "delta",
  "omittedContextNotes",
  "rawContentAllowed",
  "noRuntimeProofBehavior"
]);
const POLICY_KEYS = new Set([
  "policyId",
  "currentLevel",
  "stableContextMode",
  "deltaMode",
  "maxCompactBytes",
  "rawContentAllowed",
  "noRuntimeProofBehavior"
]);
const STABLE_CONTEXT_KEYS = new Set([
  "stableContextId",
  "profileId",
  "profileVersion",
  "hostFeedbackContractVersion",
  "referencedContextIds"
]);
const DELTA_KEYS = new Set([
  "deltaId",
  "deltaKind",
  "previousPacketId",
  "currentPacketId",
  "requestId",
  "runId",
  "loopId",
  "stepIndex",
  "openObligationIds",
  "changedEvidenceIds",
  "repairInstructionIds",
  "omittedContextNoteIds"
]);
const OMITTED_NOTE_KEYS = new Set(["noteId", "reasonCode", "summary", "estimatedBytes"]);

const VALID_LEVELS: ReadonlySet<string> = new Set([
  "proof-runtime",
  "contract-level",
  "test-harness",
  "metadata-only",
  "source-pack",
  "documentation-lock"
]);
const VALID_DELTA_KINDS: ReadonlySet<string> = new Set(["initial-delta", "retry-delta"]);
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

function requireIsoTimestampWithTz(value: unknown, name: string): string {
  const text = requireStr(value, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(text)) throw new Error(`${name} must be an ISO timestamp string with a timezone marker`);
  return text;
}

function requireInteger(value: unknown, name: string): number {
  if (typeof value !== "number") throw new Error(`${name} must be a number`);
  if (!Number.isFinite(value)) throw new Error(`${name} must be finite`);
  if (!Number.isInteger(value)) throw new Error(`${name} must be an integer`);
  if (value < 0) throw new Error(`${name} must be non-negative`);
  return value;
}

function requirePositiveInteger(value: unknown, name: string): number {
  const integer = requireInteger(value, name);
  if (integer === 0) throw new Error(`${name} must be positive`);
  return integer;
}

function requireFalse(value: unknown, name: string): false {
  if (value !== false) throw new Error(`${name} must be false`);
  return false;
}

function requireTrue(value: unknown, name: string): true {
  if (value !== true) throw new Error(`${name} must be true`);
  return true;
}

function requireEnum<T extends string>(value: unknown, allowed: ReadonlySet<string>, name: string): T {
  const item = requireStr(value, name);
  if (!allowed.has(item)) throw new Error(`${name} must be one of ${[...allowed].join(", ")}`);
  return item as T;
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

function validatePolicy(value: unknown): ContextBudgetPolicy {
  const obj = requireObj(value, "ProjectDevelopmentFeedbackContextPacket.policy");
  rejectUnknown(obj, POLICY_KEYS, "ProjectDevelopmentFeedbackContextPacket.policy");
  const stableContextMode = requireStr(obj.stableContextMode, "ProjectDevelopmentFeedbackContextPacket.policy.stableContextMode");
  if (stableContextMode !== "reference-only") {
    throw new Error("ProjectDevelopmentFeedbackContextPacket.policy.stableContextMode must be reference-only");
  }
  const deltaMode = requireStr(obj.deltaMode, "ProjectDevelopmentFeedbackContextPacket.policy.deltaMode");
  if (deltaMode !== "compact-delta") {
    throw new Error("ProjectDevelopmentFeedbackContextPacket.policy.deltaMode must be compact-delta");
  }
  return {
    policyId: requireCompactId(obj.policyId, "ProjectDevelopmentFeedbackContextPacket.policy.policyId"),
    currentLevel: requireEnum<ContextBudgetCurrentLevel>(
      obj.currentLevel,
      VALID_LEVELS,
      "ProjectDevelopmentFeedbackContextPacket.policy.currentLevel"
    ),
    stableContextMode,
    deltaMode,
    maxCompactBytes: requirePositiveInteger(obj.maxCompactBytes, "ProjectDevelopmentFeedbackContextPacket.policy.maxCompactBytes"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProjectDevelopmentFeedbackContextPacket.policy.rawContentAllowed"),
    noRuntimeProofBehavior: requireTrue(
      obj.noRuntimeProofBehavior,
      "ProjectDevelopmentFeedbackContextPacket.policy.noRuntimeProofBehavior"
    )
  };
}

function validateStableContext(value: unknown): StableContextReference {
  const obj = requireObj(value, "ProjectDevelopmentFeedbackContextPacket.stableContext");
  rejectUnknown(obj, STABLE_CONTEXT_KEYS, "ProjectDevelopmentFeedbackContextPacket.stableContext");
  const referencedContextIds = requireCompactIdArray(
    obj.referencedContextIds,
    "ProjectDevelopmentFeedbackContextPacket.stableContext.referencedContextIds"
  );
  rejectDuplicateIds(referencedContextIds, "ProjectDevelopmentFeedbackContextPacket.stableContext.referencedContextIds");
  const profileId = requireCompactId(obj.profileId, "ProjectDevelopmentFeedbackContextPacket.stableContext.profileId");
  if (profileId !== PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID) {
    throw new Error(`ProjectDevelopmentFeedbackContextPacket.stableContext.profileId must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID}`);
  }
  const profileVersion = requireStr(obj.profileVersion, "ProjectDevelopmentFeedbackContextPacket.stableContext.profileVersion");
  if (profileVersion !== PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION) {
    throw new Error(
      `ProjectDevelopmentFeedbackContextPacket.stableContext.profileVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION}`
    );
  }
  const hostFeedbackContractVersion = requireStr(
    obj.hostFeedbackContractVersion,
    "ProjectDevelopmentFeedbackContextPacket.stableContext.hostFeedbackContractVersion"
  );
  if (hostFeedbackContractVersion !== HOST_FEEDBACK_CONTRACT_VERSION) {
    throw new Error(
      `ProjectDevelopmentFeedbackContextPacket.stableContext.hostFeedbackContractVersion must be ${HOST_FEEDBACK_CONTRACT_VERSION}`
    );
  }
  return {
    stableContextId: requireCompactId(obj.stableContextId, "ProjectDevelopmentFeedbackContextPacket.stableContext.stableContextId"),
    profileId,
    profileVersion,
    hostFeedbackContractVersion,
    referencedContextIds
  };
}

function validateDelta(value: unknown): FeedbackDeltaSummary {
  const obj = requireObj(value, "ProjectDevelopmentFeedbackContextPacket.delta");
  rejectUnknown(obj, DELTA_KEYS, "ProjectDevelopmentFeedbackContextPacket.delta");
  const deltaKind = requireEnum<FeedbackDeltaKind>(obj.deltaKind, VALID_DELTA_KINDS, "ProjectDevelopmentFeedbackContextPacket.delta.deltaKind");
  const previousPacketId = obj.previousPacketId === undefined
    ? undefined
    : requireCompactId(obj.previousPacketId, "ProjectDevelopmentFeedbackContextPacket.delta.previousPacketId");
  if (deltaKind === "retry-delta" && previousPacketId === undefined) {
    throw new Error("ProjectDevelopmentFeedbackContextPacket.delta.previousPacketId is required for retry-delta");
  }
  const openObligationIds = requireCompactIdArray(
    obj.openObligationIds,
    "ProjectDevelopmentFeedbackContextPacket.delta.openObligationIds"
  );
  const changedEvidenceIds = requireCompactIdArray(
    obj.changedEvidenceIds,
    "ProjectDevelopmentFeedbackContextPacket.delta.changedEvidenceIds"
  );
  const repairInstructionIds = requireCompactIdArray(
    obj.repairInstructionIds,
    "ProjectDevelopmentFeedbackContextPacket.delta.repairInstructionIds"
  );
  const omittedContextNoteIds = requireCompactIdArray(
    obj.omittedContextNoteIds,
    "ProjectDevelopmentFeedbackContextPacket.delta.omittedContextNoteIds"
  );
  rejectDuplicateIds(openObligationIds, "ProjectDevelopmentFeedbackContextPacket.delta.openObligationIds");
  rejectDuplicateIds(changedEvidenceIds, "ProjectDevelopmentFeedbackContextPacket.delta.changedEvidenceIds");
  rejectDuplicateIds(repairInstructionIds, "ProjectDevelopmentFeedbackContextPacket.delta.repairInstructionIds");
  rejectDuplicateIds(omittedContextNoteIds, "ProjectDevelopmentFeedbackContextPacket.delta.omittedContextNoteIds");
  return {
    deltaId: requireCompactId(obj.deltaId, "ProjectDevelopmentFeedbackContextPacket.delta.deltaId"),
    deltaKind,
    ...(previousPacketId === undefined ? {} : { previousPacketId }),
    currentPacketId: requireCompactId(obj.currentPacketId, "ProjectDevelopmentFeedbackContextPacket.delta.currentPacketId"),
    requestId: requireCompactId(obj.requestId, "ProjectDevelopmentFeedbackContextPacket.delta.requestId"),
    runId: requireCompactId(obj.runId, "ProjectDevelopmentFeedbackContextPacket.delta.runId"),
    loopId: requireCompactId(obj.loopId, "ProjectDevelopmentFeedbackContextPacket.delta.loopId"),
    stepIndex: requireInteger(obj.stepIndex, "ProjectDevelopmentFeedbackContextPacket.delta.stepIndex"),
    openObligationIds,
    changedEvidenceIds,
    repairInstructionIds,
    omittedContextNoteIds
  };
}

function validateOmittedContextNote(value: unknown, index: number): OmittedContextNote {
  const obj = requireObj(value, `ProjectDevelopmentFeedbackContextPacket.omittedContextNotes[${index}]`);
  rejectUnknown(obj, OMITTED_NOTE_KEYS, `ProjectDevelopmentFeedbackContextPacket.omittedContextNotes[${index}]`);
  return {
    noteId: requireCompactId(obj.noteId, `ProjectDevelopmentFeedbackContextPacket.omittedContextNotes[${index}].noteId`),
    reasonCode: requireCompactId(obj.reasonCode, `ProjectDevelopmentFeedbackContextPacket.omittedContextNotes[${index}].reasonCode`),
    summary: requireCompactText(obj.summary, `ProjectDevelopmentFeedbackContextPacket.omittedContextNotes[${index}].summary`),
    estimatedBytes: requireInteger(obj.estimatedBytes, `ProjectDevelopmentFeedbackContextPacket.omittedContextNotes[${index}].estimatedBytes`)
  };
}

function assertNoteReferences(packet: ProjectDevelopmentFeedbackContextPacket): void {
  const noteIds = new Set(packet.omittedContextNotes.map((note) => note.noteId));
  for (const noteId of packet.delta.omittedContextNoteIds) {
    if (!noteIds.has(noteId)) {
      throw new Error(`ProjectDevelopmentFeedbackContextPacket.delta.omittedContextNoteIds references unknown note: ${noteId}`);
    }
  }
}

export function validateProjectDevelopmentFeedbackContextPacket(data: unknown): ProjectDevelopmentFeedbackContextPacket {
  const obj = requireObj(data, "ProjectDevelopmentFeedbackContextPacket");
  rejectUnknown(obj, PACKET_KEYS, "ProjectDevelopmentFeedbackContextPacket");
  const contextBudgetVersion = requireStr(obj.contextBudgetVersion, "ProjectDevelopmentFeedbackContextPacket.contextBudgetVersion");
  if (contextBudgetVersion !== PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION) {
    throw new Error(
      `ProjectDevelopmentFeedbackContextPacket.contextBudgetVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION}`
    );
  }
  if (!Array.isArray(obj.omittedContextNotes)) {
    throw new Error("ProjectDevelopmentFeedbackContextPacket.omittedContextNotes must be array");
  }
  const omittedContextNotes = obj.omittedContextNotes.map((note, index) => validateOmittedContextNote(note, index));
  rejectDuplicateIds(
    omittedContextNotes.map((note) => note.noteId),
    "ProjectDevelopmentFeedbackContextPacket.omittedContextNotes"
  );
  const packet: ProjectDevelopmentFeedbackContextPacket = {
    contextBudgetVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION,
    contextPacketId: requireCompactId(obj.contextPacketId, "ProjectDevelopmentFeedbackContextPacket.contextPacketId"),
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "ProjectDevelopmentFeedbackContextPacket.createdAt"),
    policy: validatePolicy(obj.policy),
    stableContext: validateStableContext(obj.stableContext),
    delta: validateDelta(obj.delta),
    omittedContextNotes,
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "ProjectDevelopmentFeedbackContextPacket.rawContentAllowed"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProjectDevelopmentFeedbackContextPacket.noRuntimeProofBehavior")
  };
  assertNoteReferences(packet);
  const json = JSON.stringify(packet);
  if (json.length > packet.policy.maxCompactBytes) {
    throw new Error("ProjectDevelopmentFeedbackContextPacket exceeds compact bytes budget");
  }
  rejectSentinels(json, "ProjectDevelopmentFeedbackContextPacket");
  return packet;
}

export function buildProjectDevelopmentFeedbackContextPacket(
  input: ProjectDevelopmentFeedbackContextPacketBuildInput
): ProjectDevelopmentFeedbackContextPacket {
  if (input.contextBudgetVersion !== PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION) {
    throw new Error(`contextBudgetVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION}`);
  }
  const gateFeedbackPacket = validateGateFeedbackPacket(input.gateFeedbackPacket);
  return validateProjectDevelopmentFeedbackContextPacket({
    contextBudgetVersion: PROJECT_DEVELOPMENT_FEEDBACK_CONTEXT_BUDGET_VERSION,
    contextPacketId: input.contextPacketId,
    createdAt: input.createdAt,
    policy: {
      policyId: "stable-context-delta",
      currentLevel: "contract-level",
      stableContextMode: "reference-only",
      deltaMode: "compact-delta",
      maxCompactBytes: input.maxCompactBytes,
      rawContentAllowed: false,
      noRuntimeProofBehavior: true
    },
    stableContext: {
      stableContextId: input.stableContextId,
      profileId: input.profileId,
      profileVersion: input.profileVersion,
      hostFeedbackContractVersion: HOST_FEEDBACK_CONTRACT_VERSION,
      referencedContextIds: ["profile-context"]
    },
    delta: {
      deltaId: `delta-${input.contextPacketId}`,
      deltaKind: input.deltaKind,
      ...(input.previousPacketId === undefined ? {} : { previousPacketId: input.previousPacketId }),
      currentPacketId: gateFeedbackPacket.packetId,
      requestId: gateFeedbackPacket.requestId,
      runId: gateFeedbackPacket.runId,
      loopId: gateFeedbackPacket.loopId,
      stepIndex: input.stepIndex,
      openObligationIds: [...gateFeedbackPacket.loopState.openObligationIds],
      changedEvidenceIds: [...input.changedEvidenceIds],
      repairInstructionIds: gateFeedbackPacket.repairInstructions.map((instruction) => instruction.id),
      omittedContextNoteIds: input.omittedContextNotes.map((note) => note.noteId)
    },
    omittedContextNotes: input.omittedContextNotes.map((note) => ({ ...note })),
    rawContentAllowed: false,
    noRuntimeProofBehavior: true
  });
}
