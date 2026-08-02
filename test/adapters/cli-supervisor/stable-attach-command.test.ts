import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  parseStableCommand,
  resolveStableAttachManifest,
  StableInvocationError
} from "../../../src/adapters/cli-supervisor/stable-attach/command.js";
import { ROOT_HELP } from "../../../src/adapters/cli-supervisor/stable-attach/entry.js";
import * as cliSupervisor from "../../../src/adapters/cli-supervisor/index.js";

describe("stable attach command parsing", () => {
  it("does not expose the dependency-injectable runner from the adapter barrel", () => {
    expect("runStableCommand" in cliSupervisor).toBe(false);
  });

  it("parses root help, package version, and attach help without an attach request", () => {
    expect(parseStableCommand(["--help"])).toEqual({ kind: "help", scope: "root" });
    expect(parseStableCommand(["--version"])).toEqual({ kind: "version" });
    expect(parseStableCommand(["attach", "--help"])).toEqual({ kind: "help", scope: "attach" });
  });

  it("includes the control command and both manifest forms in root help", () => {
    expect(ROOT_HELP).toContain("np control --manifest path -- /np status");
    expect(ROOT_HELP).toContain("np control -- /np status");
  });

  it("preserves every child argument after the first separator exactly", () => {
    const childCommand = ["agent", "", "two words", "雪", "--manifest", "child.json", "--"];

    expect(parseStableCommand([
      "attach",
      "--json",
      "--manifest",
      "config/task.json",
      "--",
      ...childCommand
    ])).toEqual({
      kind: "attach",
      json: true,
      terminal: false,
      manifest: { kind: "explicit", path: "config/task.json" },
      childCommand
    });
  });

  it("selects terminal transport only through the explicit option", () => {
    const childCommand = ["agent", "", "two words", "雪", "--terminal", "--"];

    expect(parseStableCommand([
      "attach",
      "--terminal",
      "--manifest",
      "config/task.json",
      "--",
      ...childCommand
    ])).toEqual({
      kind: "attach",
      json: false,
      terminal: true,
      manifest: { kind: "explicit", path: "config/task.json" },
      childCommand
    });
  });

  it("uses only the exact default manifest for the convenience form", () => {
    expect(parseStableCommand(["attach", "--", "agent"])).toEqual({
      kind: "attach",
      json: false,
      terminal: false,
      manifest: { kind: "default" },
      childCommand: ["agent"]
    });
  });

  it.each([
    { argv: [] },
    { argv: ["attach"] },
    { argv: ["attach", "agent"] },
    { argv: ["attach", "--manifest", "task.json", "agent"] },
    { argv: ["attach", "--manifest", "--", "agent"] },
    { argv: ["attach", "--manifest", "a", "--manifest", "b", "--", "agent"] },
    { argv: ["attach", "--json", "--json", "--", "agent"] },
    { argv: ["attach", "--terminal", "--terminal", "--", "agent"] },
    { argv: ["attach", "--terminal", "--json", "--", "agent"] },
    { argv: ["attach", "--unknown", "--", "agent"] },
    { argv: ["attach", "unexpected", "--", "agent"] },
    { argv: ["attach", "--manifest", "task.json", "--"] },
    { argv: ["unknown"] }
  ])("rejects invalid invocation $argv", ({ argv }) => {
    expect(() => parseStableCommand(argv)).toThrow(StableInvocationError);
  });

  it("resolves explicit and default manifests against the invocation working directory", async () => {
    const cwd = "/workspace";
    const exists = async (path: string) => path === resolve(cwd, ".normproof/task.json")
      || path === resolve(cwd, "config/task.json");

    await expect(resolveStableAttachManifest(
      { kind: "explicit", path: "config/task.json" },
      cwd,
      exists
    )).resolves.toBe(resolve(cwd, "config/task.json"));
    await expect(resolveStableAttachManifest({ kind: "default" }, cwd, exists))
      .resolves.toBe(resolve(cwd, ".normproof/task.json"));
  });

  it("rejects a missing explicit or default manifest with one stable reason", async () => {
    const missing = async () => false;

    await expect(resolveStableAttachManifest(
      { kind: "explicit", path: "missing.json" },
      "/workspace",
      missing
    )).rejects.toMatchObject({ code: "manifest_missing" });
    await expect(resolveStableAttachManifest({ kind: "default" }, "/workspace", missing))
      .rejects.toMatchObject({ code: "manifest_missing" });
  });
});
