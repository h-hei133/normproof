import { createHash } from "node:crypto";
import { deepFreeze } from "../utils/deep-freeze.js";

export type CanonicalJsonArtifact = Readonly<{
  bytes: string;
  sha256: string;
  byteSize: number;
}>;

function canonicalize(value: unknown, ancestors: Set<object>): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("canonical JSON does not support non-finite numbers");
    return value;
  }
  if (Array.isArray(value)) {
    if (ancestors.has(value)) throw new Error("canonical JSON does not support cyclic values");
    ancestors.add(value);
    const result = value.map((item) => {
      if (item === undefined) throw new Error("canonical JSON does not support undefined array entries");
      return canonicalize(item, ancestors);
    });
    ancestors.delete(value);
    return result;
  }
  if (typeof value === "object") {
    if (ancestors.has(value)) throw new Error("canonical JSON does not support cyclic values");
    ancestors.add(value);
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value).sort(([left], [right]) =>
      left.localeCompare(right)
    )) {
      if (item !== undefined) result[key] = canonicalize(item, ancestors);
    }
    ancestors.delete(value);
    return result;
  }
  throw new Error(`canonical JSON does not support ${typeof value} values`);
}

export function canonicalJsonValue(value: unknown): unknown {
  return canonicalize(value, new Set());
}

export function canonicalJsonText(value: unknown): string {
  const text = JSON.stringify(canonicalJsonValue(value));
  if (text === undefined) throw new Error("canonical JSON value is not serializable");
  return text;
}

export function sha256CanonicalValue(value: unknown): string {
  return createHash("sha256").update(canonicalJsonText(value), "utf8").digest("hex");
}

export function identityFromCanonicalValue(namespace: string, value: unknown): string {
  if (!/^[a-z][a-z0-9-]*$/u.test(namespace)) {
    throw new Error("canonical JSON identity namespace is invalid");
  }
  return createHash("sha256")
    .update(namespace, "utf8")
    .update("\0", "utf8")
    .update(canonicalJsonText(value), "utf8")
    .digest("hex");
}

export function canonicalJsonArtifact(value: unknown): CanonicalJsonArtifact {
  const bytes = `${canonicalJsonText(value)}\n`;
  return deepFreeze({
    bytes,
    sha256: createHash("sha256").update(bytes, "utf8").digest("hex"),
    byteSize: Buffer.byteLength(bytes, "utf8")
  });
}
