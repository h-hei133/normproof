import type { EnforcementMode } from "./enforcement-mode.js";
import type { ObligationStatus, VerdictStatus } from "../contracts/base/types.js";

export type EnforcementOpenBlockingObligation = {
  id: string;
  title: string;
  status: ObligationStatus;
  reason: string;
};

export type EnforcementResult = {
  enforcementVersion: "0.10";
  runId: string;
  mode: EnforcementMode;
  sourceVerdict: VerdictStatus;
  wouldBlock: boolean;
  didBlock: boolean;
  exitCode: number;
  reason: string;
  openBlockingObligationCount: number;
  openBlockingObligations: EnforcementOpenBlockingObligation[];
  proofGapSummary: string[];
  repairPlanAvailable: boolean;
  createdAt: string;
};
