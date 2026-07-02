import { compactText, COMPACT_SOURCE_DETAIL_MAX, COMPACT_TEXT_MAX } from "../../contracts/base/compact-text.js";
import type { ArtifactRequirement } from "../../contracts/proof/artifact-requirement-contracts.js";
import type { GateRunRecordV0 } from "../../contracts/proof/gate-run-record-contracts.js";
import {
  CONTEXT_SELECTION_CONTRACT_NAME,
  CONTEXT_SELECTION_CONTRACT_VERSION,
  type ContextSelectionPriority,
  type ContextSelectionReasonCode,
  type ContextSelectionSelectedCard,
  type ContextSelectionV0,
  validateContextSelection
} from "../../contracts/artifacts/context-selection-contracts.js";
import {
  TASK_WORKSPACE_CONTRACT_NAME,
  TASK_WORKSPACE_CONTRACT_VERSION,
  type TaskWorkspaceArtifactIndexEntry,
  type TaskWorkspaceV0,
  validateTaskWorkspace
} from "../../contracts/artifacts/task-workspace-contracts.js";

export type ContextSelectionProofGapInput = {
  obligationId: string;
  kind: string;
  reason: string;
  requiredEvidenceIds?: string[];
  requiredEvidenceId?: string;
  requiredEvidenceKind?: string;
  terminalBlocking?: boolean;
};

export type BuildTaskWorkspaceInput = {
  workspaceId: string;
  profileId: string;
  artifactRequirements: ArtifactRequirement[];
};

export type BuildContextSelectionInput = {
  selectionId: string;
  workspace: TaskWorkspaceV0;
  strategyId: string;
  budgetMaxBytes: number;
  proofGaps: ContextSelectionProofGapInput[];
  repairEvidenceIds: string[];
  gateRunRecord?: GateRunRecordV0;
};

type CandidateCard = ContextSelectionSelectedCard & {
  sortRank: number;
};

const PRIORITY_RANK: Record<ContextSelectionPriority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3
};

function artifactStatus(status: ArtifactRequirement["status"]): TaskWorkspaceArtifactIndexEntry["status"] {
  if (status === "present" || status === "missing" || status === "invalid") return status;
  return "missing";
}

export function buildTaskWorkspace(input: BuildTaskWorkspaceInput): TaskWorkspaceV0 {
  const artifactIndex: TaskWorkspaceArtifactIndexEntry[] = input.artifactRequirements.map((artifact) => ({
    artifactId: compactText(artifact.artifactId, COMPACT_SOURCE_DETAIL_MAX, "taskWorkspace.artifactId"),
    kind: "evidence",
    relativePath: `evidence/${compactText(artifact.requiredEvidenceId, COMPACT_SOURCE_DETAIL_MAX, "taskWorkspace.relativePath")}`,
    required: true,
    present: artifact.status === "present",
    status: artifactStatus(artifact.status),
    reason: compactText(artifact.reason, COMPACT_TEXT_MAX, "taskWorkspace.reason")
  }));

  return validateTaskWorkspace({
    contract: TASK_WORKSPACE_CONTRACT_NAME,
    version: TASK_WORKSPACE_CONTRACT_VERSION,
    workspaceId: compactText(input.workspaceId, COMPACT_SOURCE_DETAIL_MAX, "taskWorkspace.workspaceId"),
    rootPolicy: "relative",
    allowedPrefixes: ["artifacts/", "evidence/"],
    deniedPrefixes: ["secrets/", "private/"],
    artifactIndex,
    metadata: {
      source: "norm-review",
      profileId: compactText(input.profileId, COMPACT_SOURCE_DETAIL_MAX, "taskWorkspace.profileId")
    }
  });
}

function gapEvidenceIds(gap: ContextSelectionProofGapInput): string[] {
  if (gap.requiredEvidenceIds) return gap.requiredEvidenceIds;
  if (gap.requiredEvidenceId) return [gap.requiredEvidenceId];
  if (gap.requiredEvidenceKind) return [gap.requiredEvidenceKind];
  return [];
}

function makeCard(
  sourceArtifactId: string,
  reasonCode: ContextSelectionReasonCode,
  priority: ContextSelectionPriority,
  title: string,
  estimatedBytes: number,
  sortRank: number
): CandidateCard {
  return {
    cardId: `${reasonCode}:${sourceArtifactId}`,
    sourceArtifactId,
    reasonCode,
    priority,
    estimatedBytes,
    title: compactText(title, COMPACT_TEXT_MAX, "contextSelection.title"),
    sortRank
  };
}

function uniqueCandidates(candidates: CandidateCard[]): CandidateCard[] {
  const bySourceArtifactId = new Map<string, CandidateCard>();
  for (const candidate of candidates) {
    const existing = bySourceArtifactId.get(candidate.sourceArtifactId);
    if (!existing || candidate.sortRank < existing.sortRank) bySourceArtifactId.set(candidate.sourceArtifactId, candidate);
  }
  return [...bySourceArtifactId.values()];
}

export function buildContextSelection(input: BuildContextSelectionInput): ContextSelectionV0 {
  const candidates: CandidateCard[] = [];
  for (const gap of input.proofGaps.filter((proofGap) => proofGap.terminalBlocking)) {
    for (const evidenceId of gapEvidenceIds(gap)) {
      candidates.push(makeCard(
        evidenceId,
        "terminal_blocking_gap",
        "critical",
        `Terminal blocking proof gap: ${gap.kind}`,
        128,
        0
      ));
    }
  }
  for (const evidenceId of input.repairEvidenceIds) {
    candidates.push(makeCard(evidenceId, "repair_evidence", "high", `Repair evidence needed: ${evidenceId}`, 128, 1));
  }
  for (const artifact of input.workspace.artifactIndex.filter((entry) => entry.required && (entry.status === "missing" || entry.status === "failed"))) {
    const reasonCode: ContextSelectionReasonCode = artifact.status === "failed" ? "failed_required_artifact" : "missing_required_artifact";
    candidates.push(makeCard(artifact.artifactId, reasonCode, "medium", `Required artifact ${artifact.status}: ${artifact.artifactId}`, 128, 2));
  }
  for (const gate of input.gateRunRecord?.results ?? []) {
    if (gate.status === "pass") continue;
    candidates.push(makeCard(gate.gateId, "gate_diagnostic", "low", `Gate diagnostic: ${gate.reasonCode}`, 96, 3));
  }

  const ordered = uniqueCandidates(candidates).sort((left, right) =>
    left.sortRank - right.sortRank ||
    PRIORITY_RANK[left.priority] - PRIORITY_RANK[right.priority] ||
    left.sourceArtifactId.localeCompare(right.sourceArtifactId) ||
    left.cardId.localeCompare(right.cardId)
  );

  let usedBytes = 0;
  const selectedCards: ContextSelectionSelectedCard[] = [];
  const omittedCards: ContextSelectionV0["omittedCards"] = [];
  for (const candidate of ordered) {
    const { sortRank: _sortRank, ...card } = candidate;
    if (usedBytes + card.estimatedBytes <= input.budgetMaxBytes) {
      usedBytes += card.estimatedBytes;
      selectedCards.push(card);
    } else {
      omittedCards.push({
        cardId: card.cardId,
        sourceArtifactId: card.sourceArtifactId,
        reasonCode: "budget_exceeded",
        estimatedBytes: card.estimatedBytes,
        title: card.title
      });
    }
  }

  const omittedBytes = omittedCards.reduce((sum, card) => sum + card.estimatedBytes, 0);
  return validateContextSelection({
    contract: CONTEXT_SELECTION_CONTRACT_NAME,
    version: CONTEXT_SELECTION_CONTRACT_VERSION,
    selectionId: compactText(input.selectionId, COMPACT_SOURCE_DETAIL_MAX, "contextSelection.selectionId"),
    workspaceId: input.workspace.workspaceId,
    strategyId: compactText(input.strategyId, COMPACT_SOURCE_DETAIL_MAX, "contextSelection.strategyId"),
    budget: {
      maxBytes: input.budgetMaxBytes,
      usedBytes
    },
    selectedCards,
    omittedCards,
    summary: {
      totalCards: selectedCards.length + omittedCards.length,
      selectedCount: selectedCards.length,
      omittedCount: omittedCards.length,
      selectedBytes: usedBytes,
      omittedBytes
    }
  });
}
