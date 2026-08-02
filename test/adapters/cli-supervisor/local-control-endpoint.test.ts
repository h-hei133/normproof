import { access, chmod, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createLocalControlEndpoint,
  readLocalControlEndpointDescriptor
} from "../../../src/adapters/cli-supervisor/local-control/endpoint.js";

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "normproof-local-control-endpoint-"));
  const runRoot = join(root, "run");
  const runtime = join(root, "runtime");
  await mkdir(runRoot);
  await mkdir(runtime);
  await chmod(runtime, 0o700);
  return { root, runRoot, runtime };
}

describe("local control endpoint", () => {
  it("creates owner-only endpoint state and rejects a second live owner", async () => {
    const root = await fixture();
    const first = await createLocalControlEndpoint({
      runRoot: root.runRoot,
      runId: "run_endpoint_live",
      sessionId: "session_endpoint_live",
      runtimeDirectory: root.runtime,
      onConnection: () => undefined
    });
    try {
      expect((await readLocalControlEndpointDescriptor({ runRoot: root.runRoot })).endpointId)
        .toBe(first.descriptor.endpointId);
      await expect(createLocalControlEndpoint({
        runRoot: root.runRoot,
        runId: "run_endpoint_live",
        sessionId: "session_endpoint_other",
        runtimeDirectory: root.runtime,
        onConnection: () => undefined
      })).rejects.toThrow("live Supervisor");
    } finally {
      await first.close();
      await rm(root.root, { recursive: true, force: true });
    }
  });

  it("rejects an unsafe runtime directory without falling back", async () => {
    const root = await fixture();
    try {
      await chmod(root.runtime, 0o755);
      await expect(createLocalControlEndpoint({
        runRoot: root.runRoot,
        runId: "run_endpoint_permissions",
        sessionId: "session_endpoint_permissions",
        runtimeDirectory: root.runtime,
        onConnection: () => undefined
      })).rejects.toThrow("accessible by another user");
    } finally {
      await rm(root.root, { recursive: true, force: true });
    }
  });

  it("rejects a symbolic-link runtime directory", async () => {
    const root = await fixture();
    const target = join(root.root, "runtime-target");
    const link = join(root.root, "runtime-link");
    await mkdir(target);
    await chmod(target, 0o700);
    await symlink(target, link);
    try {
      await expect(createLocalControlEndpoint({
        runRoot: root.runRoot,
        runId: "run_endpoint_symlink",
        sessionId: "session_endpoint_symlink",
        runtimeDirectory: link,
        onConnection: () => undefined
      })).rejects.toThrow("symbolic link");
    } finally {
      await rm(root.root, { recursive: true, force: true });
    }
  });

  it("cleans the runtime child when socket path validation fails", async () => {
    const root = await fixture();
    const longRuntime = join(root.root, "r".repeat(80));
    await mkdir(longRuntime);
    await chmod(longRuntime, 0o700);
    try {
      await expect(createLocalControlEndpoint({
        runRoot: root.runRoot,
        runId: "run_endpoint_long_path",
        sessionId: "session_endpoint_long_path",
        runtimeDirectory: longRuntime,
        onConnection: () => undefined
      })).rejects.toThrow("socket path is too long");
      await expect(readdir(longRuntime)).resolves.toEqual([]);
    } finally {
      await rm(root.root, { recursive: true, force: true });
    }
  });

  it("does not replace an unknown descriptor and keeps state on cleanup failure", async () => {
    const root = await fixture();
    const endpoint = await createLocalControlEndpoint({
      runRoot: root.runRoot,
      runId: "run_endpoint_cleanup",
      sessionId: "session_endpoint_cleanup",
      runtimeDirectory: root.runtime,
      onConnection: () => undefined
    });
    const original = await readFile(endpoint.descriptorPath, "utf8");
    const tampered = { ...(JSON.parse(original) as Record<string, unknown>), unknown: true };
    await writeFile(endpoint.descriptorPath, `${JSON.stringify(tampered)}\n`);
    await expect(endpoint.close()).resolves.toMatchObject({ status: "failed" });
    await expect(access(endpoint.descriptorPath, constants.F_OK)).resolves.toBeUndefined();
    await rm(root.root, { recursive: true, force: true });
  });
});
