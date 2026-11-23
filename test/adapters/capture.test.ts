import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { capturePaths, type CaptureObservation, type TraversalLimits } from "../../src/adapters/sidecar-file/capture.js";

const limits: TraversalLimits = {
  maxEntries: 10,
  maxPendingDirectories: 10,
  maxDepth: 3,
  maxPathBytes: 128
};

describe("bounded path acquisition", () => {
  let root: string;
  let observation: CaptureObservation;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "normproof-capture-"));
    observation = { paths: [], sources: {}, limits: {} };
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it("counts directory entries separately from sorted matched paths", async () => {
    await writeFile(join(root, "b.ts"), "");
    await writeFile(join(root, "notes.txt"), "");
    await writeFile(join(root, "a.ts"), "");

    expect(await capturePaths(root, "**/*.ts", 2, observation, true,
      { ...limits, maxEntries: 2 })).toEqual({ failure: expect.stringMatching(/^oversized:.*directory-entry/) });
    expect(await capturePaths(root, "**/*.ts", 1, observation, true,
      { ...limits, maxEntries: 3 })).toEqual({ failure: expect.stringMatching(/^oversized:.*path ceiling/) });
    expect(observation.paths).toEqual([]);
    expect(await capturePaths(root, "**/*.ts", 2, observation, true,
      { ...limits, maxEntries: 3 })).toEqual({ paths: ["a.ts", "b.ts"] });
    expect(observation.paths).toEqual(["a.ts", "b.ts"]);

    expect(await capturePaths(root, "**/*.ts", 2, observation, true))
      .toEqual({ failure: expect.stringMatching(/^oversized:.*path ceiling/) });
  });

  it("bounds directory depth and pending directories independently", async () => {
    await mkdir(join(root, "first"));
    await mkdir(join(root, "second"));
    await writeFile(join(root, "first", "a.ts"), "");

    expect(await capturePaths(root, "**/*.ts", 1, observation, true,
      { ...limits, maxDepth: 0 })).toEqual({ failure: expect.stringMatching(/^oversized:.*directory-depth/) });
    expect(await capturePaths(root, "**/*.ts", 1, observation, true,
      { ...limits, maxDepth: 1, maxPendingDirectories: 1 }))
      .toEqual({ failure: expect.stringMatching(/^oversized:.*pending-directory/) });
    expect(await capturePaths(root, "**/*.ts", 1, observation, true,
      { ...limits, maxDepth: 1, maxPendingDirectories: 2 })).toEqual({ paths: ["first/a.ts"] });
  });

  it("bounds a path's UTF-8 bytes, including its literal prefix", async () => {
    const name = "caf\u00e9.ts";
    await mkdir(join(root, "src"));
    await writeFile(join(root, "src", name), "");

    expect(await capturePaths(root, "src/**/*.ts", 1, observation, true,
      { ...limits, maxPathBytes: 11 })).toEqual({ failure: expect.stringMatching(/^oversized:.*path.*byte ceiling/) });
    expect(await capturePaths(root, "src/**/*.ts", 1, observation, true,
      { ...limits, maxPathBytes: 12 })).toEqual({ paths: [`src/${name}`] });
  });

  it("rejects an in-root symbolic link when it is the literal prefix", async () => {
    await mkdir(join(root, "src"));
    await writeFile(join(root, "src", "a.ts"), "");
    await symlink("src", join(root, "alias"), "dir");

    expect(await capturePaths(root, "alias/**/*.ts", 1, observation, true, limits))
      .toEqual({ failure: expect.stringMatching(/^denied:/) });
    expect(observation.paths).toEqual([]);
  });

  it("ignores non-source file links but rejects source-file and directory links", async () => {
    await mkdir(join(root, "src"));
    await mkdir(join(root, "outside"));
    await writeFile(join(root, "src/notes.txt"), "notes");
    await writeFile(join(root, "src/module.ts"), "export {};\n");
    await symlink("notes.txt", join(root, "src/notes-link.txt"));
    await symlink("module.ts", join(root, "src/module-link.ts"));
    await symlink("outside", join(root, "src/directory-link"), "dir");

    expect(await capturePaths(root, "src/**/*.ts", 2, observation, true, limits, "if-canonical"))
      .toEqual({ failure: "denied: module traversal contains a symbolic link" });
    await rm(join(root, "src/module-link.ts"));
    expect(await capturePaths(root, "src/**/*.ts", 2, observation, true, limits, "if-canonical"))
      .toEqual({ failure: "denied: module traversal contains a symbolic link" });
    await rm(join(root, "src/directory-link"));
    expect(await capturePaths(root, "src/**/*.ts", 2, observation, true, limits, "if-canonical"))
      .toEqual({ paths: ["src/module.ts"] });
  });

  it("checks an excluded literal prefix before omitting its contents", async () => {
    await mkdir(join(root, "src"));
    await symlink("src", join(root, "alias"), "dir");
    await symlink("../missing.ts", join(root, "src/linked.ts"));

    expect(await capturePaths(root, "src/**/*.ts", 1, observation, true, limits, "if-canonical", ["src/**"]))
      .toEqual({ paths: [] });
    expect(await capturePaths(root, "alias/**/*.ts", 1, observation, true, limits, "if-canonical", ["alias/**"]))
      .toEqual({ failure: expect.stringMatching(/^denied:/) });
    expect(await capturePaths(root, "missing/**/*.ts", 1, observation, true, limits, "if-canonical", ["missing/**"]))
      .toEqual({ failure: expect.stringMatching(/^missing:/) });
  });

  it("preserves a linked workspace root while rejecting linked child prefixes", async () => {
    const workspace = join(root, "workspace");
    const alias = join(root, "alias");
    await mkdir(join(workspace, "src"), { recursive: true });
    await writeFile(join(workspace, "src", "a.ts"), "");
    await symlink("workspace", alias, "dir");
    await symlink("src", join(workspace, "linked"), "dir");

    for (const path of [workspace, alias]) {
      expect(await capturePaths(path, "src/**/*.ts", 1, observation, true, limits, "if-canonical"))
        .toEqual({ paths: ["src/a.ts"] });
      expect(await capturePaths(path, "linked/**/*.ts", 1, observation, true, limits, "if-canonical"))
        .toEqual({ failure: expect.stringMatching(/^denied:/) });
    }
  });
});
