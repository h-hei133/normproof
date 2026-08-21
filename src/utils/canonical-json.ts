import { createHash } from "node:crypto";
import { deepFreeze } from "./deep-freeze.js";

export type CanonicalJsonArtifact = Readonly<{
  bytes: string;
  sha256: string;
  byteSize: number;
}>;

export function compareUnicodeCodeUnits(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function rejectSymbolKeys(value: object): void {
  if (Object.getOwnPropertySymbols(value).length > 0) {
    throw new Error("canonical JSON does not support symbol-keyed data");
  }
}

function canonicalize(value: unknown, ancestors: Set<object>): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("canonical JSON does not support non-finite numbers");
    return value;
  }
  if (Array.isArray(value)) {
    rejectSymbolKeys(value);
    if (ancestors.has(value)) throw new Error("canonical JSON does not support cyclic values");
    ancestors.add(value);
    const result = Array.from({ length: value.length }, (_, index) => {
      if (!Object.hasOwn(value, index)) {
        throw new Error("canonical JSON does not support sparse array entries");
      }
      const item = value[index];
      if (item === undefined) throw new Error("canonical JSON does not support undefined array entries");
      return canonicalize(item, ancestors);
    });
    ancestors.delete(value);
    return result;
  }
  if (typeof value === "object") {
    rejectSymbolKeys(value);
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new Error("canonical JSON supports only plain objects");
    }
    if (ancestors.has(value)) throw new Error("canonical JSON does not support cyclic values");
    ancestors.add(value);
    const result: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [key, item] of Object.entries(value).sort(([left], [right]) =>
      compareUnicodeCodeUnits(left, right)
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

/**
 * Navigating a parsed document to the records inside it.
 *
 * One owner, because two surfaces declare the same thing. An evidence manifest's `record-projection`
 * names `recordsPath` so the collector can project a document into a record set; an obligation's
 * `everyReferenceResolves` names `recordsPath` so the judge can read one that arrived as a pointer.
 * While each navigated for itself the two disagreed — the collector walked a dotted path and the
 * expression read a single field — so the same document could yield records on one path and a failure on
 * the other. That is the class of divergence this repository has already paid for once, in a glob
 * translation held in four copies.
 *
 * It lives beside canonical serialization rather than in a module of its own because `src/utils` declares
 * a ceiling of eight files, and a ceiling raised to fit the file that broke it is not a ceiling. Both
 * concerns here are the shape of a JSON document rather than any domain's meaning for it.
 *
 * The result carries its cause rather than a message. The collector phrases failures as an evidence
 * pointer's `invalid:` prefix and the judge phrases them as an expression's reason, and a shared owner
 * that picked one phrasing would force the other to parse prose back into a decision.
 */

export type RecordNavigation =
  | { status: "records"; records: readonly Record<string, unknown>[] }
  /** A path segment was requested of something that is not a navigable object. */
  | { status: "not_navigable"; segment: string }
  /** The document does not declare the requested segment at all. */
  | { status: "absent"; segment: string }
  /** The location resolved, but not to an array. */
  | { status: "not_an_array" }
  /** The array holds something that is not a record. */
  | { status: "member_not_a_record"; index: number };

/**
 * Resolves `recordsPath` against a parsed document and returns the records it names.
 *
 * An absent or empty `recordsPath` means the document is itself the record array. Segments are split on
 * `.`, which is the manifest's declared syntax; a key containing a dot is therefore unreachable, and that
 * is a deliberate bound rather than an oversight — admitting escapes would make the path a small language.
 */
export function navigateToRecords(parsed: unknown, recordsPath?: string): RecordNavigation {
  let current: unknown = parsed;

  if (recordsPath !== undefined && recordsPath.length > 0) {
    for (const segment of recordsPath.split(".")) {
      if (current === null || typeof current !== "object" || Array.isArray(current)) {
        return { status: "not_navigable", segment };
      }
      if (!(segment in (current as Record<string, unknown>))) {
        return { status: "absent", segment };
      }
      current = (current as Record<string, unknown>)[segment];
    }
  }

  if (!Array.isArray(current)) return { status: "not_an_array" };

  for (let index = 0; index < current.length; index++) {
    const member: unknown = current[index];
    if (member === null || typeof member !== "object" || Array.isArray(member)) {
      return { status: "member_not_a_record", index };
    }
  }

  return { status: "records", records: current as readonly Record<string, unknown>[] };
}
