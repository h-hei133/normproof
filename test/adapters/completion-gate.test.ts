import { copyFile, mkdtemp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { describe, expect, it } from "vitest";
import { runCompletionGateHook } from "../../src/adapters/completion-gate/hook.js";
import {
  advanceCompletionProgress,
  readCompletionProgress,
  startCompletionProgress
} from "../../src/adapters/completion-gate/progress.js";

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

async function convergenceWorkspace(root: string, graph = false) {
  const configuration = join(root, ".normproof");
  const pack = join(configuration, "norm-packs", "completion-test");
  await mkdir(pack, { recursive: true });
  const ids = ["alpha", "beta", "gamma", "delta"];
  const rules = ids.map(id => ({
    id: `needs_${id}`, title: `Capture ${id}`, source: "completion-test", type: "evidence",
    severity: "blocking", requiredWhen: { kind: "always" }, requiredEvidence: [id],
    requiredAuthority: "A0", expression: { kind: "present", evidenceId: id }
  }));
  const graphRules = [
    { id: "a_cycle", expression: { kind: "acyclic", evidenceId: "graph" } },
    { id: "z_resolves", expression: { kind: "none", evidenceId: "graph", matches: "unresolved: */**" } }
  ].map(rule => ({
    ...rule, title: rule.id, source: "completion-test", type: "evidence", severity: "blocking",
    requiredWhen: { kind: "always" }, requiredEvidence: ["graph"], requiredAuthority: "A0"
  }));
  await writeFile(join(pack, "profile.json"), JSON.stringify({
    id: "completion-test", version: "1", name: "Completion", domain: "software", description: "Completion",
    obligationTemplates: graph ? graphRules : rules
  }));
  await writeFile(join(configuration, "judge-input.json"), JSON.stringify({
    runId: "completion-run", taskText: "Judge declared evidence.", taskAllowsMutation: false, evidences: {},
    taskManifest: { version: "0.5", taskId: "completion-run", normProfile: "completion-test", mode: "read_only",
      goal: "Judge declared evidence.", workspace: ".", allowsMutation: false,
      verification: { required: false, commands: [] } }
  }));
  await writeFile(join(configuration, "evidence-manifest.json"), JSON.stringify({
    version: "0.1.0", workspace: "..",
    entries: graph ? [{ id: "graph", source: { kind: "module-graph", pattern: "src/**/*.ts" } }]
      : ids.map(id => ({ id, source: { kind: "file", path: `${id}.txt` } }))
  }));
}

async function stop(root: string, sessionId: string, active: boolean, advertiseRepair = true) {
  const { io, stdout } = hookIo(JSON.stringify({
    cwd: root, session_id: sessionId, stop_hook_active: active,
    ...(advertiseRepair ? { stop_repair_protocol: 1 } : {})
  }), root, true);
  await runCompletionGateHook(io);
  return JSON.parse(stdout.join(""));
}

describe("completion gate repair convergence", () => {
  it("blocks only when the current scoped gap set shrinks and stops at three blocks", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-repair-test-"));
    try {
      await convergenceWorkspace(root);
      const initial = await stop(root, "main-session", false);
      expect(initial).toMatchObject({ decision: "block", reasonCode: "actionable_gap" });
      expect(initial.stopRepair).toMatchObject({ version: 1, round: 1, maxRounds: 3,
        chainId: expect.stringMatching(/^[a-f0-9]{64}$/), progressDigest: expect.stringMatching(/^[a-f0-9]{64}$/) });
      const unnegotiated = await stop(root, "legacy-session", false, false);
      expect(unnegotiated).toMatchObject({ decision: "block" });
      expect(unnegotiated).not.toHaveProperty("stopRepair");
      expect(initial.reason).toContain("location: alpha.txt");
      expect(initial.reason).toContain("next:");
      expect(initial.reason).toContain("and 1 more open blocking obligation");

      await writeFile(join(root, "alpha.txt"), "captured");
      expect(await stop(root, "other-session", true)).toMatchObject({
        decision: "allow", reasonCode: "already_blocked_once", proofVerdict: "not_reported"
      });
      const second = await stop(root, "main-session", true);
      expect(second).toMatchObject({ decision: "block", stopRepair: { chainId: initial.stopRepair.chainId, round: 2, maxRounds: 3 } });
      await writeFile(join(root, "beta.txt"), "captured");
      const third = await stop(root, "main-session", true);
      expect(third).toMatchObject({ decision: "block", stopRepair: { chainId: initial.stopRepair.chainId, round: 3, maxRounds: 3 } });
      expect(new Set([initial, second, third].map(value => value.stopRepair.progressDigest)).size).toBe(3);
      await writeFile(join(root, "gamma.txt"), "captured");
      const yielded = await stop(root, "main-session", true);
      expect(yielded).toMatchObject({
        decision: "allow", reasonCode: "already_blocked_once", proofVerdict: "not_reported"
      });
      expect(yielded).not.toHaveProperty("stopRepair");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("does not advertise a repair round when the workspace cannot record one", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-repair-test-"));
    try {
      await convergenceWorkspace(root);
      await writeFile(join(root, ".normproof", "cache"), "Unavailable cache directory.");
      const initial = await stop(root, "cache-unavailable", false);
      expect(initial).toMatchObject({ decision: "block" });
      expect(initial).not.toHaveProperty("stopRepair");
      expect(await stop(root, "cache-unavailable", true)).toMatchObject({ decision: "allow", reasonCode: "already_blocked_once" });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("terminates an unchanged chain and does not reuse it after a later edit", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-repair-test-"));
    try {
      await convergenceWorkspace(root);
      expect(await stop(root, "session", false)).toMatchObject({ decision: "block" });
      expect(await stop(root, "session", true)).toMatchObject({ decision: "allow", reasonCode: "already_blocked_once" });
      await writeFile(join(root, "alpha.txt"), "captured");
      expect(await stop(root, "session", true)).toMatchObject({ decision: "allow", reasonCode: "already_blocked_once" });
      expect(await stop(root, "session", false)).toMatchObject({ decision: "block" });
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("admits only one concurrent claim for the same continuation", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-repair-test-"));
    try {
      const next = { scope: "0".repeat(64), gaps: ["1".repeat(64)] };
      await startCompletionProgress(root, "session", { ...next, gaps: [...next.gaps, "2".repeat(64)] });
      const previous = await readCompletionProgress(root, "session");
      expect(previous?.blocks).toBe(1);
      const results = await Promise.all([
        advanceCompletionProgress(root, "session", previous!, next),
        advanceCompletionProgress(root, "session", previous!, next)
      ]);
      expect(results.filter(result => result)).toHaveLength(1);
      expect(await readCompletionProgress(root, "session")).toMatchObject({ blocks: 2, progress: next });
      const cache = join(root, ".normproof", "cache");
      const records = await readdir(cache);
      expect(records).toHaveLength(2);
      expect(records.every(name => name.endsWith(".json") && !name.includes("session"))).toBe(true);
      for (const name of records) {
        const text = await readFile(join(cache, name), "utf8");
        expect(Buffer.byteLength(text)).toBeLessThan(512);
        expect(text).not.toContain("session");
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("prioritizes unresolved imports ahead of cycles and reports their precise graph witnesses", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-repair-test-"));
    try {
      await convergenceWorkspace(root, true);
      await mkdir(join(root, "src"));
      await writeFile(join(root, "src", "a.ts"), "import './b.js';\nimport './missing.js';");
      await writeFile(join(root, "src", "b.ts"), "import './a.js';");
      const blocked = await stop(root, "session", false);
      expect(blocked).toMatchObject({ decision: "block" });
      expect(blocked.reason.indexOf("- z_resolves:")).toBeLessThan(blocked.reason.indexOf("- a_cycle:"));
      expect(blocked.reason).toContain("location: src/a.ts -> ./missing.js");
      expect(blocked.reason).toContain("Correct the reported specifier");
      expect(blocked.reason).toContain("value edge:");
      expect(blocked.reason).toContain("Remove a dependency on the reported cycle");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
