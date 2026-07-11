import { createHash } from "node:crypto";
import type { VerificationAllowlist } from "../verification/index.js";

export type VerificationSelectionRow = {
  requirementId: string;
  commandId: string | null;
  reason: string;
};

export type RepairVerificationPlan = {
  selectedCommandIds: string[];
  selectionRows: VerificationSelectionRow[];
  unmappedRequirementIds: string[];
  sourceIdentities: {
    repairPacketId: string;
    sourceDeliveryId: string;
    targetCheckpointId: string;
    sourceGateCheckpointId: string | null;
  };
  planHash: string;
};

/**
 * Minimal deterministic verification plan.
 * Evidence requirement ids are not permanently equated with command ids;
 * only explicit allowlist command ids and exact mapping matches are selected.
 */
export function buildRepairVerificationPlan(input: {
  requirementIds: string[];
  allowlist: VerificationAllowlist;
  /** Optional exact mapping from requirement id → command id (never invented). */
  commandIdByRequirementId?: Record<string, string>;
  repairPacketId: string;
  sourceDeliveryId: string;
  targetCheckpointId: string;
  sourceGateCheckpointId?: string | null;
  instructionTargets?: string[];
}): RepairVerificationPlan {
  const allowlistIds = new Set(input.allowlist.commands.map(({ commandId }) => commandId));
  const mapping = input.commandIdByRequirementId ?? {};
  const requirements = [
    ...new Set([
      ...input.requirementIds,
      ...(input.instructionTargets ?? []).filter((id) => id.length > 0)
    ])
  ].sort();

  const selectionRows: VerificationSelectionRow[] = [];
  const selected = new Set<string>();
  const unmapped: string[] = [];

  for (const requirementId of requirements) {
    const mapped = mapping[requirementId];
    if (mapped !== undefined && allowlistIds.has(mapped)) {
      selected.add(mapped);
      selectionRows.push({
        requirementId,
        commandId: mapped,
        reason: mapped === requirementId ? "allowlist_exact_id" : "explicit_requirement_mapping"
      });
      continue;
    }
    if (allowlistIds.has(requirementId)) {
      selected.add(requirementId);
      selectionRows.push({
        requirementId,
        commandId: requirementId,
        reason: "allowlist_exact_id"
      });
      continue;
    }
    unmapped.push(requirementId);
    selectionRows.push({
      requirementId,
      commandId: null,
      reason: "unmapped_requirement"
    });
  }

  const selectedCommandIds = [...selected].sort();
  const sourceIdentities = {
    repairPacketId: input.repairPacketId,
    sourceDeliveryId: input.sourceDeliveryId,
    targetCheckpointId: input.targetCheckpointId,
    sourceGateCheckpointId: input.sourceGateCheckpointId ?? null
  };
  const planHash = createHash("sha256")
    .update(
      JSON.stringify({
        selectedCommandIds,
        unmappedRequirementIds: unmapped,
        selectionRows,
        sourceIdentities
      })
    )
    .digest("hex");

  return {
    selectedCommandIds,
    selectionRows,
    unmappedRequirementIds: unmapped,
    sourceIdentities,
    planHash
  };
}
