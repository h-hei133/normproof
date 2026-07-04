import {
  type HostStepEvidenceAuthority,
  type RepairInstruction
} from "../host-feedback-contracts.js";
import { type HostFeedbackStepResult } from "./adapter-boundary-contracts.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION = "0.52";

export type EvidenceHandoffItemStatus = "present" | "missing" | "unavailable";

export type EvidenceHandoffItem = {
  evidenceId: string;
  authority: HostStepEvidenceAuthority;
  kind: string;
  present: boolean;
  status: EvidenceHandoffItemStatus;
  compactSummary: string;
  pointer: string;
  rawContentAllowed: false;
  satisfiesRepairInstructionIds: string[];
};

export type EvidenceHandoffBundle = {
  handoffVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION;
  bundleId: string;
  sessionId: string;
  runId: string;
  loopId: string;
  sourceResultId: string;
  sourcePacketId: string;
  items: EvidenceHandoffItem[];
  createdAt: string;
  noRuntimeProofBehavior: true;
};

export type RepairEvidenceSatisfaction = {
  repairInstructionId: string;
  expectedEvidenceIds: string[];
  providedEvidenceIds: string[];
  missingEvidenceIds: string[];
  satisfied: boolean;
};

export type EvidenceHandoffValidationResult = {
  handoffVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION;
  bundleId: string;
  sourceResultId: string;
  sourcePacketId: string;
  satisfactions: RepairEvidenceSatisfaction[];
  allRequiredEvidenceSatisfied: boolean;
  providedEvidenceIds: string[];
  missingEvidenceIds: string[];
  noRuntimeProofBehavior: true;
};

const ITEM_KEYS = new Set([
  "evidenceId",
  "authority",
  "kind",
  "present",
  "status",
  "compactSummary",
  "pointer",
  "rawContentAllowed",
  "satisfiesRepairInstructionIds"
]);
const BUNDLE_KEYS = new Set([
  "handoffVersion",
  "bundleId",
  "sessionId",
  "runId",
  "loopId",
  "sourceResultId",
  "sourcePacketId",
  "items",
  "createdAt",
  "noRuntimeProofBehavior"
]);
const VALID_AUTHORITIES: ReadonlySet<string> = new Set(["A0", "A1", "A2", "A3", "A4"]);
const VALID_STATUSES: ReadonlySet<string> = new Set(["present", "missing", "unavailable"]);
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
  const json = JSON.stringify(value);
  if (json.length > 100_000) throw new Error(`${name} must be compact`);
  rejectSentinels(json, name);
}

function assertHandoffVersion(value: unknown, name: string): typeof PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION {
  const version = requireStr(value, `${name}.handoffVersion`);
  if (version !== PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION) {
    throw new Error(`${name}.handoffVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION}`);
  }
  return PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION;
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

export function validateEvidenceHandoffItem(data: unknown): EvidenceHandoffItem {
  const obj = requireObj(data, "EvidenceHandoffItem");
  rejectUnknown(obj, ITEM_KEYS, "EvidenceHandoffItem");
  const satisfiesRepairInstructionIds = requireCompactIdArray(
    obj.satisfiesRepairInstructionIds,
    "EvidenceHandoffItem.satisfiesRepairInstructionIds"
  );
  rejectDuplicateIds(satisfiesRepairInstructionIds, "EvidenceHandoffItem.satisfiesRepairInstructionIds");
  const item: EvidenceHandoffItem = {
    evidenceId: requireCompactId(obj.evidenceId, "EvidenceHandoffItem.evidenceId"),
    authority: requireEnum<HostStepEvidenceAuthority>(obj.authority, VALID_AUTHORITIES, "EvidenceHandoffItem.authority"),
    kind: requireCompactId(obj.kind, "EvidenceHandoffItem.kind"),
    present: requireBool(obj.present, "EvidenceHandoffItem.present"),
    status: requireEnum<EvidenceHandoffItemStatus>(obj.status, VALID_STATUSES, "EvidenceHandoffItem.status"),
    compactSummary: requireCompactText(obj.compactSummary, "EvidenceHandoffItem.compactSummary"),
    pointer: requireCompactText(obj.pointer, "EvidenceHandoffItem.pointer"),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, "EvidenceHandoffItem.rawContentAllowed"),
    satisfiesRepairInstructionIds
  };
  if (item.present && item.status !== "present") throw new Error("EvidenceHandoffItem present true requires status present");
  if (!item.present && item.status === "present") throw new Error("EvidenceHandoffItem present false requires status missing or unavailable");
  assertCompactEnvelope(item, "EvidenceHandoffItem");
  return item;
}

export function validateEvidenceHandoffBundle(data: unknown): EvidenceHandoffBundle {
  const obj = requireObj(data, "EvidenceHandoffBundle");
  rejectUnknown(obj, BUNDLE_KEYS, "EvidenceHandoffBundle");
  if (!Array.isArray(obj.items)) throw new Error("EvidenceHandoffBundle.items must be array");
  const items = obj.items.map((item, index) => {
    try {
      return validateEvidenceHandoffItem(item);
    } catch (error) {
      throw new Error(`EvidenceHandoffBundle.items[${index}] ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  rejectDuplicateIds(items.map((item) => item.evidenceId), "EvidenceHandoffBundle.items");
  const bundle: EvidenceHandoffBundle = {
    handoffVersion: assertHandoffVersion(obj.handoffVersion, "EvidenceHandoffBundle"),
    bundleId: requireCompactId(obj.bundleId, "EvidenceHandoffBundle.bundleId"),
    sessionId: requireCompactId(obj.sessionId, "EvidenceHandoffBundle.sessionId"),
    runId: requireCompactId(obj.runId, "EvidenceHandoffBundle.runId"),
    loopId: requireCompactId(obj.loopId, "EvidenceHandoffBundle.loopId"),
    sourceResultId: requireCompactId(obj.sourceResultId, "EvidenceHandoffBundle.sourceResultId"),
    sourcePacketId: requireCompactId(obj.sourcePacketId, "EvidenceHandoffBundle.sourcePacketId"),
    items,
    createdAt: requireIsoTimestampWithTz(obj.createdAt, "EvidenceHandoffBundle.createdAt"),
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "EvidenceHandoffBundle.noRuntimeProofBehavior")
  };
  assertCompactEnvelope(bundle, "EvidenceHandoffBundle");
  return bundle;
}

export function evaluateRepairEvidenceSatisfaction(
  repairInstruction: RepairInstruction,
  handoffItems: EvidenceHandoffItem[]
): RepairEvidenceSatisfaction {
  const expectedEvidenceIds = uniqueInOrder(repairInstruction.expectedEvidenceIds);
  rejectDuplicateIds(expectedEvidenceIds, "RepairEvidenceSatisfaction.expectedEvidenceIds");
  const providedEvidenceIds = expectedEvidenceIds.filter((evidenceId) =>
    handoffItems.some((item) =>
      item.evidenceId === evidenceId &&
      item.present &&
      item.status === "present" &&
      item.rawContentAllowed === false &&
      item.satisfiesRepairInstructionIds.includes(repairInstruction.id)
    )
  );
  const missingEvidenceIds = expectedEvidenceIds.filter((evidenceId) => !providedEvidenceIds.includes(evidenceId));
  return {
    repairInstructionId: repairInstruction.id,
    expectedEvidenceIds,
    providedEvidenceIds,
    missingEvidenceIds,
    satisfied: missingEvidenceIds.length === 0
  };
}

export function validateEvidenceHandoffAgainstResult(
  data: unknown,
  sourceResult: HostFeedbackStepResult
): EvidenceHandoffValidationResult {
  const bundle = validateEvidenceHandoffBundle(data);
  if (bundle.sourceResultId !== sourceResult.resultId) throw new Error("EvidenceHandoffBundle.sourceResultId must match source result");
  if (bundle.sourcePacketId !== sourceResult.packet.packetId) throw new Error("EvidenceHandoffBundle.sourcePacketId must match source packet");
  if (bundle.runId !== sourceResult.packet.runId) throw new Error("EvidenceHandoffBundle.runId must match source packet");
  if (bundle.loopId !== sourceResult.packet.loopId) throw new Error("EvidenceHandoffBundle.loopId must match source packet");
  if (bundle.sessionId !== sourceResult.sessionId) throw new Error("EvidenceHandoffBundle.sessionId must match source result");

  const repairInstructionsById = new Map(sourceResult.packet.repairInstructions.map((repair) => [repair.id, repair]));
  for (const item of bundle.items) {
    for (const repairInstructionId of item.satisfiesRepairInstructionIds) {
      const repair = repairInstructionsById.get(repairInstructionId);
      if (!repair) throw new Error(`EvidenceHandoffItem unknown repairInstructionId: ${repairInstructionId}`);
      if (!repair.expectedEvidenceIds.includes(item.evidenceId)) {
        throw new Error(`EvidenceHandoffItem evidenceId not requested by referenced repair instruction: ${item.evidenceId}`);
      }
    }
  }

  const satisfactions = sourceResult.packet.repairInstructions.map((repair) => evaluateRepairEvidenceSatisfaction(repair, bundle.items));
  const providedEvidenceIds = uniqueInOrder(satisfactions.flatMap((satisfaction) => satisfaction.providedEvidenceIds));
  const missingEvidenceIds = uniqueInOrder(satisfactions.flatMap((satisfaction) => satisfaction.missingEvidenceIds));
  return {
    handoffVersion: PROJECT_DEVELOPMENT_FEEDBACK_EVIDENCE_HANDOFF_VERSION,
    bundleId: bundle.bundleId,
    sourceResultId: bundle.sourceResultId,
    sourcePacketId: bundle.sourcePacketId,
    satisfactions,
    allRequiredEvidenceSatisfied: satisfactions.every((satisfaction) => satisfaction.satisfied),
    providedEvidenceIds,
    missingEvidenceIds,
    noRuntimeProofBehavior: true
  };
}

function parseJsonText(text: string, name: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`${name} must be valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export function parseEvidenceHandoffBundleText(text: string): EvidenceHandoffBundle {
  return validateEvidenceHandoffBundle(parseJsonText(text, "EvidenceHandoffBundle"));
}
