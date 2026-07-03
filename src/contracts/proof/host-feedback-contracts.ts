export const HOST_FEEDBACK_CONTRACT_NAME = "normproof.host-feedback-loop";
export const HOST_FEEDBACK_CONTRACT_VERSION = "0.44.1";

export type HostStepIntent = "progress_update" | "repair_attempt" | "finalization_attempt";
export type HostStepEvidenceAuthority = "A0" | "A1" | "A2" | "A3" | "A4";
export type HostStepEvidenceSourceKind = "filesystem" | "command" | "manifest" | "runtime" | "human" | "other";
export type HostStepEvidenceStatus = "present" | "missing" | "unreadable" | "not_checked";

export type HostStepEvidenceSummary = {
  evidenceId: string;
  present: boolean;
  authority: HostStepEvidenceAuthority;
  sourceKind: HostStepEvidenceSourceKind;
  status: HostStepEvidenceStatus;
  estimatedBytes: number;
};

export type HostStepClaimStatus = "none" | "partial" | "complete";

export type HostStepClaim = {
  completionClaimed: boolean;
  claimStatus: HostStepClaimStatus;
  summary: string;
};

export type HostStepRequest = {
  contract: typeof HOST_FEEDBACK_CONTRACT_NAME;
  version: typeof HOST_FEEDBACK_CONTRACT_VERSION;
  requestId: string;
  runId: string;
  loopId: string;
  stepIndex: number;
  intent: HostStepIntent;
  taskText: string;
  allowsMutation: boolean;
  evidenceSummary: HostStepEvidenceSummary[];
  openObligationIds: string[];
  hostClaim: HostStepClaim;
  createdAt: string;
};

export type FeedbackStatus = "continue_allowed" | "repair_required" | "human_review_required" | "blocked";
export type FeedbackSeverity = "blocking" | "warning" | "human_review" | "info";
export type GateFeedbackItemStatus = "open" | "satisfied" | "blocked" | "deferred";
export type GateFeedbackSource = "gate" | "policy" | "human_review" | "contract";

export type GateFeedbackItem = {
  id: string;
  obligationId: string;
  severity: FeedbackSeverity;
  status: GateFeedbackItemStatus;
  reasonCode: string;
  message: string;
  missingEvidenceIds: string[];
  suggestedRepairInstructionIds: string[];
  blockingUntilResolved: boolean;
  source: GateFeedbackSource;
};

export type RepairInstruction = {
  id: string;
  obligationId: string;
  instruction: string;
  expectedEvidenceIds: string[];
  allowedActions: string[];
  forbiddenActions: string[];
  resumeHint: string;
  requiresHumanApproval: boolean;
};

export type LoopStateSnapshot = {
  loopId: string;
  iteration: number;
  satisfiedObligationIds: string[];
  openObligationIds: string[];
  blockedObligationIds: string[];
  deferredObligationIds: string[];
  lastFeedbackPacketId: string;
  canFinalize: boolean;
};

export type HostResumePolicy = {
  resumeAllowed: boolean;
  nextExpectedAction: string;
  requiredEvidenceBeforeRetry: string[];
  maxRetryHint: number;
  humanApprovalRequired: boolean;
};

export type GateFeedbackPacket = {
  contract: typeof HOST_FEEDBACK_CONTRACT_NAME;
  version: typeof HOST_FEEDBACK_CONTRACT_VERSION;
  packetId: string;
  requestId: string;
  runId: string;
  loopId: string;
  status: FeedbackStatus;
  items: GateFeedbackItem[];
  repairInstructions: RepairInstruction[];
  loopState: LoopStateSnapshot;
  resumePolicy: HostResumePolicy;
  noRuntimeProofBehavior: true;
};

const REQUEST_KEYS = new Set([
  "contract",
  "version",
  "requestId",
  "runId",
  "loopId",
  "stepIndex",
  "intent",
  "taskText",
  "allowsMutation",
  "evidenceSummary",
  "openObligationIds",
  "hostClaim",
  "createdAt"
]);
const EVIDENCE_SUMMARY_KEYS = new Set(["evidenceId", "present", "authority", "sourceKind", "status", "estimatedBytes"]);
const HOST_CLAIM_KEYS = new Set(["completionClaimed", "claimStatus", "summary"]);
const PACKET_KEYS = new Set([
  "contract",
  "version",
  "packetId",
  "requestId",
  "runId",
  "loopId",
  "status",
  "items",
  "repairInstructions",
  "loopState",
  "resumePolicy",
  "noRuntimeProofBehavior"
]);
const ITEM_KEYS = new Set([
  "id",
  "obligationId",
  "severity",
  "status",
  "reasonCode",
  "message",
  "missingEvidenceIds",
  "suggestedRepairInstructionIds",
  "blockingUntilResolved",
  "source"
]);
const REPAIR_KEYS = new Set([
  "id",
  "obligationId",
  "instruction",
  "expectedEvidenceIds",
  "allowedActions",
  "forbiddenActions",
  "resumeHint",
  "requiresHumanApproval"
]);
const LOOP_STATE_KEYS = new Set([
  "loopId",
  "iteration",
  "satisfiedObligationIds",
  "openObligationIds",
  "blockedObligationIds",
  "deferredObligationIds",
  "lastFeedbackPacketId",
  "canFinalize"
]);
const RESUME_POLICY_KEYS = new Set([
  "resumeAllowed",
  "nextExpectedAction",
  "requiredEvidenceBeforeRetry",
  "maxRetryHint",
  "humanApprovalRequired"
]);

const VALID_INTENTS: ReadonlySet<string> = new Set(["progress_update", "repair_attempt", "finalization_attempt"]);
const VALID_AUTHORITIES: ReadonlySet<string> = new Set(["A0", "A1", "A2", "A3", "A4"]);
const VALID_SOURCE_KINDS: ReadonlySet<string> = new Set(["filesystem", "command", "manifest", "runtime", "human", "other"]);
const VALID_EVIDENCE_STATUSES: ReadonlySet<string> = new Set(["present", "missing", "unreadable", "not_checked"]);
const VALID_CLAIM_STATUSES: ReadonlySet<string> = new Set(["none", "partial", "complete"]);
const VALID_FEEDBACK_STATUSES: ReadonlySet<string> = new Set([
  "continue_allowed",
  "repair_required",
  "human_review_required",
  "blocked"
]);
const VALID_SEVERITIES: ReadonlySet<string> = new Set(["blocking", "warning", "human_review", "info"]);
const VALID_ITEM_STATUSES: ReadonlySet<string> = new Set(["open", "satisfied", "blocked", "deferred"]);
const VALID_ITEM_SOURCES: ReadonlySet<string> = new Set(["gate", "policy", "human_review", "contract"]);
const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;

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

const ISO_TIMESTAMP_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function requireIsoTimestampWithTz(value: unknown, name: string): string {
  const str = requireStr(value, name);
  if (!ISO_TIMESTAMP_WITH_TZ.test(str)) {
    throw new Error(`${name} must be an ISO timestamp string with a timezone marker`);
  }
  return str;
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

function validateEvidenceSummary(value: unknown, index: number): HostStepEvidenceSummary {
  const obj = requireObj(value, `HostStepRequest.evidenceSummary[${index}]`);
  rejectUnknown(obj, EVIDENCE_SUMMARY_KEYS, `HostStepRequest.evidenceSummary[${index}]`);
  return {
    evidenceId: requireCompactId(obj.evidenceId, `HostStepRequest.evidenceSummary[${index}].evidenceId`),
    present: requireBool(obj.present, `HostStepRequest.evidenceSummary[${index}].present`),
    authority: requireEnum<HostStepEvidenceAuthority>(obj.authority, VALID_AUTHORITIES, `HostStepRequest.evidenceSummary[${index}].authority`),
    sourceKind: requireEnum<HostStepEvidenceSourceKind>(obj.sourceKind, VALID_SOURCE_KINDS, `HostStepRequest.evidenceSummary[${index}].sourceKind`),
    status: requireEnum<HostStepEvidenceStatus>(obj.status, VALID_EVIDENCE_STATUSES, `HostStepRequest.evidenceSummary[${index}].status`),
    estimatedBytes: requireInteger(obj.estimatedBytes, `HostStepRequest.evidenceSummary[${index}].estimatedBytes`)
  };
}

function validateHostClaim(value: unknown): HostStepClaim {
  const obj = requireObj(value, "HostStepRequest.hostClaim");
  rejectUnknown(obj, HOST_CLAIM_KEYS, "HostStepRequest.hostClaim");
  return {
    completionClaimed: requireBool(obj.completionClaimed, "HostStepRequest.hostClaim.completionClaimed"),
    claimStatus: requireEnum<HostStepClaimStatus>(obj.claimStatus, VALID_CLAIM_STATUSES, "HostStepRequest.hostClaim.claimStatus"),
    summary: requireCompactText(obj.summary, "HostStepRequest.hostClaim.summary")
  };
}

function validateFeedbackItem(value: unknown, index: number): GateFeedbackItem {
  const obj = requireObj(value, `GateFeedbackPacket.items[${index}]`);
  rejectUnknown(obj, ITEM_KEYS, `GateFeedbackPacket.items[${index}]`);
  return {
    id: requireCompactId(obj.id, `GateFeedbackPacket.items[${index}].id`),
    obligationId: requireCompactId(obj.obligationId, `GateFeedbackPacket.items[${index}].obligationId`),
    severity: requireEnum<FeedbackSeverity>(obj.severity, VALID_SEVERITIES, `GateFeedbackPacket.items[${index}].severity`),
    status: requireEnum<GateFeedbackItemStatus>(obj.status, VALID_ITEM_STATUSES, `GateFeedbackPacket.items[${index}].status`),
    reasonCode: requireCompactId(obj.reasonCode, `GateFeedbackPacket.items[${index}].reasonCode`),
    message: requireCompactText(obj.message, `GateFeedbackPacket.items[${index}].message`),
    missingEvidenceIds: requireCompactIdArray(obj.missingEvidenceIds, `GateFeedbackPacket.items[${index}].missingEvidenceIds`),
    suggestedRepairInstructionIds: requireCompactIdArray(obj.suggestedRepairInstructionIds, `GateFeedbackPacket.items[${index}].suggestedRepairInstructionIds`),
    blockingUntilResolved: requireBool(obj.blockingUntilResolved, `GateFeedbackPacket.items[${index}].blockingUntilResolved`),
    source: requireEnum<GateFeedbackSource>(obj.source, VALID_ITEM_SOURCES, `GateFeedbackPacket.items[${index}].source`)
  };
}

function validateRepairInstruction(value: unknown, index: number): RepairInstruction {
  const obj = requireObj(value, `GateFeedbackPacket.repairInstructions[${index}]`);
  rejectUnknown(obj, REPAIR_KEYS, `GateFeedbackPacket.repairInstructions[${index}]`);
  return {
    id: requireCompactId(obj.id, `GateFeedbackPacket.repairInstructions[${index}].id`),
    obligationId: requireCompactId(obj.obligationId, `GateFeedbackPacket.repairInstructions[${index}].obligationId`),
    instruction: requireCompactText(obj.instruction, `GateFeedbackPacket.repairInstructions[${index}].instruction`),
    expectedEvidenceIds: requireCompactIdArray(obj.expectedEvidenceIds, `GateFeedbackPacket.repairInstructions[${index}].expectedEvidenceIds`),
    allowedActions: requireCompactIdArray(obj.allowedActions, `GateFeedbackPacket.repairInstructions[${index}].allowedActions`),
    forbiddenActions: requireCompactIdArray(obj.forbiddenActions, `GateFeedbackPacket.repairInstructions[${index}].forbiddenActions`),
    resumeHint: requireCompactText(obj.resumeHint, `GateFeedbackPacket.repairInstructions[${index}].resumeHint`),
    requiresHumanApproval: requireBool(obj.requiresHumanApproval, `GateFeedbackPacket.repairInstructions[${index}].requiresHumanApproval`)
  };
}

function validateLoopState(value: unknown): LoopStateSnapshot {
  const obj = requireObj(value, "GateFeedbackPacket.loopState");
  rejectUnknown(obj, LOOP_STATE_KEYS, "GateFeedbackPacket.loopState");
  return {
    loopId: requireCompactId(obj.loopId, "GateFeedbackPacket.loopState.loopId"),
    iteration: requireInteger(obj.iteration, "GateFeedbackPacket.loopState.iteration"),
    satisfiedObligationIds: requireCompactIdArray(obj.satisfiedObligationIds, "GateFeedbackPacket.loopState.satisfiedObligationIds"),
    openObligationIds: requireCompactIdArray(obj.openObligationIds, "GateFeedbackPacket.loopState.openObligationIds"),
    blockedObligationIds: requireCompactIdArray(obj.blockedObligationIds, "GateFeedbackPacket.loopState.blockedObligationIds"),
    deferredObligationIds: requireCompactIdArray(obj.deferredObligationIds, "GateFeedbackPacket.loopState.deferredObligationIds"),
    lastFeedbackPacketId: requireCompactId(obj.lastFeedbackPacketId, "GateFeedbackPacket.loopState.lastFeedbackPacketId"),
    canFinalize: requireBool(obj.canFinalize, "GateFeedbackPacket.loopState.canFinalize")
  };
}

function validateResumePolicy(value: unknown): HostResumePolicy {
  const obj = requireObj(value, "GateFeedbackPacket.resumePolicy");
  rejectUnknown(obj, RESUME_POLICY_KEYS, "GateFeedbackPacket.resumePolicy");
  return {
    resumeAllowed: requireBool(obj.resumeAllowed, "GateFeedbackPacket.resumePolicy.resumeAllowed"),
    nextExpectedAction: requireCompactId(obj.nextExpectedAction, "GateFeedbackPacket.resumePolicy.nextExpectedAction"),
    requiredEvidenceBeforeRetry: requireCompactIdArray(obj.requiredEvidenceBeforeRetry, "GateFeedbackPacket.resumePolicy.requiredEvidenceBeforeRetry"),
    maxRetryHint: requireInteger(obj.maxRetryHint, "GateFeedbackPacket.resumePolicy.maxRetryHint"),
    humanApprovalRequired: requireBool(obj.humanApprovalRequired, "GateFeedbackPacket.resumePolicy.humanApprovalRequired")
  };
}

function assertFeedbackPacketConsistency(packet: GateFeedbackPacket): void {
  if (packet.loopState.loopId !== packet.loopId) throw new Error("GateFeedbackPacket.loopState.loopId must match packet loopId");
  if (packet.loopState.lastFeedbackPacketId !== packet.packetId) {
    throw new Error("GateFeedbackPacket.loopState.lastFeedbackPacketId must match packetId");
  }

  const repairInstructionById = new Map(packet.repairInstructions.map((instruction) => [instruction.id, instruction]));
  for (const item of packet.items) {
    if (item.status === "open" && (item.severity === "blocking" || item.severity === "warning")) {
      if (item.suggestedRepairInstructionIds.length === 0) {
        throw new Error(`GateFeedbackPacket open blocking/warning item ${item.id} must include suggested repair instruction ids`);
      }
    }
    for (const instructionId of item.suggestedRepairInstructionIds) {
      const instruction = repairInstructionById.get(instructionId);
      if (!instruction) {
        throw new Error(`GateFeedbackPacket missing repair instruction: ${instructionId}`);
      }
      if (instruction.obligationId !== item.obligationId) {
        throw new Error(`GateFeedbackPacket repair instruction obligationId mismatch: ${instructionId}`);
      }
    }
  }

  const hasUnsatisfiedBlockingItem = packet.items.some((item) => item.severity === "blocking" && item.status !== "satisfied");
  if (hasUnsatisfiedBlockingItem && packet.loopState.canFinalize) {
    throw new Error("GateFeedbackPacket loopState.canFinalize must be false when any blocking item is not satisfied");
  }

  for (const item of packet.items) {
    if (item.status === "open" && !packet.loopState.openObligationIds.includes(item.obligationId)) {
      throw new Error(`GateFeedbackPacket loopState.openObligationIds must include obligationId ${item.obligationId} for open item ${item.id}`);
    }
    if (item.status === "blocked" && !packet.loopState.blockedObligationIds.includes(item.obligationId)) {
      throw new Error(`GateFeedbackPacket loopState.blockedObligationIds must include obligationId ${item.obligationId} for blocked item ${item.id}`);
    }
    if (item.status === "deferred" && !packet.loopState.deferredObligationIds.includes(item.obligationId)) {
      throw new Error(`GateFeedbackPacket loopState.deferredObligationIds must include obligationId ${item.obligationId} for deferred item ${item.id}`);
    }
    if (item.status === "satisfied" && !packet.loopState.satisfiedObligationIds.includes(item.obligationId)) {
      throw new Error(`GateFeedbackPacket loopState.satisfiedObligationIds must include obligationId ${item.obligationId} for satisfied item ${item.id}`);
    }
  }

  if (packet.loopState.blockedObligationIds.length > 0 && packet.loopState.canFinalize) {
    throw new Error("GateFeedbackPacket loopState.canFinalize must be false when blockedObligationIds is not empty");
  }

  if (packet.status === "continue_allowed") {
    if (packet.items.some((item) => item.status === "open" || item.status === "blocked")) {
      throw new Error("GateFeedbackPacket continue_allowed requires no open or blocked items");
    }
    if (!packet.loopState.canFinalize) {
      const unsatisfiedItems = packet.items.filter((item) => item.status !== "satisfied");
      const onlyNonBlockingDeferred = unsatisfiedItems.length > 0 && unsatisfiedItems.every((item) => item.status === "deferred" && item.severity !== "blocking");
      if (!onlyNonBlockingDeferred) {
        throw new Error("GateFeedbackPacket continue_allowed requires canFinalize true unless only non-blocking deferred items remain");
      }
    }
  }
  if (packet.status === "repair_required") {
    const hasOpenItem = packet.items.some((item) => item.status === "open");
    if (!hasOpenItem) {
      throw new Error("GateFeedbackPacket repair_required requires at least one open item");
    }
    const hasOpenWithInstruction = packet.items.some((item) => item.status === "open" && item.suggestedRepairInstructionIds.length > 0);
    if (!hasOpenWithInstruction) {
      throw new Error("GateFeedbackPacket repair_required requires at least one open item with a repair instruction");
    }
  }
  if (packet.status === "human_review_required") {
    const hasOpenHumanReviewItem = packet.items.some((item) => item.severity === "human_review" && item.status === "open");
    if (!hasOpenHumanReviewItem) {
      throw new Error("GateFeedbackPacket human_review_required requires at least one open human_review item");
    }
    if (!packet.resumePolicy.humanApprovalRequired) {
      throw new Error("GateFeedbackPacket human_review_required requires resumePolicy.humanApprovalRequired true");
    }
  }
  if (packet.status === "blocked") {
    const hasBlockedItem = packet.items.some((item) => item.status === "blocked");
    if (!hasBlockedItem) {
      throw new Error("GateFeedbackPacket blocked requires at least one blocked item");
    }
    if (packet.resumePolicy.resumeAllowed) {
      throw new Error("GateFeedbackPacket blocked requires resumePolicy.resumeAllowed false");
    }
    if (packet.loopState.canFinalize) {
      throw new Error("GateFeedbackPacket blocked requires canFinalize false");
    }
  }
}

export function validateHostStepRequest(data: unknown): HostStepRequest {
  const obj = requireObj(data, "HostStepRequest");
  rejectUnknown(obj, REQUEST_KEYS, "HostStepRequest");
  const contract = requireStr(obj.contract, "HostStepRequest.contract");
  if (contract !== HOST_FEEDBACK_CONTRACT_NAME) throw new Error(`HostStepRequest.contract must be ${HOST_FEEDBACK_CONTRACT_NAME}`);
  const version = requireStr(obj.version, "HostStepRequest.version");
  if (version !== HOST_FEEDBACK_CONTRACT_VERSION) throw new Error(`HostStepRequest.version must be ${HOST_FEEDBACK_CONTRACT_VERSION}`);
  if (!Array.isArray(obj.evidenceSummary)) throw new Error("HostStepRequest.evidenceSummary must be array");
  const evidenceSummary = obj.evidenceSummary.map((entry, index) => validateEvidenceSummary(entry, index));
  rejectDuplicateIds(evidenceSummary.map((entry) => entry.evidenceId), "HostStepRequest.evidenceSummary");
  const request: HostStepRequest = {
    contract: HOST_FEEDBACK_CONTRACT_NAME,
    version: HOST_FEEDBACK_CONTRACT_VERSION,
    requestId: requireCompactId(obj.requestId, "HostStepRequest.requestId"),
    runId: requireCompactId(obj.runId, "HostStepRequest.runId"),
    loopId: requireCompactId(obj.loopId, "HostStepRequest.loopId"),
    stepIndex: requireInteger(obj.stepIndex, "HostStepRequest.stepIndex"),
    intent: requireEnum<HostStepIntent>(obj.intent, VALID_INTENTS, "HostStepRequest.intent"),
    taskText: requireCompactText(obj.taskText, "HostStepRequest.taskText", 10_000),
    allowsMutation: requireBool(obj.allowsMutation, "HostStepRequest.allowsMutation"),
    evidenceSummary,
    openObligationIds: requireCompactIdArray(obj.openObligationIds, "HostStepRequest.openObligationIds"),
    hostClaim: validateHostClaim(obj.hostClaim),
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "HostStepRequest.createdAt")
  };
  const json = JSON.stringify(request);
  if (json.length > 100_000) throw new Error("HostStepRequest must be compact");
  rejectSentinels(json, "HostStepRequest");
  return request;
}

export function validateGateFeedbackPacket(data: unknown): GateFeedbackPacket {
  const obj = requireObj(data, "GateFeedbackPacket");
  rejectUnknown(obj, PACKET_KEYS, "GateFeedbackPacket");
  const contract = requireStr(obj.contract, "GateFeedbackPacket.contract");
  if (contract !== HOST_FEEDBACK_CONTRACT_NAME) throw new Error(`GateFeedbackPacket.contract must be ${HOST_FEEDBACK_CONTRACT_NAME}`);
  const version = requireStr(obj.version, "GateFeedbackPacket.version");
  if (version !== HOST_FEEDBACK_CONTRACT_VERSION) throw new Error(`GateFeedbackPacket.version must be ${HOST_FEEDBACK_CONTRACT_VERSION}`);
  if (!Array.isArray(obj.items)) throw new Error("GateFeedbackPacket.items must be array");
  if (!Array.isArray(obj.repairInstructions)) throw new Error("GateFeedbackPacket.repairInstructions must be array");
  const items = obj.items.map((item, index) => validateFeedbackItem(item, index));
  const repairInstructions = obj.repairInstructions.map((instruction, index) => validateRepairInstruction(instruction, index));
  rejectDuplicateIds(items.map((item) => item.id), "GateFeedbackPacket.items");
  rejectDuplicateIds(repairInstructions.map((instruction) => instruction.id), "GateFeedbackPacket.repairInstructions");
  if (obj.noRuntimeProofBehavior !== true) throw new Error("GateFeedbackPacket.noRuntimeProofBehavior must be true");
  const packet: GateFeedbackPacket = {
    contract: HOST_FEEDBACK_CONTRACT_NAME,
    version: HOST_FEEDBACK_CONTRACT_VERSION,
    packetId: requireCompactId(obj.packetId, "GateFeedbackPacket.packetId"),
    requestId: requireCompactId(obj.requestId, "GateFeedbackPacket.requestId"),
    runId: requireCompactId(obj.runId, "GateFeedbackPacket.runId"),
    loopId: requireCompactId(obj.loopId, "GateFeedbackPacket.loopId"),
    status: requireEnum<FeedbackStatus>(obj.status, VALID_FEEDBACK_STATUSES, "GateFeedbackPacket.status"),
    items,
    repairInstructions,
    loopState: validateLoopState(obj.loopState),
    resumePolicy: validateResumePolicy(obj.resumePolicy),
    noRuntimeProofBehavior: true
  };
  assertFeedbackPacketConsistency(packet);
  const json = JSON.stringify(packet);
  if (json.length > 100_000) throw new Error("GateFeedbackPacket must be compact");
  rejectSentinels(json, "GateFeedbackPacket");
  return packet;
}
