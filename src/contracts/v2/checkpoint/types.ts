import type { WorkspaceRevision } from "../common.js";
import type {
  CHECKPOINT_CONTRACT_NAME,
  CHECKPOINT_CONTRACT_VERSION,
  CHECKPOINT_KINDS,
  ROOT_PARENT_MARKER
} from "./constants.js";

export type CheckpointKind = (typeof CHECKPOINT_KINDS)[number];
export type CheckpointContractName = typeof CHECKPOINT_CONTRACT_NAME;
export type CheckpointContractVersion = typeof CHECKPOINT_CONTRACT_VERSION;
export type RootParentMarker = typeof ROOT_PARENT_MARKER;

export type ChangedFileSummary = {
  changedCount: number;
  pathIds: string[];
};

export type CheckpointStalePolicy = {
  bindCheckpointId: true;
  bindWorkspaceRevision: true;
};

export type CheckpointRecord = {
  contract: CheckpointContractName;
  version: CheckpointContractVersion;
  runId: string;
  checkpointId: string;
  parentCheckpointId: string;
  kind: CheckpointKind;
  workspaceRevision: WorkspaceRevision;
  taskManifestHash: string;
  createdAt: string;
  changedFileSummary: ChangedFileSummary;
  evidencePointerIds: string[];
  stalePolicy: CheckpointStalePolicy;
};
