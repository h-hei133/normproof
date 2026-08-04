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
  MAX_LOCAL_CONTROL_REQUEST_IDS,
  type LocalControlHandler
} from "../../../src/adapters/cli-supervisor/local-control/server.js";
import {
  encodeLocalControlRequest,
  encodeLocalControlResponse,
  MAX_LOCAL_CONTROL_RESPONSE_BYTES,
  parseLocalControlResponse,
  type LocalControlResponse
} from "../../../src/adapters/cli-supervisor/local-control/protocol.js";
import { deriveOperatorGuidance } from "../../../src/adapters/cli-supervisor/operator-guidance/projection.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";

const statusGuidance = deriveOperatorGuidance(createSession({ agentCommand: ["agent"] }));

async function readSocketResponse(socketPath: string, bytes: Buffer): Promise<Buffer> {
  const socket = createConnection(socketPath);
  const chunks: Buffer[] = [];
  return new Promise((resolve, reject) => {
    socket.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    socket.once("error", reject);
    socket.setTimeout(10_000, () => socket.destroy(new Error("local control response deadline exceeded")));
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
  const rawHandler = handler ?? (async () => response);
  const server = await createLocalControlServer({
    runRoot,
    runId: "run_local_control",
    sessionId: "session_local_control",
    runtimeDirectory: runtime,
    handler: async (request) => {
      const result = await rawHandler(request);
      return "operation" in result
        && result.operation === "status"
        && result.status === "completed"
        && result.guidance === undefined
        ? { ...result, guidance: statusGuidance }
        : result;
    }
  });
  return { root, runRoot, runtime, server };
}

function nearBoundStatusResponse(): LocalControlResponse {
  const emptyMessageResponse: LocalControlResponse = {
    schema: "normproof.local-control.response",
    status: "completed",
    mutation: "not_started",
    operation: "status",
    message: "x",
    guidance: statusGuidance
  };
  const encodedEmptyMessage = encodeLocalControlResponse(emptyMessageResponse);
  const responseOverhead = encodedEmptyMessage.byteLength - Buffer.byteLength("x", "utf8");
  const prefix = `first=handoff_${"a".repeat(64)};packetHash=${"b".repeat(64)};unicode=雪;middle=`;
  const suffix = ";last=frame-end!";
  const targetMessageBytes = MAX_LOCAL_CONTROL_RESPONSE_BYTES - responseOverhead;
  const fillerBytes = targetMessageBytes - Buffer.byteLength(`${prefix}${suffix}`, "utf8");
  if (fillerBytes < 0) throw new Error("near-bound response fixture has no room for its boundary markers");
  return { ...emptyMessageResponse, message: `${prefix}${"x".repeat(fillerBytes)}${suffix}` };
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

  it("returns an explicit failure when a complete response exceeds the frame bound", async () => {
    const originalIdentifier = `handoff_${"a".repeat(64)}`;
    const originalHash = "b".repeat(64);
    const originalMessage = `ORIGINAL_ID=${originalIdentifier};ORIGINAL_HASH=${originalHash};${"x".repeat(MAX_LOCAL_CONTROL_RESPONSE_BYTES - 256)}`;
    const fixture = await setup(async () => ({
      schema: "normproof.local-control.response",
      status: "completed",
      mutation: "not_started",
      operation: "status",
      message: originalMessage
    }));
    const request = {
      schema: "normproof.local-control.request" as const,
      runId: fixture.server.descriptor.runId,
      sessionId: fixture.server.descriptor.sessionId,
      hostName: fixture.server.descriptor.hostName,
      userId: fixture.server.descriptor.userId,
      endpointId: fixture.server.descriptor.endpointId,
      controlSecret: fixture.server.descriptor.controlSecret,
      requestId: "request_oversized_complete_response",
      command: { command: "/np" as const, args: ["status"] }
    };
    try {
      const response = parseLocalControlResponse(
        await readSocketResponse(fixture.server.socketPath, encodeLocalControlRequest(request))
      );
      expect(response).toMatchObject({
        status: "response_delivery_failed",
        mutation: "not_started",
        operation: "status",
        message: "local control response exceeds bounded frame size"
      });
      expect(response.message).not.toContain("ORIGINAL_ID=");
      expect(response.message).not.toContain(originalIdentifier);
      expect(response.message).not.toContain(originalHash);
      expect(JSON.stringify(response)).not.toContain("x".repeat(64));
    } finally {
      await fixture.server.close();
      await rm(fixture.root, { recursive: true, force: true });
    }
  });

  it("delivers a complete Unicode status response at the frame boundary", async () => {
    const expected = nearBoundStatusResponse();
    const encoded = encodeLocalControlResponse(expected);
    expect(encoded.byteLength).toBe(MAX_LOCAL_CONTROL_RESPONSE_BYTES);
    expect(encoded.at(-1)).toBe(0x0a);
    const fixture = await setup(async () => expected);
    const request = {
      schema: "normproof.local-control.request" as const,
      runId: fixture.server.descriptor.runId,
      sessionId: fixture.server.descriptor.sessionId,
      hostName: fixture.server.descriptor.hostName,
      userId: fixture.server.descriptor.userId,
      endpointId: fixture.server.descriptor.endpointId,
      controlSecret: fixture.server.descriptor.controlSecret,
      requestId: "request_near_bound_response",
      command: { command: "/np" as const, args: ["status"] }
    };
    try {
      const responseBytes = await readSocketResponse(
        fixture.server.socketPath,
        encodeLocalControlRequest(request)
      );
      expect(responseBytes).toEqual(encoded);
      expect(parseLocalControlResponse(responseBytes)).toEqual(expected);
    } finally {
      await fixture.server.close();
      await rm(fixture.root, { recursive: true, force: true });
    }
  });

  it("returns a stable failure for a structurally invalid response", async () => {
    const fixture = await setup(async () => ({
      schema: "normproof.local-control.response",
      status: "completed",
      mutation: "not_started",
      operation: "status",
      message: 42 as unknown as string
    }));
    const request = {
      schema: "normproof.local-control.request" as const,
      runId: fixture.server.descriptor.runId,
      sessionId: fixture.server.descriptor.sessionId,
      hostName: fixture.server.descriptor.hostName,
      userId: fixture.server.descriptor.userId,
      endpointId: fixture.server.descriptor.endpointId,
      controlSecret: fixture.server.descriptor.controlSecret,
      requestId: "request_structurally_invalid_response",
      command: { command: "/np" as const, args: ["status"] }
    };
    try {
      const response = parseLocalControlResponse(
        await readSocketResponse(fixture.server.socketPath, encodeLocalControlRequest(request))
      );
      expect(response).toMatchObject({
        status: "response_delivery_failed",
        mutation: "not_started",
        operation: "status",
        message: "local control response is invalid"
      });
      expect(response.message).not.toContain("42");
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

  it("preserves the parsed operation when the endpoint closes before dispatch", async () => {
    const fixture = await setup();
    const socket = createConnection(fixture.server.socketPath);
    const request = {
      schema: "normproof.local-control.request" as const,
      runId: fixture.server.descriptor.runId,
      sessionId: fixture.server.descriptor.sessionId,
      hostName: fixture.server.descriptor.hostName,
      userId: fixture.server.descriptor.userId,
      endpointId: fixture.server.descriptor.endpointId,
      controlSecret: fixture.server.descriptor.controlSecret,
      requestId: "request_endpoint_closing",
      command: { command: "/np" as const, args: ["status"] }
    };
    const responsePromise = new Promise<LocalControlResponse>((resolve, reject) => {
      const chunks: Buffer[] = [];
      socket.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
      socket.once("error", reject);
      socket.once("close", () => {
        try {
          resolve(parseLocalControlResponse(Buffer.concat(chunks)));
        } catch (error) {
          reject(error);
        }
      });
    });
    try {
      await new Promise<void>((resolve, reject) => {
        socket.once("error", reject);
        socket.once("connect", resolve);
      });
      socket.write(encodeLocalControlRequest(request));
      await new Promise<void>((resolve) => setImmediate(resolve));
      const closing = fixture.server.close();
      socket.end();
      await expect(responsePromise).resolves.toMatchObject({
        status: "endpoint_unavailable",
        mutation: "not_started",
        operation: "status"
      });
      await closing;
    } finally {
      socket.destroy();
      await fixture.server.close();
      await rm(fixture.root, { recursive: true, force: true });
    }
  });

  it("does not retain endpoint ownership after response delivery reset", async () => {
    let accepted!: () => void;
    let release!: () => void;
    const acceptedPromise = new Promise<void>((resolve) => {
      accepted = resolve;
    });
    const releasePromise = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fixture = await setup(async () => {
      accepted();
      await releasePromise;
      return {
        schema: "normproof.local-control.response",
        status: "completed",
        mutation: "completed",
        operation: "publish",
        message: "publish completed"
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
      requestId: "request_response_reset",
      command: { command: "/np" as const, args: ["publish"] }
    };
    const socket = createConnection(fixture.server.socketPath);
    socket.on("error", () => undefined);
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
      release();
      await expect(fixture.server.close()).resolves.toMatchObject({ status: "confirmed" });
    } finally {
      socket.destroy();
      release();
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
        mutation: "not_started",
        operation: "status",
        message: "status completed"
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
      command: { command: "/np" as const, args: ["status"] }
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
        mutation: "not_started",
        operation: "status"
      });
    } finally {
      if (deadlineTimer !== null) clearTimeout(deadlineTimer);
      release();
      await responsePromise.catch(() => undefined);
      await fixture.server.close();
      await rm(fixture.root, { recursive: true, force: true });
    }
  }, 10_000);

  it("reports uncertain mutation for an accepted run-mutating timeout", async () => {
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
        message: "publish completed"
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
      requestId: "request_mutating_execution_deadline",
      command: { command: "/np" as const, args: ["publish"] }
    };
    const responsePromise = readSocketResponse(
      fixture.server.socketPath,
      encodeLocalControlRequest(request)
    ).then(parseLocalControlResponse);
    try {
      await expect(responsePromise).resolves.toMatchObject({
        status: "execution_uncertain",
        mutation: "uncertain",
        operation: "publish"
      });
    } finally {
      release();
      await responsePromise.catch(() => undefined);
      await fixture.server.close();
      await rm(fixture.root, { recursive: true, force: true });
    }
  }, 10_000);

  it("reports exit timeout without durable mutation", async () => {
    let release!: () => void;
    const handlerReleased = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fixture = await setup(async () => {
      await handlerReleased;
      return {
        schema: "normproof.local-control.response",
        status: "completed",
        mutation: "not_started",
        operation: "exit",
        message: "exit requested"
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
      requestId: "request_exit_execution_deadline",
      command: { command: "/np" as const, args: ["exit"] }
    };
    const responsePromise = readSocketResponse(
      fixture.server.socketPath,
      encodeLocalControlRequest(request)
    ).then(parseLocalControlResponse);
    try {
      await expect(responsePromise).resolves.toMatchObject({
        status: "execution_uncertain",
        mutation: "not_started",
        operation: "exit",
        message: expect.stringContaining("session shutdown may still be requested")
      });
    } finally {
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

  it("returns a bounded unavailable result when request identity capacity is exhausted", async () => {
    let calls = 0;
    const fixture = await setup(async () => {
      calls += 1;
      return {
        schema: "normproof.local-control.response",
        status: "completed",
        mutation: "not_started",
        operation: "status",
        message: "status response"
      };
    });
    const baseRequest = {
      schema: "normproof.local-control.request" as const,
      runId: fixture.server.descriptor.runId,
      sessionId: fixture.server.descriptor.sessionId,
      hostName: fixture.server.descriptor.hostName,
      userId: fixture.server.descriptor.userId,
      endpointId: fixture.server.descriptor.endpointId,
      controlSecret: fixture.server.descriptor.controlSecret,
      command: { command: "/np" as const, args: ["status"] }
    };
    try {
      for (let offset = 0; offset < MAX_LOCAL_CONTROL_REQUEST_IDS; offset += 32) {
        const requests = Array.from({ length: Math.min(32, MAX_LOCAL_CONTROL_REQUEST_IDS - offset) }, (_, index) => ({
          ...baseRequest,
          requestId: `request_capacity_${offset + index}`
        }));
        const responses = await Promise.all(requests.map(async (request) => parseLocalControlResponse(
          await readSocketResponse(fixture.server.socketPath, encodeLocalControlRequest(request))
        )));
        expect(responses.every((response) => response.status === "completed")).toBe(true);
      }
      expect(calls).toBe(MAX_LOCAL_CONTROL_REQUEST_IDS);

      const rejected = parseLocalControlResponse(await readSocketResponse(
        fixture.server.socketPath,
        encodeLocalControlRequest({
          ...baseRequest,
          requestId: "request_capacity_rejected"
        })
      ));
      expect(rejected).toMatchObject({
        status: "endpoint_unavailable",
        mutation: "not_started",
        operation: "status",
        message: "local control request capacity is exhausted"
      });
      expect(calls).toBe(MAX_LOCAL_CONTROL_REQUEST_IDS);

      const duplicate = parseLocalControlResponse(await readSocketResponse(
        fixture.server.socketPath,
        encodeLocalControlRequest({
          ...baseRequest,
          requestId: "request_capacity_0"
        })
      ));
      expect(duplicate).toMatchObject({
        status: "request_invalid",
        operation: "status"
      });
      expect(calls).toBe(MAX_LOCAL_CONTROL_REQUEST_IDS);
    } finally {
      await fixture.server.close();
      await rm(fixture.root, { recursive: true, force: true });
    }
  }, 30_000);
});
