import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

async function json(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(join(process.cwd(), path), "utf8")) as Record<string, unknown>;
}

describe("package boundary", () => {
  it("keeps the package private and exposes only the executable", async () => {
    const metadata = await json("package.json");

    expect(metadata.private).toBe(true);
    expect(metadata.type).toBe("module");
    expect(metadata.engines).toEqual({ node: ">=24" });
    expect(metadata.bin).toEqual({ np: "./dist/adapters/cli-supervisor/np.js" });
    expect(metadata.exports).toEqual({});
    expect(metadata.files).toEqual([
      "dist/",
      "norm-packs/*/profile.json",
      "README.md"
    ]);
    expect(metadata.scripts).toMatchObject({
      "clean:build": "node scripts/clean-build.mjs",
      build: "npm run clean:build && tsc -p tsconfig.build.json && node scripts/prepare-executable.mjs",
      "verify:package-archive": "node --import tsx test/package/package-acceptance.ts --archive-only",
      "verify:package-imports": "node --import tsx test/package/package-acceptance.ts --imports-only",
      "test:package": "node --import tsx test/package/package-acceptance.ts",
      prepack: "npm run build"
    });
    expect(metadata.dependencies).toEqual({
      "@lydell/node-pty": "1.2.0-beta.14"
    });
  });

  it("excludes nested norm-pack documentation from npm archives", async () => {
    const exclusions = await Promise.all([
      "norm-packs/data-analysis-review-v0/.npmignore",
      "norm-packs/paper-writing-review-v0/.npmignore"
    ].map((path) => readFile(join(process.cwd(), path), "utf8")));

    expect(exclusions).toEqual(["README.md\n", "README.md\n"]);
  });

  it("compiles only product TypeScript into a clean native ESM tree", async () => {
    const config = await json("tsconfig.build.json");

    expect(config.extends).toBe("./tsconfig.json");
    expect(config.compilerOptions).toMatchObject({
      rootDir: "src",
      outDir: "dist",
      noEmit: false,
      sourceMap: false,
      declaration: false
    });
    // Every entry a host or a hook invokes must be compiled. An entry that ships only as TypeScript
    // is run through `tsx`, which measured ~380 ms of cold start per invocation — affordable for a
    // command a person types, and not affordable for a gate the host fires on a tool call.
    expect(config.include).toEqual([
      "src/adapters/cli-supervisor/np.ts",
      "src/adapters/sidecar-file/cli.ts",
      "src/adapters/completion-gate/hook.ts",
      "src/adapters/write-gate/hook.ts"
    ]);
    expect(config.exclude).toEqual(["test", "scripts", "dist", "node_modules"]);
  });

  it("uses a thin shebang executable that delegates to the stable command", async () => {
    const source = await readFile(
      join(process.cwd(), "src", "adapters", "cli-supervisor", "np.ts"),
      "utf8"
    );

    expect(source.startsWith("#!/usr/bin/env node\n")).toBe(true);
    expect(source).toContain("runStableCommand");
    expect(source).toContain("process.argv.slice(2)");
    expect(source).toContain("process.cwd()");
    expect(source).toContain("process.exitCode = await runStableCommand");
    expect(source.match(/process\.exitCode\s*=/g)).toHaveLength(1);
    expect(source).not.toMatch(/spawn|AbortController|publication|session lease|signal handler/i);
  });

  it("bounds acceptance subprocesses and settles cleanup through a test-owned process group", async () => {
    const source = await readFile(
      join(process.cwd(), "test", "package", "package-acceptance.ts"),
      "utf8"
    );

    expect(source).toContain("externalCommandDeadlineMs");
    expect(source).toContain("child.wait(input.timeoutMs ?? externalCommandDeadlineMs)");
    expect(source).toContain("detached: true");
    expect(source).toContain("process.kill(-pid, signal)");
    expect(source).toContain("process.kill(-pid, 0)");
    expect(source).toContain("stubborn_group_cleanup");
    expect(source.indexOf("const processSettlements")).toBeLessThan(
      source.indexOf("const workspaceSettlements")
    );
    expect(source).toContain("Promise.allSettled");
    expect(source).toContain("new AggregateError");
  });
});
