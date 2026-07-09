import { V2_CONTRACT_VERSION } from "../common.js";

export const CHECKPOINT_CONTRACT_NAME = "NormProofV2Checkpoint" as const;
export const CHECKPOINT_CONTRACT_VERSION = V2_CONTRACT_VERSION;

export const CHECKPOINT_KINDS = [
  "before",
  "turn_end",
  "verification",
  "repair",
  "final"
] as const;

export const ROOT_PARENT_MARKER = "root" as const;

export const CHECKPOINT_KEYS = new Set([
  "contract",
  "version",
  "runId",
  "checkpointId",
  "parentCheckpointId",
  "kind",
  "workspaceRevision",
  "taskManifestHash",
  "createdAt",
  "changedFileSummary",
  "evidencePointerIds",
  "stalePolicy"
]);

export const CHANGED_FILE_SUMMARY_KEYS = new Set(["changedCount", "pathIds"]);

export const STALE_POLICY_KEYS = new Set(["bindCheckpointId", "bindWorkspaceRevision"]);
