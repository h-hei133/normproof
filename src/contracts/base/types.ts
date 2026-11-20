export type EvidenceAuthority = "A0" | "A1" | "A2" | "A3" | "A4";

export type Evidence = {
  id: string;
  kind: string;
  path: string;
  authority: EvidenceAuthority;
  summary: string;
};

export type ObligationStatus = "satisfied" | "missing" | "failed";

export type Obligation = {
  id: string;
  title: string;
  blocking: boolean;
  status: ObligationStatus;
  evidenceIds: string[];
  reason: string;
};

export type VerdictStatus = "proven" | "partial" | "not_proven" | "failed";

export type Verdict = {
  runId: string;
  status: VerdictStatus;
  obligations: Obligation[];
  evidence: Evidence[];
  summary: string;
};

export type EvidencePointer = {
  id: string;
  path: string;
  present: boolean;
  byteSize: number;
  contentLoaded: boolean;
  hash?: string;
  modifiedTime?: number;
  error?: string;
};

export type EvidenceMap = Record<string, EvidencePointer>;

export const EVIDENCE_SET_MAX_MEMBERS = 80_000;
export const EVIDENCE_SET_MAX_BYTES = 12 * 1024 * 1024;

export type EvidenceContentResult = {
  content: string | null;
  error?: string;
};

export type TypedEvidenceReadResult = {
  status: "loaded" | "missing" | "unreadable" | "denied" | "oversized" | "invalid" | "stale" | "unsupported";
  content?: string;
  error?: string;
};

export type EvidenceContentReader = (pointer: EvidencePointer, maxBytes?: number) => Promise<EvidenceContentResult>;

export type RunInputs = {
  runId: string;
  taskText: string;
  taskAllowsMutation?: boolean;
  evidences?: EvidenceMap;
};

/** Records a bound only when its owning collector or evaluator queries it. */
export type EvidenceLimitName = "maxFileBytes" | "maxPaths" | "maxRecords" | "maxGraphEdges"
  | "maxGraphHoles" | "maxGraphListingBytes" | "maxGraphSourceBytes" | "maxGraphSpecifierBytes"
  | "maxDirectoryEntries" | "maxPendingDirectories" | "maxDirectoryDepth" | "maxPathBytes"
  | "expressionMaxGraphEdges" | "expressionMaxSetMembers" | "expressionMaxGraphSteps";
export type EvidenceLimits = Partial<Record<EvidenceLimitName, number>>;
export type EvidenceLimitObserver = (evidenceId: string, name: EvidenceLimitName, value: number) => void;
