import type {
  GateDefinition,
  GateEvidenceInfo,
  GateResult,
  GateRunSummary,
  GateStatus,
  GateType,
  GateCommandStatus
} from "../contracts/gate-contracts.js";
import {
  INSUFFICIENT_AUTHORITIES,
  isDeterministicGate
} from "../contracts/gate-contracts.js";
import type { EvidenceAuthority } from "../contracts/types.js";

const AUTHORITY_RANK: Record<EvidenceAuthority, number> = {
  A0: 0,
  A1: 1,
  A2: 2,
  A3: 3,
  A4: 4
};

function findEvidence(
  evidence: GateEvidenceInfo[],
  evidenceId: string
): GateEvidenceInfo | undefined {
  return evidence.find((e) => e.id === evidenceId);
}

function allEvidencePresent(
  evidence: GateEvidenceInfo[],
  requiredIds: string[]
): { allPresent: boolean; observedIds: string[] } {
  const observedIds: string[] = [];
  for (const reqId of requiredIds) {
    const ev = findEvidence(evidence, reqId);
    if (ev?.present) {
      observedIds.push(reqId);
    }
  }
  return { allPresent: observedIds.length === requiredIds.length, observedIds };
}

/**
 * Checks whether the provided evidence authority is insufficient for a blocking deterministic gate.
 * A3 and A4 cannot satisfy blocking deterministic gates.
 */
function authorityInsufficient(
  type: GateType,
  severity: "blocking" | "advisory",
  providedAuthority: EvidenceAuthority
): boolean {
  if (!isDeterministicGate(type) || severity !== "blocking") {
    return false;
  }
  return INSUFFICIENT_AUTHORITIES.has(providedAuthority);
}

function buildResult(
  gate: GateDefinition,
  status: GateStatus,
  observedEvidenceIds: string[],
  reason: string
): GateResult {
  return {
    id: gate.id,
    type: gate.type,
    severity: gate.severity,
    status,
    description: gate.description,
    requiredEvidenceIds: gate.requiredEvidenceIds,
    observedEvidenceIds,
    reason
  };
}

function evaluateArtifactExists(
  gate: GateDefinition,
  evidence: GateEvidenceInfo[]
): GateResult {
  const { allPresent, observedIds } = allEvidencePresent(evidence, gate.requiredEvidenceIds);

  if (!allPresent) {
    const missing = gate.requiredEvidenceIds.filter((id) => !observedIds.includes(id));
    return buildResult(gate, "fail", observedIds, `Missing evidence: ${missing.join(", ")}`);
  }

  // Check authority for blocking deterministic gates
  for (const reqId of gate.requiredEvidenceIds) {
    const ev = findEvidence(evidence, reqId);
    if (ev && authorityInsufficient(gate.type, gate.severity, ev.authority)) {
      return buildResult(
        gate,
        "fail",
        observedIds,
        `Evidence ${reqId} has insufficient authority ${ev.authority} for blocking deterministic gate`
      );
    }
  }

  return buildResult(gate, "pass", observedIds, "All required evidence present");
}

function evaluateSchemaValid(
  gate: GateDefinition,
  evidence: GateEvidenceInfo[],
  validatorResult?: boolean
): GateResult {
  const { observedIds } = allEvidencePresent(evidence, gate.requiredEvidenceIds);

  if (validatorResult === undefined || validatorResult === null) {
    return buildResult(gate, "not_applicable", observedIds, "No validation result provided");
  }

  if (!validatorResult) {
    return buildResult(gate, "fail", observedIds, "Schema validation failed");
  }

  // Check authority for blocking deterministic gates
  for (const reqId of gate.requiredEvidenceIds) {
    const ev = findEvidence(evidence, reqId);
    if (ev && authorityInsufficient(gate.type, gate.severity, ev.authority)) {
      return buildResult(
        gate,
        "fail",
        observedIds,
        `Evidence ${reqId} has insufficient authority ${ev.authority} for blocking deterministic gate`
      );
    }
  }

  return buildResult(gate, "pass", observedIds, "Schema validation passed");
}

function evaluateChecklistComplete(
  gate: GateDefinition,
  evidence: GateEvidenceInfo[]
): GateResult {
  const { allPresent, observedIds } = allEvidencePresent(evidence, gate.requiredEvidenceIds);

  if (!allPresent) {
    const missing = gate.requiredEvidenceIds.filter((id) => !observedIds.includes(id));
    return buildResult(gate, "fail", observedIds, `Missing evidence: ${missing.join(", ")}`);
  }

  // Check authority for blocking deterministic gates
  for (const reqId of gate.requiredEvidenceIds) {
    const ev = findEvidence(evidence, reqId);
    if (ev && authorityInsufficient(gate.type, gate.severity, ev.authority)) {
      return buildResult(
        gate,
        "fail",
        observedIds,
        `Evidence ${reqId} has insufficient authority ${ev.authority} for blocking deterministic gate`
      );
    }
  }

  return buildResult(gate, "pass", observedIds, "All checklist evidence present");
}

function evaluateCommandPassed(
  gate: GateDefinition,
  evidence: GateEvidenceInfo[],
  commandStatus?: GateCommandStatus
): GateResult {
  const { observedIds } = allEvidencePresent(evidence, gate.requiredEvidenceIds);

  if (!commandStatus) {
    return buildResult(gate, "fail", observedIds, "No command status provided");
  }

  // Check authority for blocking deterministic gates
  const statusEvidence = findEvidence(evidence, commandStatus.evidenceId);
  if (statusEvidence && authorityInsufficient(gate.type, gate.severity, statusEvidence.authority)) {
    return buildResult(
      gate,
      "fail",
      observedIds,
      `Command status evidence ${commandStatus.evidenceId} has insufficient authority ${statusEvidence.authority} for blocking deterministic gate`
    );
  }

  if (commandStatus.exitCode !== 0) {
    return buildResult(gate, "fail", observedIds, `Command exited with code ${commandStatus.exitCode}`);
  }

  return buildResult(gate, "pass", observedIds, "Command passed");
}

function evaluateHumanReviewRequired(
  gate: GateDefinition,
  evidence: GateEvidenceInfo[]
): GateResult {
  const { allPresent, observedIds } = allEvidencePresent(evidence, gate.requiredEvidenceIds);

  if (!allPresent) {
    const missing = gate.requiredEvidenceIds.filter((id) => !observedIds.includes(id));
    return buildResult(gate, "fail", observedIds, `Missing human review evidence: ${missing.join(", ")}`);
  }

  // human_review_required requires A2 evidence
  for (const reqId of gate.requiredEvidenceIds) {
    const ev = findEvidence(evidence, reqId);
    if (!ev) continue;

    const requiredAuthority: EvidenceAuthority = "A2";
    const authorityRank = AUTHORITY_RANK[ev.authority] ?? 99;
    const requiredRank = AUTHORITY_RANK[requiredAuthority];

    if (authorityRank > requiredRank) {
      if (gate.severity === "blocking") {
        return buildResult(
          gate,
          "fail",
          observedIds,
          `Evidence ${reqId} has authority ${ev.authority}, but blocking human review requires at least A2`
        );
      }
      return buildResult(
        gate,
        "warn",
        observedIds,
        `Evidence ${reqId} has authority ${ev.authority}; A2 is recommended for human review`
      );
    }
  }

  return buildResult(gate, "pass", observedIds, "Human review evidence present with sufficient authority");
}

/**
 * Evaluates a single gate definition against compact evidence inputs.
 * Does not read files, execute commands, call host tools, or load raw evidence bodies.
 * Does not decide terminal truth.
 */
export function evaluateGate(
  gate: GateDefinition,
  evidence: GateEvidenceInfo[],
  options?: {
    validatorResult?: boolean;
    commandStatus?: GateCommandStatus;
  }
): GateResult {
  switch (gate.type) {
    case "artifact_exists":
      return evaluateArtifactExists(gate, evidence);
    case "schema_valid":
      return evaluateSchemaValid(gate, evidence, options?.validatorResult);
    case "checklist_complete":
      return evaluateChecklistComplete(gate, evidence);
    case "command_passed":
      return evaluateCommandPassed(gate, evidence, options?.commandStatus);
    case "human_review_required":
      return evaluateHumanReviewRequired(gate, evidence);
    default:
      return buildResult(gate, "not_applicable", [], `Unknown gate type: ${gate.type as string}`);
  }
}

/**
 * Evaluates multiple gates and returns a summary.
 */
export function evaluateGates(
  gates: GateDefinition[],
  evidence: GateEvidenceInfo[],
  options?: {
    validatorResult?: boolean;
    commandStatus?: GateCommandStatus;
  }
): GateRunSummary {
  const results = gates.map((gate) => evaluateGate(gate, evidence, options));

  const passCount = results.filter((r) => r.status === "pass").length;
  const failCount = results.filter((r) => r.status === "fail").length;
  const warnCount = results.filter((r) => r.status === "warn").length;
  const notApplicableCount = results.filter((r) => r.status === "not_applicable").length;
  const blockingFailCount = results.filter((r) => r.severity === "blocking" && r.status === "fail").length;

  return {
    gates: results,
    passCount,
    failCount,
    warnCount,
    notApplicableCount,
    blockingFailCount
  };
}
