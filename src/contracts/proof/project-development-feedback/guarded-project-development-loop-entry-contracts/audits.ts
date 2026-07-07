import {
  BOUNDARY_KEYS,
  COMPACT_IDENTIFIER,
  PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION
} from "./constants.js";
import type {
  GuardedLoopEntryAudit,
  GuardedLoopEntryPolicy,
  GuardedLoopEntryStageName,
  GuardedLoopEntryResult
} from "./types.js";
import {
  boundaryFlags,
  boundaryFlagsValid,
  guardOnlyFlags,
  requireObj,
  sanitizeNote,
  scanRawContentCarriers,
  uniqueInOrder,
  validateGuardedLoopEntryAudit,
  validateGuardedLoopEntryPolicy,
  validateGuardedLoopEntryResult,
  validateStageArray
} from "./validators.js";

function failedAudit(policyData: unknown, resultData: unknown, notes: string[]): GuardedLoopEntryAudit {
  const policyId = typeof policyData === "object" && policyData !== null ? safeId((policyData as Record<string, unknown>).policyId, "policy_invalid") : "policy_invalid";
  const resultId = typeof resultData === "object" && resultData !== null ? safeId((resultData as Record<string, unknown>).resultId, "result_invalid") : "result_invalid";
  return validateGuardedLoopEntryAudit({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
    status: "failed",
    resultId,
    policyId,
    checkedStageNames: [],
    statusMismatchIds: [],
    invalidBoundaryFlagIds: boundaryFlagsValid((resultData as Record<string, unknown> | undefined)?.guardBoundaries) ? [] : ["guarded_loop_entry_boundaries"],
    unsafeMetadataIds: safeCompactArray((resultData as Record<string, unknown> | undefined)?.unsafeMetadataIds),
    rawContentCarrierIds: safeCompactArray((resultData as Record<string, unknown> | undefined)?.rawContentCarrierIds),
    artifactSummaryMismatchIds: safeCompactArray((resultData as Record<string, unknown> | undefined)?.artifactSummaryMismatchIds),
    notes: uniqueInOrder(notes.map(sanitizeNote)),
    ...boundaryFlags()
  });
}

function safeId(value: unknown, fallback: string): string {
  return typeof value === "string" && COMPACT_IDENTIFIER.test(value) ? value : fallback;
}

function safeCompactArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is string => typeof entry === "string" && COMPACT_IDENTIFIER.test(entry));
}

export function auditGuardedLoopEntryResult(policyData: unknown, resultData: unknown): GuardedLoopEntryAudit {
  let policy: GuardedLoopEntryPolicy;
  const notes: string[] = [];
  try {
    policy = validateGuardedLoopEntryPolicy(policyData);
  } catch (error) {
    return failedAudit(policyData, resultData, [sanitizeNote(error)]);
  }

  const rawCarrierDetected = scanRawContentCarriers(resultData);
  let resultShape: Record<string, unknown>;
  try {
    resultShape = requireObj(resultData, "GuardedLoopEntryResult");
  } catch (error) {
    return failedAudit(policyData, resultData, [sanitizeNote(error)]);
  }

  const invalidBoundaryFlagIds: string[] = [];
  if (!boundaryFlagsValid(resultShape.guardBoundaries)) invalidBoundaryFlagIds.push("guarded_loop_entry_boundaries");
  for (const key of BOUNDARY_KEYS) {
    const expected = (guardOnlyFlags() as unknown as Record<string, unknown>)[key];
    if (resultShape[key] !== expected) invalidBoundaryFlagIds.push("guarded_loop_entry_boundaries");
  }

  let checkedStageNames: GuardedLoopEntryStageName[] = [];
  let statusMismatchIds: string[] = [];
  let result: GuardedLoopEntryResult | undefined;
  try {
    result = validateGuardedLoopEntryResult(resultData);
    checkedStageNames = result.stageSummaries.map((entry) => entry.stageName);
  } catch (error) {
    notes.push(sanitizeNote(error));
    if (String(error).includes("status")) statusMismatchIds.push("guarded_status_mismatch");
    if (String(error).includes("nextAction")) statusMismatchIds.push("guarded_next_action_mismatch");
    try {
      checkedStageNames = validateStageArray(resultShape.stageSummaries).map((entry) => entry.stageName);
    } catch {
      checkedStageNames = [];
    }
  }

  const unsafeMetadataIds = safeCompactArray(resultShape.unsafeMetadataIds);
  const rawContentCarrierIds = uniqueInOrder([...safeCompactArray(resultShape.rawContentCarrierIds), ...(rawCarrierDetected ? ["guarded_loop_entry_metadata"] : [])]);
  const artifactSummaryMismatchIds = safeCompactArray(resultShape.artifactSummaryMismatchIds);
  const failed =
    invalidBoundaryFlagIds.length > 0 ||
    statusMismatchIds.length > 0 ||
    unsafeMetadataIds.length > 0 ||
    rawContentCarrierIds.length > 0 ||
    artifactSummaryMismatchIds.length > 0 ||
    result === undefined;

  return validateGuardedLoopEntryAudit({
    auditVersion: PROJECT_DEVELOPMENT_FEEDBACK_GUARDED_PROJECT_DEVELOPMENT_LOOP_ENTRY_VERSION,
    status: failed ? "failed" : "passed",
    resultId: safeId(resultShape.resultId, "result_invalid"),
    policyId: policy.policyId,
    checkedStageNames,
    statusMismatchIds: uniqueInOrder(statusMismatchIds),
    invalidBoundaryFlagIds: uniqueInOrder(invalidBoundaryFlagIds),
    unsafeMetadataIds,
    rawContentCarrierIds,
    artifactSummaryMismatchIds,
    notes: notes.length > 0 ? uniqueInOrder(notes) : ["guarded_loop_entry_metadata_only"],
    ...boundaryFlags()
  });
}
