import { createHash } from "node:crypto";
import type { WorkspaceRevision } from "../../contracts/v2/common.js";
import { requireCompactId, requireHash } from "../../contracts/v2/common.js";
import {
  validateTrustedGateBinding,
  type LoadedGateRecord
} from "../agent-gate/gate-store.js";
import { loadStoredVerificationResults } from "../verification/verification-store.js";
import type { RepairControlPolicy } from "./policy.js";
import { hashRepairControlPolicy } from "./policy.js";

function hashCanonical(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function sorted(values: readonly string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export type TrustedGateDecision = {
  gateId: string;
  decisionId: string;
  checkpointId: string;
  workspaceRevision: WorkspaceRevision;
  identityInput: GateDecisionIdentityInput;
  record: LoadedGateRecord;
};

export type GateDecisionIdentityInput = {
  runId: string;
  gateId: string;
  status: string;
  checkpointId: string;
  checkpointWorkspaceRevision: WorkspaceRevision;
  selectedVerificationRecordIds: string[];
  selectedVerificationCommandIds: string[];
  verificationOutcomes: Array<{
    recordId: string;
    commandId: string;
    exitCode: number;
    checkpointId: string;
    checkpointWorkspaceRevision: WorkspaceRevision;
    postExecutionWorkspaceRevision: WorkspaceRevision;
    stale: boolean;
  }>;
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  openObligationIds: string[];
};

export function deriveGateDecisionIdentityFromCanonical(
  input: GateDecisionIdentityInput
): string {
  const verificationOutcomes = [...input.verificationOutcomes].sort((a, b) =>
    a.recordId.localeCompare(b.recordId)
  );
  return `gate_decision_${hashCanonical({
    runId: requireCompactId(input.runId, "runId"),
    gateId: requireCompactId(input.gateId, "gateId"),
    status: input.status,
    checkpointId: requireCompactId(input.checkpointId, "checkpointId"),
    checkpointWorkspaceRevision: input.checkpointWorkspaceRevision,
    selectedVerificationRecordIds: sorted(input.selectedVerificationRecordIds),
    selectedVerificationCommandIds: sorted(input.selectedVerificationCommandIds),
    verificationOutcomes,
    missingEvidenceIds: sorted(input.missingEvidenceIds),
    failedEvidenceIds: sorted(input.failedEvidenceIds),
    openObligationIds: sorted(input.openObligationIds)
  })}`;
}

export async function deriveTrustedGateDecision(input: {
  runRoot: string;
  runId: string;
  gateId: string;
}): Promise<
  | { status: "ok"; decision: TrustedGateDecision }
  | { status: "failed"; reason: string; message: string }
> {
  const gate = await validateTrustedGateBinding(input);
  if (gate.status !== "ok") return gate;
  const verification = await loadStoredVerificationResults(input.runRoot, input.runId, {
    pointerValidation: "metadata"
  });
  if (verification.status !== "ok") return verification;
  const selected = gate.record.meta.selectedVerificationRecordIds.map((recordId) => {
    const found = verification.records.find((entry) => entry.meta.recordId === recordId);
    if (!found) throw new Error(`trusted Gate verification is missing: ${recordId}`);
    return {
      recordId: found.meta.recordId,
      commandId: found.meta.commandId,
      exitCode: found.packet.exitCode,
      checkpointId: found.meta.checkpointId,
      checkpointWorkspaceRevision: found.meta.checkpointWorkspaceRevision,
      postExecutionWorkspaceRevision: found.meta.postExecutionWorkspaceRevision,
      stale: found.meta.stale
    };
  });
  selected.sort((a, b) => a.recordId.localeCompare(b.recordId));
  const identityInput: GateDecisionIdentityInput = {
    runId: input.runId,
    gateId: gate.record.meta.gateId,
    status: gate.record.packet.status,
    checkpointId: gate.record.packet.checkpointId,
    checkpointWorkspaceRevision: gate.checkpoint.workspaceRevision,
    selectedVerificationRecordIds: selected.map((entry) => entry.recordId),
    selectedVerificationCommandIds: sorted(selected.map((entry) => entry.commandId)),
    verificationOutcomes: selected,
    missingEvidenceIds: sorted(gate.record.meta.missingEvidenceIds),
    failedEvidenceIds: sorted(gate.record.meta.failedEvidenceIds),
    openObligationIds: sorted(gate.record.meta.openObligationIds)
  };
  const decisionId = deriveGateDecisionIdentityFromCanonical(identityInput);
  return {
    status: "ok",
    decision: {
      gateId: gate.record.meta.gateId,
      decisionId,
      checkpointId: gate.record.packet.checkpointId,
      workspaceRevision: gate.checkpoint.workspaceRevision,
      identityInput,
      record: gate.record
    }
  };
}

export function deriveRepairControlLoopId(input: {
  runId: string;
  initialGateId: string;
  initialGateDecisionId: string;
  policy: RepairControlPolicy;
}): string {
  const runId = requireCompactId(input.runId, "runId");
  const initialGateId = requireCompactId(input.initialGateId, "initialGateId");
  const initialGateDecisionId = requireCompactId(
    input.initialGateDecisionId,
    "initialGateDecisionId"
  );
  const policyHash = hashRepairControlPolicy(input.policy);
  return `repair_loop_${hashCanonical({ runId, initialGateId, initialGateDecisionId, policyHash })}`;
}

export function deriveRoundStorageId(loopId: string, roundNumber: number): string {
  requireCompactId(loopId, "loopId");
  if (!Number.isSafeInteger(roundNumber) || roundNumber <= 0) {
    throw new Error("roundNumber must be a positive safe integer");
  }
  return `repair_round_record_${hashCanonical({ loopId, roundNumber })}`;
}

export type NoProgressFingerprintInput = {
  openObligationIds: string[];
  missingEvidenceIds: string[];
  failedVerificationCommandIds: string[];
  gateStatus: string;
  gateDecisionId: string;
  changedPathIds: string[];
  workspaceRevisionDelta: string;
  proofGapCategories: string[];
};

export function deriveNoProgressFingerprint(input: NoProgressFingerprintInput): string {
  requireCompactId(input.gateDecisionId, "gateDecisionId");
  requireHash(input.workspaceRevisionDelta, "workspaceRevisionDelta");
  return `no_progress_${hashCanonical({
    openObligationIds: sorted(input.openObligationIds),
    missingEvidenceIds: sorted(input.missingEvidenceIds),
    failedVerificationCommandIds: sorted(input.failedVerificationCommandIds),
    gateStatus: input.gateStatus,
    gateDecisionId: input.gateDecisionId,
    changedPathIds: sorted(input.changedPathIds),
    workspaceRevisionDelta: input.workspaceRevisionDelta,
    proofGapCategories: sorted(input.proofGapCategories)
  })}`;
}

export function hashRepairControlValue(value: unknown): string {
  return hashCanonical(value);
}
