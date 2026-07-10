import { mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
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
});
