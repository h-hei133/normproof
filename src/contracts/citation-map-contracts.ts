export const CITATION_MAP_CONTRACT_VERSION = "1";

export type CitationMapCitation = {
  id: string;
  claimIds: string[];
};

export type CitationMapContract = {
  version: typeof CITATION_MAP_CONTRACT_VERSION;
  citations: CitationMapCitation[];
};

const ROOT_KEYS: Record<string, boolean> = {
  version: true,
  citations: true
};

const CITATION_KEYS: Record<string, boolean> = {
  id: true,
  claimIds: true
};

const RAW_CONTENT_CARRIER_FIELDS: Record<string, boolean> = {
  content: true,
  output: true,
  command: true,
  finalAnswer: true,
  raw: true,
  body: true,
  value: true,
  datasetContent: true,
  diffContent: true,
  contextBundleBody: true
};

function requireObject(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${path} must be an object`);
  }
  return value as Record<string, unknown>;
}

function rejectRawContentCarrierKeys(value: Record<string, unknown>, path: string): void {
  for (const key of Object.keys(value)) {
    if (RAW_CONTENT_CARRIER_FIELDS[key]) {
      throw new Error(`${path}.${key} is a forbidden raw content carrier field`);
    }
  }
}

function requireAllowedKeys(value: Record<string, unknown>, path: string, allowedKeys: Record<string, boolean>): void {
  for (const key of Object.keys(value)) {
    if (!allowedKeys[key]) {
      throw new Error(`${path} contains unknown field: ${key}`);
    }
  }
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${path} must be a non-empty string`);
  }
  return value;
}

function requireStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string" || entry.length === 0)) {
    throw new Error(`${path} must be a string array`);
  }
  return value;
}

function validateCitation(value: unknown, index: number): CitationMapCitation {
  const path = `citations[${index}]`;
  const citation = requireObject(value, path);
  rejectRawContentCarrierKeys(citation, path);
  requireAllowedKeys(citation, path, CITATION_KEYS);

  return {
    id: requireString(citation.id, `${path}.id`),
    claimIds: requireStringArray(citation.claimIds, `${path}.claimIds`)
  };
}

export function validateCitationMapContract(value: unknown): CitationMapContract {
  const root = requireObject(value, "citationMap");
  rejectRawContentCarrierKeys(root, "citationMap");
  requireAllowedKeys(root, "citationMap", ROOT_KEYS);
  const version = requireString(root.version, "version");
  if (version !== CITATION_MAP_CONTRACT_VERSION) {
    throw new Error(`citation map version must be ${CITATION_MAP_CONTRACT_VERSION}`);
  }

  if (!Array.isArray(root.citations)) {
    throw new Error("citations must be an array");
  }

  return {
    version,
    citations: root.citations.map(validateCitation)
  };
}

export function parseCitationMapContractText(content: string): CitationMapContract | undefined {
  try {
    return validateCitationMapContract(JSON.parse(content));
  } catch {
    return undefined;
  }
}
