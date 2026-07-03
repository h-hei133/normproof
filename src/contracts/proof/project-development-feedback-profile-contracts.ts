import { HOST_FEEDBACK_CONTRACT_VERSION, type FeedbackSeverity, type HostStepEvidenceAuthority } from "./host-feedback-contracts.js";

export const PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION = "0.45";
export const PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID = "project-development-feedback-v0";

export type ProjectDevelopmentFeedbackProfileStatus = "profile_only";
export type ProjectDevelopmentCurrentEnforcement = "none";

export type ProjectDevelopmentFeedbackObligation = {
  id: string;
  severity: FeedbackSeverity;
  description: string;
  evidenceRequirementIds: string[];
  feedbackTemplateIds: string[];
  machineCheckCandidate: boolean;
  humanReviewRequired: boolean;
  currentEnforcement: ProjectDevelopmentCurrentEnforcement;
};

export type ProjectDevelopmentFeedbackEvidenceRequirement = {
  id: string;
  evidenceKind: string;
  authority: HostStepEvidenceAuthority;
  compactOnly: true;
  rawContentAllowed: false;
  description: string;
};

export type ProjectDevelopmentFeedbackTemplate = {
  id: string;
  obligationId: string;
  severity: FeedbackSeverity;
  reasonCode: string;
  message: string;
  missingEvidenceIds: string[];
  repairInstruction: string;
  resumeHint: string;
  requiresHumanApproval: boolean;
};

export type ProjectDevelopmentFeedbackActivationPolicy = {
  metadataOnly: true;
  activeProjectDevelopmentEnforcement: false;
  futureHostFeedbackLoopIntegrationRequired: true;
  compactEvidencePointersOnly: true;
  currentBenchmarkTotalsUnchanged: true;
  note: string;
};

export type ProjectDevelopmentFeedbackProfile = {
  profileVersion: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION;
  profileId: typeof PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID;
  domain: "project-development";
  status: ProjectDevelopmentFeedbackProfileStatus;
  hostFeedbackContractVersion: typeof HOST_FEEDBACK_CONTRACT_VERSION;
  noRuntimeProofBehavior: true;
  currentBenchmarkTotalsUnchanged: true;
  obligations: ProjectDevelopmentFeedbackObligation[];
  evidenceRequirements: ProjectDevelopmentFeedbackEvidenceRequirement[];
  feedbackTemplates: ProjectDevelopmentFeedbackTemplate[];
  activationPolicy: ProjectDevelopmentFeedbackActivationPolicy;
};

const PROFILE_KEYS = new Set([
  "profileVersion",
  "profileId",
  "domain",
  "status",
  "hostFeedbackContractVersion",
  "noRuntimeProofBehavior",
  "currentBenchmarkTotalsUnchanged",
  "obligations",
  "evidenceRequirements",
  "feedbackTemplates",
  "activationPolicy"
]);
const OBLIGATION_KEYS = new Set([
  "id",
  "severity",
  "description",
  "evidenceRequirementIds",
  "feedbackTemplateIds",
  "machineCheckCandidate",
  "humanReviewRequired",
  "currentEnforcement"
]);
const EVIDENCE_REQUIREMENT_KEYS = new Set([
  "id",
  "evidenceKind",
  "authority",
  "compactOnly",
  "rawContentAllowed",
  "description"
]);
const FEEDBACK_TEMPLATE_KEYS = new Set([
  "id",
  "obligationId",
  "severity",
  "reasonCode",
  "message",
  "missingEvidenceIds",
  "repairInstruction",
  "resumeHint",
  "requiresHumanApproval"
]);
const ACTIVATION_POLICY_KEYS = new Set([
  "metadataOnly",
  "activeProjectDevelopmentEnforcement",
  "futureHostFeedbackLoopIntegrationRequired",
  "compactEvidencePointersOnly",
  "currentBenchmarkTotalsUnchanged",
  "note"
]);

const VALID_SEVERITIES: ReadonlySet<string> = new Set(["blocking", "warning", "human_review", "info"]);
const VALID_AUTHORITIES: ReadonlySet<string> = new Set(["A0", "A1", "A2", "A3", "A4"]);
const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;

function textFromCodes(...codes: number[]): string {
  return String.fromCodePoint(...codes);
}

const FORBIDDEN_SENTINELS: readonly string[] = [
  textFromCodes(82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 68, 65, 84, 65, 83, 69, 84, 95, 82, 79, 87, 83, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 70, 73, 76, 69, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 80, 65, 80, 69, 82, 95, 66, 79, 68, 89, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 83, 79, 85, 82, 67, 69, 95, 83, 78, 73, 80, 80, 69, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 82, 69, 86, 73, 69, 87, 95, 78, 79, 84, 69, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(82, 65, 87, 95, 67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(67, 79, 77, 77, 65, 78, 68, 95, 79, 85, 84, 80, 85, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(68, 73, 70, 70, 95, 67, 79, 78, 84, 69, 78, 84, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(100, 105, 102, 102, 32, 45, 45, 103, 105, 116),
  textFromCodes(72, 79, 83, 84, 95, 70, 73, 78, 65, 76, 95, 65, 78, 83, 87, 69, 82, 95, 83, 69, 78, 84, 73, 78, 69, 76),
  textFromCodes(72, 111, 115, 116, 32, 102, 105, 110, 97, 108, 32, 97, 110, 115, 119, 101, 114, 32, 98, 111, 100, 121),
  textFromCodes(102, 105, 110, 97, 108, 32, 97, 110, 115, 119, 101, 114, 32, 98, 111, 100, 121)
];

function rejectUnknown(obj: Record<string, unknown>, allowed: ReadonlySet<string>, name: string): void {
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) throw new Error(`${name} unknown field: ${key}`);
  }
}

function requireObj(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${name} must be an object`);
  return value as Record<string, unknown>;
}

function requireStr(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0) throw new Error(`${name} must be non-empty string`);
  return value;
}

function requireBool(value: unknown, name: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${name} must be boolean`);
  return value;
}

function requireTrue(value: unknown, name: string): true {
  if (value !== true) throw new Error(`${name} must be true`);
  return true;
}

function requireFalse(value: unknown, name: string): false {
  if (value !== false) throw new Error(`${name} must be false`);
  return false;
}

function requireCompactText(value: unknown, name: string, maxLength = 2_000): string {
  const text = requireStr(value, name);
  if (text.length > maxLength) throw new Error(`${name} must be compact`);
  return text;
}

function requireCompactId(value: unknown, name: string): string {
  const id = requireStr(value, name);
  if (!COMPACT_IDENTIFIER.test(id)) throw new Error(`${name} must be a compact identifier`);
  return id;
}

function requireEnum<T extends string>(value: unknown, allowed: ReadonlySet<string>, name: string): T {
  const item = requireStr(value, name);
  if (!allowed.has(item)) throw new Error(`${name} must be one of ${[...allowed].join(", ")}`);
  return item as T;
}

function requireCompactIdArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  return value.map((item, index) => requireCompactId(item, `${name}[${index}]`));
}

function rejectDuplicateIds(ids: string[], name: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${name} duplicate id: ${id}`);
    seen.add(id);
  }
}

function rejectSentinels(json: string, name: string): void {
  for (const sentinel of FORBIDDEN_SENTINELS) {
    if (json.includes(sentinel)) throw new Error(`${name} must not contain raw content sentinel`);
  }
}

function validateObligation(value: unknown, index: number): ProjectDevelopmentFeedbackObligation {
  const obj = requireObj(value, `ProjectDevelopmentFeedbackProfile.obligations[${index}]`);
  rejectUnknown(obj, OBLIGATION_KEYS, `ProjectDevelopmentFeedbackProfile.obligations[${index}]`);
  const currentEnforcement = requireStr(obj.currentEnforcement, `ProjectDevelopmentFeedbackProfile.obligations[${index}].currentEnforcement`);
  if (currentEnforcement !== "none") {
    throw new Error(`ProjectDevelopmentFeedbackProfile.obligations[${index}].currentEnforcement must be none`);
  }
  return {
    id: requireCompactId(obj.id, `ProjectDevelopmentFeedbackProfile.obligations[${index}].id`),
    severity: requireEnum<FeedbackSeverity>(obj.severity, VALID_SEVERITIES, `ProjectDevelopmentFeedbackProfile.obligations[${index}].severity`),
    description: requireCompactText(obj.description, `ProjectDevelopmentFeedbackProfile.obligations[${index}].description`),
    evidenceRequirementIds: requireCompactIdArray(obj.evidenceRequirementIds, `ProjectDevelopmentFeedbackProfile.obligations[${index}].evidenceRequirementIds`),
    feedbackTemplateIds: requireCompactIdArray(obj.feedbackTemplateIds, `ProjectDevelopmentFeedbackProfile.obligations[${index}].feedbackTemplateIds`),
    machineCheckCandidate: requireBool(obj.machineCheckCandidate, `ProjectDevelopmentFeedbackProfile.obligations[${index}].machineCheckCandidate`),
    humanReviewRequired: requireBool(obj.humanReviewRequired, `ProjectDevelopmentFeedbackProfile.obligations[${index}].humanReviewRequired`),
    currentEnforcement: "none"
  };
}

function validateEvidenceRequirement(value: unknown, index: number): ProjectDevelopmentFeedbackEvidenceRequirement {
  const obj = requireObj(value, `ProjectDevelopmentFeedbackProfile.evidenceRequirements[${index}]`);
  rejectUnknown(obj, EVIDENCE_REQUIREMENT_KEYS, `ProjectDevelopmentFeedbackProfile.evidenceRequirements[${index}]`);
  return {
    id: requireCompactId(obj.id, `ProjectDevelopmentFeedbackProfile.evidenceRequirements[${index}].id`),
    evidenceKind: requireCompactId(obj.evidenceKind, `ProjectDevelopmentFeedbackProfile.evidenceRequirements[${index}].evidenceKind`),
    authority: requireEnum<HostStepEvidenceAuthority>(obj.authority, VALID_AUTHORITIES, `ProjectDevelopmentFeedbackProfile.evidenceRequirements[${index}].authority`),
    compactOnly: requireTrue(obj.compactOnly, `ProjectDevelopmentFeedbackProfile.evidenceRequirements[${index}].compactOnly`),
    rawContentAllowed: requireFalse(obj.rawContentAllowed, `ProjectDevelopmentFeedbackProfile.evidenceRequirements[${index}].rawContentAllowed`),
    description: requireCompactText(obj.description, `ProjectDevelopmentFeedbackProfile.evidenceRequirements[${index}].description`)
  };
}

function validateFeedbackTemplate(value: unknown, index: number): ProjectDevelopmentFeedbackTemplate {
  const obj = requireObj(value, `ProjectDevelopmentFeedbackProfile.feedbackTemplates[${index}]`);
  rejectUnknown(obj, FEEDBACK_TEMPLATE_KEYS, `ProjectDevelopmentFeedbackProfile.feedbackTemplates[${index}]`);
  return {
    id: requireCompactId(obj.id, `ProjectDevelopmentFeedbackProfile.feedbackTemplates[${index}].id`),
    obligationId: requireCompactId(obj.obligationId, `ProjectDevelopmentFeedbackProfile.feedbackTemplates[${index}].obligationId`),
    severity: requireEnum<FeedbackSeverity>(obj.severity, VALID_SEVERITIES, `ProjectDevelopmentFeedbackProfile.feedbackTemplates[${index}].severity`),
    reasonCode: requireCompactId(obj.reasonCode, `ProjectDevelopmentFeedbackProfile.feedbackTemplates[${index}].reasonCode`),
    message: requireCompactText(obj.message, `ProjectDevelopmentFeedbackProfile.feedbackTemplates[${index}].message`),
    missingEvidenceIds: requireCompactIdArray(obj.missingEvidenceIds, `ProjectDevelopmentFeedbackProfile.feedbackTemplates[${index}].missingEvidenceIds`),
    repairInstruction: requireCompactText(obj.repairInstruction, `ProjectDevelopmentFeedbackProfile.feedbackTemplates[${index}].repairInstruction`),
    resumeHint: requireCompactText(obj.resumeHint, `ProjectDevelopmentFeedbackProfile.feedbackTemplates[${index}].resumeHint`),
    requiresHumanApproval: requireBool(obj.requiresHumanApproval, `ProjectDevelopmentFeedbackProfile.feedbackTemplates[${index}].requiresHumanApproval`)
  };
}

function validateActivationPolicy(value: unknown): ProjectDevelopmentFeedbackActivationPolicy {
  const obj = requireObj(value, "ProjectDevelopmentFeedbackProfile.activationPolicy");
  rejectUnknown(obj, ACTIVATION_POLICY_KEYS, "ProjectDevelopmentFeedbackProfile.activationPolicy");
  return {
    metadataOnly: requireTrue(obj.metadataOnly, "ProjectDevelopmentFeedbackProfile.activationPolicy.metadataOnly"),
    activeProjectDevelopmentEnforcement: requireFalse(
      obj.activeProjectDevelopmentEnforcement,
      "ProjectDevelopmentFeedbackProfile.activationPolicy.activeProjectDevelopmentEnforcement"
    ),
    futureHostFeedbackLoopIntegrationRequired: requireTrue(
      obj.futureHostFeedbackLoopIntegrationRequired,
      "ProjectDevelopmentFeedbackProfile.activationPolicy.futureHostFeedbackLoopIntegrationRequired"
    ),
    compactEvidencePointersOnly: requireTrue(
      obj.compactEvidencePointersOnly,
      "ProjectDevelopmentFeedbackProfile.activationPolicy.compactEvidencePointersOnly"
    ),
    currentBenchmarkTotalsUnchanged: requireTrue(
      obj.currentBenchmarkTotalsUnchanged,
      "ProjectDevelopmentFeedbackProfile.activationPolicy.currentBenchmarkTotalsUnchanged"
    ),
    note: requireCompactText(obj.note, "ProjectDevelopmentFeedbackProfile.activationPolicy.note")
  };
}

function requireLinkedIds(ids: string[], knownIds: ReadonlySet<string>, name: string, targetName: string): void {
  for (const id of ids) {
    if (!knownIds.has(id)) throw new Error(`${name} references unknown ${targetName}: ${id}`);
  }
}

export function validateProjectDevelopmentFeedbackProfile(data: unknown): ProjectDevelopmentFeedbackProfile {
  const json = JSON.stringify(data);
  rejectSentinels(json, "ProjectDevelopmentFeedbackProfile");
  const obj = requireObj(data, "ProjectDevelopmentFeedbackProfile");
  rejectUnknown(obj, PROFILE_KEYS, "ProjectDevelopmentFeedbackProfile");

  if (obj.profileVersion !== PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION) {
    throw new Error(`ProjectDevelopmentFeedbackProfile.profileVersion must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION}`);
  }
  if (obj.profileId !== PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID) {
    throw new Error(`ProjectDevelopmentFeedbackProfile.profileId must be ${PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID}`);
  }
  if (obj.domain !== "project-development") throw new Error("ProjectDevelopmentFeedbackProfile.domain must be project-development");
  if (obj.status !== "profile_only") throw new Error("ProjectDevelopmentFeedbackProfile.status must be profile_only");
  if (obj.hostFeedbackContractVersion !== HOST_FEEDBACK_CONTRACT_VERSION) {
    throw new Error(`ProjectDevelopmentFeedbackProfile.hostFeedbackContractVersion must be ${HOST_FEEDBACK_CONTRACT_VERSION}`);
  }

  const obligationsRaw = obj.obligations;
  if (!Array.isArray(obligationsRaw)) throw new Error("ProjectDevelopmentFeedbackProfile.obligations must be array");
  const evidenceRequirementsRaw = obj.evidenceRequirements;
  if (!Array.isArray(evidenceRequirementsRaw)) throw new Error("ProjectDevelopmentFeedbackProfile.evidenceRequirements must be array");
  const feedbackTemplatesRaw = obj.feedbackTemplates;
  if (!Array.isArray(feedbackTemplatesRaw)) throw new Error("ProjectDevelopmentFeedbackProfile.feedbackTemplates must be array");

  const obligations = obligationsRaw.map(validateObligation);
  const evidenceRequirements = evidenceRequirementsRaw.map(validateEvidenceRequirement);
  const feedbackTemplates = feedbackTemplatesRaw.map(validateFeedbackTemplate);
  const activationPolicy = validateActivationPolicy(obj.activationPolicy);

  rejectDuplicateIds(obligations.map((obligation) => obligation.id), "ProjectDevelopmentFeedbackProfile.obligations");
  rejectDuplicateIds(evidenceRequirements.map((requirement) => requirement.id), "ProjectDevelopmentFeedbackProfile.evidenceRequirements");
  rejectDuplicateIds(feedbackTemplates.map((template) => template.id), "ProjectDevelopmentFeedbackProfile.feedbackTemplates");

  const obligationIds = new Set(obligations.map((obligation) => obligation.id));
  const obligationsById = new Map(obligations.map((obligation) => [obligation.id, obligation]));
  const evidenceRequirementIds = new Set(evidenceRequirements.map((requirement) => requirement.id));
  const feedbackTemplateIds = new Set(feedbackTemplates.map((template) => template.id));

  for (const obligation of obligations) {
    requireLinkedIds(
      obligation.evidenceRequirementIds,
      evidenceRequirementIds,
      `ProjectDevelopmentFeedbackProfile.obligations.${obligation.id}.evidenceRequirementIds`,
      "evidence requirement"
    );
    requireLinkedIds(
      obligation.feedbackTemplateIds,
      feedbackTemplateIds,
      `ProjectDevelopmentFeedbackProfile.obligations.${obligation.id}.feedbackTemplateIds`,
      "feedback template"
    );
  }

  for (const template of feedbackTemplates) {
    requireLinkedIds([template.obligationId], obligationIds, `ProjectDevelopmentFeedbackProfile.feedbackTemplates.${template.id}.obligationId`, "obligation");
    const obligation = obligationsById.get(template.obligationId);
    if (obligation && template.severity !== obligation.severity) {
      throw new Error(`ProjectDevelopmentFeedbackProfile.feedbackTemplates.${template.id}.severity must match target obligation severity`);
    }
    requireLinkedIds(
      template.missingEvidenceIds,
      evidenceRequirementIds,
      `ProjectDevelopmentFeedbackProfile.feedbackTemplates.${template.id}.missingEvidenceIds`,
      "evidence requirement"
    );
  }

  return {
    profileVersion: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_VERSION,
    profileId: PROJECT_DEVELOPMENT_FEEDBACK_PROFILE_ID,
    domain: "project-development",
    status: "profile_only",
    hostFeedbackContractVersion: HOST_FEEDBACK_CONTRACT_VERSION,
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProjectDevelopmentFeedbackProfile.noRuntimeProofBehavior"),
    currentBenchmarkTotalsUnchanged: requireTrue(
      obj.currentBenchmarkTotalsUnchanged,
      "ProjectDevelopmentFeedbackProfile.currentBenchmarkTotalsUnchanged"
    ),
    obligations,
    evidenceRequirements,
    feedbackTemplates,
    activationPolicy
  };
}

export function parseProjectDevelopmentFeedbackProfileText(text: string): ProjectDevelopmentFeedbackProfile {
  rejectSentinels(text, "ProjectDevelopmentFeedbackProfile");
  return validateProjectDevelopmentFeedbackProfile(JSON.parse(text) as unknown);
}
