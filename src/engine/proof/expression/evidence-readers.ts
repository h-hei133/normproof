import { EVIDENCE_SET_MAX_BYTES, EVIDENCE_SET_MAX_MEMBERS, type EvidenceLimitObserver, type EvidencePointer, type RunInputs } from "../../../contracts/base/types.js";
import { parseBaseline, type BaselineReadResult } from "../../../contracts/proof/baseline.js";
import { lookupEvidencePointer } from "../../../core/evidence-helpers.js";
import { navigateToRecords, type RecordNavigation } from "../../../utils/canonical-json.js";
import type { EvidenceContentReader } from "../../../contracts/base/types.js";

/**
 * Turns a named evidence id into the facts an expression asserts over.
 *
 * This is separated from evaluation because the two answer different questions: reading decides what
 * a named fact *is* (its members, records, edges, or recorded numbers) and evaluation decides whether
 * a predicate holds over it. `AGENTS.md` keeps evidence access in the engine behind a bounded,
 * contained reader, so every read here goes through the context's reader and every bound is declared.
 *
 * **Nothing here throws and nothing here guesses.** A fact that cannot be read returns a failure
 * carrying the cause the collector established, because an unreadable fact must never become an empty
 * one: an obligation over a missing set would otherwise pass by having nothing to check.
 */

/** Bounds how many members of a set a quantifier will examine. */
export const OBLIGATION_EXPRESSION_MAX_SET_MEMBERS = 1024;

/** The evidence-facing half of an evaluation context: what the caller supplies for reading. */
export type EvidenceReadContext = {
  observeLimit?: EvidenceLimitObserver;
  inputs: RunInputs;
  reader: EvidenceContentReader;
};

export async function readListing(evidenceId: string, context: EvidenceReadContext, maxBytes: number):
Promise<{ content: string } | { failure: string }> {
  const pointer = lookupEvidencePointer(context.inputs, evidenceId);
  if (!pointer) return { failure: `evidence ${evidenceId} is not declared` };
  if (pointer.error !== undefined) return { failure: `${pointer.error} (evidence ${evidenceId} could not be read)` };
  if (!pointer.present) return { failure: `evidence ${evidenceId} is not present` };
  const oversized = `oversized: evidence ${evidenceId} exceeds the ${maxBytes} listing byte ceiling`;
  if (pointer.byteSize > maxBytes) return { failure: oversized };
  const result = await context.reader(pointer, maxBytes);
  if (result.content === null) return { failure: `${result.error ?? "no content"} (evidence ${evidenceId} could not be read)` };
  if (Buffer.byteLength(result.content) > maxBytes) return { failure: oversized };
  return { content: result.content };
}

export function* listingMembers(content: string): Iterable<string> {
  let offset = 0;
  while (offset < content.length) {
    const newline = content.indexOf("\n", offset);
    const end = newline < 0 ? content.length : newline;
    const line = content.slice(offset, end).trim();
    if (line.length > 0) yield line;
    offset = end + 1;
  }
}

/**
 * Reads a collected set as its member list.
 *
 * A set's content is the sorted path listing the collector synthesized, one member per line, so
 * membership is a read rather than a directory walk. A set that failed to read has no members and
 * the caller reports the failure rather than treating it as empty.
 */
export async function readSetMembers(
  evidenceId: string,
  context: EvidenceReadContext,
  maxMembers?: number
): Promise<{ members: readonly string[] } | { failure: string }> {
  const limit = maxMembers ?? EVIDENCE_SET_MAX_MEMBERS;
  const result = await readListing(evidenceId, context, EVIDENCE_SET_MAX_BYTES);
  if ("failure" in result) return result;
  context.observeLimit?.(evidenceId, "expressionMaxSetMembers", limit);
  const members: string[] = [];
  for (const member of listingMembers(result.content)) {
    if (members.length >= limit) {
      return { failure: `oversized: evidence ${evidenceId} exceeds the ${limit} member ceiling` };
    }
    members.push(member);
  }
  return { members };
}

/** Phrases a navigation cause as an expression reason. The collector phrases the same causes its own way. */
export function describeNavigationFailure(navigation: RecordNavigation, recordsPath?: string): string {
  switch (navigation.status) {
    case "not_navigable":
      return `is not an object, so ${navigation.segment} cannot be read`;
    case "absent":
      return `declares no ${navigation.segment}`;
    case "not_an_array":
      return recordsPath === undefined
        ? "is not a record set: expected an array"
        : `field ${recordsPath} is not a record set: expected an array`;
    case "member_not_a_record":
      return `record ${navigation.index} is not an object`;
    default:
      return "could not be read as a record set";
  }
}

/** Reads a collected record projection as its record list. */
export async function readRecordSet(
  evidenceId: string,
  context: EvidenceReadContext,
  recordsPath?: string,
  maxRecords = OBLIGATION_EXPRESSION_MAX_SET_MEMBERS
): Promise<{ records: readonly Record<string, unknown>[] } | { failure: string }> {
  const pointer = lookupEvidencePointer(context.inputs, evidenceId);
  if (!pointer) return { failure: `evidence ${evidenceId} is not declared` };
  if (pointer.error !== undefined) return { failure: `evidence ${evidenceId} could not be read: ${pointer.error}` };
  if (!pointer.present) return { failure: `evidence ${evidenceId} is not present` };

  const result = await context.reader(pointer);
  if (result.content === null) {
    return { failure: `evidence ${evidenceId} could not be read: ${result.error ?? "no content"}` };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(result.content);
  } catch (error) {
    return {
      failure: `evidence ${evidenceId} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`
    };
  }

  const navigated = navigateToRecords(parsed, recordsPath);
  if (navigated.status !== "records") {
    return { failure: `evidence ${evidenceId} ${describeNavigationFailure(navigated, recordsPath)}` };
  }
  const records = navigated.records;
  context.observeLimit?.(evidenceId, "expressionMaxSetMembers", maxRecords);

  if (records.length > maxRecords) {
    return { failure: `evidence ${evidenceId} has ${records.length} records, exceeding the ${maxRecords} record ceiling` };
  }
  for (let i = 0; i < records.length; i++) {
    const item = records[i];
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return { failure: `evidence ${evidenceId} record at index ${i} is not an object` };
    }
  }
  return { records: records as Record<string, unknown>[] };
}

/**
 * Reads a committed baseline into the numeric quantities it records.
 *
 * **Absence is a failure, never a zero.** A judgement with no baseline has not been given the number
 * its obligation asks for, and reading 0 would make every unjudged workspace look like a perfect
 * improvement over itself. The failure text carries the collector's own cause (`missing`,
 * `unreadable`, `invalid`) so a `failed` expression can branch on it and say what a first run does.
 */
export async function readBaseline(
  context: EvidenceReadContext,
  evidenceId: string
): Promise<BaselineReadResult> {
  const unavailable = (failure: string): BaselineReadResult => ({ status: "unavailable", failure });
  const pointer: EvidencePointer | undefined = lookupEvidencePointer(context.inputs, evidenceId);
  if (!pointer) return unavailable(`evidence ${evidenceId} is not declared`);
  if (pointer.error !== undefined) return unavailable(`baseline ${evidenceId} is unavailable: ${pointer.error}`);
  if (!pointer.present) return unavailable(`baseline ${evidenceId} is not present`);
  const result = await context.reader(pointer);
  if (result.content === null) {
    return unavailable(`baseline ${evidenceId} could not be read: ${result.error ?? "no content"}`);
  }
  let parsed: unknown;
  try { parsed = JSON.parse(result.content); }
  catch { return { status: "invalid", failure: `baseline ${evidenceId} is not valid JSON` }; }
  return parseBaseline(parsed);
}
