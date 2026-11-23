import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

async function json(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(join(process.cwd(), path), "utf8")) as Record<string, unknown>;
}

describe("package boundary", () => {
  it("permits publication and exposes only the executable", async () => {
    const metadata = await json("package.json");

    expect(metadata).not.toHaveProperty("private");
    expect(metadata.license).toBe("MIT");
    expect(metadata.type).toBe("module");
    expect(metadata.engines).toEqual({ node: ">=20.3.0" });
    // One command, and it is the one the product line claims. `np` shipped the terminal supervisor
    // whose transport D2 retired, so a package still declaring it would advertise a surface the
    // direction documents say is not the product.
    expect(metadata.bin).toEqual({ normproof: "./dist/adapters/cli/normproof.js" });
    expect(metadata.exports).toEqual({});
    expect(metadata.files).toEqual([
      "dist/",
      "norm-packs/*/profile.json",
      "README.md",
      "LICENSE"
    ]);
    expect(metadata.scripts).toMatchObject({
      "clean:build": "node scripts/clean-build.mjs",
      build: "npm run clean:build && tsc -p tsconfig.build.json && node scripts/prepare-executable.mjs",
      "verify:package-archive": "node --import tsx test/package/package-acceptance.ts --archive-only",
      "verify:package-imports": "node --import tsx test/package/package-acceptance.ts --imports-only",
      "test:package": "node --import tsx test/package/package-acceptance.ts",
      prepack: "npm run build"
    });
    // The compiler is a pinned, mandatory runtime parser; development tools stay out of consumers.
    expect(metadata.dependencies).toEqual({ typescript: "5.9.3", yaml: "2.8.3" });
    expect(metadata.devDependencies).not.toHaveProperty("typescript");
    expect(metadata.devDependencies).not.toHaveProperty("@lydell/node-pty");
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
    // The protocol server is the fifth entry, and it is here for the same reason as the hooks: a host
    // launches it as a subprocess per session, so a ~380 ms `tsx` cold start is not affordable, and an
    // entry that never compiles is a surface nobody can invoke. It shipped without this line, unreachable
    // from `dist/` and with no caller for its own serve loop, while the implementation map described it as
    // answering hosts that lack hook mechanisms.
    expect(config.include).toEqual([
      "src/adapters/cli/normproof.ts",
      "src/adapters/sidecar-file/cli.ts",
      "src/adapters/completion-gate/hook.ts",
      "src/adapters/write-gate/hook.ts",
      "src/adapters/protocol/stdio-server.ts"
    ]);
    expect(config.exclude).toEqual(["test", "scripts", "dist", "node_modules"]);
  });

  it("uses a thin shebang executable that delegates to each tier's own owner", async () => {
    const source = await readFile(
      join(process.cwd(), "src", "adapters", "cli", "normproof.ts"),
      "utf8"
    );

    expect(source.startsWith("#!/usr/bin/env node\n")).toBe(true);
    expect(source).toContain("runCli");
    expect(source).toContain("process.argv.slice(2)");
    expect(source).toContain("process.cwd()");
    expect(source).toContain("process.exitCode = code");
    // Exactly one place assigns the exit code, so there is one answer to what the process returned.
    // `=(?!=)` excludes the comparison that reads the judge tier's code back, which is not an
    // assignment and must not count as a second owner of the value.
    expect(source.match(/process\.exitCode\s*=(?!=)/g)).toHaveLength(1);
    // No decision of its own, and no process or proof machinery: the entry maps names to owners.
    expect(source).not.toMatch(/spawn|AbortController|publication|session lease|signal handler/i);
    // Every tier is loaded on demand. A static import of the judge would pull the norm engine into a
    // process whose only job may be comparing one path against a glob, and the per-write gate's
    // wall-clock budget is measured rather than assumed.
    expect(source).not.toMatch(/^import \{[^}]*\} from "\.\.\/(?:sidecar-file|write-gate|completion-gate)/m);
    for (const tier of ["../sidecar-file/cli.js", "../write-gate/hook.js", "../completion-gate/hook.js"]) {
      expect(source).toContain(`await import("${tier}")`);
    }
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

  it("keeps sidecar runner pure so bundled hooks and protocol adapters do not pull CLI self-execution", async () => {
    const [runSource, hookSource, stdioSource] = await Promise.all([
      readFile(join(process.cwd(), "src", "adapters", "sidecar-file", "run.ts"), "utf8"),
      readFile(join(process.cwd(), "src", "adapters", "completion-gate", "hook.ts"), "utf8"),
      readFile(join(process.cwd(), "src", "adapters", "protocol", "stdio-server.ts"), "utf8")
    ]);
    expect(runSource).not.toContain("process.argv");
    expect(hookSource).toContain('from "../sidecar-file/run.js"');
    expect(hookSource).not.toContain('from "../sidecar-file/cli.js"');
    expect(stdioSource).toContain('from "../sidecar-file/run.js"');
    expect(stdioSource).not.toContain('from "../sidecar-file/cli.js"');
  });
});
