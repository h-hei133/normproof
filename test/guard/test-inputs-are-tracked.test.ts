import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

/**
 * No test may read an input that is not in the repository.
 *
 * This guard exists because a test read `.normproof/out/ledger.json` — a judgement artifact this repository
 * generates and `.gitignore` excludes. It passed locally, where the file happened to be present from an earlier
 * `judge:self`, and failed on a clean clone with `ENOENT`. A green local suite over a git-ignored input is a
 * false pass, and the rule it breaks is written at the top of every goal this project has had: self-graded
 * success is not proof. Reading a tracked fixture instead is the fix; this test is what makes the class fail
 * once rather than each time somebody rediscovers it.
 *
 * The check is deliberately narrow, and the narrowing is load-bearing. It looks only at literals passed
 * directly to a read call — `readFile`, `readFileSync`, `readJson` and friends — and asks git whether that path
 * is ignored. A first version scanned every path-shaped literal and flagged three innocents: a directory the
 * benchmark *writes*, a path named in a comment, and the compiled output the experiment harness deliberately
 * points at. Distinguishing a read from a mention is the whole content of this guard; a constructed path, a
 * temporary directory, and a path that does not exist remain outside what a literal scan can judge.
 */

const ROOT = join(import.meta.dirname, "../..");

async function testFiles(directory: string): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) found.push(...await testFiles(path));
    else if (entry.name.endsWith(".ts")) found.push(path);
  }
  return found;
}

describe("test inputs are tracked", () => {
  it("reads no git-ignored path from any test file", async () => {
    const files = await testFiles(join(ROOT, "test"));
    const candidates = new Map<string, string[]>();

    for (const file of files) {
      const source = await readFile(file, "utf8");
      // A literal that is the first argument of a read call, optionally wrapped in one `join(...)`.
      const readCall = /\b(?:readFile|readFileSync|readJson|readJsonFile|readdir|readdirSync|access|accessSync)\s*\(\s*(?:join\s*\(\s*)?["'`]([A-Za-z._][A-Za-z0-9._/-]*\/[A-Za-z0-9._/-]+)["'`]/g;
      for (const match of source.matchAll(readCall)) {
        const candidate = match[1];
        if (candidate === undefined || candidate.startsWith("node:") || candidate.includes("://")) continue;
        const owners = candidates.get(candidate) ?? [];
        owners.push(relative(ROOT, file));
        candidates.set(candidate, owners);
      }
    }

    // Only paths that actually exist can be judged: a literal naming nothing is not an input.
    const existing = [...candidates.keys()].filter((candidate) => {
      const probe = spawnSync("test", ["-e", join(ROOT, candidate)], { cwd: ROOT });
      return probe.status === 0;
    });
    expect(existing.length, "the literal scan found no existing paths at all, so it is not checking anything")
      .toBeGreaterThan(3);

    const ignored = spawnSync("git", ["check-ignore", "--stdin"], {
      cwd: ROOT,
      input: existing.join("\n"),
      encoding: "utf8"
    });
    const offenders = (ignored.stdout ?? "").split("\n").map((line) => line.trim()).filter((line) => line.length > 0);

    const detail = offenders.map((path) => `${path} <- ${(candidates.get(path) ?? []).join(", ")}`).join("; ");
    expect(offenders, `tests read git-ignored inputs: ${detail}`).toEqual([]);
  });
});
