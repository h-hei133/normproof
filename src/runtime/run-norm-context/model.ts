import { createHash } from "node:crypto";
import {
  rejectUnknown,
  requireBoolean,
  requireCompactId,
  requireEnum,
  requireFalse,
  requireHash,
  requireObj,
  requireStr,
  requireStringArray,
  unique
} from "../../contracts/v2/common.js";
import type { CompiledObligationDocument } from "../../engine/proof/compiled-obligations.js";
import {
  validateApplicabilityExpression,
  validateObligationExpression,
  type ObligationExpression
} from "../../contracts/proof/obligation-expression.js";
import { deriveVerificationCommandMappings, type TaskCommandMapping } from "../agent-task/index.js";

const CONTEXT_KEYS = new Set([
  "runId",
  "manifestHash",
  "profile",
  "compiledObligations",
  "compiledObligationsFingerprint",
  "requiredEvidenceIds",
  "requiredEvidenceSetFingerprint",
  "verificationPlan",
  "verificationPlanFingerprint",
  "normContextIdentity",
  "proofEvidence",
  "proofTruth"
]);
const PROFILE_KEYS = new Set([
  "id",
  "version",
  "sourceSelector",
  "sourceFingerprint",
  "sourceIdentity"
]);
const COMPILED_KEYS = new Set(["profile", "obligations", "sourceSummary"]);
const PROFILE_REF_KEYS = new Set(["id", "version"]);
const OBLIGATION_KEYS = new Set([
  "id", "templateId", "title", "source", "severity", "status", "reason",
  "requiredWhen", "requiredEvidence", "evidenceRefs", "requiredAuthority", "profile",
  "closureId", "expression"
]);
const PLAN_KEYS = new Set([
  "required",
  "commandIds",
  "requiredFinalCommandIds",
  "commandMappings"
]);
const MAPPING_KEYS = new Set(["commandId", "argv"]);
const PROFILE_IDENTITY = /^[a-z][a-z0-9_-]*(?:\/[a-z][a-z0-9_-]*)?$/;

export type RunNormContext = {
  runId: string;
  manifestHash: string;
  profile: {
    id: string;
    version: string;
    sourceSelector: string;
    sourceFingerprint: string;
    sourceIdentity: string;
  };
  compiledObligations: CompiledObligationDocument;
  compiledObligationsFingerprint: string;
  requiredEvidenceIds: string[];
  requiredEvidenceSetFingerprint: string;
  verificationPlan: {
    required: boolean;
    commandIds: string[];
    requiredFinalCommandIds: string[];
    commandMappings: TaskCommandMapping[];
  };
  verificationPlanFingerprint: string;
  normContextIdentity: string;
  proofEvidence: false;
  proofTruth: false;
};

export function fingerprintRunNormValue(value: unknown): string {
  return createHash("sha256").update(
    typeof value === "string" ? value : JSON.stringify(value)
  ).digest("hex");
}

/**
 * The one rule form a compiled obligation carries: a compiled closure or a declared expression.
 *
 * The expression is revalidated through the grammar rather than accepted as an opaque object. This
 * context is a durable record read back after the fact, and a rule that no longer parses must be
 * reported here rather than reaching evaluation.
 */
function validateObligationRuleForm(
  item: Record<string, unknown>,
  label: string
): { closureId: string } | { expression: ObligationExpression } {
  const hasClosureId = item.closureId !== undefined;
  const hasExpression = item.expression !== undefined;
  if (hasClosureId && hasExpression) {
    throw new Error(`${label} must carry either closureId or expression, not both`);
  }
  if (hasClosureId) return { closureId: requireCompactId(item.closureId, `${label}.closureId`) };
  if (!hasExpression) throw new Error(`${label} must carry either closureId or expression`);
  return { expression: validateObligationExpression(item.expression, `${label}.expression`) };
}

function validateProfileRef(value: unknown, label: string) {
  const obj = requireObj(value, label);
  rejectUnknown(obj, PROFILE_REF_KEYS, label);
  const id = requireStr(obj.id, `${label}.id`);
  if (!PROFILE_IDENTITY.test(id)) throw new Error(`${label}.id is not a valid profile identity`);
  return { id, version: requireStr(obj.version, `${label}.version`) };
}

function validateCompiledObligations(value: unknown): CompiledObligationDocument {
  const obj = requireObj(value, "RunNormContext.compiledObligations");
  rejectUnknown(obj, COMPILED_KEYS, "RunNormContext.compiledObligations");
  const profile = validateProfileRef(obj.profile, "RunNormContext.compiledObligations.profile");
  if (!Array.isArray(obj.obligations)) throw new Error("RunNormContext.compiledObligations.obligations must be an array");
  const obligations = obj.obligations.map((value, index) => {
    const label = `RunNormContext.compiledObligations.obligations[${index}]`;
    const item = requireObj(value, label);
    rejectUnknown(item, OBLIGATION_KEYS, label);
    const obligationProfile = validateProfileRef(item.profile, `${label}.profile`);
    if (JSON.stringify(obligationProfile) !== JSON.stringify(profile)) {
      throw new Error(`${label}.profile must match the compiled profile`);
    }
    return {
      id: requireCompactId(item.id, `${label}.id`),
      templateId: requireCompactId(item.templateId, `${label}.templateId`),
      title: requireStr(item.title, `${label}.title`),
      source: requireEnum(item.source, ["norm-profile"] as const, `${label}.source`),
      severity: requireEnum(item.severity, ["blocking", "advisory"] as const, `${label}.severity`),
      status: requireEnum(item.status, ["missing"] as const, `${label}.status`),
      reason: requireStr(item.reason, `${label}.reason`),
      requiredWhen: validateApplicabilityExpression(item.requiredWhen, `${label}.requiredWhen`),
      requiredEvidence: unique(requireStringArray(item.requiredEvidence, `${label}.requiredEvidence`), `${label}.requiredEvidence`),
      evidenceRefs: requireStringArray(item.evidenceRefs, `${label}.evidenceRefs`),
      requiredAuthority: requireEnum(item.requiredAuthority, ["A0", "A1", "A2", "A3", "A4"] as const, `${label}.requiredAuthority`),
      profile: obligationProfile,
      // Exactly one rule form survives the round trip, in the order `compileNormProfile` emits it —
      // this reconstruction is fingerprinted, so a dropped or reordered field would read as a
      // tampered context rather than as a parser gap.
      ...validateObligationRuleForm(item, label)
    };
  });
  const summary = requireObj(obj.sourceSummary, "RunNormContext.compiledObligations.sourceSummary");
  rejectUnknown(summary, new Set(["norm-profile"]), "RunNormContext.compiledObligations.sourceSummary");
  if (summary["norm-profile"] !== obligations.length) {
    throw new Error("RunNormContext.compiledObligations.sourceSummary must match obligations");
  }
  return { profile, obligations, sourceSummary: { "norm-profile": obligations.length } };
}

export function validateRunNormContext(value: unknown): RunNormContext {
  const obj = requireObj(value, "RunNormContext");
  rejectUnknown(obj, CONTEXT_KEYS, "RunNormContext");
  const profileObj = requireObj(obj.profile, "RunNormContext.profile");
  rejectUnknown(profileObj, PROFILE_KEYS, "RunNormContext.profile");
  const profile = {
    id: requireStr(profileObj.id, "RunNormContext.profile.id"),
    version: requireStr(profileObj.version, "RunNormContext.profile.version"),
    sourceSelector: requireCompactId(
      profileObj.sourceSelector,
      "RunNormContext.profile.sourceSelector"
    ),
    sourceFingerprint: requireHash(profileObj.sourceFingerprint, "RunNormContext.profile.sourceFingerprint"),
    sourceIdentity: requireStr(profileObj.sourceIdentity, "RunNormContext.profile.sourceIdentity")
  };
  if (!PROFILE_IDENTITY.test(profile.id)) {
    throw new Error("RunNormContext profile identity is invalid");
  }
  if (profile.sourceIdentity !== `norm-packs/${profile.sourceSelector}/profile.json`) {
    throw new Error("RunNormContext profile source identity is not canonical");
  }
  const compiledObligations = validateCompiledObligations(obj.compiledObligations);
  if (compiledObligations.profile.id !== profile.id || compiledObligations.profile.version !== profile.version) {
    throw new Error("RunNormContext compiled profile must match selected profile");
  }
  const planObj = requireObj(obj.verificationPlan, "RunNormContext.verificationPlan");
  rejectUnknown(planObj, PLAN_KEYS, "RunNormContext.verificationPlan");
  const required = requireBoolean(planObj.required, "RunNormContext.verificationPlan.required");
  const commandIds = unique(requireStringArray(planObj.commandIds, "RunNormContext.verificationPlan.commandIds"), "RunNormContext.verificationPlan.commandIds");
  for (const id of commandIds) requireCompactId(id, "RunNormContext.verificationPlan.commandIds[]");
  const requiredFinalCommandIds = unique(
    requireStringArray(
      planObj.requiredFinalCommandIds,
      "RunNormContext.verificationPlan.requiredFinalCommandIds"
    ),
    "RunNormContext.verificationPlan.requiredFinalCommandIds"
  );
  for (const id of requiredFinalCommandIds) {
    requireCompactId(id, "RunNormContext.verificationPlan.requiredFinalCommandIds[]");
  }
  if (!Array.isArray(planObj.commandMappings)) throw new Error("RunNormContext.verificationPlan.commandMappings must be an array");
  const commandMappings = planObj.commandMappings.map((value, index) => {
    const label = `RunNormContext.verificationPlan.commandMappings[${index}]`;
    const mapping = requireObj(value, label);
    rejectUnknown(mapping, MAPPING_KEYS, label);
    return {
      commandId: requireCompactId(mapping.commandId, `${label}.commandId`),
      argv: requireStringArray(mapping.argv, `${label}.argv`)
    };
  });
  if (JSON.stringify(deriveVerificationCommandMappings(commandMappings.map(({ argv }) => argv))) !== JSON.stringify(commandMappings)) {
    throw new Error("RunNormContext verification command mappings are not canonical");
  }
  if (JSON.stringify(commandIds) !== JSON.stringify(commandMappings.map(({ commandId }) => commandId))) {
    throw new Error("RunNormContext verification command ids do not match mappings");
  }
  if (required && requiredFinalCommandIds.length === 0) {
    throw new Error("RunNormContext required verification needs at least one required final command");
  }
  if (JSON.stringify(requiredFinalCommandIds) !== JSON.stringify(required ? commandIds : [])) {
    throw new Error("RunNormContext required final commands do not match verification policy");
  }
  const requiredEvidenceIds = unique(requireStringArray(obj.requiredEvidenceIds, "RunNormContext.requiredEvidenceIds"), "RunNormContext.requiredEvidenceIds");
  if (JSON.stringify(requiredEvidenceIds) !== JSON.stringify([...requiredEvidenceIds].sort())) {
    throw new Error("RunNormContext required evidence must be sorted");
  }
  const expectedRequiredEvidence = [...new Set(
    compiledObligations.obligations.flatMap(({ requiredEvidence }) => requiredEvidence)
  )].sort();
  if (JSON.stringify(requiredEvidenceIds) !== JSON.stringify(expectedRequiredEvidence)) {
    throw new Error("RunNormContext required evidence does not match compiled obligations");
  }
  const verificationPlan = {
    required,
    commandIds,
    requiredFinalCommandIds,
    commandMappings
  };
  const compiledObligationsFingerprint = requireHash(obj.compiledObligationsFingerprint, "RunNormContext.compiledObligationsFingerprint");
  const requiredEvidenceSetFingerprint = requireHash(obj.requiredEvidenceSetFingerprint, "RunNormContext.requiredEvidenceSetFingerprint");
  const verificationPlanFingerprint = requireHash(obj.verificationPlanFingerprint, "RunNormContext.verificationPlanFingerprint");
  if (compiledObligationsFingerprint !== fingerprintRunNormValue(compiledObligations)
      || requiredEvidenceSetFingerprint !== fingerprintRunNormValue(requiredEvidenceIds)
      || verificationPlanFingerprint !== fingerprintRunNormValue(verificationPlan)) {
    throw new Error("RunNormContext fingerprint mismatch");
  }
  const runId = requireCompactId(obj.runId, "RunNormContext.runId");
  const normContextIdentity = requireHash(obj.normContextIdentity, "RunNormContext.normContextIdentity");
  if (normContextIdentity !== fingerprintRunNormValue({
    runId,
    profile,
    compiledObligationsFingerprint,
    requiredEvidenceSetFingerprint,
    verificationPlanFingerprint
  })) {
    throw new Error("RunNormContext identity mismatch");
  }
  return {
    runId,
    manifestHash: requireHash(obj.manifestHash, "RunNormContext.manifestHash"),
    profile,
    compiledObligations,
    compiledObligationsFingerprint,
    requiredEvidenceIds,
    requiredEvidenceSetFingerprint,
    verificationPlan,
    verificationPlanFingerprint,
    normContextIdentity,
    proofEvidence: requireFalse(obj.proofEvidence, "RunNormContext.proofEvidence"),
    proofTruth: requireFalse(obj.proofTruth, "RunNormContext.proofTruth")
  };
}

export function freezeRunNormContext(context: RunNormContext): Readonly<RunNormContext> {
  Object.freeze(context.profile);
  Object.freeze(context.compiledObligations.profile);
  for (const obligation of context.compiledObligations.obligations) {
    Object.freeze(obligation.requiredEvidence);
    Object.freeze(obligation.evidenceRefs);
    Object.freeze(obligation.profile);
    Object.freeze(obligation);
  }
  Object.freeze(context.compiledObligations.obligations);
  Object.freeze(context.compiledObligations.sourceSummary);
  Object.freeze(context.compiledObligations);
  Object.freeze(context.requiredEvidenceIds);
  for (const mapping of context.verificationPlan.commandMappings) {
    Object.freeze(mapping.argv);
    Object.freeze(mapping);
  }
  Object.freeze(context.verificationPlan.commandIds);
  Object.freeze(context.verificationPlan.requiredFinalCommandIds);
  Object.freeze(context.verificationPlan.commandMappings);
  Object.freeze(context.verificationPlan);
  return Object.freeze(context);
}
