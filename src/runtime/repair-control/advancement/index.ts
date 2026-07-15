export { startRepairControl } from "./start.js";
export {
  advanceRepairControl,
  approveRepairControl,
  stopRepairControl
} from "./advance.js";

export type RepairControlOperationInput = {
  runRoot: string;
  runId: string;
  createdAt?: string;
};

type SafeFacts = {
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

type SafeDurableMutation = "committed" | "not_committed" | "unknown";
type SafeReleaseSettlement =
  | "confirmed"
  | "not_acquired"
  | "existing_recovery_retained"
  | "acquisition_recovery_retained"
  | "acquisition_recovery_unconfirmed"
  | "unconfirmed"
  | "ownership_lost"
  | "retained_for_recovery";

export type RepairControlOperationResult =
  | (SafeFacts & {
      status: "committed";
      loopId: string;
      committedSequence: number;
      previousStateKind: string | null;
      nextStateKind: string;
      intentKinds: string[];
      durableMutation: SafeDurableMutation;
      releaseSettlement: SafeReleaseSettlement;
      recoveryRequired: boolean;
    })
  | (SafeFacts & {
      status: "not_ready" | "approval_required" | "terminal" | "failed";
      reason: string;
      message: string;
      loopId?: string;
      committedSequence?: number;
      previousStateKind?: string | null;
      nextStateKind?: string;
      durableMutation: SafeDurableMutation;
      releaseSettlement: SafeReleaseSettlement;
      recoveryRequired: boolean;
    });

export const SAFE_REPAIR_CONTROL_FACTS = {
  proofEvidence: false,
  proofTruth: false,
  finalizationAllowed: false
} as const;
