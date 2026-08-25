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
  requireArrayCollect as requireArray
} from "../../utils/collecting-validation.js";
import { validateStringArrayEntries } from "./enforcement-contracts.js";

export const OPEN_OBLIGATIONS_SUMMARY_SCHEMA_ID =
  "https://normproof.local/schemas/open-obligations-summary.schema.json";
export const OPEN_OBLIGATIONS_SUMMARY_SCHEMA_VERSION = "0.10.1";

function validateStatus(value: unknown, path: string, allowed: readonly string[], errors: string[]): void {
  if (typeof value !== "string" || !allowed.includes(value)) {
    errors.push(`${path} must be one of: ${allowed.join(", ")}.`);
  }
}

export function validateOpenObligationSummaryEntry(
  ob: unknown,
  index: number,
  errors: string[]
): void {
  const path = `openBlockingObligations[${index}]`;

  if (!requireObject(ob, path, errors)) return;
  const obObj = ob as Record<string, unknown>;

  requireString(obObj.obligationId, `${path}.obligationId`, errors);
  requireString(obObj.title, `${path}.title`, errors);
  validateStatus(obObj.status, `${path}.status`, ["missing", "failed"], errors);
  requireBoolean(obObj.blocking, `${path}.blocking`, errors);
  if (obObj.blocking !== true) {
    errors.push(`${path}.blocking must be true.`);
  }

  validateStringArrayEntries(obObj.topGapTypes, `${path}.topGapTypes`, errors);
  validateStringArrayEntries(obObj.neededEvidence, `${path}.neededEvidence`, errors);
  validateStringArrayEntries(obObj.repairItemIds, `${path}.repairItemIds`, errors);
  requireString(obObj.reason, `${path}.reason`, errors);
}

export function validateSummaryProofGap(
  gap: unknown,
  index: number,
  errors: string[]
): void {
  const path = `topProofGaps[${index}]`;

  if (!requireObject(gap, path, errors)) return;
  const gapObj = gap as Record<string, unknown>;

  requireString(gapObj.obligationId, `${path}.obligationId`, errors);
  requireString(gapObj.kind, `${path}.kind`, errors);
  if (typeof gapObj.reason !== "string") {
    errors.push(`${path}.reason must be a string.`);
  }
  if (gapObj.evidenceId !== undefined && typeof gapObj.evidenceId !== "string") {
    errors.push(`${path}.evidenceId must be a string.`);
  }
  if (gapObj.requiredEvidenceKind !== undefined && typeof gapObj.requiredEvidenceKind !== "string") {
    errors.push(`${path}.requiredEvidenceKind must be a string.`);
  }
  if (gapObj.requiredEvidenceId !== undefined && typeof gapObj.requiredEvidenceId !== "string") {
    errors.push(`${path}.requiredEvidenceId must be a string.`);
  }
  if (gapObj.requiredEvidenceIds !== undefined) {
    validateStringArrayEntries(gapObj.requiredEvidenceIds, `${path}.requiredEvidenceIds`, errors);
  }
  if (gapObj.declaredCommand !== undefined && typeof gapObj.declaredCommand !== "string") {
    errors.push(`${path}.declaredCommand must be a string.`);
  }
}

export function validateSummaryRepairItem(
  item: unknown,
  index: number,
  errors: string[]
): void {
  const path = `repairItemSummaries[${index}]`;

  if (!requireObject(item, path, errors)) return;
  const itemObj = item as Record<string, unknown>;

  requireString(itemObj.id, `${path}.id`, errors);
  requireString(itemObj.obligationId, `${path}.obligationId`, errors);
  requireString(itemObj.gapType, `${path}.gapType`, errors);
  requireString(itemObj.owner, `${path}.owner`, errors);
  validateStatus(itemObj.priority, `${path}.priority`, ["high", "medium", "low"], errors);
  if (typeof itemObj.nextEvidenceNeeded !== "string") {
    errors.push(`${path}.nextEvidenceNeeded must be a string.`);
  }
}

export function validateOpenObligationsSummaryArtifact(
  artifact: unknown,
  artifactPath = "open-obligations-summary.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(artifact, "artifact", errors)) {
    return validationResult(
      artifactPath,
      OPEN_OBLIGATIONS_SUMMARY_SCHEMA_ID,
      OPEN_OBLIGATIONS_SUMMARY_SCHEMA_VERSION,
      errors
    );
  }

  const obj = artifact as Record<string, unknown>;

  if (obj.summaryVersion !== "0.10.1") {
    errors.push("summaryVersion must be 0.10.1.");
  }

  requireString(obj.runId, "runId", errors);
  validateStatus(
    obj.sourceVerdict,
    "sourceVerdict",
    ["proven", "partial", "failed", "not_proven"],
    errors
  );
  validateStatus(
    obj.enforcementMode,
    "enforcementMode",
    ["shadow", "advisory", "blocking"],
    errors
  );
  requireBoolean(obj.wouldBlock, "wouldBlock", errors);
  requireBoolean(obj.didBlock, "didBlock", errors);
  requireInteger(obj.openBlockingObligationCount, "openBlockingObligationCount", errors);

  if (requireArray(obj.openBlockingObligations, "openBlockingObligations", errors)) {
    (obj.openBlockingObligations as unknown[]).forEach((ob, index) => {
      validateOpenObligationSummaryEntry(ob, index, errors);
    });
  }

  if (requireArray(obj.topProofGaps, "topProofGaps", errors)) {
    (obj.topProofGaps as unknown[]).forEach((gap, index) => {
      validateSummaryProofGap(gap, index, errors);
    });
  }

  validateStringArrayEntries(obj.nextEvidenceNeeded, "nextEvidenceNeeded", errors);

  if (requireArray(obj.repairItemSummaries, "repairItemSummaries", errors)) {
    (obj.repairItemSummaries as unknown[]).forEach((item, index) => {
      validateSummaryRepairItem(item, index, errors);
    });
  }

  if (requireObject(obj.artifactPaths, "artifactPaths", errors)) {
    const paths = obj.artifactPaths as Record<string, unknown>;
    const allowedKeys = ["verdict", "ledger", "repairPlan", "enforcement", "report"];
    Object.keys(paths).forEach((key) => {
      if (!allowedKeys.includes(key)) {
        errors.push(`artifactPaths contains invalid key "${key}".`);
      } else if (typeof paths[key] !== "string") {
        errors.push(`artifactPaths.${key} must be a string.`);
      }
    });
  }

  if (requireObject(obj.scopeHints, "scopeHints", errors)) {
    const hints = obj.scopeHints as Record<string, unknown>;
    validateStatus(
      hints.capacityStatus,
      "scopeHints.capacityStatus",
      ["healthy", "warning", "exceeded"],
      errors
    );
    requireInteger(hints.totalGapsCount, "scopeHints.totalGapsCount", errors);
    requireInteger(hints.totalObligationsCount, "scopeHints.totalObligationsCount", errors);
    requireInteger(hints.totalRepairItemsCount, "scopeHints.totalRepairItemsCount", errors);
    requireBoolean(hints.isTruncated, "scopeHints.isTruncated", errors);
    if (typeof hints.message !== "string") {
      errors.push("scopeHints.message must be a string.");
    }
  }

  if (requireObject(obj.tokenBudgetHint, "tokenBudgetHint", errors)) {
    const hint = obj.tokenBudgetHint as Record<string, unknown>;
    validateStatus(
      hint.estimatedCategory,
      "tokenBudgetHint.estimatedCategory",
      ["low", "medium", "high"],
      errors
    );
    requireInteger(hint.recommendedLimit, "tokenBudgetHint.recommendedLimit", errors);
    if (typeof hint.contextSizeRecommendation !== "string") {
      errors.push("tokenBudgetHint.contextSizeRecommendation must be a string.");
    }
  }

  requireString(obj.createdAt, "createdAt", errors);

  return validationResult(
    artifactPath,
    OPEN_OBLIGATIONS_SUMMARY_SCHEMA_ID,
    OPEN_OBLIGATIONS_SUMMARY_SCHEMA_VERSION,
    errors
  );
}

export function validateOpenObligationsSummaryText(
  text: string,
  artifactPath = "open-obligations-summary.json"
): ArtifactValidationResult {
  const parsed = parseJsonArtifact(
    text,
    artifactPath,
    OPEN_OBLIGATIONS_SUMMARY_SCHEMA_ID,
    OPEN_OBLIGATIONS_SUMMARY_SCHEMA_VERSION
  );

  return parsed.result ?? validateOpenObligationsSummaryArtifact(parsed.value, artifactPath);
}
