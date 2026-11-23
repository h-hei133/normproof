import { createHash, randomUUID } from "node:crypto";
import {
  COMPLETION_GATE_MAX_BLOCKS,
  COMPLETION_GATE_MAX_GAPS,
  type CompletionProgress
} from "../../runtime/completion-gate/progress.js";
import { listCache, readCache, readCacheRecord, removeCache, writeCache } from "../workspace-cache/store.js";

const DIGEST = /^[a-f0-9]{64}$/;
const GENERATION = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const MAX_RECORD_BYTES = COMPLETION_GATE_MAX_GAPS * 68 + 512;
const MAX_RECORD_AGE_MS = 30 * 60_000;
const MAX_SWEEP_RECORDS = 64;
const WINDOWED_NAME = /^stop-[a-f0-9]{64}-([0-9]{1,12})(?:-([a-f0-9-]{36})-([1-9][0-9]*))?\.json$/;
const LEGACY_CLAIM = /^stop-[a-f0-9]{64}-([a-f0-9-]{36})-([1-9][0-9]*)\.json$/;

type RecordData = { generation: string; expiresAt: number; progress: CompletionProgress | null };

export type PreviousCompletionProgress = {
  generation: string;
  expiresAt: number;
  progress: CompletionProgress;
  blocks: number;
  window: number | undefined;
};

function sessionKey(sessionId: string): string {
  return createHash("sha256").update(sessionId).digest("hex");
}

function cacheName(key: string, window?: number, generation?: string, blocks?: number): string {
  const head = window === undefined ? `stop-${key}` : `stop-${key}-${window}`;
  return generation === undefined ? `${head}.json` : `${head}-${generation}-${blocks}.json`;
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

async function readHead(root: string, key: string, now: number) {
  const window = Math.floor(now / MAX_RECORD_AGE_MS);
  for (const candidate of [window, window - 1, undefined]) {
    const result = await readCacheRecord(root, cacheName(key, candidate), MAX_RECORD_BYTES);
    if (result.status !== "missing") {
      return { window: candidate, record: result.status === "read" ? parseRecord(result.text) : undefined };
    }
  }
  return undefined;
}

async function sweepExpiredProgress(root: string, now: number): Promise<void> {
  const previousWindow = Math.floor(now / MAX_RECORD_AGE_MS) - 1;
  const claim = (generation: string, round: string) =>
    GENERATION.test(generation) && Number(round) >= 2 && Number(round) <= COMPLETION_GATE_MAX_BLOCKS;
  const candidates = await listCache(root, name => {
    const windowed = WINDOWED_NAME.exec(name);
    if (windowed) return Number(windowed[1]) < previousWindow && (!windowed[2] || claim(windowed[2], windowed[3]!));
    const legacy = LEGACY_CLAIM.exec(name);
    return legacy !== null && claim(legacy[1]!, legacy[2]!);
  }, MAX_SWEEP_RECORDS);
  for (const name of candidates) {
    const windowed = WINDOWED_NAME.exec(name);
    const generation = windowed?.[2] ?? LEGACY_CLAIM.exec(name)?.[1];
    // Writers never select an expired window, and continuation filenames bind their generation.
    await removeCache(root, name, { maxBytes: MAX_RECORD_BYTES, matches(text) {
      const record = parseRecord(text);
      return record !== undefined && record.expiresAt <= now && (generation === undefined || generation === record.generation);
    } });
  }
}

export async function readCompletionProgress(
  root: string,
  sessionId: string
): Promise<PreviousCompletionProgress | undefined> {
  const key = sessionKey(sessionId);
  const head = await readHead(root, key, Date.now());
  if (!head) return undefined;
  const first = head.record;
  if (!first?.progress || first.expiresAt <= Date.now()) return undefined;
  const window = head.window;
  let current: PreviousCompletionProgress = { ...first, progress: first.progress, blocks: 1, window };
  while (current.blocks < COMPLETION_GATE_MAX_BLOCKS) {
    const name = cacheName(key, window, first.generation, current.blocks + 1);
    const text = await readCache(root, name, MAX_RECORD_BYTES);
    if (text === undefined) break;
    const record = parseRecord(text);
    if (!record?.progress || record.generation !== first.generation || record.expiresAt !== first.expiresAt ||
      record.progress.scope !== first.progress.scope) return undefined;
    current = { ...record, progress: record.progress, blocks: current.blocks + 1, window };
  }
  return current;
}

/** An inactive Stop starts a fresh chain without leaving the previous claims live. */
export async function startCompletionProgress(
  root: string,
  sessionId: string,
  progress: CompletionProgress | null
): Promise<string | undefined> {
  await sweepExpiredProgress(root, Date.now());
  const now = Date.now();
  const key = sessionKey(sessionId);
  const window = Math.floor(now / MAX_RECORD_AGE_MS);
  const name = cacheName(key, window);
  const old = await readHead(root, key, now);
  if (!old && progress === null) return;
  const record: RecordData = { generation: randomUUID(), expiresAt: now + MAX_RECORD_AGE_MS, progress };
  if (!(await writeCache(root, name, JSON.stringify(record)))) return undefined;
  if (old?.record) for (let block = 2; block <= COMPLETION_GATE_MAX_BLOCKS; block += 1) {
    await removeCache(root, cacheName(key, old.window, old.record.generation, block));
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
  const key = sessionKey(sessionId);
  const first = (await readHead(root, key, Date.now()))?.record;
  if (first?.generation !== previous.generation || previous.expiresAt <= Date.now() ||
    previous.blocks >= COMPLETION_GATE_MAX_BLOCKS) return false;
  const next = cacheName(key, previous.window, previous.generation, previous.blocks + 1);
  const record: RecordData = { generation: previous.generation, expiresAt: previous.expiresAt, progress };
  if (!(await writeCache(root, next, JSON.stringify(record), "exclusive"))) return false;
  if ((await readHead(root, key, Date.now()))?.record?.generation === previous.generation) return true;
  await removeCache(root, next);
  return false;
}
