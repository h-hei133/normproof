import { createHash } from "node:crypto";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readBoundedStructuredInputFile } from "../../../src/adapters/cli-supervisor/structured-input/file-reader.js";

const fault = vi.hoisted(() => ({
  mode: "none" as "none" | "before_read" | "after_read" | "read" | "cleanup"
}));

vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...actual,
    open: async (...args: Parameters<typeof actual.open>) => {
      const handle = await actual.open(...args);
      let statCalls = 0;
      return new Proxy(handle, {
        get(target, property) {
          if (property === "stat") {
            return async () => {
              const stat = await target.stat();
              statCalls += 1;
              const changed = fault.mode === "before_read" && statCalls === 1
                || fault.mode === "after_read" && statCalls === 2;
              if (!changed) return stat;
              return new Proxy(stat, {
                get(statTarget, statProperty) {
                  if (statProperty === "ino") return statTarget.ino + 1;
                  const value = Reflect.get(statTarget, statProperty, statTarget);
                  return typeof value === "function" ? value.bind(statTarget) : value;
                }
              });
            };
          }
          if (property === "read" && fault.mode === "read") {
            return async () => { throw new Error("read failed"); };
          }
          if (property === "close" && fault.mode === "cleanup") {
            return async () => {
              await target.close();
              throw new Error("cleanup failed");
            };
          }
          const value = Reflect.get(target, property, target);
          return typeof value === "function" ? value.bind(target) : value;
        }
      });
    }
  };
});

const roots: string[] = [];

afterEach(async () => {
  fault.mode = "none";
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function workspace(prefix = "np-structured-input-"): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), prefix));
  roots.push(root);
  return root;
}

describe("bounded structured input file reader", () => {
  it("reads and hashes exactly the bounded file bytes", async () => {
    const root = await workspace();
    const bytes = Buffer.from("{\"value\":1}\n", "utf8");
    await writeFile(join(root, "input.json"), bytes);

    await expect(readBoundedStructuredInputFile({
      workspaceRoot: root,
      relativePath: "input.json",
      maximumBytes: bytes.byteLength
    })).resolves.toEqual({
      status: "ok",
      bytes,
      sourceFileHash: createHash("sha256").update(bytes).digest("hex")
    });
  });

  it("returns stable path, policy, containment, file, and size failures", async () => {
    const root = await workspace();
    const outside = await workspace("np-structured-input-outside-");
    await writeFile(join(root, "input.json"), "{}\n");
    await writeFile(join(root, "large.json"), "12345");
    await mkdir(join(root, "directory"));
    await writeFile(join(outside, "outside.json"), "{}\n");
    await symlink(join(outside, "outside.json"), join(root, "link.json"));
    await symlink(outside, join(root, "linked-directory"));

    const cases = [
      { relativePath: "/tmp/input.json", category: "unsafe_path" },
      { relativePath: "../input.json", category: "unsafe_path" },
      { relativePath: "missing.json", category: "missing" },
      { relativePath: "directory", category: "invalid_file" },
      { relativePath: "link.json", category: "invalid_file" },
      { relativePath: "large.json", category: "oversized", maximumBytes: 4 },
      { relativePath: "linked-directory/outside.json", category: "physical_escape" }
    ] as const;

    for (const item of cases) {
      await expect(readBoundedStructuredInputFile({
        workspaceRoot: root,
        relativePath: item.relativePath,
        maximumBytes: "maximumBytes" in item ? item.maximumBytes : 100
      })).resolves.toMatchObject({ status: "failed", category: item.category });
    }

    await expect(readBoundedStructuredInputFile({
      workspaceRoot: root,
      relativePath: "input.json",
      maximumBytes: 100,
      pathPolicy: { allowedPathPatterns: ["accepted/**"], forbiddenPathPatterns: [] }
    })).resolves.toMatchObject({ status: "failed", category: "policy_denied" });
  });

  it("fails closed for replacement, read, and cleanup failures", async () => {
    const root = await workspace();
    await writeFile(join(root, "input.json"), "{}\n");

    for (const [mode, category] of [
      ["before_read", "replaced"],
      ["after_read", "replaced"],
      ["read", "read_failed"],
      ["cleanup", "cleanup_failed"]
    ] as const) {
      fault.mode = mode;
      await expect(readBoundedStructuredInputFile({
        workspaceRoot: root,
        relativePath: "input.json",
        maximumBytes: 100
      })).resolves.toMatchObject({ status: "failed", category });
      fault.mode = "none";
    }
  });
});
