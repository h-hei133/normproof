import { isModuleGraphPath, type ModuleDependencyKind } from "../../../contracts/sidecar/module-graph.js";
import { isObject } from "../../../utils/schema-validation.js";
import type { ModuleFacts } from "./facts.js";

export type FileStamp = Readonly<{
  device: string;
  inode: string;
  size: number;
  mtime: string;
  ctime: string;
}>;

export type IndexEntry = Readonly<{
  path: string;
  stamp: FileStamp;
  hash: string;
  facts: ModuleFacts;
}>;

type EntryLimits = Readonly<{ pathBytes: number; specifierBytes: number; resolvedEdges: number }>;

const DIGEST = /^sha256:[0-9a-f]{64}$/;
const INTEGER = /^(?:0|-?[1-9][0-9]{0,19})$/;
const GAP_KINDS = new Set([
  "dynamic-import", "runtime-require", "import-equals", "local-export",
  "commonjs-export", "ambient-module", "unsupported-name"
]);

function hasKeys(value: Record<string, unknown>, required: readonly string[], optional?: readonly string[]): boolean {
  const keys = Object.keys(value);
  return required.every(key => Object.hasOwn(value, key)) &&
    (optional === undefined ? keys.length === required.length :
      keys.every(key => required.includes(key) || optional.includes(key)));
}

function text(value: unknown, bytes: number): value is string {
  return typeof value === "string" && Buffer.byteLength(value) <= bytes;
}

function dependencyKind(value: unknown): value is ModuleDependencyKind {
  return value === "value" || value === "type-only";
}

function exportKind(value: unknown): boolean {
  return dependencyKind(value) || value === "both";
}

function list(value: unknown, limit: number, valid: (item: unknown) => boolean): boolean {
  return Array.isArray(value) && value.length <= limit && value.every(valid);
}

function isStamp(value: unknown): value is FileStamp {
  return isObject(value) && hasKeys(value, ["device", "inode", "size", "mtime", "ctime"]) &&
    typeof value.size === "number" && Number.isSafeInteger(value.size) && value.size >= 0 &&
    [value.device, value.inode, value.mtime, value.ctime].every(item =>
      typeof item === "string" && INTEGER.test(item));
}

function isModuleSymbols(value: unknown, limits: EntryLimits): value is ModuleFacts["symbols"] {
  if (!isObject(value) || !hasKeys(value, ["exports", "imports", "reexports", "gaps"])) return false;
  const { resolvedEdges: count, specifierBytes: bytes } = limits;
  return list(value.exports, count, item => isObject(item) && hasKeys(item, ["name", "kind"]) &&
    text(item.name, bytes) && exportKind(item.kind)) &&
    list(value.imports, count, item => isObject(item) && hasKeys(item, ["specifier", "name", "kind"]) &&
      text(item.specifier, bytes) && (item.name === null || text(item.name, bytes)) && dependencyKind(item.kind)) &&
    list(value.reexports, count, item => isReexport(item, bytes)) &&
    list(value.gaps, count, item => isObject(item) && hasKeys(item, ["kind"], ["specifier", "name"]) &&
      typeof item.kind === "string" && GAP_KINDS.has(item.kind) &&
      (item.specifier === undefined || text(item.specifier, bytes)) &&
      (item.name === undefined || text(item.name, bytes)));
}

function isReexport(value: unknown, bytes: number): boolean {
  if (!isObject(value) || !text(value.specifier, bytes) || !dependencyKind(value.kind)) return false;
  switch (value.form) {
    case "named":
      return hasKeys(value, ["form", "specifier", "kind", "name", "exported"]) &&
        text(value.name, bytes) && text(value.exported, bytes);
    case "namespace":
      return hasKeys(value, ["form", "specifier", "kind", "exported"]) && text(value.exported, bytes);
    case "star":
      return hasKeys(value, ["form", "specifier", "kind"]);
    default:
      return false;
  }
}

function isFacts(value: unknown, limits: EntryLimits): value is ModuleFacts {
  const { resolvedEdges: count, specifierBytes: bytes } = limits;
  return isObject(value) && hasKeys(value, ["dependencies", "functions", "unresolved", "symbols"]) &&
    list(value.dependencies, count, item => isObject(item) && hasKeys(item, ["specifier", "kind"]) &&
      text(item.specifier, bytes) && dependencyKind(item.kind)) &&
    list(value.functions, count, item => text(item, bytes)) &&
    list(value.unresolved, count, item => text(item, bytes)) && isModuleSymbols(value.symbols, limits);
}

export function isIndexPath(path: string): boolean {
  return isModuleGraphPath(path) &&
    path.split("/").every(segment => !!segment && segment !== "." && segment !== ".." && !segment.includes("\\"));
}

export function isEntry(value: unknown, limits: EntryLimits): value is IndexEntry {
  return isObject(value) && hasKeys(value, ["path", "stamp", "hash", "facts"]) &&
    text(value.path, limits.pathBytes) && isIndexPath(value.path) &&
    isStamp(value.stamp) && typeof value.hash === "string" && DIGEST.test(value.hash) && isFacts(value.facts, limits);
}

export function matchesIndexHeader(value: unknown, key: string, digest: string): boolean {
  return isObject(value) && hasKeys(value, ["key", "digest"]) && value.key === key && value.digest === digest;
}
