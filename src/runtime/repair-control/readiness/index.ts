import type { RepairControlOperationInput } from "../advancement/advance.js";
import type { RepairControlActionIntent, RepairControlStateKind } from "../model.js";
import {
  deriveRepairControlDecisionAt,
  type RepairControlRequiredCanonicalIdentity
} from "./derive.js";

export type { RepairControlRequiredCanonicalIdentity } from "./derive.js";

export type RepairControlReadinessKind =
  | "advance_ready"
  | "execute_ready"
  | "waiting_external"
  | "approval_required"
  | "terminal"
  | "failed";

export type RepairControlNextControlKind = "advance" | "execute" | "approve" | "wait" | "none";

export type RepairControlReadinessIntentKind = RepairControlActionIntent["type"];

export type RepairControlReadinessSummary = {
  readinessKind: RepairControlReadinessKind;
  nextControlKind: RepairControlNextControlKind;
  intentKind: RepairControlReadinessIntentKind | null;
  reason: string;
  committedSequence: number | null;
};

export type RepairControlReadinessResult = {
  status: "ok" | "failed";
  reason: string;
  message: string;
  loopId: string | null;
  committedSequence: number | null;
  currentStateKind: RepairControlStateKind | null;
  readinessKind: RepairControlReadinessKind;
  nextControlKind: RepairControlNextControlKind;
  intentKind: RepairControlReadinessIntentKind | null;
  requiredCanonicalIdentity: RepairControlRequiredCanonicalIdentity | null;
  mutationPerformed: false;
  executionPerformed: false;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export async function observeRepairControlReadiness(
  input: RepairControlOperationInput
): Promise<RepairControlReadinessResult> {
  const decision = await deriveRepairControlDecisionAt(input, new Date().toISOString());
  return {
    status: decision.status,
    reason: decision.reason,
    message: decision.message,
    loopId: decision.restored?.restored.definition.loopId ?? null,
    committedSequence: decision.restored?.restored.committedSequence ?? null,
    currentStateKind: decision.currentStateKind,
    readinessKind: decision.readinessKind,
    nextControlKind: decision.nextControlKind,
    intentKind: decision.intentKind,
    requiredCanonicalIdentity: decision.requiredCanonicalIdentity,
    mutationPerformed: false,
    executionPerformed: false,
    proofEvidence: false,
    proofTruth: false,
    finalizationAllowed: false
  };
}
