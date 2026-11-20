import { createHash, randomUUID } from "node:crypto";
import {
  COMPLETION_GATE_MAX_BLOCKS,
  COMPLETION_GATE_MAX_GAPS,
  type CompletionProgress
} from "../../runtime/completion-gate/progress.js";
import { readCache, removeCache, writeCache } from "../workspace-cache/store.js";

const DIGEST = /^[a-f0-9]{64}$/;
const GENERATION = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const MAX_RECORD_BYTES = COMPLETION_GATE_MAX_GAPS * 68 + 512;
const MAX_RECORD_AGE_MS = 30 * 60_000;

type RecordData = { generation: string; expiresAt: number; progress: CompletionProgress | null };

export type PreviousCompletionProgress = {
  generation: string;
  expiresAt: number;
  progress: CompletionProgress;
  blocks: number;
};

function cacheName(sessionId: string, generation?: string, blocks?: number): string {
  const key = createHash("sha256").update(sessionId).digest("hex");
  return generation === undefined ? `stop-${key}.json` : `stop-${key}-${generation}-${blocks}.json`;
}

function parseRecord(text: string | undefined): RecordData | undefined {
  if (text === undefined) return undefined;
  try {
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
    const { generation, expiresAt, progress, ...unknown } = value as Record<string, unknown>;
    if (Object.keys(unknown).length || typeof generation !== "string" || !GENERATION.test(generation) ||
      typeof expiresAt !== "number" || !Number.isSafeInteger(expiresAt) || expiresAt <= 0 ||
      expiresAt > Date.now() + MAX_RECORD_AGE_MS) return undefined;
    if (progress === null) return { generation, expiresAt, progress };
    if (!progress || typeof progress !== "object" || Array.isArray(progress)) return undefined;
    const { scope, gaps, ...extra } = progress as Record<string, unknown>;
    if (Object.keys(extra).length || typeof scope !== "string" || !DIGEST.test(scope) ||
      !Array.isArray(gaps) || gaps.length > COMPLETION_GATE_MAX_GAPS ||
      gaps.some((id, index) => typeof id !== "string" || !DIGEST.test(id) || (index > 0 && gaps[index - 1] >= id))) {
      return undefined;
    }
    return { generation, expiresAt, progress: { scope, gaps } };
  } catch {
    return undefined;
  }
}

async function readRecord(root: string, name: string): Promise<RecordData | undefined> {
  return parseRecord(await readCache(root, name, MAX_RECORD_BYTES));
}

export async function readCompletionProgress(
  root: string,
  sessionId: string
): Promise<PreviousCompletionProgress | undefined> {
  const first = await readRecord(root, cacheName(sessionId));
  if (!first?.progress || first.expiresAt <= Date.now()) return undefined;
  let current: PreviousCompletionProgress = { ...first, progress: first.progress, blocks: 1 };
  while (current.blocks < COMPLETION_GATE_MAX_BLOCKS) {
    const name = cacheName(sessionId, first.generation, current.blocks + 1);
    const text = await readCache(root, name, MAX_RECORD_BYTES);
    if (text === undefined) break;
    const record = parseRecord(text);
    if (!record?.progress || record.generation !== first.generation || record.expiresAt !== first.expiresAt ||
      record.progress.scope !== first.progress.scope) return undefined;
    current = { ...record, progress: record.progress, blocks: current.blocks + 1 };
  }
  return current;
}

/** An inactive Stop starts a fresh chain without leaving the previous claims live. */
export async function startCompletionProgress(
  root: string,
  sessionId: string,
  progress: CompletionProgress | null
): Promise<string | undefined> {
  const name = cacheName(sessionId);
  const old = await readRecord(root, name);
  if (!old && progress === null) return;
  const record: RecordData = { generation: randomUUID(), expiresAt: Date.now() + MAX_RECORD_AGE_MS, progress };
  if (!(await writeCache(root, name, JSON.stringify(record)))) return undefined;
  if (old) for (let block = 2; block <= COMPLETION_GATE_MAX_BLOCKS; block += 1) {
    await removeCache(root, cacheName(sessionId, old.generation, block));
  }
  return (await readRecord(root, name))?.generation === record.generation ? record.generation : undefined;
}

/** A complete continuation claim is installed once, with no persistent lock to recover. */
export async function advanceCompletionProgress(
  root: string,
  sessionId: string,
  previous: PreviousCompletionProgress,
  progress: CompletionProgress | null
): Promise<boolean> {
  const identity = cacheName(sessionId);
  const first = await readRecord(root, identity);
  if (first?.generation !== previous.generation || previous.expiresAt <= Date.now() ||
    previous.blocks >= COMPLETION_GATE_MAX_BLOCKS) return false;
  const next = cacheName(sessionId, previous.generation, previous.blocks + 1);
  const record: RecordData = { generation: previous.generation, expiresAt: previous.expiresAt, progress };
  if (!(await writeCache(root, next, JSON.stringify(record), "exclusive"))) return false;
  if ((await readRecord(root, identity))?.generation === previous.generation) return true;
  await removeCache(root, next);
  return false;
}
