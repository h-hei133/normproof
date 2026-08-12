import {
  isNonEmptyString,
  isObject,
  isStringArray,
  parseJsonArtifact,
  validationResult,
  type ArtifactValidationResult,
  type ArtifactValidationStatus
} from "../base/schema-validation.js";

export const VALIDATION_CONTRACT_VERSION = "0.8.1";
export const LEDGER_V0_8_SCHEMA_ID = "https://normproof.local/schemas/ledger-v0.8.schema.json";
export const VERIFICATION_RUNS_SCHEMA_ID =
  "https://normproof.local/schemas/verification-runs.schema.json";
export const REPAIR_PLAN_SCHEMA_ID = "https://normproof.local/schemas/repair-plan.schema.json";
export const ENFORCEMENT_SCHEMA_ID = "https://normproof.local/schemas/enforcement.schema.json";
export const LEDGER_V0_8_SCHEMA_VERSION = "0.8";
export const VERIFICATION_RUNS_SCHEMA_VERSION = "0.8";
export const REPAIR_PLAN_SCHEMA_VERSION = "0.9";
export const ENFORCEMENT_SCHEMA_VERSION = "0.10";
export const OPEN_OBLIGATIONS_SUMMARY_SCHEMA_ID =
  "https://normproof.local/schemas/open-obligations-summary.schema.json";
export const OPEN_OBLIGATIONS_SUMMARY_SCHEMA_VERSION = "0.10.1";
export const INTERFACE_CONTRACTS_SCHEMA_ID = "https://normproof.local/schemas/interface-contracts.schema.json";
export const TASK_MANIFEST_SCHEMA_ID = "https://normproof.local/schemas/task-manifest.schema.json";
export const TASK_MANIFEST_SCHEMA_VERSION = "0.5";

export type ArtifactSchemaContract = {
  artifactPath: string;
  schemaId: string;
  schemaVersion: string;
  validationStatus?: ArtifactValidationStatus;
  errors?: string[];
};

export type ArtifactContractMetadata = {
  version: typeof VALIDATION_CONTRACT_VERSION;
  ledger: ArtifactSchemaContract;
  verificationRuns?: ArtifactSchemaContract;
  validationResults: ArtifactValidationResult[];
};

export type RunArtifactValidation = {
  status: ArtifactValidationStatus;
  results: ArtifactValidationResult[];
};

function artifactContract(
  artifactPath: string,
  schemaId: string,
  schemaVersion: string,
  validationResults: ArtifactValidationResult[]
): ArtifactSchemaContract {
  const validation = validationResults.find((result) => result.artifactPath === artifactPath);

  return {
    artifactPath,
    schemaId,
    schemaVersion,
    ...(validation
      ? {
          validationStatus: validation.status,
          errors: validation.errors
        }
      : {})
  };
}

export function createArtifactContractMetadata(options: {
  verificationRunsPresent: boolean;
  validationResults?: ArtifactValidationResult[];
}): ArtifactContractMetadata {
  const validationResults = options.validationResults ?? [];

  return {
    version: VALIDATION_CONTRACT_VERSION,
    ledger: artifactContract(
      "ledger.json",
      LEDGER_V0_8_SCHEMA_ID,
      LEDGER_V0_8_SCHEMA_VERSION,
      validationResults
    ),
    ...(options.verificationRunsPresent
      ? {
          verificationRuns: artifactContract(
            "evidence/verification-runs.json",
            VERIFICATION_RUNS_SCHEMA_ID,
            VERIFICATION_RUNS_SCHEMA_VERSION,
            validationResults
          )
        }
      : {}),
    validationResults
  };
}

function requireObject(value: unknown, path: string, errors: string[]): value is Record<string, unknown> {
  if (isObject(value)) return true;
  errors.push(`${path} must be an object.`);
  return false;
}

function requireString(value: unknown, path: string, errors: string[]): void {
  if (!isNonEmptyString(value)) {
    errors.push(`${path} must be a non-empty string.`);
  }
}

function requireBoolean(value: unknown, path: string, errors: string[]): void {
  if (typeof value !== "boolean") {
    errors.push(`${path} must be a boolean.`);
  }
}

function requireInteger(value: unknown, path: string, errors: string[]): void {
  if (!Number.isInteger(value)) {
    errors.push(`${path} must be an integer.`);
  }
}

function requireStringArray(value: unknown, path: string, errors: string[]): void {
  if (!isStringArray(value)) {
    errors.push(`${path} must be a non-empty array of strings.`);
  }
}

function requireArray(value: unknown, path: string, errors: string[]): value is unknown[] {
  if (Array.isArray(value)) return true;
  errors.push(`${path} must be an array.`);
  return false;
}

function validateAuthority(value: unknown, path: string, errors: string[]): void {
  if (value !== "A0" && value !== "A1" && value !== "A2" && value !== "A3" && value !== "A4") {
    errors.push(`${path} must be an evidence authority.`);
  }
}

function validateStatus(value: unknown, path: string, allowed: string[], errors: string[]): void {
  if (typeof value !== "string" || !allowed.includes(value)) {
    errors.push(`${path} must be one of: ${allowed.join(", ")}.`);
  }
}

/**
 * A compiled obligation carries exactly one rule form.
 *
 * `closureId` names a rule compiled into the engine; `expression` states one declaratively. The
 * validator checks the form is present and exclusive but does not revalidate the expression's shape:
 * the profile parser already did that on the authoring boundary, and a second grammar owner here
 * would drift from it.
 */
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

const REPAIR_PLAN_GAP_TYPES = [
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

export function validateVerificationRunsArtifact(
  artifact: unknown,
  artifactPath = "evidence/verification-runs.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(artifact, "artifact", errors)) {
    return validationResult(
      artifactPath,
      VERIFICATION_RUNS_SCHEMA_ID,
      VERIFICATION_RUNS_SCHEMA_VERSION,
      errors
    );
  }

  if (artifact.version !== "0.8") {
    errors.push("version must be 0.8.");
  }

  if (requireArray(artifact.runs, "runs", errors)) {
    if (artifact.runs.length === 0) {
      errors.push("runs must contain at least one verification run.");
    }

    artifact.runs.forEach((run, index) => {
      if (!requireObject(run, `runs[${index}]`, errors)) return;

      requireStringArray(run.command, `runs[${index}].command`, errors);
      requireString(run.commandText, `runs[${index}].commandText`, errors);
      if (typeof run.output !== "string") {
        errors.push(`runs[${index}].output must be a string.`);
      }
      requireInteger(run.exitCode, `runs[${index}].exitCode`, errors);
    });
  }

  return validationResult(
    artifactPath,
    VERIFICATION_RUNS_SCHEMA_ID,
    VERIFICATION_RUNS_SCHEMA_VERSION,
    errors
  );
}

function validateEvidenceRegistry(ledger: Record<string, unknown>, errors: string[]): void {
  if (!requireObject(ledger.evidenceRegistry, "evidenceRegistry", errors)) return;

  if (ledger.evidenceRegistry.version !== "0.8") {
    errors.push("evidenceRegistry.version must be 0.8.");
  }

  if (requireArray(ledger.evidenceRegistry.items, "evidenceRegistry.items", errors)) {
    ledger.evidenceRegistry.items.forEach((item, index) => {
      if (!requireObject(item, `evidenceRegistry.items[${index}]`, errors)) return;

      const allowedKeys = new Set(["id", "kind", "path", "authority", "present", "createdBy", "summary", "notes", "error"]);
      Object.keys(item).forEach((key) => {
        if (!allowedKeys.has(key)) {
          errors.push(`evidenceRegistry.items[${index}] contains unexpected property: ${key}`);
        }
      });

      requireString(item.id, `evidenceRegistry.items[${index}].id`, errors);
      requireString(item.kind, `evidenceRegistry.items[${index}].kind`, errors);
      requireString(item.path, `evidenceRegistry.items[${index}].path`, errors);
      validateAuthority(item.authority, `evidenceRegistry.items[${index}].authority`, errors);
      requireBoolean(item.present, `evidenceRegistry.items[${index}].present`, errors);
      requireString(item.createdBy, `evidenceRegistry.items[${index}].createdBy`, errors);
      requireString(item.summary, `evidenceRegistry.items[${index}].summary`, errors);
    });
  }

  if (!requireObject(ledger.evidenceRegistry.summary, "evidenceRegistry.summary", errors)) return;
  requireInteger(ledger.evidenceRegistry.summary.presentCount, "evidenceRegistry.summary.presentCount", errors);
  requireInteger(ledger.evidenceRegistry.summary.missingCount, "evidenceRegistry.summary.missingCount", errors);
  requireObject(ledger.evidenceRegistry.summary.byAuthority, "evidenceRegistry.summary.byAuthority", errors);
}

function validateSchemaContracts(ledger: Record<string, unknown>, errors: string[]): void {
  if (!requireObject(ledger.schemaContracts, "schemaContracts", errors)) return;

  if (ledger.schemaContracts.version !== VALIDATION_CONTRACT_VERSION) {
    errors.push(`schemaContracts.version must be ${VALIDATION_CONTRACT_VERSION}.`);
  }

  validateArtifactContract(ledger.schemaContracts.ledger, "schemaContracts.ledger", errors);

  if (ledger.schemaContracts.verificationRuns !== undefined) {
    validateArtifactContract(
      ledger.schemaContracts.verificationRuns,
      "schemaContracts.verificationRuns",
      errors
    );
  }

  if (requireArray(ledger.schemaContracts.validationResults, "schemaContracts.validationResults", errors)) {
    ledger.schemaContracts.validationResults.forEach((result, index) => {
      validateValidationResult(result, `schemaContracts.validationResults[${index}]`, errors);
    });
  }
}

function validateArtifactContract(value: unknown, path: string, errors: string[]): void {
  if (!requireObject(value, path, errors)) return;

  requireString(value.artifactPath, `${path}.artifactPath`, errors);
  requireString(value.schemaId, `${path}.schemaId`, errors);
  requireString(value.schemaVersion, `${path}.schemaVersion`, errors);

  if (value.validationStatus !== undefined) {
    validateStatus(value.validationStatus, `${path}.validationStatus`, ["pass", "fail"], errors);
  }

  if (value.errors !== undefined) {
    requireArray(value.errors, `${path}.errors`, errors);
  }
}

function validateValidationResult(value: unknown, path: string, errors: string[]): void {
  if (!requireObject(value, path, errors)) return;

  requireString(value.artifactPath, `${path}.artifactPath`, errors);
  requireString(value.schemaId, `${path}.schemaId`, errors);
  requireString(value.schemaVersion, `${path}.schemaVersion`, errors);
  validateStatus(value.status, `${path}.status`, ["pass", "fail"], errors);
  if (requireArray(value.errors, `${path}.errors`, errors)) {
    value.errors.forEach((error, index) => {
      if (typeof error !== "string") {
        errors.push(`${path}.errors[${index}] must be a string.`);
      }
    });
  }
}

function validateLedgerObligations(ledger: Record<string, unknown>, errors: string[]): void {
  if (requireArray(ledger.obligations, "obligations", errors)) {
    ledger.obligations.forEach((obligation, index) => {
      if (!requireObject(obligation, `obligations[${index}]`, errors)) return;

      requireString(obligation.id, `obligations[${index}].id`, errors);
      requireString(obligation.title, `obligations[${index}].title`, errors);
      validateStatus(
        obligation.status,
        `obligations[${index}].status`,
        ["open", "satisfied", "failed", "not_proven", "waived"],
        errors
      );
      requireBoolean(obligation.blocking, `obligations[${index}].blocking`, errors);
      validateAuthority(obligation.requiredAuthority, `obligations[${index}].requiredAuthority`, errors);
      requireArray(obligation.providedAuthorities, `obligations[${index}].providedAuthorities`, errors);
      requireArray(obligation.evidenceIds, `obligations[${index}].evidenceIds`, errors);
      if (typeof obligation.reason !== "string") {
        errors.push(`obligations[${index}].reason must be a string.`);
      }
    });
  }
}

function validateEvidenceBindings(ledger: Record<string, unknown>, errors: string[]): void {
  if (requireArray(ledger.evidenceBindings, "evidenceBindings", errors)) {
    ledger.evidenceBindings.forEach((binding, index) => {
      if (!requireObject(binding, `evidenceBindings[${index}]`, errors)) return;

      requireString(binding.obligationId, `evidenceBindings[${index}].obligationId`, errors);
      requireString(binding.requiredEvidenceKind, `evidenceBindings[${index}].requiredEvidenceKind`, errors);
      validateStatus(
        binding.bindingStatus,
        `evidenceBindings[${index}].bindingStatus`,
        ["bound", "missing", "mismatched", "failed", "untrusted", "not_required"],
        errors
      );
      validateAuthority(binding.requiredAuthority, `evidenceBindings[${index}].requiredAuthority`, errors);
      if (binding.authority !== undefined) {
        validateAuthority(binding.authority, `evidenceBindings[${index}].authority`, errors);
      }
      if (typeof binding.reason !== "string") {
        errors.push(`evidenceBindings[${index}].reason must be a string.`);
      }
    });
  }
}

function validateClaimBindings(ledger: Record<string, unknown>, errors: string[]): void {
  if (ledger.claimBindings === undefined) return;

  if (requireArray(ledger.claimBindings, "claimBindings", errors)) {
    ledger.claimBindings.forEach((binding, index) => {
      const path = `claimBindings[${index}]`;
      if (!requireObject(binding, path, errors)) return;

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
      Object.keys(binding).forEach((key) => {
        if (!allowedKeys.has(key)) {
          errors.push(`${path} contains unexpected property: ${key}`);
        }
      });

      requireString(binding.claimId, `${path}.claimId`, errors);
      requireString(binding.claimType, `${path}.claimType`, errors);
      requireString(binding.domain, `${path}.domain`, errors);
      validateStatus(binding.supportStatus, `${path}.supportStatus`, ["supported", "unsupported", "rejected"], errors);
      validateStringArrayEntries(binding.requiredEvidenceIds, `${path}.requiredEvidenceIds`, errors);
      validateStringArrayEntries(binding.providedEvidenceIds, `${path}.providedEvidenceIds`, errors);
      validateStringArrayEntries(binding.missingEvidenceIds, `${path}.missingEvidenceIds`, errors);
      validateStatus(
        binding.bindingStatus,
        `${path}.bindingStatus`,
        ["bound", "missing", "unsupported", "unsupported_causal"],
        errors
      );
      if (binding.causal !== undefined) requireBoolean(binding.causal, `${path}.causal`, errors);
      validateStringArrayEntries(binding.linkedObligationIds, `${path}.linkedObligationIds`, errors);
    });
  }
}

function validateProofGaps(ledger: Record<string, unknown>, errors: string[]): void {
  if (requireArray(ledger.proofGaps, "proofGaps", errors)) {
    ledger.proofGaps.forEach((gap, index) => {
      if (!requireObject(gap, `proofGaps[${index}]`, errors)) return;

      requireString(gap.obligationId, `proofGaps[${index}].obligationId`, errors);
      requireString(gap.kind, `proofGaps[${index}].kind`, errors);
      if (typeof gap.reason !== "string") {
        errors.push(`proofGaps[${index}].reason must be a string.`);
      }
      if (gap.claimId !== undefined && typeof gap.claimId !== "string") {
        errors.push(`proofGaps[${index}].claimId must be a string.`);
      }
      if (gap.requiredEvidenceId !== undefined && typeof gap.requiredEvidenceId !== "string") {
        errors.push(`proofGaps[${index}].requiredEvidenceId must be a string.`);
      }
      if (gap.requiredEvidenceIds !== undefined) {
        validateStringArrayEntries(gap.requiredEvidenceIds, `proofGaps[${index}].requiredEvidenceIds`, errors);
      }
    });
  }
}

function validateDerivation(ledger: Record<string, unknown>, errors: string[]): void {
  if (!requireObject(ledger.derivation, "derivation", errors)) return;

  validateStatus(ledger.derivation.verdictStatus, "derivation.verdictStatus", [
    "proven",
    "partial",
    "not_proven",
    "failed"
  ], errors);
  validateStatus(ledger.derivation.ledgerStatus, "derivation.ledgerStatus", [
    "open",
    "satisfied",
    "failed",
    "not_proven",
    "waived"
  ], errors);
  validateStatus(ledger.derivation.inputVerdictStatus, "derivation.inputVerdictStatus", [
    "proven",
    "partial",
    "not_proven",
    "failed"
  ], errors);
  requireInteger(ledger.derivation.blockingProblemCount, "derivation.blockingProblemCount", errors);
  requireInteger(
    ledger.derivation.failedBlockingObligationCount,
    "derivation.failedBlockingObligationCount",
    errors
  );
  requireInteger(
    ledger.derivation.missingBlockingObligationCount,
    "derivation.missingBlockingObligationCount",
    errors
  );
  requireInteger(ledger.derivation.blockingProofGapCount, "derivation.blockingProofGapCount", errors);
  requireInteger(
    ledger.derivation.failedBlockingProofGapCount,
    "derivation.failedBlockingProofGapCount",
    errors
  );
  if (typeof ledger.derivation.summary !== "string") {
    errors.push("derivation.summary must be a string.");
  }
}

function validateProfileRef(value: unknown, path: string, errors: string[]): void {
  if (!requireObject(value, path, errors)) return;

  requireString(value.id, `${path}.id`, errors);
  requireString(value.version, `${path}.version`, errors);
}

function validateCompiledObligations(ledger: Record<string, unknown>, errors: string[]): void {
  if (ledger.normProfile !== undefined) {
    validateProfileRef(ledger.normProfile, "normProfile", errors);
  }

  if (ledger.compiledObligations === undefined) return;
  if (!requireObject(ledger.compiledObligations, "compiledObligations", errors)) return;

  validateProfileRef(ledger.compiledObligations.profile, "compiledObligations.profile", errors);

  if (requireArray(ledger.compiledObligations.obligations, "compiledObligations.obligations", errors)) {
    ledger.compiledObligations.obligations.forEach((obligation, index) => {
      if (!requireObject(obligation, `compiledObligations.obligations[${index}]`, errors)) return;

      requireString(obligation.id, `compiledObligations.obligations[${index}].id`, errors);
      requireString(obligation.templateId, `compiledObligations.obligations[${index}].templateId`, errors);
      requireString(obligation.title, `compiledObligations.obligations[${index}].title`, errors);
      requireString(obligation.source, `compiledObligations.obligations[${index}].source`, errors);
      validateStatus(obligation.severity, `compiledObligations.obligations[${index}].severity`, [
        "blocking",
        "advisory"
      ], errors);
      validateStatus(obligation.status, `compiledObligations.obligations[${index}].status`, [
        "satisfied",
        "missing",
        "failed"
      ], errors);
      requireObject(obligation.requiredWhen, `compiledObligations.obligations[${index}].requiredWhen`, errors);
      requireArray(
        obligation.requiredEvidence,
        `compiledObligations.obligations[${index}].requiredEvidence`,
        errors
      );
      requireArray(obligation.evidenceRefs, `compiledObligations.obligations[${index}].evidenceRefs`, errors);
      validateAuthority(
        obligation.requiredAuthority,
        `compiledObligations.obligations[${index}].requiredAuthority`,
        errors
      );
      validateProfileRef(obligation.profile, `compiledObligations.obligations[${index}].profile`, errors);
      // Exactly one rule form, mirroring the profile parser: `closureId` names a compiled rule,
      // `expression` states one declaratively. A ledger carrying both would record two owners for
      // one decision; carrying neither would record an obligation that asserts nothing.
      validateObligationRuleForm(obligation, `compiledObligations.obligations[${index}]`, errors);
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
    "derivation"
  ]);
  Object.keys(artifact).forEach((key) => {
    if (!allowedKeys.has(key)) errors.push(`artifact contains unexpected property: ${key}`);
  });

  if (artifact.version !== "0.8") {
    errors.push("version must be 0.8.");
  }

  requireString(artifact.runId, "runId", errors);
  requireString(artifact.generatedAt, "generatedAt", errors);
  validateSchemaContracts(artifact, errors);
  validateEvidenceRegistry(artifact, errors);
  validateLedgerObligations(artifact, errors);
  validateEvidenceBindings(artifact, errors);
  validateClaimBindings(artifact, errors);
  validateProofGaps(artifact, errors);

  if (!requireObject(artifact.summary, "summary", errors)) {
    // Keep collecting independent sections below.
  } else {
    requireObject(artifact.summary.statusCounts, "summary.statusCounts", errors);
    requireInteger(artifact.summary.openCount, "summary.openCount", errors);
    requireInteger(artifact.summary.failedCount, "summary.failedCount", errors);
    requireInteger(artifact.summary.proofGapCount, "summary.proofGapCount", errors);
    // Firing counts are mandatory instrumentation under decision D5, so a ledger without them is
    // an incomplete artifact rather than an older one.
    requireObject(artifact.summary.obligationFirings, "summary.obligationFirings", errors);
  }

  validateDerivation(artifact, errors);
  validateCompiledObligations(artifact, errors);

  return validationResult(artifactPath, LEDGER_V0_8_SCHEMA_ID, LEDGER_V0_8_SCHEMA_VERSION, errors);
}

export function validateVerificationRunsText(
  text: string,
  artifactPath = "evidence/verification-runs.json"
): ArtifactValidationResult {
  const parsed = parseJsonArtifact(
    text,
    artifactPath,
    VERIFICATION_RUNS_SCHEMA_ID,
    VERIFICATION_RUNS_SCHEMA_VERSION
  );

  return parsed.result ?? validateVerificationRunsArtifact(parsed.value, artifactPath);
}

export function validateLedgerText(text: string, artifactPath = "ledger.json"): ArtifactValidationResult {
  const parsed = parseJsonArtifact(text, artifactPath, LEDGER_V0_8_SCHEMA_ID, LEDGER_V0_8_SCHEMA_VERSION);

  return parsed.result ?? validateLedgerArtifact(parsed.value, artifactPath);
}

function validateRepairPlanItem(item: unknown, index: number, errors: string[]): void {
  const path = `items[${index}]`;

  if (!requireObject(item, path, errors)) return;

  requireString(item.id, `${path}.id`, errors);
  requireString(item.obligationId, `${path}.obligationId`, errors);
  requireString(item.obligationTitle, `${path}.obligationTitle`, errors);
  if (item.claimId !== undefined) requireString(item.claimId, `${path}.claimId`, errors);
  validateStatus(item.gapType, `${path}.gapType`, REPAIR_PLAN_GAP_TYPES, errors);
  if (item.bindingId !== undefined) requireString(item.bindingId, `${path}.bindingId`, errors);
  requireBoolean(item.blocking, `${path}.blocking`, errors);
  validateStatus(item.priority, `${path}.priority`, ["high", "medium", "low"], errors);
  validateStatus(item.owner, `${path}.owner`, ["host", "human", "verifier"], errors);
  requireString(item.nextEvidenceNeeded, `${path}.nextEvidenceNeeded`, errors);
  requireStringArray(item.recommendedActions, `${path}.recommendedActions`, errors);
  requireStringArray(item.forbiddenShortcuts, `${path}.forbiddenShortcuts`, errors);
  requireString(item.reason, `${path}.reason`, errors);
}

export function validateRepairPlanArtifact(
  artifact: unknown,
  artifactPath = "repair-plan.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(artifact, "artifact", errors)) {
    return validationResult(artifactPath, REPAIR_PLAN_SCHEMA_ID, REPAIR_PLAN_SCHEMA_VERSION, errors);
  }

  if (artifact.repairPlanVersion !== "0.9") {
    errors.push("repairPlanVersion must be 0.9.");
  }

  requireString(artifact.runId, "runId", errors);
  requireString(artifact.createdAt, "createdAt", errors);
  requireString(artifact.sourceLedger, "sourceLedger", errors);
  validateStatus(artifact.sourceVerdict, "sourceVerdict", ["proven", "partial", "failed", "not_proven"], errors);

  if (requireObject(artifact.summary, "summary", errors)) {
    validateStatus(artifact.summary.status, "summary.status", ["actions_required", "no_action_needed"], errors);
    requireInteger(artifact.summary.itemCount, "summary.itemCount", errors);
    requireInteger(artifact.summary.highPriorityCount, "summary.highPriorityCount", errors);
  }

  if (requireArray(artifact.items, "items", errors)) {
    artifact.items.forEach((item, index) => validateRepairPlanItem(item, index, errors));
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

function validateEnforcementOpenObligation(
  obligation: unknown,
  index: number,
  errors: string[]
): void {
  const path = `openBlockingObligations[${index}]`;

  if (!requireObject(obligation, path, errors)) return;

  requireString(obligation.id, `${path}.id`, errors);
  requireString(obligation.title, `${path}.title`, errors);
  validateStatus(obligation.status, `${path}.status`, ["satisfied", "missing", "failed"], errors);
  if (typeof obligation.reason !== "string") {
    errors.push(`${path}.reason must be a string.`);
  }
}

function validateStringArrayEntries(value: unknown, path: string, errors: string[]): void {
  if (!requireArray(value, path, errors)) return;

  value.forEach((entry, index) => {
    if (typeof entry !== "string") {
      errors.push(`${path}[${index}] must be a string.`);
    }
  });
}

export function validateEnforcementArtifact(
  artifact: unknown,
  artifactPath = "enforcement.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(artifact, "artifact", errors)) {
    return validationResult(artifactPath, ENFORCEMENT_SCHEMA_ID, ENFORCEMENT_SCHEMA_VERSION, errors);
  }

  if (artifact.enforcementVersion !== "0.10") {
    errors.push("enforcementVersion must be 0.10.");
  }

  requireString(artifact.runId, "runId", errors);
  validateStatus(artifact.mode, "mode", ["shadow", "advisory", "blocking"], errors);
  validateStatus(artifact.sourceVerdict, "sourceVerdict", [
    "proven",
    "partial",
    "not_proven",
    "failed"
  ], errors);
  requireBoolean(artifact.wouldBlock, "wouldBlock", errors);
  requireBoolean(artifact.didBlock, "didBlock", errors);
  requireInteger(artifact.exitCode, "exitCode", errors);
  requireString(artifact.reason, "reason", errors);
  requireInteger(artifact.openBlockingObligationCount, "openBlockingObligationCount", errors);

  if (requireArray(artifact.openBlockingObligations, "openBlockingObligations", errors)) {
    artifact.openBlockingObligations.forEach((obligation, index) => {
      validateEnforcementOpenObligation(obligation, index, errors);
    });
  }

  validateStringArrayEntries(artifact.proofGapSummary, "proofGapSummary", errors);
  requireBoolean(artifact.repairPlanAvailable, "repairPlanAvailable", errors);
  requireString(artifact.createdAt, "createdAt", errors);

  return validationResult(artifactPath, ENFORCEMENT_SCHEMA_ID, ENFORCEMENT_SCHEMA_VERSION, errors);
}

export function validateEnforcementText(
  text: string,
  artifactPath = "enforcement.json"
): ArtifactValidationResult {
  const parsed = parseJsonArtifact(text, artifactPath, ENFORCEMENT_SCHEMA_ID, ENFORCEMENT_SCHEMA_VERSION);

  return parsed.result ?? validateEnforcementArtifact(parsed.value, artifactPath);
}

function validateOpenObligationSummaryEntry(
  ob: unknown,
  index: number,
  errors: string[]
): void {
  const path = `openBlockingObligations[${index}]`;

  if (!requireObject(ob, path, errors)) return;

  requireString(ob.obligationId, `${path}.obligationId`, errors);
  requireString(ob.title, `${path}.title`, errors);
  validateStatus(ob.status, `${path}.status`, ["missing", "failed"], errors);
  requireBoolean(ob.blocking, `${path}.blocking`, errors);
  if (ob.blocking !== true) {
    errors.push(`${path}.blocking must be true.`);
  }

  validateStringArrayEntries(ob.topGapTypes, `${path}.topGapTypes`, errors);
  validateStringArrayEntries(ob.neededEvidence, `${path}.neededEvidence`, errors);
  validateStringArrayEntries(ob.repairItemIds, `${path}.repairItemIds`, errors);
  // Required, matching `schemas/open-obligations-summary.schema.json`. The schema declares the durable
  // contract and this function is what admits an artifact against it, so a field the schema requires
  // and the validator ignores is a contract that holds only where nobody checks.
  requireString(ob.reason, `${path}.reason`, errors);
}

function validateSummaryProofGap(
  gap: unknown,
  index: number,
  errors: string[]
): void {
  const path = `topProofGaps[${index}]`;

  if (!requireObject(gap, path, errors)) return;

  requireString(gap.obligationId, `${path}.obligationId`, errors);
  requireString(gap.kind, `${path}.kind`, errors);
  if (typeof gap.reason !== "string") {
    errors.push(`${path}.reason must be a string.`);
  }
  if (gap.evidenceId !== undefined && typeof gap.evidenceId !== "string") {
    errors.push(`${path}.evidenceId must be a string.`);
  }
  if (gap.requiredEvidenceKind !== undefined && typeof gap.requiredEvidenceKind !== "string") {
    errors.push(`${path}.requiredEvidenceKind must be a string.`);
  }
  if (gap.requiredEvidenceId !== undefined && typeof gap.requiredEvidenceId !== "string") {
    errors.push(`${path}.requiredEvidenceId must be a string.`);
  }
  if (gap.requiredEvidenceIds !== undefined) {
    validateStringArrayEntries(gap.requiredEvidenceIds, `${path}.requiredEvidenceIds`, errors);
  }
  if (gap.declaredCommand !== undefined && typeof gap.declaredCommand !== "string") {
    errors.push(`${path}.declaredCommand must be a string.`);
  }
}

function validateSummaryRepairItem(
  item: unknown,
  index: number,
  errors: string[]
): void {
  const path = `repairItemSummaries[${index}]`;

  if (!requireObject(item, path, errors)) return;

  requireString(item.id, `${path}.id`, errors);
  requireString(item.obligationId, `${path}.obligationId`, errors);
  requireString(item.gapType, `${path}.gapType`, errors);
  requireString(item.owner, `${path}.owner`, errors);
  validateStatus(item.priority, `${path}.priority`, ["high", "medium", "low"], errors);
  if (typeof item.nextEvidenceNeeded !== "string") {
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

  if (artifact.summaryVersion !== "0.10.1") {
    errors.push("summaryVersion must be 0.10.1.");
  }

  requireString(artifact.runId, "runId", errors);
  validateStatus(
    artifact.sourceVerdict,
    "sourceVerdict",
    ["proven", "partial", "failed", "not_proven"],
    errors
  );
  validateStatus(
    artifact.enforcementMode,
    "enforcementMode",
    ["shadow", "advisory", "blocking"],
    errors
  );
  requireBoolean(artifact.wouldBlock, "wouldBlock", errors);
  requireBoolean(artifact.didBlock, "didBlock", errors);
  requireInteger(artifact.openBlockingObligationCount, "openBlockingObligationCount", errors);

  if (requireArray(artifact.openBlockingObligations, "openBlockingObligations", errors)) {
    artifact.openBlockingObligations.forEach((ob, index) => {
      validateOpenObligationSummaryEntry(ob, index, errors);
    });
  }

  if (requireArray(artifact.topProofGaps, "topProofGaps", errors)) {
    artifact.topProofGaps.forEach((gap, index) => {
      validateSummaryProofGap(gap, index, errors);
    });
  }

  validateStringArrayEntries(artifact.nextEvidenceNeeded, "nextEvidenceNeeded", errors);

  if (requireArray(artifact.repairItemSummaries, "repairItemSummaries", errors)) {
    artifact.repairItemSummaries.forEach((item, index) => {
      validateSummaryRepairItem(item, index, errors);
    });
  }

  if (requireObject(artifact.artifactPaths, "artifactPaths", errors)) {
    const paths = artifact.artifactPaths;
    const allowedKeys = ["verdict", "ledger", "repairPlan", "enforcement", "report"];
    Object.keys(paths).forEach((key) => {
      if (!allowedKeys.includes(key)) {
        errors.push(`artifactPaths contains invalid key "${key}".`);
      } else if (typeof paths[key] !== "string") {
        errors.push(`artifactPaths.${key} must be a string.`);
      }
    });
  }

  if (requireObject(artifact.scopeHints, "scopeHints", errors)) {
    const hints = artifact.scopeHints;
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

  if (requireObject(artifact.tokenBudgetHint, "tokenBudgetHint", errors)) {
    const hint = artifact.tokenBudgetHint;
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

  requireString(artifact.createdAt, "createdAt", errors);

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

export function validateTaskManifestArtifact(
  artifact: unknown,
  artifactPath = "task.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(artifact, "artifact", errors)) {
    return validationResult(artifactPath, TASK_MANIFEST_SCHEMA_ID, TASK_MANIFEST_SCHEMA_VERSION, errors);
  }

  if (artifact.version !== "0.5") {
    errors.push("version must be 0.5.");
  }

  requireString(artifact.taskId, "taskId", errors);
  if (artifact.normProfile !== undefined) {
    requireString(artifact.normProfile, "normProfile", errors);
  }
  validateStatus(artifact.mode, "mode", ["no-mutation", "software-dev", "read_only", "controlled_mutation"], errors);
  if (artifact.enforcementMode !== undefined) {
    validateStatus(artifact.enforcementMode, "enforcementMode", ["shadow", "advisory", "blocking"], errors);
  }
  requireString(artifact.goal, "goal", errors);
  requireString(artifact.workspace, "workspace", errors);
  requireBoolean(artifact.allowsMutation, "allowsMutation", errors);

  if (requireObject(artifact.verification, "verification", errors)) {
    requireBoolean(artifact.verification.required, "verification.required", errors);
    if (requireArray(artifact.verification.commands, "verification.commands", errors)) {
      artifact.verification.commands.forEach((cmd, idx) => {
        validateStringArrayEntries(cmd, `verification.commands[${idx}]`, errors);
      });
    }
  }

  if (artifact.constraints !== undefined) {
    if (requireObject(artifact.constraints, "constraints", errors)) {
      if (artifact.constraints.allowedPaths !== undefined) {
        validateStringArrayEntries(artifact.constraints.allowedPaths, "constraints.allowedPaths", errors);
      }
      if (artifact.constraints.forbiddenPaths !== undefined) {
        validateStringArrayEntries(artifact.constraints.forbiddenPaths, "constraints.forbiddenPaths", errors);
      }
      if (artifact.constraints.includePatterns !== undefined) {
        validateStringArrayEntries(artifact.constraints.includePatterns, "constraints.includePatterns", errors);
      }
      if (artifact.constraints.excludePatterns !== undefined) {
        validateStringArrayEntries(artifact.constraints.excludePatterns, "constraints.excludePatterns", errors);
      }
    }
  }

  return validationResult(artifactPath, TASK_MANIFEST_SCHEMA_ID, TASK_MANIFEST_SCHEMA_VERSION, errors);
}

export function validateTaskManifestText(
  text: string,
  artifactPath = "task.json"
): ArtifactValidationResult {
  const parsed = parseJsonArtifact(text, artifactPath, TASK_MANIFEST_SCHEMA_ID, TASK_MANIFEST_SCHEMA_VERSION);

  return parsed.result ?? validateTaskManifestArtifact(parsed.value, artifactPath);
}

export function validateInterfacePayload(
  payload: unknown,
  kind: "initInput" | "initOutput" | "captureBeforeInput" | "captureBeforeOutput" | "captureAfterInput" | "captureAfterOutput" | "verifyInput" | "verifyOutput" | "checkInput" | "checkOutput",
  artifactPath = "interface-contract.json"
): ArtifactValidationResult {
  const errors: string[] = [];

  if (!requireObject(payload, kind, errors)) {
    return validationResult(artifactPath, INTERFACE_CONTRACTS_SCHEMA_ID, "0.11", errors);
  }

  if (kind === "initInput") {
    const obj = payload as Record<string, unknown>;
    requireString(obj.taskId, "taskId", errors);
    requireString(obj.workspace, "workspace", errors);
    requireString(obj.goal, "goal", errors);
    requireBoolean(obj.allowsMutation, "allowsMutation", errors);
  } else if (kind === "initOutput") {
    const obj = payload as Record<string, unknown>;
    requireObject(obj.manifest, "manifest", errors);
  } else if (kind === "captureBeforeInput") {
    const obj = payload as Record<string, unknown>;
    requireString(obj.workspace, "workspace", errors);
  } else if (kind === "captureBeforeOutput") {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.gitStatusBefore !== "string") errors.push("gitStatusBefore must be a string.");
    if (typeof obj.gitDiffBefore !== "string") errors.push("gitDiffBefore must be a string");
  } else if (kind === "captureAfterInput") {
    const obj = payload as Record<string, unknown>;
    requireString(obj.workspace, "workspace", errors);
  } else if (kind === "captureAfterOutput") {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.gitStatusAfter !== "string") errors.push("gitStatusAfter must be a string.");
    if (typeof obj.gitDiffAfter !== "string") errors.push("gitDiffAfter must be a string");
    validateStringArrayEntries(obj.changedFiles, "changedFiles", errors);
  } else if (kind === "verifyInput") {
    const obj = payload as Record<string, unknown>;
    validateStringArrayEntries(obj.command, "command", errors);
    if (Array.isArray(obj.command)) {
      obj.command.forEach((c, idx) => {
        if (typeof c !== "string" || c.length === 0) {
          errors.push(`command[${idx}] must be a non-empty string.`);
        }
      });
    }
  } else if (kind === "verifyOutput") {
    const obj = payload as Record<string, unknown>;
    validateStringArrayEntries(obj.command, "command", errors);
    if (Array.isArray(obj.command)) {
      obj.command.forEach((c, idx) => {
        if (typeof c !== "string" || c.length === 0) {
          errors.push(`command[${idx}] must be a non-empty string.`);
        }
      });
    }
    requireInteger(obj.exitCode, "exitCode", errors);
    if (typeof obj.output !== "string") errors.push("output must be a string");
  } else if (kind === "checkInput") {
    const obj = payload as Record<string, unknown>;
    requireObject(obj.inputs, "inputs", errors);
  } else if (kind === "checkOutput") {
    const obj = payload as Record<string, unknown>;
    requireObject(obj.verdict, "verdict", errors);
    requireObject(obj.ledger, "ledger", errors);
    requireObject(obj.enforcement, "enforcement", errors);
    requireObject(obj.summary, "summary", errors);
    requireString(obj.report, "report", errors);
  }

  return validationResult(artifactPath, INTERFACE_CONTRACTS_SCHEMA_ID, "0.11", errors);
}

export function validateRunArtifactObjects(input: {
  ledger: unknown;
  verificationRuns?: unknown;
  repairPlan?: unknown;
  enforcement?: unknown;
  openObligationsSummary?: unknown;
}): RunArtifactValidation {
  const results = [
    ...(input.verificationRuns !== undefined
      ? [validateVerificationRunsArtifact(input.verificationRuns)]
      : []),
    ...(input.repairPlan !== undefined ? [validateRepairPlanArtifact(input.repairPlan)] : []),
    ...(input.enforcement !== undefined ? [validateEnforcementArtifact(input.enforcement)] : []),
    ...(input.openObligationsSummary !== undefined
      ? [validateOpenObligationsSummaryArtifact(input.openObligationsSummary)]
      : []),
    validateLedgerArtifact(input.ledger)
  ];

  return {
    status: results.every((result) => result.status === "pass") ? "pass" : "fail",
    results
  };
}

export function validateRunArtifactTexts(input: {
  ledgerText: string;
  verificationRunsText?: string;
  repairPlanText?: string;
  enforcementText?: string;
  openObligationsSummaryText?: string;
}): RunArtifactValidation {
  const results = [
    ...(input.verificationRunsText !== undefined
      ? [validateVerificationRunsText(input.verificationRunsText)]
      : []),
    ...(input.repairPlanText !== undefined ? [validateRepairPlanText(input.repairPlanText)] : []),
    ...(input.enforcementText !== undefined ? [validateEnforcementText(input.enforcementText)] : []),
    ...(input.openObligationsSummaryText !== undefined
      ? [validateOpenObligationsSummaryText(input.openObligationsSummaryText)]
      : []),
    validateLedgerText(input.ledgerText)
  ];

  return {
    status: results.every((result) => result.status === "pass") ? "pass" : "fail",
    results
  };
}
