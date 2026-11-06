import { copyFile, mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { runCompletionGateHook } from "../../src/adapters/completion-gate/hook.js";

function hookIo(input: string, cwd: string, emitResult: boolean) {
  const stdout: string[] = [];
  const stderr: string[] = [];
  return {
    io: {
      stdin: Readable.from([input]) as unknown as NodeJS.ReadStream,
      stdout: { write: (text: string) => void stdout.push(text) },
      stderr: { write: (text: string) => void stderr.push(text) },
      cwd,
      emitResult
    },
    stdout,
    stderr
  };
}

describe("completion gate explicit result adapter", () => {
  it("emits proven explicitly while keeping the legacy allow path silent", async () => {
    const root = process.cwd();
    const explicit = hookIo(JSON.stringify({ cwd: root, stop_hook_active: false }), root, true);
    await runCompletionGateHook(explicit.io);
    expect(JSON.parse(explicit.stdout.join(""))).toMatchObject({
      decision: "allow",
      reasonCode: "proven",
      proofVerdict: "proven",
      runId: "repository-engineering"
    });

    const ordinary = hookIo(JSON.stringify({ cwd: root, stop_hook_active: false }), root, false);
    await runCompletionGateHook(ordinary.io);
    expect(ordinary.stdout).toEqual([]);
  }, 30_000);

  it("emits an actionable block and exposes a re-entry yield", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-completion-gate-test-"));
    await mkdir(join(root, ".normproof"));
    await copyFile(join(process.cwd(), ".normproof", "judge-input.json"), join(root, ".normproof", "judge-input.json"));
    const manifest = JSON.parse(await readFile(join(process.cwd(), ".normproof", "evidence-manifest.json"), "utf8")) as {
      workspace: string;
      entries: Array<{ source: { path?: string } }>;
    };
    manifest.workspace = ".";
    manifest.entries[0]!.source.path = "missing-agents.md";
    await writeFile(join(root, ".normproof", "evidence-manifest.json"), JSON.stringify(manifest), "utf8");
    try {
      const explicit = hookIo(JSON.stringify({ cwd: root, stop_hook_active: false }), root, true);
      await runCompletionGateHook(explicit.io);
      expect(JSON.parse(explicit.stdout.join(""))).toMatchObject({
        decision: "block",
        reasonCode: "actionable_gap",
        proofVerdict: "not_proven",
        evidenceIdentity: expect.arrayContaining(["agent_invariants"])
      });

      const ordinary = hookIo(JSON.stringify({ cwd: root, stop_hook_active: false }), root, false);
      await runCompletionGateHook(ordinary.io);
      expect(JSON.parse(ordinary.stdout.join(""))).toMatchObject({ decision: "block", reason: expect.stringContaining("blocking obligations are still open") });

      const reentrant = hookIo(JSON.stringify({ cwd: root, stop_hook_active: true }), root, true);
      await runCompletionGateHook(reentrant.io);
      expect(JSON.parse(reentrant.stdout.join(""))).toMatchObject({
        decision: "allow",
        reasonCode: "already_blocked_once",
        proofVerdict: "not_reported"
      });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }, 30_000);

  it("reports not_configured explicitly and keeps the default path silent", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-completion-gate-test-"));
    try {
      const explicit = hookIo(JSON.stringify({ cwd: root, stop_hook_active: false }), root, true);
      await runCompletionGateHook(explicit.io);
      expect(JSON.parse(explicit.stdout.join(""))).toMatchObject({
        decision: "unsupported",
        reasonCode: "not_configured",
        proofVerdict: "not_reported",
        evidenceIdentity: ["unspecified"]
      });

      const ordinary = hookIo(JSON.stringify({ cwd: root, stop_hook_active: false }), root, false);
      await runCompletionGateHook(ordinary.io);
      expect(ordinary.stdout).toEqual([]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("distinguishes invalid JSON from a parseable payload that cannot be judged", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-completion-gate-test-"));
    try {
      await mkdir(join(root, ".normproof"));
      await writeFile(join(root, ".normproof", "judge-input.json"), "{}\n", "utf8");

      const invalid = hookIo("not json", root, true);
      await runCompletionGateHook(invalid.io);
      expect(JSON.parse(invalid.stdout.join(""))).toMatchObject({
        decision: "unsupported",
        reasonCode: "invalid_input",
        proofVerdict: "not_reported"
      });

      // No cwd exercises the existing fallback to the hook process workspace. The input parses,
      // but the malformed judge input produces a null verdict and therefore an explicit unknown.
      const unjudgeable = hookIo(JSON.stringify({ stop_hook_active: false }), root, true);
      await runCompletionGateHook(unjudgeable.io);
      expect(JSON.parse(unjudgeable.stdout.join(""))).toMatchObject({
        decision: "unknown",
        reasonCode: "could_not_judge",
        proofVerdict: "not_reported"
      });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
