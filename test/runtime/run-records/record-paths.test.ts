import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertOrdinaryDirectoryPathContained,
  assertPhysicalPathContained,
  isWithinRoot,
  resolveContainedRecordPath
} from "../../../src/runtime/run-records/record-paths.js";

describe("run-record paths", () => {
  it("resolves contained paths and rejects path escape", () => {
    expect(resolveContainedRecordPath("/tmp/run", "gate", "gate_a.json")).toBe(
      "/tmp/run/gate/gate_a.json"
    );
    expect(isWithinRoot("/tmp/run", "/tmp/run/gate/gate_a.json")).toBe(true);
    expect(() => resolveContainedRecordPath("/tmp/run", "..", "outside.json")).toThrow(
      /escapes root/
    );
  });

  it("rejects a dangling symlink in an existing parent chain", async () => {
    const workspaceRoot = await mkdtemp(join(tmpdir(), "normproof-record-paths-"));
    const danglingParent = join(workspaceRoot, "dangling");
    await symlink(join(workspaceRoot, "missing-target"), danglingParent);

    try {
      await expect(
        assertPhysicalPathContained(workspaceRoot, join(danglingParent, "record.json"))
      ).rejects.toThrow();
    } finally {
      await rm(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("rejects a run root equal to its workspace root", async () => {
    const workspaceRoot = await mkdtemp(join(tmpdir(), "normproof-record-root-"));
    try {
      await expect(
        assertOrdinaryDirectoryPathContained(workspaceRoot, workspaceRoot)
      ).rejects.toThrow(/must be below root/);
    } finally {
      await rm(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("rejects symlink segments even when they point inside the workspace", async () => {
    const workspaceRoot = await mkdtemp(join(tmpdir(), "normproof-record-link-"));
    const ordinaryTarget = join(workspaceRoot, "ordinary-target");
    await mkdir(ordinaryTarget);
    await symlink(ordinaryTarget, join(workspaceRoot, ".normproof"), "dir");
    try {
      await expect(
        assertOrdinaryDirectoryPathContained(
          workspaceRoot,
          join(workspaceRoot, ".normproof", "runs", "run_safe")
        )
      ).rejects.toThrow(/symbolic link/);
    } finally {
      await rm(workspaceRoot, { recursive: true, force: true });
    }
  });

  it("accepts an ordinary derived run root with missing leaf directories", async () => {
    const workspaceRoot = await mkdtemp(join(tmpdir(), "normproof-record-ordinary-"));
    try {
      await expect(
        assertOrdinaryDirectoryPathContained(
          workspaceRoot,
          join(workspaceRoot, ".normproof", "runs", "run_safe")
        )
      ).resolves.toBeUndefined();
    } finally {
      await rm(workspaceRoot, { recursive: true, force: true });
    }
  });
});
