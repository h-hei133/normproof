import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { collectEvidence } from "../../src/adapters/sidecar-file/evidence-collector.js";
import { readWorkspacePackages } from "../../src/adapters/sidecar-file/workspace/exports.js";
import { isWorkspaceSourceCondition } from "../../src/contracts/base/workspace-config.js";
import { validateEvidenceManifest } from "../../src/contracts/sidecar/evidence-manifest-contracts.js";

const roots: string[] = [];
const observation = () => ({ sources: Object.create(null), paths: [], limits: {} });
const declarations = JSON.stringify({
  name: "@fixture/library",
  exports: { ".": { types: "./api.d.ts", "source-check": "./source.ts", default: "./dist/index.js" } }
});

afterEach(async () => {
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true });
});

async function put(root: string, path: string, text: string): Promise<void> {
  const target = join(root, path);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, text);
}

async function fixture(files: Record<string, string> = {}): Promise<string> {
  const temporary = resolve(".tmp");
  await mkdir(temporary, { recursive: true });
  const root = await mkdtemp(join(temporary, "workspace-exports-"));
  roots.push(root);
  for (const [path, text] of Object.entries({
    "package.json": JSON.stringify({ workspaces: ["packages/library"] }),
    "packages/library/package.json": declarations,
    "packages/library/api.d.ts": "export interface OnlyType { size: number }",
    "packages/library/source.ts": "export const value = 1;",
    "packages/library/private.ts": "export const hidden = 1;",
    ...files
  })) await put(root, path, text);
  return root;
}

function collect(root: string, workspaceSourceCondition?: string, tsconfigPath?: string) {
  return collectEvidence(validateEvidenceManifest({
    version: "0.1.0", workspace: ".", entries: [
      {
        id: "graph",
        source: {
          kind: "module-graph",
          pattern: "packages/**/*.ts",
          checkExports: true,
          ...(workspaceSourceCondition !== undefined ? { workspaceSourceCondition } : {}),
          ...(tsconfigPath !== undefined ? { tsconfigPath } : {})
        }
      }
    ]
  }), root);
}

function graphListing(captured: Awaited<ReturnType<typeof collect>>): string {
  const pointer = captured.evidences.graph!;
  expect(pointer.present, pointer.error ?? "Graph collection did not produce evidence").toBe(true);
  expect(captured.fileSetListings.graph, "Graph evidence has no listing").toBeDefined();
  return captured.fileSetListings.graph!;
}

describe("workspace exports in cold graph collection", () => {
  it("uses package.json declarations when pnpm configuration has no packages property", async () => {
    const root = await fixture({
      "pnpm-workspace.yaml": "overrides:\n  fixture: 1.0.0\n",
      "packages/host/index.ts": 'import { value } from "@fixture/library";'
    });
    expect(graphListing(await collect(root, "source-check"))).toContain("packages/host/index.ts -> packages/library/source.ts");
  });

  it("requires members when the configuration explicitly opts into workspace packages", async () => {
    const root = await fixture({ "package.json": "{}", "pnpm-workspace.yaml": "allowBuilds: {}\n" });
    expect(await readWorkspacePackages(root, undefined, observation(), { scope: true })).toEqual({
      failure: "missing: configured workspace package declarations are absent"
    });
  });

  it.each(["packages: wrong\n", "packages: null\n", "allowBuilds: &base {}\noverrides: *base\n", "packages: [\n"])(
    "rejects malformed or aliased pnpm configuration (%s)", async yaml => {
      const root = await fixture({ "pnpm-workspace.yaml": yaml });
      expect((await collect(root, "source-check")).evidences.graph.error).toMatch(/^(?:invalid|unsupported): pnpm workspace manifest/);
    }
  );

  it.each(["@scope/../source", "@scope//source", "@scope/source\n", "@scope/a..b", "types", "default", `@scope/${"a".repeat(64)}`])(
    "rejects unsafe or reserved source conditions (%j)", condition => {
      expect(isWorkspaceSourceCondition(condition)).toBe(false);
    }
  );

  it("preserves root imports for a condition-only configuration with no workspace members", async () => {
    const root = await fixture({
      "package.json": JSON.stringify({ workspaces: [], imports: { "#entry": "./packages/library/source.ts" } }),
      "packages/host/main.ts": 'export { value } from "#entry";'
    });
    expect(graphListing(await collect(root, "source-check"))).toContain("packages/host/main.ts -> packages/library/source.ts");
  });

  it("resolves declared type and value targets independently through re-exports", async () => {
    const root = await fixture({
      "packages/host/types.ts": 'export type { OnlyType } from "@fixture/library";',
      "packages/host/value.ts": 'export { value } from "@fixture/library";',
      "packages/host/main.ts": 'import type { OnlyType } from "./types.js"; import { value } from "./value.js";',
    });
    const cold = await collect(root, "source-check");
    const listing = graphListing(cold);
    expect(listing).toContain("packages/host/types.ts -> type-only -> packages/library/api.d.ts");
    expect(listing).toContain("packages/host/value.ts -> packages/library/source.ts");
    expect(listing).not.toContain("unresolved:");
    expect(await collect(root, "source-check")).toEqual(cold);
    const unconfigured = await collect(root);
    expect(unconfigured.evidences.graph.error).toMatch(/^unsupported: export references/);
  });

  it("leaves known private paths and missing symbols visible, while unknown imports stay external", async () => {
    const root = await fixture({
      "packages/host/index.ts": [
        'import { OnlyType } from "@fixture/library";',
        'import { hidden } from "@fixture/library/private";',
        'import { external } from "@fixture/external";'
      ].join("\n")
    });
    const captured = await collect(root, "source-check");
    const listing = graphListing(captured);
    expect(listing).toContain("unresolved: packages/host/index.ts -> @fixture/library#OnlyType");
    expect(listing).toContain("unresolved: packages/host/index.ts -> @fixture/library/private");
    expect(listing).not.toContain("@fixture/external");
  });

  it("does not admit a source entry that leaves the package or falls back to generated output", async () => {
    const root = await fixture({
      "packages/host/index.ts": 'import "@fixture/library";',
      "packages/library/package.json": JSON.stringify({
        name: "@fixture/library",
        exports: { ".": { "source-check": "./../host/index.ts", default: "./source.ts" } }
      })
    });
    const captured = await collect(root, "source-check");
    expect(graphListing(captured)).toBe("unresolved: packages/host/index.ts -> @fixture/library\n");
  });

  it("reports a missing type entry even when the same import has a valid value entry", async () => {
    const root = await fixture({
      "packages/host/index.ts": 'import { type OnlyType, value } from "@fixture/library";',
      "packages/library/package.json": JSON.stringify({
        name: "@fixture/library",
        exports: { ".": { types: "./missing.d.ts", "source-check": "./source.ts" } }
      })
    });
    const captured = await collect(root, "source-check");
    const listing = graphListing(captured);
    expect(listing).toContain("packages/host/index.ts -> packages/library/source.ts");
    expect(listing).toContain("unresolved: packages/host/index.ts -> @fixture/library#OnlyType");
  });

  it("expands single-level workspace globs and rejects cross-package relative boundary bypasses", async () => {
    const root = await fixture({
      "package.json": JSON.stringify({ workspaces: ["packages/*"] }),
      "packages/host/package.json": JSON.stringify({ name: "@fixture/host", exports: { ".": "./index.ts" } }),
      "packages/host/index.ts": [
        'import { value } from "@fixture/library";',
        'import { local } from "./local.js";',
        'import { hidden } from "../library/private.js";',
        "export const sum = value + local + hidden;"
      ].join("\n"),
      "packages/host/local.ts": "export const local = 2;",
      "packages/notes/README.md": "ignored non-package directory"
    });
    const captured = await collect(root, "source-check");
    const listing = graphListing(captured);
    expect(listing).toContain("packages/host/index.ts -> packages/library/source.ts");
    expect(listing).toContain("packages/host/index.ts -> packages/host/local.ts");
    expect(listing).toContain("unresolved: packages/host/index.ts -> ../library/private.js");
  });

  it("selects the root and overlapping nested globs with ordered exclusions", async () => {
    const root = await fixture({
      "package.json": JSON.stringify({ name: "@fixture/root", exports: "./packages/root.ts", imports: { "#entry": "./packages/root.ts" } }),
      "pnpm-workspace.yaml": 'packages: [".", "packages/*", "packages/**/*", "!packages/.examples/**", "packages/.*/*", "!packages/archive/**", "packages/archive/kept"]',
      "packages/root.ts": 'export { value } from "@fixture/library";',
      "packages/use.ts": 'export { value } from "#entry";',
      "packages/.examples/view/package.json": '{"name":"@fixture/view","exports":"./index.ts"}',
      "packages/.examples/view/index.ts": 'export { value } from "@fixture/root";',
      "packages/nested/deep/feature/package.json": '{"name":"@fixture/feature"}',
      "packages/archive/kept/package.json": '{"name":"@fixture/kept"}',
      "packages/archive/removed/package.json": '{"name":"@fixture/removed"}',
      "packages/node_modules/external/package.json": '{"name":"@fixture/external"}'
    });
    const result = await readWorkspacePackages(root, "source-check", observation(), { scope: true });
    expect(result).toHaveProperty("packages");
    if (!("packages" in result)) throw new Error(result.failure);
    expect([...result.packages.keys()].sort()).toEqual([
      "@fixture/feature", "@fixture/kept", "@fixture/library", "@fixture/root", "@fixture/view"
    ]);
    const listing = graphListing(await collect(root, "source-check"));
    expect(listing).toContain("packages/.examples/view/index.ts -> packages/root.ts");
    expect(listing).toContain("packages/use.ts -> packages/root.ts");
    expect(listing).not.toContain("unresolved:");
  });

  it("discovers packages introduced by a nested candidate overlay and removes deleted manifests", async () => {
    const root = await fixture({ "package.json": '{"workspaces":["packages/**"]}' });
    const result = await readWorkspacePackages(root, undefined, observation(), { scope: true, overlay: new Map([
      ["packages/library/package.json", null],
      ["packages/nested/new/package.json", '{"name":"@fixture/new"}']
    ]) });
    expect(result).toHaveProperty("packages.roots", ["packages/nested/new"]);
  });

  it.each(["../outside", "packages/../**", "!/outside", "C:/outside/*", "packages/***", "packages//**"])(
    "rejects an unsafe or unsupported workspace declaration (%s)", async pattern => {
      const root = await fixture({ "package.json": JSON.stringify({ workspaces: [pattern] }) });
      expect(await readWorkspacePackages(root, undefined, observation(), { discover: true }))
        .toMatchObject({ failure: expect.stringMatching(/^unsupported: workspace package declarations/) });
    }
  );

  it.each([{ declarations: ["!packages/**"] }, { declarations: ["packages/**", "!packages/**"] }])(
    "rejects declarations without members (%j)", async ({ declarations }) => {
      const root = await fixture({ "package.json": JSON.stringify({ workspaces: declarations }) });
      expect(await readWorkspacePackages(root, undefined, observation(), { scope: true }))
        .toEqual({ failure: "missing: workspace package declarations select no members" });
    }
  );

  it.each(["packages/**", "packages/linked/*"])("rejects linked directories during expansion of %s", async pattern => {
    const root = await fixture({ "package.json": JSON.stringify({ workspaces: [pattern] }) });
    await symlink("library", join(root, "packages/linked"), "dir");
    expect(await readWorkspacePackages(root, undefined, observation(), { scope: true }))
      .toMatchObject({ failure: expect.stringMatching(/^denied: workspace glob/) });
  });

  it("ignores linked assets while rejecting a linked package manifest", async () => {
    const root = await fixture({ "package.json": '{"workspaces":["packages/**"]}' });
    await mkdir(join(root, "packages/linked"), { recursive: true });
    await symlink("../library/source.ts", join(root, "packages/linked/source.js"));
    expect(await readWorkspacePackages(root, "source-check", observation(), { scope: true })).toHaveProperty("packages");

    await symlink("../library/package.json", join(root, "packages/linked/package.json"));
    expect(await readWorkspacePackages(root, "source-check", observation(), { scope: true }))
      .toEqual({ failure: "denied: workspace package manifest must be an ordinary file" });
  });

  it("bounds entries across recursive workspace directories", async () => {
    const root = await fixture({ "package.json": '{"workspaces":["packages/**"]}' });
    const large = join(root, "packages", "large");
    await mkdir(large);
    for (let offset = 0; offset < 4097; offset += 64) {
      await Promise.all(Array.from({ length: Math.min(64, 4097 - offset) }, (_, index) => writeFile(join(large, `entry-${offset + index}`), "")));
    }
    expect(await readWorkspacePackages(root, undefined, observation(), { scope: true })).toEqual({
      failure: "oversized: workspace glob exceeds directory-entry ceiling"
    });
  });

  it("bounds members even when declarations subsequently exclude them", async () => {
    const root = await fixture({ "package.json": '{"workspaces":["packages/**","!packages/candidate/**"]}' });
    const overlay = new Map(Array.from({ length: 256 }, (_, index) => [
      `packages/candidate/member-${index}/package.json`, JSON.stringify({ name: `@fixture/member-${index}` })
    ]));
    expect(await readWorkspacePackages(root, undefined, observation(), { scope: true, overlay })).toEqual({
      failure: "oversized: workspace package count exceeds its ceiling"
    });
  });

  it("resolves package #imports within the owning package and keeps unmapped # aliases unresolved", async () => {
    const root = await fixture({
      "package.json": JSON.stringify({ workspaces: ["packages/*"] }),
      "packages/library/package.json": JSON.stringify({
        name: "@fixture/library",
        exports: { ".": { "source-check": "./source.ts" } },
        imports: {
          "#internal": "./private.ts",
          "#helpers/*": "./helpers/*.ts"
        }
      }),
      "packages/library/helpers/math.ts": "export const doubled = 2;",
      "packages/library/source.ts": [
        'import { hidden } from "#internal";',
        'import { doubled } from "#helpers/math";',
        'import { missing } from "#unknown";',
        "export const value = hidden + doubled + missing;"
      ].join("\n"),
      "packages/host/package.json": JSON.stringify({ name: "@fixture/host", exports: { ".": "./index.ts" } }),
      "packages/host/index.ts": 'import { hidden } from "#internal";\nexport const leaked = hidden;'
    });
    const captured = await collect(root, "source-check");
    const listing = graphListing(captured);
    expect(listing).toContain("packages/library/source.ts -> packages/library/private.ts");
    expect(listing).toContain("packages/library/source.ts -> packages/library/helpers/math.ts");
    expect(listing).toContain("unresolved: packages/library/source.ts -> #unknown");
    expect(listing).toContain("unresolved: packages/host/index.ts -> #internal");
  });

  it("resolves declared tsconfig paths and baseUrl while keeping missing targets and broken exports visible", async () => {
    const root = await fixture({
      "tsconfig.base.json": JSON.stringify({
        compilerOptions: {
          baseUrl: ".",
          paths: { "@lib/*": ["packages/library/*"] }
        }
      }),
      "tsconfig.json": JSON.stringify({
        extends: "./tsconfig.base.json",
        compilerOptions: {
          paths: { "@lib/*": ["packages/library/*"], "@exact": ["packages/library/source.ts"] }
        }
      }),
      "packages/host/index.ts": [
        'import { value } from "@exact";',
        'import { hidden, missingExport } from "@lib/private.js";',
        'import { absent } from "@lib/absent.js";',
        "export const out = value + hidden + missingExport + absent;"
      ].join("\n")
    });
    const captured = await collect(root, "source-check", "tsconfig.json");
    const listing = graphListing(captured);
    expect(listing).toContain("packages/host/index.ts -> packages/library/source.ts");
    expect(listing).toContain("packages/host/index.ts -> packages/library/private.ts");
    expect(listing).toContain("unresolved: packages/host/index.ts -> @lib/absent.js");
    expect(listing).toContain("unresolved: packages/host/index.ts -> @lib/private.js#missingExport");
  });

  it("fails closed when tsconfig paths or extends escape the workspace", async () => {
    const root = await fixture({
      "tsconfig.json": JSON.stringify({
        compilerOptions: { paths: { "@escape/*": ["../outside/*"] } }
      })
    });
    const captured = await collect(root, "source-check", "tsconfig.json");
    expect(captured.evidences.graph.error).toMatch(/^denied: tsconfig paths target escapes/);
  });

  it("rejects an external extends for an explicitly configured tsconfigPath", async () => {
    const root = await fixture({ "tsconfig.json": '{"extends":"@fixture/preset"}' });
    expect((await collect(root, "source-check", "tsconfig.json")).evidences.graph.error)
      .toBe("unsupported: tsconfig extends must name one local file");
  });
});
