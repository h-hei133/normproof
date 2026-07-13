import { createHash } from "node:crypto";
import type { WorkspaceRevision } from "../../contracts/v2/common.js";
import {
  rejectUnknown,
  requireCompactId,
  requireHash,
  requireInt,
  requireObj,
  requireStr,
  requireStringArray
} from "../../contracts/v2/common.js";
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
  semanticSnapshot: GateSemanticSnapshot;
  equivalenceFingerprint: string;
  substantiveProgressFingerprint: string;
  record: LoadedGateRecord;
};

export type GateSemanticSnapshot = {
  status: string;
  openObligationIds: string[];
  missingEvidenceIds: string[];
  failedEvidenceIds: string[];
  failedVerificationOutcomes: Array<{ commandId: string; exitCode: number }>;
};

const GATE_SEMANTIC_KEYS = new Set([
  "status",
  "openObligationIds",
  "missingEvidenceIds",
  "failedEvidenceIds",
  "failedVerificationOutcomes"
]);

function canonicalSemanticIds(value: unknown, label: string): string[] {
  const parsed = requireStringArray(value, label);
  parsed.forEach((id) => requireCompactId(id, `${label}[]`));
  const canonical = sorted(parsed);
  if (JSON.stringify(parsed) !== JSON.stringify(canonical)) {
    throw new Error(`${label} must be unique and sorted`);
  }
  return canonical;
}

export function validateGateSemanticSnapshot(value: unknown): GateSemanticSnapshot {
  const obj = requireObj(value, "GateSemanticSnapshot");
  rejectUnknown(obj, GATE_SEMANTIC_KEYS, "GateSemanticSnapshot");
  if (!Array.isArray(obj.failedVerificationOutcomes)) {
    throw new Error("GateSemanticSnapshot.failedVerificationOutcomes must be an array");
  }
  const outcomes = obj.failedVerificationOutcomes.map((entry, index) => {
    const outcome = requireObj(entry, `GateSemanticSnapshot.failedVerificationOutcomes[${index}]`);
    rejectUnknown(
      outcome,
      new Set(["commandId", "exitCode"]),
      `GateSemanticSnapshot.failedVerificationOutcomes[${index}]`
    );
    return {
      commandId: requireCompactId(outcome.commandId, "GateSemanticSnapshot.commandId"),
      exitCode: requireInt(outcome.exitCode, "GateSemanticSnapshot.exitCode")
    };
  });
  const canonicalOutcomes = [...outcomes].sort((a, b) =>
    a.commandId.localeCompare(b.commandId) || a.exitCode - b.exitCode
  );
  if (JSON.stringify(outcomes) !== JSON.stringify(canonicalOutcomes)) {
    throw new Error("Gate semantic verification outcomes must be sorted");
  }
  return {
    status: requireStr(obj.status, "GateSemanticSnapshot.status"),
    openObligationIds: canonicalSemanticIds(
      obj.openObligationIds,
      "GateSemanticSnapshot.openObligationIds"
    ),
    missingEvidenceIds: canonicalSemanticIds(
      obj.missingEvidenceIds,
      "GateSemanticSnapshot.missingEvidenceIds"
    ),
    failedEvidenceIds: canonicalSemanticIds(
      obj.failedEvidenceIds,
      "GateSemanticSnapshot.failedEvidenceIds"
    ),
    failedVerificationOutcomes: canonicalOutcomes
  };
}

function canonicalizeGateSemanticSnapshot(value: unknown): GateSemanticSnapshot {
  const obj = requireObj(value, "GateSemanticSnapshot");
  rejectUnknown(obj, GATE_SEMANTIC_KEYS, "GateSemanticSnapshot");
  const ids = (field: "openObligationIds" | "missingEvidenceIds" | "failedEvidenceIds") => {
    const values = requireStringArray(obj[field], `GateSemanticSnapshot.${field}`);
    values.forEach((id) => requireCompactId(id, `GateSemanticSnapshot.${field}[]`));
    if (new Set(values).size !== values.length) {
      throw new Error(`GateSemanticSnapshot.${field} must be unique`);
    }
    return [...values].sort((a, b) => a.localeCompare(b));
  };
  if (!Array.isArray(obj.failedVerificationOutcomes)) {
    throw new Error("GateSemanticSnapshot.failedVerificationOutcomes must be an array");
  }
  const outcomes = obj.failedVerificationOutcomes.map((entry, index) => {
    const outcome = requireObj(entry, `GateSemanticSnapshot.failedVerificationOutcomes[${index}]`);
    rejectUnknown(
      outcome,
      new Set(["commandId", "exitCode"]),
      `GateSemanticSnapshot.failedVerificationOutcomes[${index}]`
    );
    return {
      commandId: requireCompactId(outcome.commandId, "GateSemanticSnapshot.commandId"),
      exitCode: requireInt(outcome.exitCode, "GateSemanticSnapshot.exitCode")
    };
  });
  const outcomeKeys = outcomes.map((entry) => `${entry.commandId}:${entry.exitCode}`);
  if (new Set(outcomeKeys).size !== outcomeKeys.length) {
    throw new Error("Gate semantic verification outcomes must be unique");
  }
  return validateGateSemanticSnapshot({
    status: requireStr(obj.status, "GateSemanticSnapshot.status"),
    openObligationIds: ids("openObligationIds"),
    missingEvidenceIds: ids("missingEvidenceIds"),
    failedEvidenceIds: ids("failedEvidenceIds"),
    failedVerificationOutcomes: [...outcomes].sort(
      (a, b) => a.commandId.localeCompare(b.commandId) || a.exitCode - b.exitCode
    )
  });
}

export function deriveGateEquivalenceFingerprint(snapshot: GateSemanticSnapshot): string {
  return `gate_equivalence_${hashCanonical(canonicalizeGateSemanticSnapshot(snapshot))}`;
}

export function deriveSubstantiveProgressFingerprint(snapshot: GateSemanticSnapshot): string {
  return `substantive_progress_${hashCanonical(canonicalizeGateSemanticSnapshot(snapshot))}`;
}

export function deriveWorkspaceDeltaContextHash(input: {
  source: WorkspaceRevision;
  resulting: WorkspaceRevision;
}): string {
  return hashCanonical(input);
}

function strictlyReduced(previous: readonly string[], next: readonly string[]): boolean {
  const previousSet = new Set(previous);
  return next.length < previous.length && next.every((value) => previousSet.has(value));
}

export function hasSubstantiveGateProgress(
  previousValue: GateSemanticSnapshot,
  nextValue: GateSemanticSnapshot
): boolean {
  const previous = validateGateSemanticSnapshot(previousValue);
  const next = validateGateSemanticSnapshot(nextValue);
  const statusRank = (status: string): number =>
    status === "continue_allowed" ? 3 : status === "repair_required" ? 2 : 1;
  const dimensions = [
    statusRank(next.status) - statusRank(previous.status),
    setProgress(previous.openObligationIds, next.openObligationIds),
    setProgress(previous.missingEvidenceIds, next.missingEvidenceIds),
    setProgress(previous.failedEvidenceIds, next.failedEvidenceIds),
    setProgress(
      previous.failedVerificationOutcomes.map((entry) => `${entry.commandId}:${entry.exitCode}`),
      next.failedVerificationOutcomes.map((entry) => `${entry.commandId}:${entry.exitCode}`)
    )
  ];
  return dimensions.some((value) => value > 0) && dimensions.every((value) => value >= 0);
}

function setProgress(previous: readonly string[], next: readonly string[]): -1 | 0 | 1 {
  if (JSON.stringify(previous) === JSON.stringify(next)) return 0;
  if (strictlyReduced(previous, next)) return 1;
  return -1;
}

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
  const semanticSnapshot = validateGateSemanticSnapshot({
    status: identityInput.status,
    openObligationIds: identityInput.openObligationIds,
    missingEvidenceIds: identityInput.missingEvidenceIds,
    failedEvidenceIds: identityInput.failedEvidenceIds,
    failedVerificationOutcomes: identityInput.verificationOutcomes
      .filter((outcome) => outcome.exitCode !== 0)
      .map((outcome) => ({ commandId: outcome.commandId, exitCode: outcome.exitCode }))
      .sort((a, b) => a.commandId.localeCompare(b.commandId) || a.exitCode - b.exitCode)
  });
  return {
    status: "ok",
    decision: {
      gateId: gate.record.meta.gateId,
      decisionId,
      checkpointId: gate.record.packet.checkpointId,
      workspaceRevision: gate.checkpoint.workspaceRevision,
      identityInput,
      semanticSnapshot,
      equivalenceFingerprint: deriveGateEquivalenceFingerprint(semanticSnapshot),
      substantiveProgressFingerprint: deriveSubstantiveProgressFingerprint(semanticSnapshot),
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

export function hashRepairControlValue(value: unknown): string {
  return hashCanonical(value);
}
