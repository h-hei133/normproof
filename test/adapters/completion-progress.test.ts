import { createHash, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { advanceCompletionProgress, readCompletionProgress, startCompletionProgress } from "../../src/adapters/completion-gate/progress.js";

const progress = { scope: "a".repeat(64), gaps: ["b".repeat(64)] };
const period = 30 * 60_000;
const now = 1_800_000_000_000;

function head(session: string, window?: number) {
  const key = createHash("sha256").update(session).digest("hex");
  return window === undefined ? `stop-${key}` : `stop-${key}-${window}`;
}

describe("completion progress expiry", () => {
  let root: string;
  let cache: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "normproof-stop-"));
    cache = join(root, ".normproof", "cache");
    await mkdir(cache, { recursive: true });
    vi.spyOn(Date, "now").mockReturnValue(now);
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await rm(root, { recursive: true, force: true });
  });

  it("sweeps complete expired windows and retains active, malformed, and unrelated records", async () => {
    const window = Math.floor(now / period);
    const generation = randomUUID();
    const expired = JSON.stringify({ generation, expiresAt: now - period, progress });
    const old = head("expired", window - 2);
    const active = await startCompletionProgress(root, "active", progress);
    const malformed = `${head("malformed", window - 2)}.json`;
    await writeFile(join(cache, `${old}.json`), expired);
    await writeFile(join(cache, `${old}-${generation}-2.json`), expired);
    await writeFile(join(cache, `${head("old")}-${generation}-3.json`), expired);
    await writeFile(join(cache, malformed), "{}");
    await writeFile(join(cache, "write-index.json"), expired);

    expect(await startCompletionProgress(root, "unused", null)).toBeUndefined();
    expect(await readCompletionProgress(root, "active")).toMatchObject({ generation: active, blocks: 1 });
    expect((await readdir(cache)).sort()).toEqual([`${head("active", window)}.json`, malformed, "write-index.json"].sort());
  });

  it("continues across a window boundary until a new head replaces the chain", async () => {
    vi.mocked(Date.now).mockReturnValue(now - 1);
    const generation = await startCompletionProgress(root, "session", progress);
    vi.mocked(Date.now).mockReturnValue(now);
    const previous = await readCompletionProgress(root, "session");
    expect(previous).toMatchObject({ generation, blocks: 1 });
    expect(await advanceCompletionProgress(root, "session", previous!, { ...progress, gaps: [] })).toBe(true);
    expect(await readCompletionProgress(root, "session")).toMatchObject({ generation, blocks: 2 });
    await startCompletionProgress(root, "session", null);
    expect(await readCompletionProgress(root, "session")).toBeUndefined();
    expect(await advanceCompletionProgress(root, "session", previous!, progress)).toBe(false);
  });

  it("reads legacy progress and never falls back past a malformed newer head", async () => {
    const generation = randomUUID();
    const legacy = JSON.stringify({ generation, expiresAt: now + period - 1, progress });
    await writeFile(join(cache, `${head("session")}.json`), legacy);
    expect(await readCompletionProgress(root, "session")).toMatchObject({ generation });
    await writeFile(join(cache, `${head("session", Math.floor(now / period))}.json`), "{}");
    expect(await readCompletionProgress(root, "session")).toBeUndefined();
  });
});
