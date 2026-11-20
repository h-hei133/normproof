import { link, lstat, mkdir, mkdtemp, readFile, readdir, rm, symlink, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { byteHash } from "../../src/adapters/sidecar-file/capture.js";
import { parseModuleSource } from "../../src/adapters/sidecar-file/source-parser.js";
import { loadModuleIndex } from "../../src/adapters/write-gate/index/index.js";

vi.mock("../../src/adapters/sidecar-file/source-parser.js", async importOriginal => {
  const actual = await importOriginal<typeof import("../../src/adapters/sidecar-file/source-parser.js")>();
  return { ...actual, parseModuleSource: vi.fn(actual.parseModuleSource) };
});

const PATTERN = "src/**/*.ts";
const ALPHA = "export function alpha() {}\n";
const OMEGA = "export function omega() {}\n";

describe("workspace write index", () => {
  let root: string;
  let workspace: string;
  let source: string;
  let cache: string;

  beforeEach(async () => {
    vi.mocked(parseModuleSource).mockClear();
    root = await mkdtemp(join(tmpdir(), "normproof-index-"));
    workspace = join(root, "workspace");
    source = join(workspace, "src/a.ts");
    cache = join(workspace, ".normproof/cache");
    await mkdir(join(workspace, "src"), { recursive: true });
    await writeFile(source, ALPHA);
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it("reuses unchanged files and rehashes metadata changes before parsing", async () => {
    const first = await loadModuleIndex(workspace, PATTERN);
    expect("modules" in first && first.modules.get("src/a.ts")).toMatchObject({ functions: ["alpha"] });
    expect(parseModuleSource).toHaveBeenCalledTimes(1);
    const [filename] = await readdir(cache);
    const original = await lstat(join(cache, filename!), { bigint: true });

    expect(await loadModuleIndex(workspace, PATTERN)).toEqual(first);
    expect(parseModuleSource).toHaveBeenCalledTimes(1);
    expect((await lstat(join(cache, filename!), { bigint: true })).ino).toBe(original.ino);

    const earlier = new Date("2025-01-01T00:00:00Z");
    await utimes(source, earlier, earlier);
    expect(await loadModuleIndex(workspace, PATTERN)).toEqual(first);
    expect(parseModuleSource).toHaveBeenCalledTimes(1);

    await writeFile(source, OMEGA);
    await utimes(source, earlier, earlier);
    const changed = await loadModuleIndex(workspace, PATTERN);
    expect("modules" in changed && changed.modules.get("src/a.ts")).toMatchObject({
      functions: ["omega"], symbols: { exports: [{ name: "omega", kind: "value" }] }
    });
    expect(parseModuleSource).toHaveBeenCalledTimes(2);
  });

  it("drops a deleted module and refuses an incomplete refresh", async () => {
    await writeFile(join(workspace, "src/b.ts"), "import { alpha } from './a.js';\n");
    const first = await loadModuleIndex(workspace, PATTERN);
    expect("modules" in first && first.modules.size).toBe(2);
    const [filename] = await readdir(cache);
    const file = join(cache, filename!);
    const prior = await readFile(file, "utf8");

    await writeFile(source, "export const value = ;");
    expect(await loadModuleIndex(workspace, PATTERN)).toEqual({ failure: expect.stringMatching(/^invalid:/) });
    expect(await readFile(file, "utf8")).toBe(prior);

    await rm(source);
    const next = await loadModuleIndex(workspace, PATTERN);
    expect("modules" in next && [...next.modules.keys()]).toEqual(["src/b.ts"]);
    expect(parseModuleSource).toHaveBeenCalledTimes(3);
  });

  it("rebuilds a malformed record even when it has a matching checksum", async () => {
    const first = await loadModuleIndex(workspace, PATTERN);
    const [filename] = await readdir(cache);
    const file = join(cache, filename!);
    const original = await readFile(file, "utf8");
    const newline = original.indexOf("\n");
    const header = JSON.parse(original.slice(0, newline)) as { key: string; digest: string };
    const row = JSON.parse(original.slice(newline + 1)) as { facts: { symbols?: unknown } };
    delete row.facts.symbols;
    const body = JSON.stringify(row) + "\n";
    await writeFile(file, JSON.stringify({ ...header, digest: byteHash(body) }) + "\n" + body);

    expect(await loadModuleIndex(workspace, PATTERN)).toEqual(first);
    expect(parseModuleSource).toHaveBeenCalledTimes(2);
    expect(await readFile(file, "utf8")).toBe(original);
  });

  it("binds records to the physical workspace even for the same source inode", async () => {
    const other = join(root, "other");
    const otherCache = join(other, ".normproof/cache");
    await mkdir(join(other, "src"), { recursive: true });
    await mkdir(otherCache, { recursive: true });
    await link(source, join(other, "src/a.ts"));
    const first = await loadModuleIndex(workspace, PATTERN);
    const [filename] = await readdir(cache);
    await writeFile(join(otherCache, filename!), await readFile(join(cache, filename!)));

    expect(await loadModuleIndex(other, PATTERN)).toEqual(first);
    expect(parseModuleSource).toHaveBeenCalledTimes(2);
  });

  it("publishes complete files when refreshes run concurrently", async () => {
    const [left, right] = await Promise.all([
      loadModuleIndex(workspace, PATTERN),
      loadModuleIndex(workspace, PATTERN)
    ]);
    expect(left).toEqual(right);
    expect("modules" in left && left.modules.size).toBe(1);
    expect(await readdir(cache)).toEqual([expect.stringMatching(/^modules-[a-f\d]{64}\.jsonl$/)]);
    vi.mocked(parseModuleSource).mockClear();
    expect(await loadModuleIndex(workspace, PATTERN)).toEqual(left);
    expect(parseModuleSource).not.toHaveBeenCalled();
  });

  it("collects fresh facts without using a symbolic link as the cache directory", async () => {
    const outside = join(root, "outside");
    await mkdir(outside);
    await mkdir(join(workspace, ".normproof"));
    await symlink(outside, cache, "dir");

    const result = await loadModuleIndex(workspace, PATTERN);
    expect("modules" in result && result.modules.has("src/a.ts")).toBe(true);
    expect(await readdir(outside)).toEqual([]);
  });
});
