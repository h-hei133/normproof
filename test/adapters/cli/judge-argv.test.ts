import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { resolveJudgeArgv } from "../../../src/adapters/cli/judge-argv.js";
import { SIDECAR_VALUE_FLAGS } from "../../../src/adapters/sidecar-file/cli.js";
import { WORKSPACE_CONFIG_PATHS } from "../../../src/contracts/base/workspace-config.js";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

/**
 * `normproof judge` fills in the workspace's generated configuration only when the caller supplied no
 * positional argument of their own, because a caller who names an input document means that document.
 *
 * It decided that by asking whether any argument lacked a `--` prefix — which classified the *value* of
 * `--fail-on advisory` as an input document. The configuration was then never filled in, the sidecar
 * received one positional instead of two, and the command exited 1 with the internal entry's usage text.
 * Every value-taking flag was unreachable from the installed command that way, and `--format sarif` had been
 * unreachable since it shipped: two rounds of work on the "an advisory verdict reads as green in continuous
 * integration" problem produced two mitigations and neither could be invoked.
 *
 * Nothing caught it because every existing test drives `runSidecarCli` directly, where the positionals are
 * always supplied. These cases drive the resolver a person's arguments actually pass through.
 */

const roots = new Set<string>();

afterEach(async () => {
  for (const root of roots) await rm(root, { recursive: true, force: true });
  roots.clear();
});

async function configuredWorkspace(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "judge-argv-"));
  roots.add(root);
  await mkdir(join(root, ".normproof"), { recursive: true });
  await writeFile(join(root, WORKSPACE_CONFIG_PATHS.judgeInput), "{}", "utf8");
  await writeFile(join(root, WORKSPACE_CONFIG_PATHS.evidenceManifest), "{}", "utf8");
  return root;
}

describe("judge argument resolution", () => {
  it("explains exit policies in help without requiring workspace configuration", async () => {
    const cwd = await mkdtemp(join(tmpdir(), "judge-help-"));
    roots.add(cwd);
    const result = spawnSync(process.execPath, [
      "--import", resolve("node_modules/tsx/dist/loader.mjs"),
      resolve("src/adapters/cli/normproof.ts"), "judge", "--help"
    ], { cwd, encoding: "utf8", timeout: 15_000 });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("--fail-on blocking");
    expect(result.stdout).toContain("--fail-on advisory");
    expect(result.stdout).toContain("Observation");
    expect(result.stdout).toContain("not a release gate");
    expect(result.stdout).toContain("1 = could not judge");
  });

  it("fills in the generated configuration for a bare invocation", async () => {
    const cwd = await configuredWorkspace();
    const resolved = await resolveJudgeArgv({ argv: [], cwd });
    expect("argv" in resolved).toBe(true);
    if (!("argv" in resolved)) return;
    expect(resolved.argv[0]).toBe(join(cwd, WORKSPACE_CONFIG_PATHS.judgeInput));
    expect(resolved.argv[1]).toBe(join(cwd, WORKSPACE_CONFIG_PATHS.outputDir));
  });

  it("still fills it in when the only arguments are a value-taking flag and its value", async () => {
    const cwd = await configuredWorkspace();
    // Every flag the sidecar declares as value-taking, exercised through the vocabulary it owns rather than
    // a list restated here — a flag added there without being handled here fails this test.
    for (const flag of SIDECAR_VALUE_FLAGS) {
      const value = flag === "--fail-on" ? "advisory" : flag === "--format" ? "sarif" : join(cwd, "manifest.json");
      const resolved = await resolveJudgeArgv({ argv: [flag, value], cwd });
      expect("argv" in resolved, `${flag} was treated as a positional`).toBe(true);
      if (!("argv" in resolved)) continue;
      expect(resolved.argv[0], `${flag} suppressed the generated input document`)
        .toBe(join(cwd, WORKSPACE_CONFIG_PATHS.judgeInput));
      expect(resolved.argv, `${flag} did not reach the entry`).toContain(flag);
      expect(resolved.argv).toContain(value);
    }
  });

  it("fills it in for a valueless flag too", async () => {
    const cwd = await configuredWorkspace();
    const resolved = await resolveJudgeArgv({ argv: ["--with-audit-artifacts"], cwd });
    expect("argv" in resolved).toBe(true);
    if (!("argv" in resolved)) return;
    expect(resolved.argv[0]).toBe(join(cwd, WORKSPACE_CONFIG_PATHS.judgeInput));
  });

  it("leaves an explicit positional alone, flags or not", async () => {
    const cwd = await configuredWorkspace();
    const explicit = ["given-input.json", "given-out", "--fail-on", "advisory"];
    const resolved = await resolveJudgeArgv({ argv: explicit, cwd });
    expect("argv" in resolved).toBe(true);
    if (!("argv" in resolved)) return;
    // A caller who names a document means that document; redirecting would judge something else.
    expect(resolved.argv).toEqual(explicit);
  });

  it("reports the missing configuration rather than resolving half of it", async () => {
    const empty = await mkdtemp(join(tmpdir(), "judge-argv-empty-"));
    roots.add(empty);
    const resolved = await resolveJudgeArgv({ argv: ["--fail-on", "advisory"], cwd: empty });
    expect("failure" in resolved).toBe(true);
    if (!("failure" in resolved)) return;
    expect(resolved.failure).toContain("normproof init");
  });
});
