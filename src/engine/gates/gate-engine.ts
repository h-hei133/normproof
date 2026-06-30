import type {
  GateDefinition,
  GateEvidenceInfo,
  GateResult,
  GateRunSummary,
  GateStatus,
  GateType,
  GateCommandStatus,
  GateSource
} from "../../contracts/proof/gate-contracts.js";
import {
  INSUFFICIENT_AUTHORITIES,
  isDeterministicGate
} from "../../contracts/proof/gate-contracts.js";
import {
  compactText,
  COMPACT_TEXT_MAX,
  COMPACT_SOURCE_DETAIL_MAX
} from "../../contracts/base/compact-text.js";
import type { EvidenceAuthority } from "../../contracts/base/types.js";

function findEvidence(
  evidence: GateEvidenceInfo[],
  evidenceId: string
): GateEvidenceInfo | undefined {
  return evidence.find((e) => e.id === evidenceId);
}

function allEvidencePresent(
  evidence: GateEvidenceInfo[],
  requiredIds: string[]
): { allPresent: boolean; observedIds: string[]; missingIds: string[] } {
  const observedIds: string[] = [];
  const missingIds: string[] = [];
  for (const reqId of requiredIds) {
    const ev = findEvidence(evidence, reqId);
    if (ev?.present) {
      observedIds.push(reqId);
    } else {
      missingIds.push(reqId);
    }
  }
  return { allPresent: missingIds.length === 0, observedIds, missingIds };
}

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
  reason: string,
  source?: GateSource
): GateResult {
  const safeReason = compactText(reason, COMPACT_TEXT_MAX, "reason");
  const safeDescription = compactText(gate.description, COMPACT_TEXT_MAX, "description");
  const fallbackSource = source ?? gate.source;
  const safeSource: GateSource = {
    kind: compactText(fallbackSource.kind, COMPACT_SOURCE_DETAIL_MAX, "source.kind"),
    ...(fallbackSource.detail ? { detail: compactText(fallbackSource.detail, COMPACT_SOURCE_DETAIL_MAX, "source.detail") } : {})
  };

  return {
    id: gate.id,
    type: gate.type,
    severity: gate.severity,
    status,
    description: safeDescription,
    requiredEvidenceIds: gate.requiredEvidenceIds,
    observedEvidenceIds,
    reason: safeReason,
    source: safeSource
  };
}

// ── artifact_exists ──────────────────────────────────────────────

function evaluateArtifactExists(
  gate: GateDefinition,
  evidence: GateEvidenceInfo[]
): GateResult {
  const { allPresent, observedIds, missingIds } = allEvidencePresent(evidence, gate.requiredEvidenceIds);

  if (!allPresent) {
    return buildResult(gate, "fail", observedIds, `Missing evidence: ${missingIds.join(", ")}`);
  }

  for (const reqId of gate.requiredEvidenceIds) {
    const ev = findEvidence(evidence, reqId);
    if (ev && authorityInsufficient(gate.type, gate.severity, ev.authority)) {
      return buildResult(
        gate, "fail", observedIds,
        `Evidence ${reqId} has insufficient authority ${ev.authority} for blocking deterministic gate`
      );
    }
  }

  return buildResult(gate, "pass", observedIds, "All required evidence present");
}

// ── schema_valid ──────────────────────────────────────────────────

function evaluateSchemaValid(
  gate: GateDefinition,
  evidence: GateEvidenceInfo[],
  validatorResult?: boolean
): GateResult {
  if (validatorResult === undefined || validatorResult === null) {
    return buildResult(gate, "not_applicable", [], "No validation result provided");
  }

  if (!validatorResult) {
    return buildResult(gate, "fail", [], "Schema validation failed");
  }

  // validatorResult is true — now check required evidence
  const { allPresent, observedIds, missingIds } = allEvidencePresent(evidence, gate.requiredEvidenceIds);

  if (!allPresent) {
    return buildResult(gate, "fail", observedIds, `Schema validated but required evidence missing: ${missingIds.join(", ")}`);
  }

  for (const reqId of gate.requiredEvidenceIds) {
    const ev = findEvidence(evidence, reqId);
    if (ev && authorityInsufficient(gate.type, gate.severity, ev.authority)) {
      return buildResult(
        gate, "fail", observedIds,
        `Evidence ${reqId} has insufficient authority ${ev.authority} for blocking deterministic gate`
      );
    }
  }

  return buildResult(gate, "pass", observedIds, "Schema validation passed");
}

// ── checklist_complete ────────────────────────────────────────────

function evaluateChecklistComplete(
  gate: GateDefinition,
  evidence: GateEvidenceInfo[]
): GateResult {
  const { allPresent, observedIds, missingIds } = allEvidencePresent(evidence, gate.requiredEvidenceIds);

  if (!allPresent) {
    return buildResult(gate, "fail", observedIds, `Missing evidence: ${missingIds.join(", ")}`);
  }

  for (const reqId of gate.requiredEvidenceIds) {
    const ev = findEvidence(evidence, reqId);
    if (ev && authorityInsufficient(gate.type, gate.severity, ev.authority)) {
      return buildResult(
        gate, "fail", observedIds,
        `Evidence ${reqId} has insufficient authority ${ev.authority} for blocking deterministic gate`
      );
    }
  }

  return buildResult(gate, "pass", observedIds, "All checklist evidence present");
}

// ── command_passed ────────────────────────────────────────────────

function evaluateCommandPassed(
  gate: GateDefinition,
  evidence: GateEvidenceInfo[],
  commandStatus?: GateCommandStatus
): GateResult {
  if (!commandStatus) {
    return buildResult(gate, "fail", [], "No command status provided");
  }

  // commandStatus.evidenceId must be listed in gate.requiredEvidenceIds
  if (!gate.requiredEvidenceIds.includes(commandStatus.evidenceId)) {
    return buildResult(
      gate, "fail", [],
      `Command status evidence ${commandStatus.evidenceId} is not in required evidence ids`
    );
  }

  // Matching evidence pointer must exist
  const statusEvidence = findEvidence(evidence, commandStatus.evidenceId);
  if (!statusEvidence) {
    return buildResult(
      gate, "fail", [],
      `Command status evidence ${commandStatus.evidenceId} not found in evidence pointers`
    );
  }

  // Evidence pointer must be present
  if (!statusEvidence.present) {
    return buildResult(
      gate, "fail", [],
      `Command status evidence ${commandStatus.evidenceId} is not present`
    );
  }

  const observedIds = [commandStatus.evidenceId];

  // Check blocking authority
  if (authorityInsufficient(gate.type, gate.severity, statusEvidence.authority)) {
    return buildResult(
      gate, "fail", observedIds,
      `Command status evidence ${commandStatus.evidenceId} has insufficient authority ${statusEvidence.authority} for blocking deterministic gate`
    );
  }

  if (commandStatus.exitCode !== 0) {
    return buildResult(gate, "fail", observedIds, `Command exited with code ${commandStatus.exitCode}`);
  }

  return buildResult(gate, "pass", observedIds, "Command passed");
}

// ── human_review_required ─────────────────────────────────────────

function evaluateHumanReviewRequired(
  gate: GateDefinition,
  evidence: GateEvidenceInfo[]
): GateResult {
  const { observedIds, missingIds } = allEvidencePresent(evidence, gate.requiredEvidenceIds);

  // Missing evidence → fail
  if (missingIds.length > 0) {
    return buildResult(gate, "fail", observedIds, `Missing human review evidence: ${missingIds.join(", ")}`);
  }

  // Blocking human_review_required: ONLY A2 passes.
  // A0, A1, A3, A4 → all fail.
  // Advisory human_review_required: A0, A1, A2 pass; A3, A4 → warn.
  for (const reqId of gate.requiredEvidenceIds) {
    const ev = findEvidence(evidence, reqId);
    if (!ev) continue;

    const isA2 = ev.authority === "A2";

    if (gate.severity === "blocking") {
      if (!isA2) {
        return buildResult(
          gate, "fail", observedIds,
          `Evidence ${reqId} has authority ${ev.authority}; blocking human review requires explicit A2 evidence`
        );
      }
    } else {
      // advisory: A3/A4 → warn
      if (INSUFFICIENT_AUTHORITIES.has(ev.authority)) {
        return buildResult(
          gate, "warn", observedIds,
          `Evidence ${reqId} has authority ${ev.authority}; A2 is recommended for human review`
        );
      }
    }
  }

  return buildResult(gate, "pass", observedIds, "Human review evidence present with sufficient authority");
}

// ── public API ────────────────────────────────────────────────────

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
