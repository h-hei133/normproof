import {
  validationResult,
  parseJsonArtifact,
  type ArtifactValidationResult
} from "../../utils/schema-validation.js";
import {
  requireObjectCollect as requireObject,
  requireStringCollect as requireString,
  requireBooleanCollect as requireBoolean,
  requireIntegerCollect as requireInteger,
  requireStringArrayCollect as requireStringArray,
  requireArrayCollect as requireArray
} from "../../utils/collecting-validation.js";

export const REPAIR_PLAN_SCHEMA_ID = "https://normproof.local/schemas/repair-plan.schema.json";
export const REPAIR_PLAN_SCHEMA_VERSION = "0.9";

export const REPAIR_PLAN_GAP_TYPES = [
  "missing_evidence",
  "missing_verification_command",
  "missing_verification_output",
  "missing_verification_exit_code",
  "captured_command_mismatch",
  "declared_command_not_executed",
  "verification_failed",
  "untrusted_evidence",
  "mutation_not_accounted",
  "unexpected_mutation",
  "unauthorized_mutation",
  "insufficient_final_answer_claim",
  "weak_evidence",
  "stale_evidence",
  "irrelevant_evidence",
  "contradictory_evidence",
  "untrusted_source",
  "artifact_unbound",
  "human_authority_required",
  "missing_file",
  "unreadable_file",
  "oversized_file",
  "invalid_content"
];

function validateStatus(value: unknown, path: string, allowed: readonly string[], errors: string[]): void {
  if (typeof value !== "string" || !allowed.includes(value)) {
    errors.push(`${path} must be one of: ${allowed.join(", ")}.`);
  }
}

export function validateRepairPlanItem(item: unknown, index: number, errors: string[]): void {
  const path = `items[${index}]`;

  if (!requireObject(item, path, errors)) return;
  const itemObj = item as Record<string, unknown>;

  requireString(itemObj.id, `${path}.id`, errors);
  requireString(itemObj.obligationId, `${path}.obligationId`, errors);
  requireString(itemObj.obligationTitle, `${path}.obligationTitle`, errors);
  if (itemObj.claimId !== undefined) requireString(itemObj.claimId, `${path}.claimId`, errors);
  validateStatus(itemObj.gapType, `${path}.gapType`, REPAIR_PLAN_GAP_TYPES, errors);
  if (itemObj.bindingId !== undefined) requireString(itemObj.bindingId, `${path}.bindingId`, errors);
  requireBoolean(itemObj.blocking, `${path}.blocking`, errors);
  validateStatus(itemObj.priority, `${path}.priority`, ["high", "medium", "low"], errors);
  validateStatus(itemObj.owner, `${path}.owner`, ["host", "human", "verifier"], errors);
  requireString(itemObj.nextEvidenceNeeded, `${path}.nextEvidenceNeeded`, errors);
  requireStringArray(itemObj.recommendedActions, `${path}.recommendedActions`, errors);
  requireStringArray(itemObj.forbiddenShortcuts, `${path}.forbiddenShortcuts`, errors);
  requireString(itemObj.reason, `${path}.reason`, errors);
}

export function validateRepairPlanArtifact(
  artifact: unknown,
  artifactPath = "repair-plan.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(artifact, "artifact", errors)) {
    return validationResult(artifactPath, REPAIR_PLAN_SCHEMA_ID, REPAIR_PLAN_SCHEMA_VERSION, errors);
  }

  const obj = artifact as Record<string, unknown>;

  if (obj.repairPlanVersion !== "0.9") {
    errors.push("repairPlanVersion must be 0.9.");
  }

  requireString(obj.runId, "runId", errors);
  requireString(obj.createdAt, "createdAt", errors);
  requireString(obj.sourceLedger, "sourceLedger", errors);
  validateStatus(obj.sourceVerdict, "sourceVerdict", ["proven", "partial", "failed", "not_proven"], errors);

  if (requireObject(obj.summary, "summary", errors)) {
    const summary = obj.summary as Record<string, unknown>;
    validateStatus(summary.status, "summary.status", ["actions_required", "no_action_needed"], errors);
    requireInteger(summary.itemCount, "summary.itemCount", errors);
    requireInteger(summary.highPriorityCount, "summary.highPriorityCount", errors);
  }

  if (requireArray(obj.items, "items", errors)) {
    (obj.items as unknown[]).forEach((item, index) => validateRepairPlanItem(item, index, errors));
  }

  return validationResult(artifactPath, REPAIR_PLAN_SCHEMA_ID, REPAIR_PLAN_SCHEMA_VERSION, errors);
}

export function validateRepairPlanText(
  text: string,
  artifactPath = "repair-plan.json"
): ArtifactValidationResult {
  const parsed = parseJsonArtifact(text, artifactPath, REPAIR_PLAN_SCHEMA_ID, REPAIR_PLAN_SCHEMA_VERSION);

  return parsed.result ?? validateRepairPlanArtifact(parsed.value, artifactPath);
}
