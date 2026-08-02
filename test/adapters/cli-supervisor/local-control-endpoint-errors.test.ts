import { createConnection, type Server, type Socket } from "node:net";
import { access, chmod, mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { constants } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

const servers: Server[] = [];
const acceptedSockets: Socket[] = [];

vi.mock("node:net", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:net")>();
  const createServer = ((...args: Parameters<typeof actual.createServer>) => {
    const server = actual.createServer(...args);
    servers.push(server);
    server.on("connection", (socket) => acceptedSockets.push(socket));
    return server;
  }) as typeof actual.createServer;
  return { ...actual, createServer };
});

import { createLocalControlEndpoint } from "../../../src/adapters/cli-supervisor/local-control/endpoint.js";

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "normproof-local-control-endpoint-errors-"));
  const runRoot = join(root, "run");
  const runtime = join(root, "runtime");
  await mkdir(runRoot);
  await mkdir(runtime);
  await chmod(runtime, 0o700);
  return { root, runRoot, runtime };
}

describe("local control endpoint error ownership", () => {
  it("retains a listening-server error owner and fails cleanup closed", async () => {
    const root = await fixture();
    const endpoint = await createLocalControlEndpoint({
      runRoot: root.runRoot,
      runId: "run_endpoint_server_error",
      sessionId: "session_endpoint_server_error",
      runtimeDirectory: root.runtime,
      onConnection: () => undefined
    });
    const server = servers.at(-1)!;
    try {
      expect(server.listenerCount("error")).toBeGreaterThan(0);
      expect(() => server.emit("error", new Error("runtime server failure"))).not.toThrow();
      await expect(endpoint.close()).resolves.toMatchObject({
        status: "failed",
        error: expect.stringContaining("runtime server failure")
      });
      expect(server.listenerCount("error")).toBe(0);
      await expect(access(endpoint.socketPath, constants.F_OK)).rejects.toThrow();
      await expect(access(endpoint.descriptorPath, constants.F_OK)).rejects.toThrow();
      await expect(readdir(root.runtime)).resolves.toEqual([]);
    } finally {
      await endpoint.close();
      await rm(root.root, { recursive: true, force: true });
    }
  });

  it("owns accepted socket errors until the socket is settled", async () => {
    const root = await fixture();
    const endpoint = await createLocalControlEndpoint({
      runRoot: root.runRoot,
      runId: "run_endpoint_socket_error",
      sessionId: "session_endpoint_socket_error",
      runtimeDirectory: root.runtime,
      onConnection: () => undefined
    });
    const client = createConnection(endpoint.socketPath);
    try {
      await new Promise<void>((resolve, reject) => {
        client.once("connect", resolve);
        client.once("error", reject);
      });
      await new Promise<void>((resolve) => setImmediate(resolve));
      const accepted = acceptedSockets.at(-1);
      expect(accepted).toBeDefined();
      expect(accepted!.listenerCount("error")).toBeGreaterThan(0);
      expect(() => accepted!.emit("error", new Error("runtime socket failure"))).not.toThrow();
      await expect(endpoint.close()).resolves.toMatchObject({
        status: "failed",
        error: expect.stringContaining("runtime socket failure")
      });
      expect(accepted!.listenerCount("error")).toBe(0);
    } finally {
      client.destroy();
      await endpoint.close();
      await rm(root.root, { recursive: true, force: true });
    }
  });
});
