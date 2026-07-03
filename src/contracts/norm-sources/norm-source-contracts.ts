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

const VALID_SOURCE_TYPES: string[] = [
  "formal_standard", "official_guideline", "professional_society_statement",
  "peer_reviewed_paper", "industry_framework", "tool_documentation", "textbook_or_course", "internal_case"
];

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
