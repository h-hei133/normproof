import { access, chmod, lstat, mkdtemp, rm } from "node:fs/promises";
import { constants } from "node:fs";
import { createConnection } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createLocalControlServer,
  LOCAL_CONTROL_EXECUTION_DEADLINE_MS,
  LOCAL_CONTROL_READ_DEADLINE_MS,
  type LocalControlHandler
} from "../../../src/adapters/cli-supervisor/local-control/server.js";
import {
  encodeLocalControlRequest,
  parseLocalControlResponse,
  type LocalControlResponse
} from "../../../src/adapters/cli-supervisor/local-control/protocol.js";

async function readSocketResponse(socketPath: string, bytes: Buffer): Promise<Buffer> {
  const socket = createConnection(socketPath);
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    socket.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    socket.once("error", reject);
    socket.once("close", () => resolve(Buffer.concat(chunks)));
    socket.once("connect", () => {
      socket.end(bytes);
    });
  });
}

async function setup(handler?: LocalControlHandler) {
  const root = await mkdtemp(join(tmpdir(), "normproof-local-control-test-"));
  const runRoot = join(root, "run");
  const runtime = join(root, "runtime");
  await import("node:fs/promises").then(({ mkdir }) => Promise.all([
    mkdir(runRoot),
    mkdir(runtime)
  ]));
  await chmod(runtime, 0o700);
  const response: LocalControlResponse = {
    schema: "normproof.local-control.response",
    status: "completed",
    mutation: "not_started",
    operation: "status",
    message: "ok"
  };
  const server = await createLocalControlServer({
    runRoot,
    runId: "run_local_control",
    sessionId: "session_local_control",
    runtimeDirectory: runtime,
    handler: handler ?? (async () => response)
  });
  return { root, runRoot, runtime, server };
}

describe("local control server", () => {
  it("creates an owner-only descriptor and socket and removes both idempotently", async () => {
    const fixture = await setup();
    try {
      const descriptorPath = fixture.server.descriptorPath;
      const descriptor = await lstat(descriptorPath);
      const socket = await lstat(fixture.server.socketPath);
      expect(descriptor.isFile()).toBe(true);
      expect(descriptor.mode & 0o777).toBe(0o600);
      expect(socket.isSocket()).toBe(true);
      expect(socket.mode & 0o777).toBe(0o600);
      expect("leaseToken" in fixture.server.descriptor).toBe(false);
      expect(fixture.server.descriptor.proofEvidence).toBe(false);
      expect(fixture.server.descriptor.proofTruth).toBe(false);

      await fixture.server.close();
      await fixture.server.close();
      await expect(access(descriptorPath, constants.F_OK)).rejects.toThrow();
      await expect(access(fixture.server.socketPath, constants.F_OK)).rejects.toThrow();
    } finally {
      await rm(fixture.root, { recursive: true, force: true });
    }
  });

  it("authenticates one request before invoking the shared handler", async () => {
    const calls: string[] = [];
    const fixture = await setup(async (request) => {
      calls.push(request.requestId);
      return {
        schema: "normproof.local-control.response",
        status: "completed",
        mutation: "not_started",
        operation: "status",
        message: "status response"
      };
    });
    try {
      const request = {
        schema: "normproof.local-control.request" as const,
        runId: fixture.server.descriptor.runId,
        sessionId: fixture.server.descriptor.sessionId,
        hostName: fixture.server.descriptor.hostName,
        userId: fixture.server.descriptor.userId,
        endpointId: fixture.server.descriptor.endpointId,
        controlSecret: fixture.server.descriptor.controlSecret,
        requestId: "request_server_test",
        command: { command: "/np" as const, args: ["status"] }
      };
      const response = parseLocalControlResponse(
        await readSocketResponse(fixture.server.socketPath, encodeLocalControlRequest(request))
      );
      expect(response).toMatchObject({ status: "completed", operation: "status" });
      expect(calls).toEqual(["request_server_test"]);

      const wrongSecret = { ...request, requestId: "request_wrong_secret", controlSecret: "b".repeat(64) };
      const rejected = parseLocalControlResponse(
        await readSocketResponse(fixture.server.socketPath, encodeLocalControlRequest(wrongSecret))
      );
      expect(rejected.status).toBe("request_invalid");
      expect(calls).toEqual(["request_server_test"]);
    } finally {
      await fixture.server.close();
      await rm(fixture.root, { recursive: true, force: true });
    }
  });

  it("rejects a second frame on the same connection without dispatching either command", async () => {
    const calls: string[] = [];
    const fixture = await setup(async (request) => {
      calls.push(request.requestId);
      return {
        schema: "normproof.local-control.response",
        status: "completed",
        mutation: "not_started",
        operation: "status",
        message: "status response"
      };
    });
    try {
      const request = {
        schema: "normproof.local-control.request" as const,
        runId: fixture.server.descriptor.runId,
        sessionId: fixture.server.descriptor.sessionId,
        hostName: fixture.server.descriptor.hostName,
        userId: fixture.server.descriptor.userId,
        endpointId: fixture.server.descriptor.endpointId,
        controlSecret: fixture.server.descriptor.controlSecret,
        requestId: "request_duplicate_frame",
        command: { command: "/np" as const, args: ["status"] }
      };
      const response = parseLocalControlResponse(
        await readSocketResponse(
          fixture.server.socketPath,
          Buffer.concat([encodeLocalControlRequest(request), encodeLocalControlRequest(request)])
        )
      );
      expect(response.status).toBe("request_invalid");
      expect(calls).toEqual([]);
    } finally {
      await fixture.server.close();
      await rm(fixture.root, { recursive: true, force: true });
    }
  });

  it("finishes an accepted handler after the client disconnects", async () => {
    let accepted!: () => void;
    let complete!: () => void;
    const acceptedPromise = new Promise<void>((resolve) => {
      accepted = resolve;
    });
    const completedPromise = new Promise<void>((resolve) => {
      complete = resolve;
    });
    let handlerCompleted = false;
    const fixture = await setup(async () => {
      accepted();
      await completedPromise;
      handlerCompleted = true;
      return {
        schema: "normproof.local-control.response",
        status: "completed",
        mutation: "completed",
        operation: "publish",
        message: "durable mutation completed"
      };
    });
    const request = {
      schema: "normproof.local-control.request" as const,
      runId: fixture.server.descriptor.runId,
      sessionId: fixture.server.descriptor.sessionId,
      hostName: fixture.server.descriptor.hostName,
      userId: fixture.server.descriptor.userId,
      endpointId: fixture.server.descriptor.endpointId,
      controlSecret: fixture.server.descriptor.controlSecret,
      requestId: "request_disconnect_after_acceptance",
      command: { command: "/np" as const, args: ["publish"] }
    };
    const socket = createConnection(fixture.server.socketPath);
    try {
      await new Promise<void>((resolve, reject) => {
        socket.once("error", reject);
        socket.once("connect", () => {
          socket.end(encodeLocalControlRequest(request));
          resolve();
        });
      });
      await acceptedPromise;
      socket.destroy();
      complete();
      await fixture.server.close();
      expect(handlerCompleted).toBe(true);
    } finally {
      socket.destroy();
      await fixture.server.close();
      await rm(fixture.root, { recursive: true, force: true });
    }
  });

  it("returns execution uncertainty at the handler deadline while accepted work continues", async () => {
    let release!: () => void;
    const handlerReleased = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fixture = await setup(async () => {
      await handlerReleased;
      return {
        schema: "normproof.local-control.response",
        status: "completed",
        mutation: "completed",
        operation: "publish",
        message: "durable mutation completed"
      };
    });
    const request = {
      schema: "normproof.local-control.request" as const,
      runId: fixture.server.descriptor.runId,
      sessionId: fixture.server.descriptor.sessionId,
      hostName: fixture.server.descriptor.hostName,
      userId: fixture.server.descriptor.userId,
      endpointId: fixture.server.descriptor.endpointId,
      controlSecret: fixture.server.descriptor.controlSecret,
      requestId: "request_execution_deadline",
      command: { command: "/np" as const, args: ["publish"] }
    };
    const responsePromise = readSocketResponse(
      fixture.server.socketPath,
      encodeLocalControlRequest(request)
    ).then(parseLocalControlResponse);
    let deadlineTimer: NodeJS.Timeout | null = null;
    try {
      const response = await Promise.race([
        responsePromise,
        new Promise<never>((_resolve, reject) => {
          deadlineTimer = setTimeout(
            () => reject(new Error("local control execution did not reach its deadline")),
            LOCAL_CONTROL_EXECUTION_DEADLINE_MS + 1_000
          );
        })
      ]);
      expect(response).toMatchObject({
        status: "execution_uncertain",
        mutation: "uncertain",
        operation: null
      });
    } finally {
      if (deadlineTimer !== null) clearTimeout(deadlineTimer);
      release();
      await responsePromise.catch(() => undefined);
      await fixture.server.close();
      await rm(fixture.root, { recursive: true, force: true });
    }
  }, 10_000);

  it("rejects an incomplete frame at the bounded read deadline", async () => {
    const fixture = await setup();
    const socket = createConnection(fixture.server.socketPath);
    const responseBytes = await Promise.race([
      new Promise<Buffer>((resolve, reject) => {
        const chunks: Buffer[] = [];
        socket.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
        socket.once("error", reject);
        socket.once("close", () => resolve(Buffer.concat(chunks)));
        socket.once("connect", () => socket.write(Buffer.from("{\"schema\":", "utf8")));
      }),
      new Promise<never>((_resolve, reject) => setTimeout(
        () => reject(new Error("incomplete local control frame did not settle")),
        LOCAL_CONTROL_READ_DEADLINE_MS + 1_000
      ))
    ]);
    try {
      expect(parseLocalControlResponse(responseBytes).status).toBe("request_invalid");
    } finally {
      socket.destroy();
      await fixture.server.close();
      await rm(fixture.root, { recursive: true, force: true });
    }
  });
});
