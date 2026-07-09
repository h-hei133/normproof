import type { WorkspaceRevision } from "../../contracts/v2/common.js";
import { revisionsEqual } from "./workspace-revision.js";

export type StaleCheckInput = {
  boundCheckpointId: string;
  boundWorkspaceRevision: WorkspaceRevision;
  currentCheckpointId: string;
  currentWorkspaceRevision: WorkspaceRevision;
};

export type StaleCheckResult = {
  stale: boolean;
  reason: "current" | "checkpoint_id_mismatch" | "workspace_revision_changed";
  /** Process metadata only; not proof truth. */
  proofEvidence: false;
};

/**
 * Compare a bound checkpoint id and workspace revision to a later snapshot.
 * Pure helper: no gate, verification, or repair side effects.
 */
export function checkCheckpointStale(input: StaleCheckInput): StaleCheckResult {
  if (input.boundCheckpointId !== input.currentCheckpointId) {
    return {
      stale: true,
      reason: "checkpoint_id_mismatch",
      proofEvidence: false
    };
  }
  if (!revisionsEqual(input.boundWorkspaceRevision, input.currentWorkspaceRevision)) {
    return {
      stale: true,
      reason: "workspace_revision_changed",
      proofEvidence: false
    };
  }
  return {
    stale: false,
    reason: "current",
    proofEvidence: false
  };
}
