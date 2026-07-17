import { createHash } from "node:crypto";
import type { CompletionClaim } from "../../contracts/v2/agent-protocol/index.js";
import {
  hashRepairControlValue,
  type TrustedGateDecision
} from "../repair-control/identity.js";
import type { RestoredRepairControlLoop } from "../repair-control/restoration.js";

export type CompletionCandidateBinding = {
  runId: string;
  loopId: string;
  committedSequence: number;
  roundStorageId: string;
  roundNumber: number;
  gateId: string;
  gateDecisionId: string;
  checkpointId: string;
};

export function hashCanonicalCompletionClaim(claim: CompletionClaim): string {
  return createHash("sha256").update(JSON.stringify(claim)).digest("hex");
}

export function deriveCompletionCandidateIdentity(binding: CompletionCandidateBinding): string {
  return hashRepairControlValue(binding);
}

export function completionClaimRecordId(candidateIdentity: string): string {
  return `completion_claim_${candidateIdentity}`;
}

export function deriveCompletionCandidateFromSnapshot(input: {
  runId: string;
  repairControl: RestoredRepairControlLoop;
  trustedGate:
    | { status: "ok"; decision: TrustedGateDecision }
    | { status: "failed"; reason: string; message: string };
}):
  | { status: "ok"; binding: CompletionCandidateBinding; candidateIdentity: string }
  | { status: "blocked" | "failed"; reason: string; message: string }
{
  const state = input.repairControl.state;
  if (state.kind !== "completion_candidate") {
    return { status: "blocked", reason: "completion_candidate_required", message: "completion claim intake requires canonical completion_candidate state" };
  }
  const gate = input.trustedGate;
  if (gate.status !== "ok") return { status: "failed", reason: gate.reason, message: gate.message };
  if (
    gate.decision.gateId !== state.gateId
    || gate.decision.decisionId !== state.gateDecisionId
  ) {
    return { status: "failed", reason: "completion_candidate_gate_mismatch", message: "completion candidate Gate decision binding is invalid" };
  }
  const binding: CompletionCandidateBinding = {
    runId: input.runId,
    loopId: state.loopId,
    committedSequence: input.repairControl.committedSequence,
    roundStorageId: state.roundStorageId,
    roundNumber: state.roundNumber,
    gateId: state.gateId,
    gateDecisionId: state.gateDecisionId,
    checkpointId: gate.decision.checkpointId
  };
  return { status: "ok", binding, candidateIdentity: deriveCompletionCandidateIdentity(binding) };
}

export function selectCurrentCompletionClaim<T extends { meta: { candidateIdentity: string } }>(input: {
  records: T[];
  candidateIdentity: string;
}):
  | { status: "ok"; record: T | null }
  | { status: "failed"; reason: string; message: string } {
  const current = input.records.filter(
    (record) => record.meta.candidateIdentity === input.candidateIdentity
  );
  if (current.length > 1) {
    return { status: "failed", reason: "completion_claim_store_ambiguous", message: "more than one claim is bound to the current completion candidate" };
  }
  return { status: "ok", record: current[0] ?? null };
}
