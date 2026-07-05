export const PROJECT_DEVELOPMENT_PROFILE_SOURCE_ALIGNMENT_VERSION = "0.70" as const;

export type ProjectDevelopmentProfileSourceAlignmentStatus = "proposal_only";
export type ProjectDevelopmentProfileSourceAlignmentCoverageStatus = "covered" | "partial" | "gap";
export type ProjectDevelopmentProfileSourceAlignmentSeverityMatch =
  | "matches"
  | "narrower_than_profile"
  | "broader_than_profile"
  | "no_current_profile_target";
export type ProjectDevelopmentProfileSourceAlignmentMigrationRisk = "low" | "medium" | "high";

export type ProjectDevelopmentProfileSourceAlignmentEntry = {
  id: string;
  sourceAtomId: string;
  sourceIds: string[];
  profileObligationIds: string[];
  evidenceRequirementIds: string[];
  feedbackTemplateIds: string[];
  coverageStatus: ProjectDevelopmentProfileSourceAlignmentCoverageStatus;
  severityMatch: ProjectDevelopmentProfileSourceAlignmentSeverityMatch;
  migrationRisk: ProjectDevelopmentProfileSourceAlignmentMigrationRisk;
  currentBehaviorUnchanged: true;
  proofSurfaceBehaviorUnchanged: true;
  notes: string;
};

export type ProjectDevelopmentProfileSourceAlignmentProposal = {
  alignmentVersion: typeof PROJECT_DEVELOPMENT_PROFILE_SOURCE_ALIGNMENT_VERSION;
  sourcePackVersion: string;
  profileId: string;
  profileVersion: string;
  status: ProjectDevelopmentProfileSourceAlignmentStatus;
  alignmentEntries: ProjectDevelopmentProfileSourceAlignmentEntry[];
  unmappedSourceAtomIds: string[];
  unmappedProfileObligationIds: string[];
  migrationNotes: string[];
  noRuntimeProofBehavior: true;
};

const PROPOSAL_KEYS = new Set([
  "alignmentVersion",
  "sourcePackVersion",
  "profileId",
  "profileVersion",
  "status",
  "alignmentEntries",
  "unmappedSourceAtomIds",
  "unmappedProfileObligationIds",
  "migrationNotes",
  "noRuntimeProofBehavior"
]);

const ENTRY_KEYS = new Set([
  "id",
  "sourceAtomId",
  "sourceIds",
  "profileObligationIds",
  "evidenceRequirementIds",
  "feedbackTemplateIds",
  "coverageStatus",
  "severityMatch",
  "migrationRisk",
  "currentBehaviorUnchanged",
  "proofSurfaceBehaviorUnchanged",
  "notes"
]);

const COVERAGE_STATUSES = new Set(["covered", "partial", "gap"]);
const SEVERITY_MATCHES = new Set(["matches", "narrower_than_profile", "broader_than_profile", "no_current_profile_target"]);
const MIGRATION_RISKS = new Set(["low", "medium", "high"]);
const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;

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

function requireCompactId(value: unknown, name: string): string {
  const id = requireStr(value, name);
  if (!COMPACT_IDENTIFIER.test(id)) throw new Error(`${name} must be compact identifier`);
  return id;
}

function requireStringArray(value: unknown, name: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${name} must be array`);
  return value.map((item, index) => requireStr(item, `${name}[${index}]`));
}

function requireCompactIdArray(value: unknown, name: string): string[] {
  return requireStringArray(value, name).map((item, index) => requireCompactId(item, `${name}[${index}]`));
}

function requireNonEmptyCompactIdArray(value: unknown, name: string): string[] {
  const items = requireCompactIdArray(value, name);
  if (items.length === 0) throw new Error(`${name} must contain at least one item`);
  return items;
}

function requireTrue(value: unknown, name: string): true {
  if (value !== true) throw new Error(`${name} must be true`);
  return true;
}

function requireEnum<T extends string>(value: unknown, allowed: ReadonlySet<string>, name: string): T {
  const item = requireStr(value, name);
  if (!allowed.has(item)) throw new Error(`${name} must be one of ${[...allowed].join(", ")}`);
  return item as T;
}

function rejectDuplicateIds(ids: string[], name: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) throw new Error(`${name} duplicate id: ${id}`);
    seen.add(id);
  }
}

function validateAlignmentEntry(value: unknown, index: number): ProjectDevelopmentProfileSourceAlignmentEntry {
  const name = `ProjectDevelopmentProfileSourceAlignment.alignmentEntries[${index}]`;
  const obj = requireObj(value, name);
  rejectUnknown(obj, ENTRY_KEYS, name);

  return {
    id: requireCompactId(obj.id, `${name}.id`),
    sourceAtomId: requireCompactId(obj.sourceAtomId, `${name}.sourceAtomId`),
    sourceIds: requireNonEmptyCompactIdArray(obj.sourceIds, `${name}.sourceIds`),
    profileObligationIds: requireCompactIdArray(obj.profileObligationIds, `${name}.profileObligationIds`),
    evidenceRequirementIds: requireCompactIdArray(obj.evidenceRequirementIds, `${name}.evidenceRequirementIds`),
    feedbackTemplateIds: requireCompactIdArray(obj.feedbackTemplateIds, `${name}.feedbackTemplateIds`),
    coverageStatus: requireEnum<ProjectDevelopmentProfileSourceAlignmentCoverageStatus>(
      obj.coverageStatus,
      COVERAGE_STATUSES,
      `${name}.coverageStatus`
    ),
    severityMatch: requireEnum<ProjectDevelopmentProfileSourceAlignmentSeverityMatch>(
      obj.severityMatch,
      SEVERITY_MATCHES,
      `${name}.severityMatch`
    ),
    migrationRisk: requireEnum<ProjectDevelopmentProfileSourceAlignmentMigrationRisk>(
      obj.migrationRisk,
      MIGRATION_RISKS,
      `${name}.migrationRisk`
    ),
    currentBehaviorUnchanged: requireTrue(obj.currentBehaviorUnchanged, `${name}.currentBehaviorUnchanged`),
    proofSurfaceBehaviorUnchanged: requireTrue(obj.proofSurfaceBehaviorUnchanged, `${name}.proofSurfaceBehaviorUnchanged`),
    notes: requireStr(obj.notes, `${name}.notes`)
  };
}

export function validateProjectDevelopmentProfileSourceAlignment(value: unknown): ProjectDevelopmentProfileSourceAlignmentProposal {
  const obj = requireObj(value, "ProjectDevelopmentProfileSourceAlignment");
  rejectUnknown(obj, PROPOSAL_KEYS, "ProjectDevelopmentProfileSourceAlignment");

  if (obj.alignmentVersion !== PROJECT_DEVELOPMENT_PROFILE_SOURCE_ALIGNMENT_VERSION) {
    throw new Error(`ProjectDevelopmentProfileSourceAlignment.alignmentVersion must be ${PROJECT_DEVELOPMENT_PROFILE_SOURCE_ALIGNMENT_VERSION}`);
  }
  if (obj.status !== "proposal_only") throw new Error("ProjectDevelopmentProfileSourceAlignment.status must be proposal_only");
  if (!Array.isArray(obj.alignmentEntries)) {
    throw new Error("ProjectDevelopmentProfileSourceAlignment.alignmentEntries must be array");
  }

  const alignmentEntries = obj.alignmentEntries.map(validateAlignmentEntry);
  const unmappedSourceAtomIds = requireCompactIdArray(
    obj.unmappedSourceAtomIds,
    "ProjectDevelopmentProfileSourceAlignment.unmappedSourceAtomIds"
  );
  const unmappedProfileObligationIds = requireCompactIdArray(
    obj.unmappedProfileObligationIds,
    "ProjectDevelopmentProfileSourceAlignment.unmappedProfileObligationIds"
  );
  const migrationNotes = requireStringArray(obj.migrationNotes, "ProjectDevelopmentProfileSourceAlignment.migrationNotes");
  if (migrationNotes.length === 0) throw new Error("ProjectDevelopmentProfileSourceAlignment.migrationNotes must contain at least one item");

  rejectDuplicateIds(alignmentEntries.map((entry) => entry.id), "ProjectDevelopmentProfileSourceAlignment.alignmentEntries");
  rejectDuplicateIds(alignmentEntries.map((entry) => entry.sourceAtomId), "ProjectDevelopmentProfileSourceAlignment.alignmentEntries.sourceAtomId");
  rejectDuplicateIds(unmappedSourceAtomIds, "ProjectDevelopmentProfileSourceAlignment.unmappedSourceAtomIds");
  rejectDuplicateIds(unmappedProfileObligationIds, "ProjectDevelopmentProfileSourceAlignment.unmappedProfileObligationIds");

  return {
    alignmentVersion: PROJECT_DEVELOPMENT_PROFILE_SOURCE_ALIGNMENT_VERSION,
    sourcePackVersion: requireStr(obj.sourcePackVersion, "ProjectDevelopmentProfileSourceAlignment.sourcePackVersion"),
    profileId: requireStr(obj.profileId, "ProjectDevelopmentProfileSourceAlignment.profileId"),
    profileVersion: requireStr(obj.profileVersion, "ProjectDevelopmentProfileSourceAlignment.profileVersion"),
    status: "proposal_only",
    alignmentEntries,
    unmappedSourceAtomIds,
    unmappedProfileObligationIds,
    migrationNotes,
    noRuntimeProofBehavior: requireTrue(obj.noRuntimeProofBehavior, "ProjectDevelopmentProfileSourceAlignment.noRuntimeProofBehavior")
  };
}

export function parseProjectDevelopmentProfileSourceAlignmentText(text: string): ProjectDevelopmentProfileSourceAlignmentProposal {
  return validateProjectDevelopmentProfileSourceAlignment(JSON.parse(text) as unknown);
}
