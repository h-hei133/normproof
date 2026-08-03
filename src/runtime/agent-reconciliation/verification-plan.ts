import { createHash } from "node:crypto";
import type { VerificationAllowlist } from "../verification/index.js";
import type { RepairDispatchBinding } from "./dispatch.js";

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
    sourceDispatch: RepairDispatchBinding;
    /** Null for operator-mediated handoff dispatch. */
    sourceDeliveryId: string | null;
    targetCheckpointId: string;
    sourceGateId: string;
    sourceGateCheckpointId: string;
  };
  planHash: string;
};

/**
 * Minimal deterministic verification plan.
 * Evidence requirement ids are not permanently equated with command ids;
 * only explicit allowlist command ids and exact mapping matches are selected.
 * Source Gate id participates in the plan hash.
 */
export function buildRepairVerificationPlan(input: {
  requirementIds: string[];
  allowlist: VerificationAllowlist;
  /** Optional exact mapping from requirement id → command id (never invented). */
  commandIdByRequirementId?: Record<string, string>;
  repairPacketId: string;
  sourceDispatch?: RepairDispatchBinding;
  /** Compatibility input for the existing Supervisor-delivery path. */
  sourceDeliveryId?: string;
  targetCheckpointId: string;
  sourceGateId: string;
  sourceGateCheckpointId: string;
  instructionTargets?: string[];
}): RepairVerificationPlan {
  const sourceDispatch: RepairDispatchBinding = input.sourceDispatch ?? {
    kind: "supervisor_delivery",
    deliveryId: input.sourceDeliveryId!
  };
  const sourceDeliveryId = sourceDispatch.kind === "supervisor_delivery"
    ? sourceDispatch.deliveryId
    : null;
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
    sourceDispatch,
    sourceDeliveryId,
    targetCheckpointId: input.targetCheckpointId,
    sourceGateId: input.sourceGateId,
    sourceGateCheckpointId: input.sourceGateCheckpointId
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
