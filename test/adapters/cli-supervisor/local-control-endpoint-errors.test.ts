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

import {
  createLocalControlEndpoint,
  LOCAL_CONTROL_CLEANUP_TIMEOUT_MS
} from "../../../src/adapters/cli-supervisor/local-control/endpoint.js";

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

  it("does not retain endpoint ownership after an ordinary socket error settles", async () => {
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
      expect(() => accepted!.emit("error", new Error("client connection reset"))).not.toThrow();
      client.destroy();
      await expect(endpoint.close()).resolves.toMatchObject({
        status: "confirmed"
      });
      expect(accepted!.listenerCount("error")).toBe(0);
    } finally {
      client.destroy();
      await endpoint.close();
      await rm(root.root, { recursive: true, force: true });
    }
  });

  it("fails cleanup closed when an accepted socket cannot settle", async () => {
    const root = await fixture();
    const endpoint = await createLocalControlEndpoint({
      runRoot: root.runRoot,
      runId: "run_endpoint_unsettled_socket",
      sessionId: "session_endpoint_unsettled_socket",
      runtimeDirectory: root.runtime,
      onConnection: () => undefined
    });
    const client = createConnection(endpoint.socketPath);
    const server = servers.at(-1)!;
    try {
      await new Promise<void>((resolve, reject) => {
        client.once("connect", resolve);
        client.once("error", reject);
      });
      await new Promise<void>((resolve) => setImmediate(resolve));
      const accepted = acceptedSockets.at(-1);
      expect(accepted).toBeDefined();
      const mutableServer = server as unknown as { close: (...args: unknown[]) => Server };
      const originalClose = mutableServer.close;
      mutableServer.close = () => server;
      const serverClosed = new Promise<void>((resolve) => server.once("close", resolve));
      vi.useFakeTimers();
      const cleanup = endpoint.close();
      await vi.advanceTimersByTimeAsync(LOCAL_CONTROL_CLEANUP_TIMEOUT_MS * 2 + 100);
      await expect(cleanup).resolves.toMatchObject({
        status: "failed",
        error: expect.stringContaining("listener closure is uncertain")
      });
      vi.useRealTimers();
      mutableServer.close = originalClose;
      client.destroy();
      server.close();
      await serverClosed;
    } finally {
      vi.useRealTimers();
      client.destroy();
      await endpoint.close();
      await rm(root.root, { recursive: true, force: true });
    }
  }, 10_000);
});
