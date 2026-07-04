import { describe, expect, it } from "vitest";
import {
  CONTEXT_SELECTION_CONTRACT_NAME,
  CONTEXT_SELECTION_CONTRACT_VERSION,
  validateContextSelection
} from "../../src/contracts/artifacts/context-selection-contracts.js";

const rawCommandOutputSentinel = String.fromCodePoint(
  82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76
);

function validSelection() {
  return {
    contract: CONTEXT_SELECTION_CONTRACT_NAME,
    version: CONTEXT_SELECTION_CONTRACT_VERSION,
    selectionId: "selection-run-1",
    workspaceId: "workspace-run-1",
    strategyId: "terminal-gap-first-v0",
    budget: {
      maxBytes: 320,
      usedBytes: 120
    },
    selectedCards: [
      {
        cardId: "gap-verification",
        sourceArtifactId: "verification_output",
        reasonCode: "terminal_blocking_gap",
        priority: "critical",
        estimatedBytes: 120,
        title: "verification output needed"
      }
    ],
    omittedCards: [
      {
        cardId: "gate-diagnostic",
        sourceArtifactId: "gate-1",
        reasonCode: "budget_exceeded",
        estimatedBytes: 96,
        title: "gate diagnostic omitted"
      }
    ],
    summary: {
      totalCards: 2,
      selectedCount: 1,
      omittedCount: 1,
      selectedBytes: 120,
      omittedBytes: 96
    }
  };
}

describe("v0.40 - Context Selection contract", () => {
  it("validates a compact context selection", () => {
    expect(validateContextSelection(validSelection())).toEqual(validSelection());
  });

  it("rejects unknown fields", () => {
    expect(() => validateContextSelection({ ...validSelection(), extra: true })).toThrow("unknown field");
  });

  it("rejects empty strings", () => {
    const bad = validSelection();
    bad.selectedCards[0].title = "";
    expect(() => validateContextSelection(bad)).toThrow("non-empty string");
  });

  it("rejects duplicate card ids", () => {
    const bad = validSelection();
    bad.omittedCards[0].cardId = "gap-verification";
    expect(() => validateContextSelection(bad)).toThrow("duplicate card id");
  });

  it("rejects invalid reason code", () => {
    const bad = validSelection();
    bad.selectedCards[0].reasonCode = "model_selected";
    expect(() => validateContextSelection(bad)).toThrow("reasonCode must be one of");
  });

  it("rejects invalid priority", () => {
    const bad = validSelection();
    bad.selectedCards[0].priority = "urgent";
    expect(() => validateContextSelection(bad)).toThrow("priority must be one of");
  });

  it("rejects summary count mismatch", () => {
    const bad = validSelection();
    bad.summary.selectedCount = 2;
    expect(() => validateContextSelection(bad)).toThrow("summary count mismatch");
  });

  it("rejects selected byte totals that exceed budget maxBytes", () => {
    const bad = validSelection();
    bad.selectedCards.push({
      cardId: "repair-evidence",
      sourceArtifactId: "repair_artifact",
      reasonCode: "repair_evidence",
      priority: "high",
      estimatedBytes: 96,
      title: "repair evidence needed"
    });
    bad.budget.maxBytes = 200;
    bad.budget.usedBytes = 216;
    bad.summary.totalCards = 3;
    bad.summary.selectedCount = 2;
    bad.summary.selectedBytes = 216;
    expect(() => validateContextSelection(bad)).toThrow(/budget|maxBytes/);
  });

  it("rejects raw sentinel text", () => {
    const bad = validSelection();
    bad.selectedCards[0].title = rawCommandOutputSentinel;
    expect(() => validateContextSelection(bad)).toThrow("raw content sentinel");
  });
});
