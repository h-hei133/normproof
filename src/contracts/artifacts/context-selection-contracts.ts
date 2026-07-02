export const CONTEXT_SELECTION_CONTRACT_NAME = "normproof.context-selection";
export const CONTEXT_SELECTION_CONTRACT_VERSION = "0";

export type ContextSelectionReasonCode =
  | "terminal_blocking_gap"
  | "repair_evidence"
  | "missing_required_artifact"
  | "failed_required_artifact"
  | "gate_diagnostic"
  | "budget_exceeded";
export type ContextSelectionPriority = "critical" | "high" | "medium" | "low";

export type ContextSelectionBudget = {
  maxBytes: number;
  usedBytes: number;
};

export type ContextSelectionSelectedCard = {
  cardId: string;
  sourceArtifactId: string;
  reasonCode: ContextSelectionReasonCode;
  priority: ContextSelectionPriority;
  estimatedBytes: number;
  title: string;
};

export type ContextSelectionOmittedCard = {
  cardId: string;
  sourceArtifactId: string;
  reasonCode: ContextSelectionReasonCode;
  estimatedBytes: number;
  title: string;
};

export type ContextSelectionSummary = {
  totalCards: number;
  selectedCount: number;
  omittedCount: number;
  selectedBytes: number;
  omittedBytes: number;
};

export type ContextSelectionV0 = {
  contract: typeof CONTEXT_SELECTION_CONTRACT_NAME;
  version: typeof CONTEXT_SELECTION_CONTRACT_VERSION;
  selectionId: string;
  workspaceId: string;
  strategyId: string;
  budget: ContextSelectionBudget;
  selectedCards: ContextSelectionSelectedCard[];
  omittedCards: ContextSelectionOmittedCard[];
  summary: ContextSelectionSummary;
};

const TOP_KEYS = new Set(["contract", "version", "selectionId", "workspaceId", "strategyId", "budget", "selectedCards", "omittedCards", "summary"]);
const BUDGET_KEYS = new Set(["maxBytes", "usedBytes"]);
const SELECTED_KEYS = new Set(["cardId", "sourceArtifactId", "reasonCode", "priority", "estimatedBytes", "title"]);
const OMITTED_KEYS = new Set(["cardId", "sourceArtifactId", "reasonCode", "estimatedBytes", "title"]);
const SUMMARY_KEYS = new Set(["totalCards", "selectedCount", "omittedCount", "selectedBytes", "omittedBytes"]);
const VALID_REASON_CODES: ReadonlySet<string> = new Set([
  "terminal_blocking_gap",
  "repair_evidence",
  "missing_required_artifact",
  "failed_required_artifact",
  "gate_diagnostic",
  "budget_exceeded"
]);
const VALID_PRIORITIES: ReadonlySet<string> = new Set(["critical", "high", "medium", "low"]);

function textFromCodes(...codes: number[]): string {
  return String.fromCodePoint(...codes);
}

const FORBIDDEN_SENTINELS: readonly string[] = [
  textFromCodes(82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 80, 65, 80, 69, 82, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 83, 79, 85, 82, 67, 69, 95, 83, 78, 73, 80, 80, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 82, 69, 86, 73, 69, 87, 95, 78, 79, 84, 69, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(68, 73, 70, 70, 95, 67, 79, 78, 84, 69, 78, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(100, 105, 102, 102, 32, 45, 45, 103, 105, 116)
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

function requireInteger(value: unknown, name: string): number {
  if (typeof value !== "number") throw new Error(`${name} must be a number`);
  if (!Number.isFinite(value)) throw new Error(`${name} must be finite`);
  if (!Number.isInteger(value)) throw new Error(`${name} must be an integer`);
  if (value < 0) throw new Error(`${name} must be non-negative`);
  return value;
}

function requireReasonCode(value: unknown, name: string): ContextSelectionReasonCode {
  const reasonCode = requireStr(value, name);
  if (!VALID_REASON_CODES.has(reasonCode)) throw new Error(`${name} reasonCode must be one of ${[...VALID_REASON_CODES].join(", ")}`);
  return reasonCode as ContextSelectionReasonCode;
}

function validateSelectedCard(value: unknown, index: number): ContextSelectionSelectedCard {
  const obj = requireObj(value, `ContextSelection.selectedCards[${index}]`);
  rejectUnknown(obj, SELECTED_KEYS, `ContextSelection.selectedCards[${index}]`);
  const priority = requireStr(obj.priority, `ContextSelection.selectedCards[${index}].priority`);
  if (!VALID_PRIORITIES.has(priority)) throw new Error(`ContextSelection.selectedCards[${index}].priority must be one of ${[...VALID_PRIORITIES].join(", ")}`);
  return {
    cardId: requireStr(obj.cardId, `ContextSelection.selectedCards[${index}].cardId`),
    sourceArtifactId: requireStr(obj.sourceArtifactId, `ContextSelection.selectedCards[${index}].sourceArtifactId`),
    reasonCode: requireReasonCode(obj.reasonCode, `ContextSelection.selectedCards[${index}].reasonCode`),
    priority: priority as ContextSelectionPriority,
    estimatedBytes: requireInteger(obj.estimatedBytes, `ContextSelection.selectedCards[${index}].estimatedBytes`),
    title: requireStr(obj.title, `ContextSelection.selectedCards[${index}].title`)
  };
}

function validateOmittedCard(value: unknown, index: number): ContextSelectionOmittedCard {
  const obj = requireObj(value, `ContextSelection.omittedCards[${index}]`);
  rejectUnknown(obj, OMITTED_KEYS, `ContextSelection.omittedCards[${index}]`);
  return {
    cardId: requireStr(obj.cardId, `ContextSelection.omittedCards[${index}].cardId`),
    sourceArtifactId: requireStr(obj.sourceArtifactId, `ContextSelection.omittedCards[${index}].sourceArtifactId`),
    reasonCode: requireReasonCode(obj.reasonCode, `ContextSelection.omittedCards[${index}].reasonCode`),
    estimatedBytes: requireInteger(obj.estimatedBytes, `ContextSelection.omittedCards[${index}].estimatedBytes`),
    title: requireStr(obj.title, `ContextSelection.omittedCards[${index}].title`)
  };
}

function rejectSentinels(json: string): void {
  for (const sentinel of FORBIDDEN_SENTINELS) {
    if (json.includes(sentinel)) throw new Error("ContextSelection must not contain raw content sentinel");
  }
}

function assertSummary(selection: ContextSelectionV0): void {
  const selectedBytes = selection.selectedCards.reduce((sum, card) => sum + card.estimatedBytes, 0);
  const omittedBytes = selection.omittedCards.reduce((sum, card) => sum + card.estimatedBytes, 0);
  const derived = {
    totalCards: selection.selectedCards.length + selection.omittedCards.length,
    selectedCount: selection.selectedCards.length,
    omittedCount: selection.omittedCards.length,
    selectedBytes,
    omittedBytes
  };
  if (selection.budget.usedBytes !== selectedBytes) throw new Error("ContextSelection budget usedBytes mismatch");
  if (selection.budget.usedBytes > selection.budget.maxBytes) throw new Error("ContextSelection budget usedBytes must not exceed maxBytes");
  for (const key of Object.keys(derived) as Array<keyof ContextSelectionSummary>) {
    if (selection.summary[key] !== derived[key]) throw new Error(`ContextSelection summary count mismatch for ${key}`);
  }
}

export function validateContextSelection(data: unknown): ContextSelectionV0 {
  const obj = requireObj(data, "ContextSelection");
  rejectUnknown(obj, TOP_KEYS, "ContextSelection");
  const contract = requireStr(obj.contract, "ContextSelection.contract");
  if (contract !== CONTEXT_SELECTION_CONTRACT_NAME) throw new Error(`ContextSelection.contract must be ${CONTEXT_SELECTION_CONTRACT_NAME}`);
  const version = requireStr(obj.version, "ContextSelection.version");
  if (version !== CONTEXT_SELECTION_CONTRACT_VERSION) throw new Error(`ContextSelection.version must be ${CONTEXT_SELECTION_CONTRACT_VERSION}`);
  const budgetObj = requireObj(obj.budget, "ContextSelection.budget");
  rejectUnknown(budgetObj, BUDGET_KEYS, "ContextSelection.budget");
  if (!Array.isArray(obj.selectedCards)) throw new Error("ContextSelection.selectedCards must be array");
  if (!Array.isArray(obj.omittedCards)) throw new Error("ContextSelection.omittedCards must be array");
  const selectedCards = obj.selectedCards.map((card, index) => validateSelectedCard(card, index));
  const omittedCards = obj.omittedCards.map((card, index) => validateOmittedCard(card, index));
  const seenCardIds = new Set<string>();
  for (const card of [...selectedCards, ...omittedCards]) {
    if (seenCardIds.has(card.cardId)) throw new Error(`ContextSelection duplicate card id: ${card.cardId}`);
    seenCardIds.add(card.cardId);
  }
  const summaryObj = requireObj(obj.summary, "ContextSelection.summary");
  rejectUnknown(summaryObj, SUMMARY_KEYS, "ContextSelection.summary");
  const selection: ContextSelectionV0 = {
    contract: CONTEXT_SELECTION_CONTRACT_NAME,
    version: CONTEXT_SELECTION_CONTRACT_VERSION,
    selectionId: requireStr(obj.selectionId, "ContextSelection.selectionId"),
    workspaceId: requireStr(obj.workspaceId, "ContextSelection.workspaceId"),
    strategyId: requireStr(obj.strategyId, "ContextSelection.strategyId"),
    budget: {
      maxBytes: requireInteger(budgetObj.maxBytes, "ContextSelection.budget.maxBytes"),
      usedBytes: requireInteger(budgetObj.usedBytes, "ContextSelection.budget.usedBytes")
    },
    selectedCards,
    omittedCards,
    summary: {
      totalCards: requireInteger(summaryObj.totalCards, "ContextSelection.summary.totalCards"),
      selectedCount: requireInteger(summaryObj.selectedCount, "ContextSelection.summary.selectedCount"),
      omittedCount: requireInteger(summaryObj.omittedCount, "ContextSelection.summary.omittedCount"),
      selectedBytes: requireInteger(summaryObj.selectedBytes, "ContextSelection.summary.selectedBytes"),
      omittedBytes: requireInteger(summaryObj.omittedBytes, "ContextSelection.summary.omittedBytes")
    }
  };
  assertSummary(selection);
  const json = JSON.stringify(selection);
  if (json.length > 100_000) throw new Error("ContextSelection must be compact");
  rejectSentinels(json);
  return selection;
}
