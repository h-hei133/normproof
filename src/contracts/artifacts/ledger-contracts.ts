import { validateEvidenceEnvelope } from "../sidecar/evidence-envelope.js";
import {
  isObject,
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

export const VALIDATION_CONTRACT_VERSION = "0.8.1";
export const LEDGER_V0_8_SCHEMA_ID = "https://normproof.local/schemas/ledger-v0.8.schema.json";
export const LEDGER_V0_8_SCHEMA_VERSION = "0.8";
export const LEDGER_SCHEMA_ID = "https://normproof.local/schemas/ledger-v0.9.schema.json";
export const LEDGER_SCHEMA_VERSION = "0.9";

function validateAuthority(value: unknown, path: string, errors: string[]): void {
  if (value !== "A0" && value !== "A1" && value !== "A2" && value !== "A3" && value !== "A4") {
    errors.push(`${path} must be an evidence authority.`);
  }
}

function validateStatus(value: unknown, path: string, allowed: readonly string[], errors: string[]): void {
  if (typeof value !== "string" || !allowed.includes(value)) {
    errors.push(`${path} must be one of: ${allowed.join(", ")}.`);
  }
}

function validateObligationRuleForm(
  obligation: Record<string, unknown>,
  path: string,
  errors: string[]
): void {
  const hasClosureId = obligation.closureId !== undefined;
  const hasExpression = obligation.expression !== undefined;

  if (hasClosureId && hasExpression) {
    errors.push(`${path} must carry either closureId or expression, not both.`);
    return;
  }
  if (hasClosureId) {
    requireString(obligation.closureId, `${path}.closureId`, errors);
    return;
  }
  if (!hasExpression) {
    errors.push(`${path} must carry either closureId or expression.`);
    return;
  }
  if (!isObject(obligation.expression)) {
    errors.push(`${path}.expression must be an object.`);
  }
}

function validateEvidenceRegistry(ledger: Record<string, unknown>, errors: string[]): void {
  if (!requireObject(ledger.evidenceRegistry, "evidenceRegistry", errors)) return;
  const er = ledger.evidenceRegistry as Record<string, unknown>;

  if (er.version !== "0.8") {
    errors.push("evidenceRegistry.version must be 0.8.");
  }

  if (requireArray(er.items, "evidenceRegistry.items", errors)) {
    (er.items as unknown[]).forEach((item, index) => {
      if (!requireObject(item, `evidenceRegistry.items[${index}]`, errors)) return;
      const itemObj = item as Record<string, unknown>;

      const allowedKeys = new Set(["id", "kind", "path", "authority", "present", "createdBy", "summary", "notes", "error"]);
      Object.keys(itemObj).forEach((key) => {
        if (!allowedKeys.has(key)) {
          errors.push(`evidenceRegistry.items[${index}] contains unexpected property: ${key}`);
        }
      });

      requireString(itemObj.id, `evidenceRegistry.items[${index}].id`, errors);
      requireString(itemObj.kind, `evidenceRegistry.items[${index}].kind`, errors);
      requireString(itemObj.path, `evidenceRegistry.items[${index}].path`, errors);
      validateAuthority(itemObj.authority, `evidenceRegistry.items[${index}].authority`, errors);
      requireBoolean(itemObj.present, `evidenceRegistry.items[${index}].present`, errors);
      requireString(itemObj.createdBy, `evidenceRegistry.items[${index}].createdBy`, errors);
      requireString(itemObj.summary, `evidenceRegistry.items[${index}].summary`, errors);
    });
  }

  if (!requireObject(er.summary, "evidenceRegistry.summary", errors)) return;
  const sum = er.summary as Record<string, unknown>;
  requireInteger(sum.presentCount, "evidenceRegistry.summary.presentCount", errors);
  requireInteger(sum.missingCount, "evidenceRegistry.summary.missingCount", errors);
  requireObject(sum.byAuthority, "evidenceRegistry.summary.byAuthority", errors);
}

function validateArtifactContract(value: unknown, path: string, errors: string[]): void {
  if (!requireObject(value, path, errors)) return;
  const obj = value as Record<string, unknown>;

  requireString(obj.artifactPath, `${path}.artifactPath`, errors);
  requireString(obj.schemaId, `${path}.schemaId`, errors);
  requireString(obj.schemaVersion, `${path}.schemaVersion`, errors);

  if (obj.validationStatus !== undefined) {
    validateStatus(obj.validationStatus, `${path}.validationStatus`, ["pass", "fail"], errors);
  }

  if (obj.errors !== undefined) {
    requireArray(obj.errors, `${path}.errors`, errors);
  }
}

function validateValidationResult(value: unknown, path: string, errors: string[]): void {
  if (!requireObject(value, path, errors)) return;
  const obj = value as Record<string, unknown>;

  requireString(obj.artifactPath, `${path}.artifactPath`, errors);
  requireString(obj.schemaId, `${path}.schemaId`, errors);
  requireString(obj.schemaVersion, `${path}.schemaVersion`, errors);
  validateStatus(obj.status, `${path}.status`, ["pass", "fail"], errors);
  if (requireArray(obj.errors, `${path}.errors`, errors)) {
    (obj.errors as unknown[]).forEach((error, index) => {
      if (typeof error !== "string") {
        errors.push(`${path}.errors[${index}] must be a string.`);
      }
    });
  }
}

function validateSchemaContracts(ledger: Record<string, unknown>, errors: string[]): void {
  if (!requireObject(ledger.schemaContracts, "schemaContracts", errors)) return;
  const sc = ledger.schemaContracts as Record<string, unknown>;

  if (sc.version !== VALIDATION_CONTRACT_VERSION) {
    errors.push(`schemaContracts.version must be ${VALIDATION_CONTRACT_VERSION}.`);
  }

  validateArtifactContract(sc.ledger, "schemaContracts.ledger", errors);

  if (sc.verificationRuns !== undefined) {
    validateArtifactContract(
      sc.verificationRuns,
      "schemaContracts.verificationRuns",
      errors
    );
  }

  if (requireArray(sc.validationResults, "schemaContracts.validationResults", errors)) {
    (sc.validationResults as unknown[]).forEach((result, index) => {
      validateValidationResult(result, `schemaContracts.validationResults[${index}]`, errors);
    });
  }
}

function validateLedgerObligations(ledger: Record<string, unknown>, errors: string[]): void {
  if (requireArray(ledger.obligations, "obligations", errors)) {
    (ledger.obligations as unknown[]).forEach((obligation, index) => {
      if (!requireObject(obligation, `obligations[${index}]`, errors)) return;
      const ob = obligation as Record<string, unknown>;

      requireString(ob.id, `obligations[${index}].id`, errors);
      requireString(ob.title, `obligations[${index}].title`, errors);
      validateStatus(
        ob.status,
        `obligations[${index}].status`,
        ["open", "satisfied", "failed", "not_proven", "waived"],
        errors
      );
      requireBoolean(ob.blocking, `obligations[${index}].blocking`, errors);
      validateAuthority(ob.requiredAuthority, `obligations[${index}].requiredAuthority`, errors);
      requireArray(ob.providedAuthorities, `obligations[${index}].providedAuthorities`, errors);
      requireArray(ob.evidenceIds, `obligations[${index}].evidenceIds`, errors);
      if (typeof ob.reason !== "string") {
        errors.push(`obligations[${index}].reason must be a string.`);
      }
    });
  }
}

function validateEvidenceBindings(ledger: Record<string, unknown>, errors: string[]): void {
  if (requireArray(ledger.evidenceBindings, "evidenceBindings", errors)) {
    (ledger.evidenceBindings as unknown[]).forEach((binding, index) => {
      if (!requireObject(binding, `evidenceBindings[${index}]`, errors)) return;
      const b = binding as Record<string, unknown>;

      requireString(b.obligationId, `evidenceBindings[${index}].obligationId`, errors);
      requireString(b.requiredEvidenceKind, `evidenceBindings[${index}].requiredEvidenceKind`, errors);
      validateStatus(
        b.bindingStatus,
        `evidenceBindings[${index}].bindingStatus`,
        ["bound", "missing", "mismatched", "failed", "untrusted", "not_required"],
        errors
      );
      validateAuthority(b.requiredAuthority, `evidenceBindings[${index}].requiredAuthority`, errors);
      if (b.authority !== undefined) {
        validateAuthority(b.authority, `evidenceBindings[${index}].authority`, errors);
      }
      if (typeof b.reason !== "string") {
        errors.push(`evidenceBindings[${index}].reason must be a string.`);
      }
    });
  }
}

function validateClaimBindings(ledger: Record<string, unknown>, errors: string[]): void {
  if (ledger.claimBindings === undefined) return;

  if (requireArray(ledger.claimBindings, "claimBindings", errors)) {
    (ledger.claimBindings as unknown[]).forEach((binding, index) => {
      const path = `claimBindings[${index}]`;
      if (!requireObject(binding, path, errors)) return;
      const b = binding as Record<string, unknown>;

      const allowedKeys = new Set([
        "claimId",
        "claimType",
        "domain",
        "supportStatus",
        "requiredEvidenceIds",
        "providedEvidenceIds",
        "missingEvidenceIds",
        "bindingStatus",
        "causal",
        "linkedObligationIds"
      ]);
      Object.keys(b).forEach((key) => {
        if (!allowedKeys.has(key)) {
          errors.push(`${path} contains unexpected property: ${key}`);
        }
      });

      requireString(b.claimId, `${path}.claimId`, errors);
      requireString(b.claimType, `${path}.claimType`, errors);
      requireString(b.domain, `${path}.domain`, errors);
      validateStatus(b.supportStatus, `${path}.supportStatus`, ["supported", "unsupported", "rejected"], errors);
      validateStringArrayEntries(b.requiredEvidenceIds, `${path}.requiredEvidenceIds`, errors);
      validateStringArrayEntries(b.providedEvidenceIds, `${path}.providedEvidenceIds`, errors);
      validateStringArrayEntries(b.missingEvidenceIds, `${path}.missingEvidenceIds`, errors);
      validateStatus(
        b.bindingStatus,
        `${path}.bindingStatus`,
        ["bound", "missing", "unsupported", "unsupported_causal"],
        errors
      );
      if (b.causal !== undefined) requireBoolean(b.causal, `${path}.causal`, errors);
      validateStringArrayEntries(b.linkedObligationIds, `${path}.linkedObligationIds`, errors);
    });
  }
}

function validateProofGaps(ledger: Record<string, unknown>, errors: string[]): void {
  if (requireArray(ledger.proofGaps, "proofGaps", errors)) {
    (ledger.proofGaps as unknown[]).forEach((gap, index) => {
      if (!requireObject(gap, `proofGaps[${index}]`, errors)) return;
      const g = gap as Record<string, unknown>;

      requireString(g.obligationId, `proofGaps[${index}].obligationId`, errors);
      requireString(g.kind, `proofGaps[${index}].kind`, errors);
      if (typeof g.reason !== "string") {
        errors.push(`proofGaps[${index}].reason must be a string.`);
      }
      if (g.claimId !== undefined && typeof g.claimId !== "string") {
        errors.push(`proofGaps[${index}].claimId must be a string.`);
      }
      if (g.requiredEvidenceId !== undefined && typeof g.requiredEvidenceId !== "string") {
        errors.push(`proofGaps[${index}].requiredEvidenceId must be a string.`);
      }
      if (g.requiredEvidenceIds !== undefined) {
        validateStringArrayEntries(g.requiredEvidenceIds, `proofGaps[${index}].requiredEvidenceIds`, errors);
      }
    });
  }
}

function validateDerivation(ledger: Record<string, unknown>, errors: string[]): void {
  if (!requireObject(ledger.derivation, "derivation", errors)) return;
  const d = ledger.derivation as Record<string, unknown>;

  validateStatus(d.verdictStatus, "derivation.verdictStatus", [
    "proven",
    "partial",
    "not_proven",
    "failed"
  ], errors);
  validateStatus(d.ledgerStatus, "derivation.ledgerStatus", [
    "open",
    "satisfied",
    "failed",
    "not_proven",
    "waived"
  ], errors);
  validateStatus(d.inputVerdictStatus, "derivation.inputVerdictStatus", [
    "proven",
    "partial",
    "not_proven",
    "failed"
  ], errors);
  requireInteger(d.blockingProblemCount, "derivation.blockingProblemCount", errors);
  requireInteger(
    d.failedBlockingObligationCount,
    "derivation.failedBlockingObligationCount",
    errors
  );
  requireInteger(
    d.missingBlockingObligationCount,
    "derivation.missingBlockingObligationCount",
    errors
  );
  requireInteger(d.blockingProofGapCount, "derivation.blockingProofGapCount", errors);
  requireInteger(
    d.failedBlockingProofGapCount,
    "derivation.failedBlockingProofGapCount",
    errors
  );
  if (typeof d.summary !== "string") {
    errors.push("derivation.summary must be a string.");
  }
}

function validateProfileRef(value: unknown, path: string, errors: string[]): void {
  if (!requireObject(value, path, errors)) return;
  const obj = value as Record<string, unknown>;

  requireString(obj.id, `${path}.id`, errors);
  requireString(obj.version, `${path}.version`, errors);
}

function validateCompiledObligations(ledger: Record<string, unknown>, errors: string[]): void {
  if (ledger.normProfile !== undefined) {
    validateProfileRef(ledger.normProfile, "normProfile", errors);
  }

  if (ledger.compiledObligations === undefined) return;
  if (!requireObject(ledger.compiledObligations, "compiledObligations", errors)) return;
  const co = ledger.compiledObligations as Record<string, unknown>;

  validateProfileRef(co.profile, "compiledObligations.profile", errors);

  if (requireArray(co.obligations, "compiledObligations.obligations", errors)) {
    (co.obligations as unknown[]).forEach((obligation, index) => {
      if (!requireObject(obligation, `compiledObligations.obligations[${index}]`, errors)) return;
      const ob = obligation as Record<string, unknown>;

      requireString(ob.id, `compiledObligations.obligations[${index}].id`, errors);
      requireString(ob.templateId, `compiledObligations.obligations[${index}].templateId`, errors);
      requireString(ob.title, `compiledObligations.obligations[${index}].title`, errors);
      requireString(ob.source, `compiledObligations.obligations[${index}].source`, errors);
      validateStatus(ob.severity, `compiledObligations.obligations[${index}].severity`, [
        "blocking",
        "advisory"
      ], errors);
      validateStatus(ob.status, `compiledObligations.obligations[${index}].status`, [
        "satisfied",
        "missing",
        "failed"
      ], errors);
      requireObject(ob.requiredWhen, `compiledObligations.obligations[${index}].requiredWhen`, errors);
      requireArray(
        ob.requiredEvidence,
        `compiledObligations.obligations[${index}].requiredEvidence`,
        errors
      );
      requireArray(ob.evidenceRefs, `compiledObligations.obligations[${index}].evidenceRefs`, errors);
      validateAuthority(
        ob.requiredAuthority,
        `compiledObligations.obligations[${index}].requiredAuthority`,
        errors
      );
      validateProfileRef(ob.profile, `compiledObligations.obligations[${index}].profile`, errors);
      validateObligationRuleForm(ob, `compiledObligations.obligations[${index}]`, errors);
    });
  }
}

export function validateLedgerArtifact(
  artifact: unknown,
  artifactPath = "ledger.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(artifact, "artifact", errors)) {
    return validationResult(artifactPath, LEDGER_V0_8_SCHEMA_ID, LEDGER_V0_8_SCHEMA_VERSION, errors);
  }

  const obj = artifact as Record<string, unknown>;

  const allowedKeys = new Set([
    "version",
    "runId",
    "generatedAt",
    "manifest",
    "normProfile",
    "verificationCommandMatch",
    "compiledObligations",
    "obligationSourceSummary",
    "schemaContracts",
    "evidenceRegistry",
    "obligations",
    "evidenceBindings",
    "claimBindings",
    "proofGaps",
    "summary",
    "derivation",
    ...(obj.version === LEDGER_SCHEMA_VERSION ? ["evidenceEnvelope"] : [])
  ]);
  Object.keys(obj).forEach((key) => {
    if (!allowedKeys.has(key)) errors.push(`artifact contains unexpected property: ${key}`);
  });

  if (obj.version !== "0.8" && obj.version !== LEDGER_SCHEMA_VERSION) {
    errors.push("version must be 0.8 or 0.9.");
  }
  if (obj.version === LEDGER_SCHEMA_VERSION) {
    errors.push(...validateEvidenceEnvelope(obj.evidenceEnvelope));
    if (!isObject(obj.normProfile)) errors.push("ledger 0.9 requires normProfile");
    if (isObject(obj.schemaContracts) && isObject(obj.schemaContracts.ledger) &&
        (obj.schemaContracts.ledger.schemaId !== LEDGER_SCHEMA_ID || obj.schemaContracts.ledger.schemaVersion !== LEDGER_SCHEMA_VERSION)) {
      errors.push("ledger schema identity mismatch");
    }
    if (isObject(obj.evidenceEnvelope)) {
      const envelope = obj.evidenceEnvelope;
      if (envelope.runId !== obj.runId) errors.push("evidenceEnvelope runId mismatch");
      if (isObject(obj.derivation) && envelope.verdictStatus !== obj.derivation.verdictStatus) errors.push("evidenceEnvelope verdict mismatch");
      if (isObject(obj.normProfile) && isObject(envelope.profile) &&
          (obj.normProfile.id !== envelope.profile.id || obj.normProfile.version !== envelope.profile.version)) errors.push("evidenceEnvelope profile mismatch");
    }
  }

  requireString(obj.runId, "runId", errors);
  requireString(obj.generatedAt, "generatedAt", errors);
  validateSchemaContracts(obj, errors);
  validateEvidenceRegistry(obj, errors);
  validateLedgerObligations(obj, errors);
  validateEvidenceBindings(obj, errors);
  validateClaimBindings(obj, errors);
  validateProofGaps(obj, errors);

  if (requireObject(obj.summary, "summary", errors)) {
    const sum = obj.summary as Record<string, unknown>;
    requireObject(sum.statusCounts, "summary.statusCounts", errors);
    requireInteger(sum.openCount, "summary.openCount", errors);
    requireInteger(sum.failedCount, "summary.failedCount", errors);
    requireInteger(sum.proofGapCount, "summary.proofGapCount", errors);
    requireObject(sum.obligationFirings, "summary.obligationFirings", errors);
  }

  validateDerivation(obj, errors);
  validateCompiledObligations(obj, errors);

  return validationResult(artifactPath, obj.version === LEDGER_SCHEMA_VERSION ? LEDGER_SCHEMA_ID : LEDGER_V0_8_SCHEMA_ID,
    obj.version === LEDGER_SCHEMA_VERSION ? LEDGER_SCHEMA_VERSION : LEDGER_V0_8_SCHEMA_VERSION, errors);
}

export function validateLedgerText(text: string, artifactPath = "ledger.json"): ArtifactValidationResult {
  const parsed = parseJsonArtifact(text, artifactPath, LEDGER_V0_8_SCHEMA_ID, LEDGER_V0_8_SCHEMA_VERSION);

  return parsed.result ?? validateLedgerArtifact(parsed.value, artifactPath);
}
