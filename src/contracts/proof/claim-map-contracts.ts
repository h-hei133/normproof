import {
  requireObject,
  requireString,
  requireStringArray,
  optionalStringArray,
  optionalBoolean,
  requireAllowedKeys
} from "../../utils/schema-validation.js";

export const CLAIM_MAP_CONTRACT_VERSION = "1";

export type ClaimSupportStatus = "supported" | "unsupported" | "rejected";

export type ClaimMapClaim = {
  id: string;
  text: string;
  claimType: string;
  domain: string;
  requiredEvidenceIds: string[];
  providedEvidenceIds: string[];
  supportStatus: ClaimSupportStatus;
  causal?: boolean;
  citationIds?: string[];
  artifactIds?: string[];
  riskTags?: string[];
  limitationRequired?: boolean;
};

export type ClaimMapContract = {
  version: typeof CLAIM_MAP_CONTRACT_VERSION;
  claims: ClaimMapClaim[];
};

const CLAIM_TEXT_MAX_LENGTH = 500;

const ROOT_KEYS = ["version", "claims"] as const;
const CLAIM_KEYS = [
  "id",
  "text",
  "claimType",
  "domain",
  "requiredEvidenceIds",
  "providedEvidenceIds",
  "supportStatus",
  "causal",
  "citationIds",
  "artifactIds",
  "riskTags",
  "limitationRequired"
] as const;

const RAW_CONTENT_CARRIER_FIELDS = new Set([
  "content",
  "output",
  "command",
  "finalAnswer",
  "raw",
  "body",
  "value",
  "datasetContent",
  "diffContent",
  "contextBundleBody"
]);


function rejectRawContentCarrierKeys(value: Record<string, unknown>, path: string): void {
  for (const key of Object.keys(value)) {
    if (RAW_CONTENT_CARRIER_FIELDS.has(key)) {
      throw new Error(`${path}.${key} is a forbidden raw content carrier field`);
    }
  }
}


function validateSupportStatus(value: unknown, path: string): ClaimSupportStatus {
  if (value !== "supported" && value !== "unsupported" && value !== "rejected") {
    throw new Error(`${path} must be one of: supported, unsupported, rejected`);
  }
  return value;
}

function validateClaim(value: unknown, index: number): ClaimMapClaim {
  const path = `claims[${index}]`;
  const claim = requireObject(value, path);
  rejectRawContentCarrierKeys(claim, path);
  requireAllowedKeys(claim, path, CLAIM_KEYS);

  const text = requireString(claim.text, `${path}.text`);
  if (text.length > CLAIM_TEXT_MAX_LENGTH) {
    throw new Error(`${path}.text must be compact`);
  }

  return {
    id: requireString(claim.id, `${path}.id`),
    text,
    claimType: requireString(claim.claimType, `${path}.claimType`),
    domain: requireString(claim.domain, `${path}.domain`),
    requiredEvidenceIds: requireStringArray(claim.requiredEvidenceIds, `${path}.requiredEvidenceIds`),
    providedEvidenceIds: requireStringArray(claim.providedEvidenceIds, `${path}.providedEvidenceIds`),
    supportStatus: validateSupportStatus(claim.supportStatus, `${path}.supportStatus`),
    ...(claim.causal !== undefined ? { causal: optionalBoolean(claim.causal, `${path}.causal`) } : {}),
    ...(claim.citationIds !== undefined ? { citationIds: optionalStringArray(claim.citationIds, `${path}.citationIds`) } : {}),
    ...(claim.artifactIds !== undefined ? { artifactIds: optionalStringArray(claim.artifactIds, `${path}.artifactIds`) } : {}),
    ...(claim.riskTags !== undefined ? { riskTags: optionalStringArray(claim.riskTags, `${path}.riskTags`) } : {}),
    ...(claim.limitationRequired !== undefined
      ? { limitationRequired: optionalBoolean(claim.limitationRequired, `${path}.limitationRequired`) }
      : {})
  };
}

export function validateClaimMapContract(value: unknown): ClaimMapContract {
  const root = requireObject(value, "claimMap");
  rejectRawContentCarrierKeys(root, "claimMap");
  requireAllowedKeys(root, "claimMap", ROOT_KEYS);
  const version = requireString(root.version, "version");
  if (version !== CLAIM_MAP_CONTRACT_VERSION) {
    throw new Error(`claim map version must be ${CLAIM_MAP_CONTRACT_VERSION}`);
  }

  if (!Array.isArray(root.claims)) {
    throw new Error("claims must be an array");
  }

  return {
    version,
    claims: root.claims.map(validateClaim)
  };
}

export function parseClaimMapContractText(content: string): ClaimMapContract | undefined {
  try {
    return validateClaimMapContract(JSON.parse(content));
  } catch {
    return undefined;
  }
}
