import type { EvidenceAuthority, TypedEvidenceReadResult } from "../base/types.js";
import { isModuleIdentity } from "./baseline.js";
import { isObject } from "../../utils/schema-validation.js";

export const CANONICAL_RECORD_LIMIT = 1024;
/** The single admitted source relation has a fixed capture budget and no ambient inputs. */
export const CONFIG_SOURCE_LIMITS = { files: 32, fileBytes: 65_536, totalBytes: 262_144, nodes: 20_000, depth: 128 } as const;
export type CapturedConfigSource = { path: string; content: string };
export type SourceLocation = { path: string; start: number; end: number };
export type CanonicalRecord = {
  id: string;
  role: "declaration" | "reader";
  source: SourceLocation;
  declaredName: string;
  symbolId: string;
  references: readonly string[];
  authority: EvidenceAuthority;
  unsupportedReason: null;
};
export type CanonicalRecords = {
  schema: "canonical-records";
  version: 1;
  records: readonly CanonicalRecord[];
};
export type CollectionFailure = {
  status: Exclude<TypedEvidenceReadResult["status"], "loaded">;
  reason: string;
  source: SourceLocation | null;
  unsupportedReason: string | null;
};
export type CanonicalCollection = { status: "collected"; value: CanonicalRecords } | CollectionFailure;

/** Failure has no records property: an incomplete extraction is never an empty set. */
export function collectionFailure(
  status: CollectionFailure["status"], reason: string, source: SourceLocation | null = null
): CollectionFailure {
  return { status, reason, source, unsupportedReason: status === "unsupported" ? reason : null };
}

function closed(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function boundedText(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 512 && !/[\x00-\x1f\x7f]/.test(value);
}

/** Strict shape admission, not a verdict or an authority assignment. Dangling joins remain facts. */
export function parseCanonicalRecords(raw: unknown): CanonicalCollection {
  const invalid = (reason: string) => collectionFailure("invalid", reason);
  if (!isObject(raw) || !closed(raw, ["schema", "version", "records"]) ||
      raw.schema !== "canonical-records" || raw.version !== 1 || !Array.isArray(raw.records)) {
    return invalid("canonical_schema_invalid");
  }
  if (raw.records.length > CANONICAL_RECORD_LIMIT) return collectionFailure("oversized", "canonical_record_limit");
  const records: CanonicalRecord[] = [];
  const ids = new Set<string>();
  for (const item of raw.records) {
    if (!isObject(item) || !closed(item, ["id", "role", "source", "declaredName", "symbolId", "references", "authority", "unsupportedReason"])) {
      return invalid("canonical_fields_missing_or_unknown");
    }
    if (!boundedText(item.id) || !boundedText(item.declaredName) || !boundedText(item.symbolId) || ids.has(item.id)) {
      return invalid("canonical_identity_invalid_or_duplicate");
    }
    if (item.role !== "declaration" && item.role !== "reader") return invalid("canonical_role_invalid");
    const source = item.source;
    if (!isObject(source) || !closed(source, ["path", "start", "end"]) ||
        !boundedText(source.path) || !isModuleIdentity(source.path) ||
        !Number.isSafeInteger(source.start) || !Number.isSafeInteger(source.end) ||
        (source.start as number) < 0 || (source.end as number) <= (source.start as number)) {
      return invalid("canonical_source_invalid");
    }
    if (!Array.isArray(item.references) || item.references.length > CANONICAL_RECORD_LIMIT ||
        !item.references.every(boundedText) || new Set(item.references).size !== item.references.length) {
      return invalid("canonical_references_invalid");
    }
    if (typeof item.authority !== "string" || !["A0", "A1", "A2", "A3", "A4"].includes(item.authority) || item.unsupportedReason !== null) {
      return invalid("canonical_authority_or_support_invalid");
    }
    ids.add(item.id);
    records.push(Object.freeze({
      id: item.id, role: item.role, source: Object.freeze({
        path: source.path, start: source.start as number, end: source.end as number
      }), declaredName: item.declaredName, symbolId: item.symbolId,
      references: Object.freeze([...item.references]), authority: item.authority as EvidenceAuthority,
      unsupportedReason: null
    }));
  }
  const byId = new Map(records.map(record => [record.id, record]));
  for (const record of records) {
    if (record.role === "declaration" && record.symbolId !== record.id) return invalid("canonical_declaration_symbol_invalid");
    for (const reference of record.references) {
      const target = byId.get(reference);
      if (target && (target.role === record.role || target.symbolId !== record.symbolId || target.declaredName !== record.declaredName)) {
        return invalid("canonical_reference_identity_conflict");
      }
    }
  }
  return { status: "collected", value: Object.freeze({ schema: "canonical-records", version: 1, records: Object.freeze(records) }) };
}
