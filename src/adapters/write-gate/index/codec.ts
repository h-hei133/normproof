import { GRAPH_SAFETY } from "../../../contracts/sidecar/graph-budget.js";
import { canonicalJsonText } from "../../../utils/canonical-json.js";
import { byteHash } from "../../sidecar-file/capture.js";
import { isEntry, matchesIndexHeader, type IndexEntry } from "./schema.js";

export type IndexRow = { entry: IndexEntry; line: string; byteSize: number };

export const MAX_INDEX_BYTES = 24 * 1024 * 1024;
const MAX_ROW_BYTES = 2 * 1024 * 1024;
const MAX_HEADER_BYTES = 256;
const INDEX_REVISION = "1";

export function indexKey(workspace: object, pattern: string, sourceIdentity: object): string {
  return byteHash(canonicalJsonText({ ...workspace, ...sourceIdentity, pattern, format: INDEX_REVISION }));
}

export function indexFilename(pattern: string): string {
  return `modules-${byteHash(pattern).slice("sha256:".length)}.jsonl`;
}

export function encodeRow(entry: IndexEntry): IndexRow | undefined {
  if (!isEntry(entry, GRAPH_SAFETY)) return undefined;
  const line = canonicalJsonText(entry);
  const byteSize = Buffer.byteLength(line) + 1;
  return byteSize <= MAX_ROW_BYTES ? { entry, line, byteSize } : undefined;
}

/** Each line is bounded before parsing to limit the allocation caused by malformed cache data. */
export function decodeIndex(text: string, key: string): ReadonlyMap<string, IndexRow> | undefined {
  const headerEnd = text.indexOf("\n");
  if (headerEnd < 0 || headerEnd >= MAX_HEADER_BYTES) return undefined;
  try {
    const header: unknown = JSON.parse(text.slice(0, headerEnd));
    if (!matchesIndexHeader(header, key, byteHash(text.slice(headerEnd + 1)))) return undefined;

    const rows = new Map<string, IndexRow>();
    let previous = "";
    let offset = headerEnd + 1;
    while (offset < text.length) {
      const end = text.indexOf("\n", offset);
      if (end < 0 || end - offset >= MAX_ROW_BYTES || rows.size >= GRAPH_SAFETY.paths) return undefined;
      const line = text.slice(offset, end);
      const byteSize = Buffer.byteLength(line) + 1;
      if (byteSize > MAX_ROW_BYTES) return undefined;
      const entry: unknown = JSON.parse(line);
      if (!isEntry(entry, GRAPH_SAFETY) || entry.path <= previous) return undefined;
      rows.set(entry.path, { entry, line, byteSize });
      previous = entry.path;
      offset = end + 1;
    }
    return rows;
  } catch {
    return undefined;
  }
}

export function indexBytes(key: string, rows: readonly IndexRow[]): string {
  const body = rows.length === 0 ? "" : rows.map(row => row.line).join("\n") + "\n";
  return canonicalJsonText({ key, digest: byteHash(body) }) + "\n" + body;
}

export function exceedsIndexBudget(rowBytes: number): boolean {
  return rowBytes + MAX_HEADER_BYTES > MAX_INDEX_BYTES;
}
