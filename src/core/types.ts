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
