import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const CLEAN_TS_FILE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*\.ts$/;
const FORBIDDEN_WORDING_CODE_POINTS = [
  [100, 101, 118, 101, 108, 111, 112, 109, 101, 110, 116, 45, 111, 110, 108, 121],
  [114, 111, 117, 116, 101],
  [21442, 32771],
  [23398, 20064],
  [20854, 20182, 20179, 24211, 21517]
] as const;
const FORBIDDEN_WORDING = FORBIDDEN_WORDING_CODE_POINTS.map((codePoints) => String.fromCodePoint(...codePoints));
const WORDING_SCAN_EXTENSIONS = new Set([".json", ".jsonl", ".md", ".patch", ".porcelain", ".ts", ".txt"]);
const WORDING_SCAN_EXCLUDED_PATHS = new Set([
  "test/benchmark/report.md",
  "test/benchmark/summary.json",
  "test/benchmark/cross-domain/report.md",
  "test/benchmark/cross-domain/summary.json"
]);

async function trackedTsFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(async (entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? trackedTsFiles(path) : path.endsWith(".ts") ? [path] : [];
  }))).flat();
}

async function scanTextFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(async (entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return scanTextFiles(path);
    const extension = entry.name.includes(".") ? `.${entry.name.split(".").at(-1) ?? ""}` : "";
    return WORDING_SCAN_EXCLUDED_PATHS.has(path.replaceAll("\\", "/")) || !WORDING_SCAN_EXTENSIONS.has(extension) ? [] : [path];
  }))).flat();
}

describe("repository boundaries", () => {
  /**
   * Ordering that reaches a durable artifact must not depend on the host's locale.
   */
  it("orders proof-critical output by code unit rather than by locale", async () => {
    const proofCritical = [
      ...(await trackedTsFiles("src/core")),
      ...(await trackedTsFiles("src/engine/proof")),
      ...(await trackedTsFiles("src/contracts/proof")),
      ...(await trackedTsFiles("src/adapters/sidecar-file"))
    ];
    expect(proofCritical.length).toBeGreaterThan(0);

    for (const file of proofCritical) {
      const source = await readFile(file, "utf8");
      expect(source.includes("localeCompare"), `${file} must order by code unit, not by locale`).toBe(false);
    }
  });

  it("keeps one owner for the glob translation the judge and the gate share", async () => {
    const definitions: string[] = [];
    for (const file of await trackedTsFiles("src")) {
      const source = await readFile(file, "utf8");
      if (/function\s+glob(?:Pattern)?ToRegExp\b/.test(source)) definitions.push(file);
    }

    expect(definitions).toEqual(["src/utils/glob-pattern.ts"]);
  });

  it("keeps static imports before executable declarations", async () => {
    for (const file of await trackedTsFiles("src")) {
      const source = await readFile(file, "utf8");
      const firstExecutable = source.search(/^[ \t]*(?:export\s+)?(?:async\s+)?(?:abstract\s+)?(?:function|class|enum|const|let|var)\b/m);
      if (firstExecutable < 0) continue;
      for (const match of source.matchAll(/^[ \t]*import\b/gm)) {
        expect(match.index, `${file} must keep imports at the module header`).toBeLessThan(firstExecutable);
      }
    }
  });

  it("keeps source and test filenames and wording within the repository guard", async () => {
    const files = [...(await trackedTsFiles("src")), ...(await trackedTsFiles("test"))];
    for (const file of files) {
      const name = file.split("/").at(-1) ?? "";
      expect(CLEAN_TS_FILE_NAME.test(name), `${file} must use short lowercase kebab-case`).toBe(true);
    }

    for (const file of ["STRUCTURE.md", ...(await scanTextFiles("src")), ...(await scanTextFiles("test"))]) {
      const source = await readFile(file, "utf8");
      for (const forbidden of FORBIDDEN_WORDING) expect(source.includes(forbidden), `${file} must not contain reserved wording`).toBe(false);
    }
  });
});
