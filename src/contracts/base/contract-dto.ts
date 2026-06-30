// Contract DTO types for interface payloads
// Opaque implementation-layer types are typed as unknown at the contract boundary
// because contracts validate shape, not internal semantics.

export type TaskMode = "no-mutation" | "software-dev" | "read_only" | "controlled_mutation";

export type EnforcementMode = "shadow" | "advisory" | "blocking";

export type ContractVerificationCommand = string[];

export type ContractTaskManifest = {
  version: "0.5";
  taskId: string;
  normProfile?: string;
  mode: TaskMode;
  enforcementMode?: EnforcementMode;
  goal: string;
  workspace: string;
  allowsMutation: boolean;
  verification: {
    required: boolean;
    commands: ContractVerificationCommand[];
  };
  constraints?: {
    allowedPaths?: string[];
    forbiddenPaths?: string[];
    includePatterns?: string[];
    excludePatterns?: string[];
  };
};

// Opaque implementation-layer output types.
// Contracts passes these through without inspection.
export type ContractLedger = unknown;
export type ContractEnforcement = unknown;
export type ContractOpenObligations = unknown;
