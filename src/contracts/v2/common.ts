export const V2_CONTRACT_VERSION = "2.1" as const;

export class V2ContractError extends Error {
  readonly code = "v2_contract_error" as const;

  constructor(message: string) {
    super(message);
    this.name = "V2ContractError";
  }
}

export function parseJsonContractText(text: string, label: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new V2ContractError(`${label} contains invalid JSON`);
  }
}

export const COMPACT_IDENTIFIER = /^[a-z][a-z0-9_-]*$/;
export const ISO_TIMESTAMP_WITH_TZ =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})$/;
export const SHA_OR_HASH = /^[a-f0-9]{7,128}$/i;

export const RAW_CONTENT_CARRIER_KEYS = new Set([
  "rawContent",
  "rawText",
  "rawBody",
  "commandOutput",
  "diffContent",
  "fileBody",
  "evidenceContent",
  "stdout",
  "stderr",
  "fullDiff",
  "body",
  "content"
]);

export const SECRET_CARRIER_KEYS = new Set([
  "secret",
  "secrets",
  "password",
  "token",
  "apiKey",
  "api_key",
  "privateKey",
  "private_key",
  "credentials",
  "authorization",
  "authToken",
  "bearerToken",
  "accessToken",
  "refreshToken"
]);

export function requireObj(data: unknown, label: string): Record<string, unknown> {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    throw new Error(`${label} must be an object`);
  }
  return data as Record<string, unknown>;
}

export function rejectUnknown(obj: Record<string, unknown>, keys: Set<string>, label: string): void {
  const unknown = Object.keys(obj).filter((key) => !keys.has(key));
  if (unknown.length > 0) {
    throw new Error(`${label} has unknown keys: ${unknown.join(", ")}`);
  }
}

export function requireStr(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${label} must be a non-empty string`);
  }
  return value;
}

export function requireCompactId(value: unknown, label: string): string {
  const id = requireStr(value, label);
  if (!COMPACT_IDENTIFIER.test(id)) {
    throw new Error(`${label} must be a compact identifier`);
  }
  return id;
}

export function requireIsoTimestamp(value: unknown, label: string): string {
  const text = requireStr(value, label);
  if (!ISO_TIMESTAMP_WITH_TZ.test(text)) {
    throw new Error(`${label} must be an ISO timestamp with timezone`);
  }
  return text;
}

export function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${label} must be a boolean`);
  }
  return value;
}

export function requireFalse(value: unknown, label: string): false {
  if (value !== false) {
    throw new Error(`${label} must be false`);
  }
  return false;
}

export function requireTrue(value: unknown, label: string): true {
  if (value !== true) {
    throw new Error(`${label} must be true`);
  }
  return true;
}

export function requireNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number`);
  }
  return value;
}

export function requireInt(value: unknown, label: string): number {
  const n = requireNumber(value, label);
  if (!Number.isInteger(n)) {
    throw new Error(`${label} must be an integer`);
  }
  return n;
}

export function requireStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`${label} must be an array`);
  }
  return value.map((item, index) => requireStr(item, `${label}[${index}]`));
}

export function unique(values: string[], label: string): string[] {
  const seen = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) {
      throw new Error(`${label} must not contain duplicates`);
    }
    seen.add(value);
  }
  return values;
}

export function requireHash(value: unknown, label: string): string {
  const text = requireStr(value, label);
  if (!SHA_OR_HASH.test(text)) {
    throw new Error(`${label} must be a hex hash`);
  }
  return text;
}

export type WorkspaceRevision = {
  headSha: string;
  dirtyDiffHash: string;
};

const WORKSPACE_REVISION_KEYS = new Set(["headSha", "dirtyDiffHash"]);

export function requireWorkspaceRevision(value: unknown, label: string): WorkspaceRevision {
  const obj = requireObj(value, label);
  rejectUnknown(obj, WORKSPACE_REVISION_KEYS, label);
  return {
    headSha: requireHash(obj.headSha, `${label}.headSha`),
    dirtyDiffHash: requireHash(obj.dirtyDiffHash, `${label}.dirtyDiffHash`)
  };
}

function scanForbiddenKeys(
  value: unknown,
  forbidden: Set<string>,
  kind: string,
  prefix = "root"
): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => scanForbiddenKeys(item, forbidden, kind, `${prefix}[${index}]`));
  }
  if (typeof value !== "object" || value === null) {
    return [];
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) => {
    const id = `${prefix}.${key}`;
    const self = forbidden.has(key) ? [`${kind}:${id}`] : [];
    return [...self, ...scanForbiddenKeys(child, forbidden, kind, id)];
  });
}

export function rejectRawAndSecretCarriers(value: unknown, label: string): void {
  const raw = scanForbiddenKeys(value, RAW_CONTENT_CARRIER_KEYS, "raw");
  const secrets = scanForbiddenKeys(value, SECRET_CARRIER_KEYS, "secret");
  const hits = [...raw, ...secrets];
  if (hits.length > 0) {
    throw new Error(`${label} contains forbidden carriers: ${hits.join(", ")}`);
  }
}

export function requireEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string
): T {
  if (typeof value !== "string" || !(allowed as readonly string[]).includes(value)) {
    throw new Error(`${label} must be one of ${allowed.join(", ")}`);
  }
  return value as T;
}
