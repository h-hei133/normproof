export type SourceAuthority = "S0" | "S1" | "S2" | "S3" | "S4";

export type SourceQuality = {
  status: "verified" | "needs_verification" | "provisional";
  note: string;
};

export type SourceType = "formal_standard" | "official_guideline" | "professional_society_statement" | "peer_reviewed_paper" | "industry_framework" | "tool_documentation" | "textbook_or_course" | "internal_case";

export const NORM_SOURCE_PACK_CONTRACT_VERSION = "0.41.4";
const SUPPORTED_SOURCE_PACK_DATA_VERSIONS = [NORM_SOURCE_PACK_CONTRACT_VERSION, "0.42", "0.42.1"];

export type SourceCard = {
  id: string;
  title: string;
  sourceType: SourceType;
  sourceAuthorityLevel: SourceAuthority;
  maintainerOrAuthor: string;
  locator: string;
  domainScope: string;
  coveredStages: string[];
  acceptedUse: string;
  limitations: string;
  inclusionReason: string;
  sourceQuality: SourceQuality;
};

export type NormAtom = {
  id: string;
  domain: string;
  sourceIds: string[];
  stage: string;
  statement: string;
  appliesTo: string;
  doesNotApplyTo: string;
  evidenceRequirementCandidates: string[];
  verifiability: "machine_verifiable" | "human_review" | "hybrid";
  humanReviewRequired: boolean;
  gateCandidateIds: string[];
  benchmarkCaseIdeaIds: string[];
  currentPackGap: boolean;
};

export type SourceToGateMapEntry = {
  sourceId: string;
  normAtomIds: string[];
  evidenceRequirementCandidateIds: string[];
  gateCandidateIds: string[];
  verifierCandidateIds: string[];
  benchmarkCaseIdeaIds: string[];
  currentPackGap: boolean;
};

export type NormSourcePack = {
  version: string;
  sourceCards: SourceCard[];
  normAtoms: NormAtom[];
  sourceToGateMap: SourceToGateMapEntry[];
};

export type DataAnalysisReviewV1ProposalStatus = "proposal_only";
export type DataAnalysisReviewV1ProposalSeverity = "blocking" | "warning" | "human_review";
export type DataAnalysisReviewV1ProposalVerifiability = "machine_verifiable" | "human_review" | "hybrid";
export type DataAnalysisReviewV1MigrationRisk = "low" | "medium" | "high";
export type DataAnalysisReviewV1GateType =
  | "deterministic_presence"
  | "deterministic_linkage"
  | "hybrid_review"
  | "human_review";
export type DataAnalysisReviewV1EnforcementStage = "proposed_only" | "future_warning" | "future_blocking";
export type DataAnalysisReviewV1Coverage = "covered" | "partial" | "gap";

export type DataAnalysisReviewV1ProposedObligation = {
  id: string;
  normAtomId: string;
  sourceIds: string[];
  severity: DataAnalysisReviewV1ProposalSeverity;
  rationale: string;
  evidenceRequirementIds: string[];
  gateCandidateId: string;
  verifiability: DataAnalysisReviewV1ProposalVerifiability;
  humanReviewRequired: boolean;
  currentV0Coverage: DataAnalysisReviewV1Coverage;
  migrationRisk: DataAnalysisReviewV1MigrationRisk;
  benchmarkCaseIdeaIds: string[];
};

export type DataAnalysisReviewV1SeverityPolicy = {
  blockingCriteria: string;
  warningCriteria: string;
  humanReviewCriteria: string;
  noCurrentEnforcement: boolean;
};

export type DataAnalysisReviewV1EvidenceRequirement = {
  id: string;
  description: string;
  acceptedEvidenceKinds: string[];
  deterministicCheckCandidate: boolean;
  humanReviewNeeded: boolean;
  currentV0Equivalent: string;
};

export type DataAnalysisReviewV1GateDesign = {
  id: string;
  obligationId: string;
  gateType: DataAnalysisReviewV1GateType;
  expectedEvidenceRequirementIds: string[];
  failureMode: string;
  repairInstructionTemplate: string;
  enforcementStage: DataAnalysisReviewV1EnforcementStage;
};

export type DataAnalysisReviewV1HumanReviewPolicy = {
  requiredForSeverities: DataAnalysisReviewV1ProposalSeverity[];
  reviewerAuthority: string;
  approvalRequiredBeforeEnforcement: boolean;
  notes: string[];
};

export type DataAnalysisReviewV1BenchmarkCaseIdea = {
  id: string;
  targetObligationId: string;
  expectedFutureSeverity: DataAnalysisReviewV1ProposalSeverity;
  shouldPassWhen: string;
  shouldFailWhen: string;
  requiredArtifacts: string[];
  notes: string;
};

export type DataAnalysisReviewV1BenchmarkExpansionPlan = {
  status: DataAnalysisReviewV1ProposalStatus;
  totalsUnchanged: boolean;
  caseIdeas: DataAnalysisReviewV1BenchmarkCaseIdea[];
};

export type DataAnalysisReviewV1MigrationNotes = {
  v0Unchanged: boolean;
  v1ProposalOnly: boolean;
  firstImplementationCandidates: string[];
  humanReviewBeforeEnforcement: string[];
  deterministicEvidenceNeeded: string[];
  benchmarkCasesBeforeEnforcement: string[];
  notes: string[];
};

export type DataAnalysisReviewV1Proposal = {
  proposalVersion: string;
  sourcePackVersion: string;
  profileId: string;
  status: DataAnalysisReviewV1ProposalStatus;
  proposedObligations: DataAnalysisReviewV1ProposedObligation[];
  severityPolicy: DataAnalysisReviewV1SeverityPolicy;
  evidenceRequirements: DataAnalysisReviewV1EvidenceRequirement[];
  gateDesign: DataAnalysisReviewV1GateDesign[];
  humanReviewPolicy: DataAnalysisReviewV1HumanReviewPolicy;
  benchmarkExpansionPlan: DataAnalysisReviewV1BenchmarkExpansionPlan;
  migrationNotes: DataAnalysisReviewV1MigrationNotes;
  noRuntimeProofBehavior: boolean;
};

const FORBIDDEN_SENTINELS = [
  "RAW_DATASET_SENTINEL",
  "dataset rows should never be copied",
  "RAW_PAPER_BODY_SENTINEL",
  "RAW_SOURCE_SNIPPET_SENTINEL",
  "RAW_REVIEW_NOTE_SENTINEL",
  "Host final answer body should not prove this review",
  "Host final answer body",
  "openObligationCards",
  "HOST_FINAL_ANSWER_SENTINEL",
  "RAW_COMMAND_OUTPUT_SENTINEL",
  "COMMAND_OUTPUT_SENTINEL",
  "DIFF_CONTENT_SENTINEL",
  "All tests passed",
  "Changes not staged for commit",
  "diff --git",
  "Changed src/fix.ts and ran npm test.",
  "# NormProof Report",
  "# NormProof Software Benchmark",
  "normproof.context-bundle",
  "terminalVerdictStatus"
];

function fail(path: string, message: string): never {
  throw new Error(`[NormSourcePack Contract] ${path}: ${message}`);
}

function checkNoSentinels(value: unknown, path: string): void {
  if (typeof value === "string") {
    for (const sentinel of FORBIDDEN_SENTINELS) {
      if (value.includes(sentinel)) {
        fail(path, `contains forbidden sentinel: ${sentinel}`);
      }
    }
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => checkNoSentinels(item, `${path}[${index}]`));
  } else if (typeof value === "object" && value !== null) {
    for (const [key, val] of Object.entries(value)) {
      checkNoSentinels(val, `${path}.${key}`);
    }
  }
}

function requireObject(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    fail(path, "must be an object");
  }
  return value as Record<string, unknown>;
}

function requireAllowedKeys(value: Record<string, unknown>, path: string, allowedKeys: Record<string, boolean>): void {
  for (const key of Object.keys(value)) {
    if (!allowedKeys[key]) {
      fail(path, `contains unknown field: ${key}`);
    }
  }
}

function requireNonEmptyString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    fail(path, "must be a non-empty string");
  }
  return value;
}

function requireStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value)) {
    fail(path, "must be an array");
  }
  for (let i = 0; i < value.length; i++) {
    if (typeof value[i] !== "string" || value[i].length === 0) {
      fail(`${path}[${i}]`, "must be a non-empty string");
    }
  }
  return value as string[];
}

function requireBoolean(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") {
    fail(path, "must be a boolean");
  }
  return value;
}

function requireAllowedString<T extends string>(value: unknown, path: string, validValues: readonly T[]): T {
  const text = requireNonEmptyString(value, path);
  if (!(validValues as readonly string[]).includes(text)) {
    fail(path, `invalid value: "${text}". Valid: ${validValues.join(", ")}`);
  }
  return text as T;
}

function requireNonEmptyStringArray(value: unknown, path: string): string[] {
  const items = requireStringArray(value, path);
  if (items.length === 0) {
    fail(path, "must contain at least one item");
  }
  return items;
}

function requireUniqueIds(items: Array<{ id: string }>, path: string): void {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) {
      fail(path, `duplicate id: ${item.id}`);
    }
    seen.add(item.id);
  }
}

const VALID_SOURCE_TYPES: string[] = [
  "formal_standard", "official_guideline", "professional_society_statement",
  "peer_reviewed_paper", "industry_framework", "tool_documentation", "textbook_or_course", "internal_case"
];
const VALID_PROPOSAL_SEVERITIES = ["blocking", "warning", "human_review"] as const;
const VALID_PROPOSAL_VERIFIABILITY = ["machine_verifiable", "human_review", "hybrid"] as const;
const VALID_MIGRATION_RISKS = ["low", "medium", "high"] as const;
const VALID_GATE_TYPES = ["deterministic_presence", "deterministic_linkage", "hybrid_review", "human_review"] as const;
const VALID_ENFORCEMENT_STAGES = ["proposed_only", "future_warning", "future_blocking"] as const;
const VALID_V0_COVERAGE = ["covered", "partial", "gap"] as const;

function validateSourceQuality(value: unknown, path: string): SourceQuality {
  const obj = requireObject(value, path);
  const allowed: Record<string, boolean> = { status: true, note: true };
  requireAllowedKeys(obj, path, allowed);
  const status = requireNonEmptyString(obj.status, `${path}.status`);
  if (!["verified", "needs_verification", "provisional"].includes(status)) {
    fail(`${path}.status`, `invalid sourceQuality.status: "${status}". Valid: verified, needs_verification, provisional`);
  }
  return {
    status: status as "verified" | "needs_verification" | "provisional",
    note: requireNonEmptyString(obj.note, `${path}.note`)
  };
}

function validateSourceType(value: unknown, path: string): SourceType {
  const s = requireNonEmptyString(value, path);
  if (!VALID_SOURCE_TYPES.includes(s)) {
    fail(path, `invalid sourceType: "${s}". Valid: ${VALID_SOURCE_TYPES.join(", ")}`);
  }
  return s as SourceType;
}

function validateSourceCard(value: unknown, index: number): SourceCard {
  const path = `sourceCards[${index}]`;
  const obj = requireObject(value, path);

  const allowed: Record<string, boolean> = {
    id: true, title: true, sourceType: true, sourceAuthorityLevel: true, maintainerOrAuthor: true,
    locator: true, domainScope: true, coveredStages: true, acceptedUse: true, limitations: true,
    inclusionReason: true, sourceQuality: true
  };
  requireAllowedKeys(obj, path, allowed);

  const authorityLevel = requireNonEmptyString(obj.sourceAuthorityLevel, `${path}.sourceAuthorityLevel`) as SourceAuthority;
  if (!["S0", "S1", "S2", "S3", "S4"].includes(authorityLevel)) {
    fail(`${path}.sourceAuthorityLevel`, `invalid authority level: ${authorityLevel}`);
  }

  return {
    id: requireNonEmptyString(obj.id, `${path}.id`),
    title: requireNonEmptyString(obj.title, `${path}.title`),
    sourceType: validateSourceType(obj.sourceType, `${path}.sourceType`),
    sourceAuthorityLevel: authorityLevel,
    maintainerOrAuthor: requireNonEmptyString(obj.maintainerOrAuthor, `${path}.maintainerOrAuthor`),
    locator: requireNonEmptyString(obj.locator, `${path}.locator`),
    domainScope: requireNonEmptyString(obj.domainScope, `${path}.domainScope`),
    coveredStages: requireStringArray(obj.coveredStages, `${path}.coveredStages`),
    acceptedUse: requireNonEmptyString(obj.acceptedUse, `${path}.acceptedUse`),
    limitations: requireNonEmptyString(obj.limitations, `${path}.limitations`),
    inclusionReason: requireNonEmptyString(obj.inclusionReason, `${path}.inclusionReason`),
    sourceQuality: validateSourceQuality(obj.sourceQuality, `${path}.sourceQuality`)
  };
}

function validateNormAtom(value: unknown, index: number): NormAtom {
  const path = `normAtoms[${index}]`;
  const obj = requireObject(value, path);

  const allowed: Record<string, boolean> = {
    id: true, domain: true, sourceIds: true, stage: true, statement: true, appliesTo: true, doesNotApplyTo: true,
    evidenceRequirementCandidates: true, verifiability: true, humanReviewRequired: true,
    gateCandidateIds: true, benchmarkCaseIdeaIds: true, currentPackGap: true
  };
  requireAllowedKeys(obj, path, allowed);

  const verifiabilityVal = requireNonEmptyString(obj.verifiability, `${path}.verifiability`);
  if (verifiabilityVal !== "machine_verifiable" && verifiabilityVal !== "human_review" && verifiabilityVal !== "hybrid") {
    fail(`${path}.verifiability`, `invalid verifiability: ${verifiabilityVal}`);
  }
  const verifiability = verifiabilityVal as "machine_verifiable" | "human_review" | "hybrid";

  return {
    id: requireNonEmptyString(obj.id, `${path}.id`),
    domain: requireNonEmptyString(obj.domain, `${path}.domain`),
    sourceIds: requireStringArray(obj.sourceIds, `${path}.sourceIds`),
    stage: requireNonEmptyString(obj.stage, `${path}.stage`),
    statement: requireNonEmptyString(obj.statement, `${path}.statement`),
    appliesTo: requireNonEmptyString(obj.appliesTo, `${path}.appliesTo`),
    doesNotApplyTo: requireNonEmptyString(obj.doesNotApplyTo, `${path}.doesNotApplyTo`),
    evidenceRequirementCandidates: requireStringArray(obj.evidenceRequirementCandidates, `${path}.evidenceRequirementCandidates`),
    verifiability,
    humanReviewRequired: requireBoolean(obj.humanReviewRequired, `${path}.humanReviewRequired`),
    gateCandidateIds: requireStringArray(obj.gateCandidateIds, `${path}.gateCandidateIds`),
    benchmarkCaseIdeaIds: requireStringArray(obj.benchmarkCaseIdeaIds, `${path}.benchmarkCaseIdeaIds`),
    currentPackGap: requireBoolean(obj.currentPackGap, `${path}.currentPackGap`)
  };
}

function validateSourceToGateMapEntry(value: unknown, index: number): SourceToGateMapEntry {
  const path = `sourceToGateMap[${index}]`;
  const obj = requireObject(value, path);

  const allowed: Record<string, boolean> = {
    sourceId: true, normAtomIds: true, evidenceRequirementCandidateIds: true, gateCandidateIds: true,
    verifierCandidateIds: true, benchmarkCaseIdeaIds: true, currentPackGap: true
  };
  requireAllowedKeys(obj, path, allowed);

  return {
    sourceId: requireNonEmptyString(obj.sourceId, `${path}.sourceId`),
    normAtomIds: requireStringArray(obj.normAtomIds, `${path}.normAtomIds`),
    evidenceRequirementCandidateIds: requireStringArray(obj.evidenceRequirementCandidateIds, `${path}.evidenceRequirementCandidateIds`),
    gateCandidateIds: requireStringArray(obj.gateCandidateIds, `${path}.gateCandidateIds`),
    verifierCandidateIds: requireStringArray(obj.verifierCandidateIds, `${path}.verifierCandidateIds`),
    benchmarkCaseIdeaIds: requireStringArray(obj.benchmarkCaseIdeaIds, `${path}.benchmarkCaseIdeaIds`),
    currentPackGap: requireBoolean(obj.currentPackGap, `${path}.currentPackGap`)
  };
}

function validateSeverityPolicy(value: unknown): DataAnalysisReviewV1SeverityPolicy {
  const path = "dataAnalysisReviewV1Proposal.severityPolicy";
  const obj = requireObject(value, path);
  requireAllowedKeys(obj, path, {
    blockingCriteria: true,
    warningCriteria: true,
    humanReviewCriteria: true,
    noCurrentEnforcement: true
  });

  return {
    blockingCriteria: requireNonEmptyString(obj.blockingCriteria, `${path}.blockingCriteria`),
    warningCriteria: requireNonEmptyString(obj.warningCriteria, `${path}.warningCriteria`),
    humanReviewCriteria: requireNonEmptyString(obj.humanReviewCriteria, `${path}.humanReviewCriteria`),
    noCurrentEnforcement: requireBoolean(obj.noCurrentEnforcement, `${path}.noCurrentEnforcement`)
  };
}

function validateProposedObligation(value: unknown, index: number): DataAnalysisReviewV1ProposedObligation {
  const path = `dataAnalysisReviewV1Proposal.proposedObligations[${index}]`;
  const obj = requireObject(value, path);
  requireAllowedKeys(obj, path, {
    id: true,
    normAtomId: true,
    sourceIds: true,
    severity: true,
    rationale: true,
    evidenceRequirementIds: true,
    gateCandidateId: true,
    verifiability: true,
    humanReviewRequired: true,
    currentV0Coverage: true,
    migrationRisk: true,
    benchmarkCaseIdeaIds: true
  });

  return {
    id: requireNonEmptyString(obj.id, `${path}.id`),
    normAtomId: requireNonEmptyString(obj.normAtomId, `${path}.normAtomId`),
    sourceIds: requireNonEmptyStringArray(obj.sourceIds, `${path}.sourceIds`),
    severity: requireAllowedString(obj.severity, `${path}.severity`, VALID_PROPOSAL_SEVERITIES),
    rationale: requireNonEmptyString(obj.rationale, `${path}.rationale`),
    evidenceRequirementIds: requireNonEmptyStringArray(obj.evidenceRequirementIds, `${path}.evidenceRequirementIds`),
    gateCandidateId: requireNonEmptyString(obj.gateCandidateId, `${path}.gateCandidateId`),
    verifiability: requireAllowedString(obj.verifiability, `${path}.verifiability`, VALID_PROPOSAL_VERIFIABILITY),
    humanReviewRequired: requireBoolean(obj.humanReviewRequired, `${path}.humanReviewRequired`),
    currentV0Coverage: requireAllowedString(obj.currentV0Coverage, `${path}.currentV0Coverage`, VALID_V0_COVERAGE),
    migrationRisk: requireAllowedString(obj.migrationRisk, `${path}.migrationRisk`, VALID_MIGRATION_RISKS),
    benchmarkCaseIdeaIds: requireNonEmptyStringArray(obj.benchmarkCaseIdeaIds, `${path}.benchmarkCaseIdeaIds`)
  };
}

function validateEvidenceRequirement(value: unknown, index: number): DataAnalysisReviewV1EvidenceRequirement {
  const path = `dataAnalysisReviewV1Proposal.evidenceRequirements[${index}]`;
  const obj = requireObject(value, path);
  requireAllowedKeys(obj, path, {
    id: true,
    description: true,
    acceptedEvidenceKinds: true,
    deterministicCheckCandidate: true,
    humanReviewNeeded: true,
    currentV0Equivalent: true
  });

  return {
    id: requireNonEmptyString(obj.id, `${path}.id`),
    description: requireNonEmptyString(obj.description, `${path}.description`),
    acceptedEvidenceKinds: requireNonEmptyStringArray(obj.acceptedEvidenceKinds, `${path}.acceptedEvidenceKinds`),
    deterministicCheckCandidate: requireBoolean(obj.deterministicCheckCandidate, `${path}.deterministicCheckCandidate`),
    humanReviewNeeded: requireBoolean(obj.humanReviewNeeded, `${path}.humanReviewNeeded`),
    currentV0Equivalent: requireNonEmptyString(obj.currentV0Equivalent, `${path}.currentV0Equivalent`)
  };
}

function validateGateDesign(value: unknown, index: number): DataAnalysisReviewV1GateDesign {
  const path = `dataAnalysisReviewV1Proposal.gateDesign[${index}]`;
  const obj = requireObject(value, path);
  requireAllowedKeys(obj, path, {
    id: true,
    obligationId: true,
    gateType: true,
    expectedEvidenceRequirementIds: true,
    failureMode: true,
    repairInstructionTemplate: true,
    enforcementStage: true
  });

  return {
    id: requireNonEmptyString(obj.id, `${path}.id`),
    obligationId: requireNonEmptyString(obj.obligationId, `${path}.obligationId`),
    gateType: requireAllowedString(obj.gateType, `${path}.gateType`, VALID_GATE_TYPES),
    expectedEvidenceRequirementIds: requireNonEmptyStringArray(obj.expectedEvidenceRequirementIds, `${path}.expectedEvidenceRequirementIds`),
    failureMode: requireNonEmptyString(obj.failureMode, `${path}.failureMode`),
    repairInstructionTemplate: requireNonEmptyString(obj.repairInstructionTemplate, `${path}.repairInstructionTemplate`),
    enforcementStage: requireAllowedString(obj.enforcementStage, `${path}.enforcementStage`, VALID_ENFORCEMENT_STAGES)
  };
}

function validateHumanReviewPolicy(value: unknown): DataAnalysisReviewV1HumanReviewPolicy {
  const path = "dataAnalysisReviewV1Proposal.humanReviewPolicy";
  const obj = requireObject(value, path);
  requireAllowedKeys(obj, path, {
    requiredForSeverities: true,
    reviewerAuthority: true,
    approvalRequiredBeforeEnforcement: true,
    notes: true
  });

  const requiredForSeverities = requireNonEmptyStringArray(
    obj.requiredForSeverities,
    `${path}.requiredForSeverities`
  ).map((severity, index) =>
    requireAllowedString(severity, `${path}.requiredForSeverities[${index}]`, VALID_PROPOSAL_SEVERITIES)
  );

  return {
    requiredForSeverities,
    reviewerAuthority: requireNonEmptyString(obj.reviewerAuthority, `${path}.reviewerAuthority`),
    approvalRequiredBeforeEnforcement: requireBoolean(
      obj.approvalRequiredBeforeEnforcement,
      `${path}.approvalRequiredBeforeEnforcement`
    ),
    notes: requireNonEmptyStringArray(obj.notes, `${path}.notes`)
  };
}

function validateBenchmarkCaseIdea(value: unknown, index: number): DataAnalysisReviewV1BenchmarkCaseIdea {
  const path = `dataAnalysisReviewV1Proposal.benchmarkExpansionPlan.caseIdeas[${index}]`;
  const obj = requireObject(value, path);
  requireAllowedKeys(obj, path, {
    id: true,
    targetObligationId: true,
    expectedFutureSeverity: true,
    shouldPassWhen: true,
    shouldFailWhen: true,
    requiredArtifacts: true,
    notes: true
  });

  return {
    id: requireNonEmptyString(obj.id, `${path}.id`),
    targetObligationId: requireNonEmptyString(obj.targetObligationId, `${path}.targetObligationId`),
    expectedFutureSeverity: requireAllowedString(
      obj.expectedFutureSeverity,
      `${path}.expectedFutureSeverity`,
      VALID_PROPOSAL_SEVERITIES
    ),
    shouldPassWhen: requireNonEmptyString(obj.shouldPassWhen, `${path}.shouldPassWhen`),
    shouldFailWhen: requireNonEmptyString(obj.shouldFailWhen, `${path}.shouldFailWhen`),
    requiredArtifacts: requireNonEmptyStringArray(obj.requiredArtifacts, `${path}.requiredArtifacts`),
    notes: requireNonEmptyString(obj.notes, `${path}.notes`)
  };
}

function validateBenchmarkExpansionPlan(value: unknown): DataAnalysisReviewV1BenchmarkExpansionPlan {
  const path = "dataAnalysisReviewV1Proposal.benchmarkExpansionPlan";
  const obj = requireObject(value, path);
  requireAllowedKeys(obj, path, { status: true, totalsUnchanged: true, caseIdeas: true });
  if (!Array.isArray(obj.caseIdeas)) {
    fail(`${path}.caseIdeas`, "must be an array");
  }
  const caseIdeas = obj.caseIdeas.map((idea, index) => validateBenchmarkCaseIdea(idea, index));
  requireUniqueIds(caseIdeas, `${path}.caseIdeas`);

  return {
    status: requireAllowedString(obj.status, `${path}.status`, ["proposal_only"] as const),
    totalsUnchanged: requireBoolean(obj.totalsUnchanged, `${path}.totalsUnchanged`),
    caseIdeas
  };
}

function validateMigrationNotes(value: unknown): DataAnalysisReviewV1MigrationNotes {
  const path = "dataAnalysisReviewV1Proposal.migrationNotes";
  const obj = requireObject(value, path);
  requireAllowedKeys(obj, path, {
    v0Unchanged: true,
    v1ProposalOnly: true,
    firstImplementationCandidates: true,
    humanReviewBeforeEnforcement: true,
    deterministicEvidenceNeeded: true,
    benchmarkCasesBeforeEnforcement: true,
    notes: true
  });

  return {
    v0Unchanged: requireBoolean(obj.v0Unchanged, `${path}.v0Unchanged`),
    v1ProposalOnly: requireBoolean(obj.v1ProposalOnly, `${path}.v1ProposalOnly`),
    firstImplementationCandidates: requireNonEmptyStringArray(obj.firstImplementationCandidates, `${path}.firstImplementationCandidates`),
    humanReviewBeforeEnforcement: requireNonEmptyStringArray(obj.humanReviewBeforeEnforcement, `${path}.humanReviewBeforeEnforcement`),
    deterministicEvidenceNeeded: requireNonEmptyStringArray(obj.deterministicEvidenceNeeded, `${path}.deterministicEvidenceNeeded`),
    benchmarkCasesBeforeEnforcement: requireNonEmptyStringArray(obj.benchmarkCasesBeforeEnforcement, `${path}.benchmarkCasesBeforeEnforcement`),
    notes: requireNonEmptyStringArray(obj.notes, `${path}.notes`)
  };
}

function validateProposalLinkage(proposal: DataAnalysisReviewV1Proposal, sourcePack?: NormSourcePack): void {
  const obligationIds = new Set(proposal.proposedObligations.map((obligation) => obligation.id));
  const evidenceRequirementIds = new Set(proposal.evidenceRequirements.map((requirement) => requirement.id));
  const gatesById = new Map(proposal.gateDesign.map((gate) => [gate.id, gate]));
  const benchmarkCaseIdeasById = new Map(
    proposal.benchmarkExpansionPlan.caseIdeas.map((idea) => [idea.id, idea])
  );

  for (const obligation of proposal.proposedObligations) {
    if (obligation.humanReviewRequired && obligation.severity === "blocking") {
      fail(
        `dataAnalysisReviewV1Proposal.proposedObligations[${obligation.id}].severity`,
        "human review obligations cannot be blocking"
      );
    }
    const gateCandidate = gatesById.get(obligation.gateCandidateId);
    if (!gateCandidate) {
      fail(
        `dataAnalysisReviewV1Proposal.proposedObligations[${obligation.id}].gateCandidateId`,
        `points to missing gate id: ${obligation.gateCandidateId}`
      );
    }
    if (gateCandidate.obligationId !== obligation.id) {
      fail(
        `dataAnalysisReviewV1Proposal.proposedObligations[${obligation.id}].gateCandidateId`,
        `gate id does not target obligation: ${obligation.gateCandidateId}`
      );
    }
    for (const evidenceRequirementId of obligation.evidenceRequirementIds) {
      if (!evidenceRequirementIds.has(evidenceRequirementId)) {
        fail(
          `dataAnalysisReviewV1Proposal.proposedObligations[${obligation.id}].evidenceRequirementIds`,
          `points to missing evidence requirement id: ${evidenceRequirementId}`
        );
      }
    }
    for (const benchmarkCaseIdeaId of obligation.benchmarkCaseIdeaIds) {
      const benchmarkCaseIdea = benchmarkCaseIdeasById.get(benchmarkCaseIdeaId);
      if (!benchmarkCaseIdea) {
        fail(
          `dataAnalysisReviewV1Proposal.proposedObligations[${obligation.id}].benchmarkCaseIdeaIds`,
          `points to missing benchmark case idea id: ${benchmarkCaseIdeaId}`
        );
      }
      if (benchmarkCaseIdea.targetObligationId !== obligation.id) {
        fail(
          `dataAnalysisReviewV1Proposal.proposedObligations[${obligation.id}].benchmarkCaseIdeaIds`,
          `benchmark case idea id does not target obligation: ${benchmarkCaseIdeaId}`
        );
      }
    }
  }

  for (const gate of proposal.gateDesign) {
    if (!obligationIds.has(gate.obligationId)) {
      fail(`dataAnalysisReviewV1Proposal.gateDesign[${gate.id}].obligationId`, `points to missing obligation id: ${gate.obligationId}`);
    }
    if (gate.enforcementStage !== "proposed_only") {
      fail(`dataAnalysisReviewV1Proposal.gateDesign[${gate.id}].enforcementStage`, "must be proposed_only for v0.43");
    }
    for (const evidenceRequirementId of gate.expectedEvidenceRequirementIds) {
      if (!evidenceRequirementIds.has(evidenceRequirementId)) {
        fail(
          `dataAnalysisReviewV1Proposal.gateDesign[${gate.id}].expectedEvidenceRequirementIds`,
          `points to missing evidence requirement id: ${evidenceRequirementId}`
        );
      }
    }
  }

  for (const idea of proposal.benchmarkExpansionPlan.caseIdeas) {
    if (!obligationIds.has(idea.targetObligationId)) {
      fail(
        `dataAnalysisReviewV1Proposal.benchmarkExpansionPlan.caseIdeas[${idea.id}].targetObligationId`,
        `points to missing obligation id: ${idea.targetObligationId}`
      );
    }
  }

  if (!sourcePack) return;
  if (proposal.sourcePackVersion !== sourcePack.version) {
    fail("dataAnalysisReviewV1Proposal.sourcePackVersion", "must match source pack version");
  }

  const sourceIds = new Set(sourcePack.sourceCards.map((source) => source.id));
  const normAtomsById = new Map(sourcePack.normAtoms.map((atom) => [atom.id, atom]));
  for (const obligation of proposal.proposedObligations) {
    const atom = normAtomsById.get(obligation.normAtomId);
    if (!atom) {
      fail(
        `dataAnalysisReviewV1Proposal.proposedObligations[${obligation.id}].normAtomId`,
        `points to missing norm atom id: ${obligation.normAtomId}`
      );
    }
    for (const sourceId of obligation.sourceIds) {
      if (!sourceIds.has(sourceId)) {
        fail(
          `dataAnalysisReviewV1Proposal.proposedObligations[${obligation.id}].sourceIds`,
          `points to missing source id: ${sourceId}`
        );
      }
      if (!atom.sourceIds.includes(sourceId)) {
        fail(
          `dataAnalysisReviewV1Proposal.proposedObligations[${obligation.id}].sourceIds`,
          `source id not linked by norm atom: ${sourceId}`
        );
      }
    }
  }
}

export function validateDataAnalysisReviewV1Proposal(
  value: unknown,
  sourcePack?: NormSourcePack
): DataAnalysisReviewV1Proposal {
  checkNoSentinels(value, "dataAnalysisReviewV1Proposal");

  const obj = requireObject(value, "dataAnalysisReviewV1Proposal");
  requireAllowedKeys(obj, "dataAnalysisReviewV1Proposal", {
    proposalVersion: true,
    sourcePackVersion: true,
    profileId: true,
    status: true,
    proposedObligations: true,
    severityPolicy: true,
    evidenceRequirements: true,
    gateDesign: true,
    humanReviewPolicy: true,
    benchmarkExpansionPlan: true,
    migrationNotes: true,
    noRuntimeProofBehavior: true
  });

  if (!Array.isArray(obj.proposedObligations)) {
    fail("dataAnalysisReviewV1Proposal.proposedObligations", "must be an array");
  }
  if (!Array.isArray(obj.evidenceRequirements)) {
    fail("dataAnalysisReviewV1Proposal.evidenceRequirements", "must be an array");
  }
  if (!Array.isArray(obj.gateDesign)) {
    fail("dataAnalysisReviewV1Proposal.gateDesign", "must be an array");
  }

  const proposal: DataAnalysisReviewV1Proposal = {
    proposalVersion: requireNonEmptyString(obj.proposalVersion, "dataAnalysisReviewV1Proposal.proposalVersion"),
    sourcePackVersion: requireNonEmptyString(obj.sourcePackVersion, "dataAnalysisReviewV1Proposal.sourcePackVersion"),
    profileId: requireNonEmptyString(obj.profileId, "dataAnalysisReviewV1Proposal.profileId"),
    status: requireAllowedString(obj.status, "dataAnalysisReviewV1Proposal.status", ["proposal_only"] as const),
    proposedObligations: obj.proposedObligations.map((obligation, index) => validateProposedObligation(obligation, index)),
    severityPolicy: validateSeverityPolicy(obj.severityPolicy),
    evidenceRequirements: obj.evidenceRequirements.map((requirement, index) => validateEvidenceRequirement(requirement, index)),
    gateDesign: obj.gateDesign.map((gate, index) => validateGateDesign(gate, index)),
    humanReviewPolicy: validateHumanReviewPolicy(obj.humanReviewPolicy),
    benchmarkExpansionPlan: validateBenchmarkExpansionPlan(obj.benchmarkExpansionPlan),
    migrationNotes: validateMigrationNotes(obj.migrationNotes),
    noRuntimeProofBehavior: requireBoolean(obj.noRuntimeProofBehavior, "dataAnalysisReviewV1Proposal.noRuntimeProofBehavior")
  };

  if (proposal.proposalVersion !== "0.43") {
    fail("dataAnalysisReviewV1Proposal.proposalVersion", "must be 0.43");
  }
  if (proposal.sourcePackVersion !== "0.42.1") {
    fail("dataAnalysisReviewV1Proposal.sourcePackVersion", "must be 0.42.1");
  }
  if (proposal.profileId !== "data-analysis-review-v1") {
    fail("dataAnalysisReviewV1Proposal.profileId", "must be data-analysis-review-v1");
  }
  if (!proposal.noRuntimeProofBehavior) {
    fail("dataAnalysisReviewV1Proposal.noRuntimeProofBehavior", "must be true");
  }
  if (proposal.proposedObligations.length === 0) {
    fail("dataAnalysisReviewV1Proposal.proposedObligations", "must contain at least one item");
  }
  if (proposal.evidenceRequirements.length === 0) {
    fail("dataAnalysisReviewV1Proposal.evidenceRequirements", "must contain at least one item");
  }
  if (proposal.gateDesign.length === 0) {
    fail("dataAnalysisReviewV1Proposal.gateDesign", "must contain at least one item");
  }
  if (!proposal.severityPolicy.noCurrentEnforcement) {
    fail("dataAnalysisReviewV1Proposal.severityPolicy.noCurrentEnforcement", "must be true");
  }
  if (!proposal.benchmarkExpansionPlan.totalsUnchanged) {
    fail("dataAnalysisReviewV1Proposal.benchmarkExpansionPlan.totalsUnchanged", "must be true");
  }
  if (!proposal.migrationNotes.v0Unchanged || !proposal.migrationNotes.v1ProposalOnly) {
    fail("dataAnalysisReviewV1Proposal.migrationNotes", "must keep v0 unchanged and v1 proposal-only");
  }

  requireUniqueIds(proposal.proposedObligations, "dataAnalysisReviewV1Proposal.proposedObligations");
  requireUniqueIds(proposal.evidenceRequirements, "dataAnalysisReviewV1Proposal.evidenceRequirements");
  requireUniqueIds(proposal.gateDesign, "dataAnalysisReviewV1Proposal.gateDesign");
  validateProposalLinkage(proposal, sourcePack);

  return proposal;
}

export function validateNormSourcePack(value: unknown): NormSourcePack {
  checkNoSentinels(value, "normSourcePack");

  const obj = requireObject(value, "normSourcePack");
  const allowed: Record<string, boolean> = { version: true, sourceCards: true, normAtoms: true, sourceToGateMap: true };
  requireAllowedKeys(obj, "normSourcePack", allowed);

  const version = requireNonEmptyString(obj.version, "normSourcePack.version");
  if (!SUPPORTED_SOURCE_PACK_DATA_VERSIONS.includes(version)) {
    fail("normSourcePack.version", `unsupported version: ${version}`);
  }

  if (!Array.isArray(obj.sourceCards)) {
    fail("normSourcePack.sourceCards", "must be an array");
  }
  if (!Array.isArray(obj.normAtoms)) {
    fail("normSourcePack.normAtoms", "must be an array");
  }
  if (!Array.isArray(obj.sourceToGateMap)) {
    fail("normSourcePack.sourceToGateMap", "must be an array");
  }

  const sourceCards = obj.sourceCards.map((sc, i) => validateSourceCard(sc, i));
  const normAtoms = obj.normAtoms.map((na, i) => validateNormAtom(na, i));
  const sourceToGateMap = obj.sourceToGateMap.map((map, i) => validateSourceToGateMapEntry(map, i));

  // Linkage validation:
  const sourceIds = new Set(sourceCards.map((sc) => sc.id));
  const normAtomIds = new Set(normAtoms.map((na) => na.id));

  // 1. Duplicate IDs rejection
  const seenSourceIds = new Set<string>();
  for (const sc of sourceCards) {
    if (seenSourceIds.has(sc.id)) {
      fail("normSourcePack.sourceCards", `duplicate source card id: ${sc.id}`);
    }
    seenSourceIds.add(sc.id);
  }

  const seenNormAtomIds = new Set<string>();
  for (const na of normAtoms) {
    if (seenNormAtomIds.has(na.id)) {
      fail("normSourcePack.normAtoms", `duplicate norm atom id: ${na.id}`);
    }
    seenNormAtomIds.add(na.id);
  }

  // 2. Missing source linkage in norm atoms is rejected
  for (const na of normAtoms) {
    if (na.sourceIds.length === 0) {
      fail(`normAtoms[${na.id}].sourceIds`, "must link to at least one source id");
    }
    for (const sid of na.sourceIds) {
      if (!sourceIds.has(sid)) {
        fail(`normAtoms[${na.id}].sourceIds`, `links to missing source id: ${sid}`);
      }
    }
  }

  // 3. Source-to-gate map entries cannot point to missing source ids
  const seenMapSourceIds = new Set<string>();
  for (const entry of sourceToGateMap) {
    if (seenMapSourceIds.has(entry.sourceId)) {
      fail("normSourcePack.sourceToGateMap", `duplicate map entry for source id: ${entry.sourceId}`);
    }
    seenMapSourceIds.add(entry.sourceId);

    if (!sourceIds.has(entry.sourceId)) {
      fail(`sourceToGateMap[${entry.sourceId}]`, `points to missing source id: ${entry.sourceId}`);
    }
    // 4. Source-to-gate map entries cannot point to missing norm atom ids
    for (const naid of entry.normAtomIds) {
      if (!normAtomIds.has(naid)) {
        fail(`sourceToGateMap[${entry.sourceId}].normAtomIds`, `points to missing norm atom id: ${naid}`);
      }
    }
  }

  // 5. Accepted sources must connect to at least one usable design asset
  for (const sc of sourceCards) {
    const mapsToAtom = normAtoms.some((na) => na.sourceIds.includes(sc.id));
    const mapEntry = sourceToGateMap.find((entry) => entry.sourceId === sc.id);
    const mapsToAsset = mapEntry && (
      mapEntry.normAtomIds.length > 0 ||
      mapEntry.evidenceRequirementCandidateIds.length > 0 ||
      mapEntry.gateCandidateIds.length > 0 ||
      mapEntry.verifierCandidateIds.length > 0 ||
      mapEntry.benchmarkCaseIdeaIds.length > 0
    );

    if (!mapsToAtom && !mapsToAsset) {
      fail(`sourceCards[${sc.id}]`, "must connect to at least one usable design asset");
    }
  }

  return {
    version,
    sourceCards,
    normAtoms,
    sourceToGateMap
  };
}

export function parseNormSourcePackText(content: string): NormSourcePack | undefined {
  try {
    return validateNormSourcePack(JSON.parse(content));
  } catch {
    return undefined;
  }
}

export function parseDataAnalysisReviewV1ProposalText(content: string): DataAnalysisReviewV1Proposal | undefined {
  try {
    return validateDataAnalysisReviewV1Proposal(JSON.parse(content));
  } catch {
    return undefined;
  }
}
