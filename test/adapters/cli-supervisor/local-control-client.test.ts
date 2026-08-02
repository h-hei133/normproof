import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createLocalControlEndpoint } from "../../../src/adapters/cli-supervisor/local-control/endpoint.js";
import { MAX_LOCAL_CONTROL_RESPONSE_BYTES } from "../../../src/adapters/cli-supervisor/local-control/protocol.js";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createLocalControlServer } from "../../../src/adapters/cli-supervisor/local-control/server.js";
import { runLocalControlClient } from "../../../src/adapters/cli-supervisor/local-control/client.js";

describe("local control client", () => {
  it("discovers and validates the exact endpoint before sending one command", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-local-control-client-"));
    const runRoot = join(root, "run");
    const runtime = join(root, "runtime");
    await mkdir(runRoot);
    await mkdir(runtime);
    await chmod(runtime, 0o700);
    const server = await createLocalControlServer({
      runRoot,
      runId: "run_client",
      sessionId: "session_client",
      runtimeDirectory: runtime,
      handler: async (request) => ({
        schema: "normproof.local-control.response",
        status: "completed",
        mutation: "not_started",
        operation: request.command.args[0] ?? null,
        message: "client response"
      })
    });
    try {
      await expect(runLocalControlClient({
        runRoot,
        runId: "run_client",
        supervisorCommand: ["/np", "status"]
      })).resolves.toMatchObject({ status: "completed", operation: "status" });
      await expect(runLocalControlClient({
        runRoot,
        runId: "run_other",
        supervisorCommand: ["/np", "status"]
      })).resolves.toMatchObject({ status: "endpoint_stale", mutation: "not_started" });
    } finally {
      await server.close();
      await rm(root, { recursive: true, force: true });
    }
  });

  it("rejects a descriptor whose process-start identity does not match the live PID", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-local-control-pid-reuse-"));
    const runRoot = join(root, "run");
    const runtime = join(root, "runtime");
    await mkdir(runRoot);
    await mkdir(runtime);
    await chmod(runtime, 0o700);
    let calls = 0;
    const server = await createLocalControlServer({
      runRoot,
      runId: "run_pid_reuse",
      sessionId: "session_pid_reuse",
      runtimeDirectory: runtime,
      handler: async () => {
        calls += 1;
        return {
          schema: "normproof.local-control.response",
          status: "completed",
          mutation: "not_started",
          operation: "status",
          message: "unexpected dispatch"
        };
      }
    });
    try {
      const descriptor = JSON.parse(await readFile(server.descriptorPath, "utf8")) as {
        processStartIdentity: number;
      } & Record<string, unknown>;
      descriptor.processStartIdentity += 1;
      await writeFile(server.descriptorPath, `${JSON.stringify(descriptor)}\n`);
      await expect(runLocalControlClient({
        runRoot,
        runId: "run_pid_reuse",
        supervisorCommand: ["/np", "status"]
      })).resolves.toMatchObject({ status: "endpoint_stale" });
      expect(calls).toBe(0);
    } finally {
      await server.close();
      await rm(root, { recursive: true, force: true });
    }
  });

  it("reports mutation uncertainty when an accepted response cannot be delivered", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-local-control-timeout-"));
    const runRoot = join(root, "run");
    const runtime = join(root, "runtime");
    await mkdir(runRoot);
    await mkdir(runtime);
    await chmod(runtime, 0o700);
    let release!: () => void;
    const completed = new Promise<{
      schema: "normproof.local-control.response";
      status: "completed";
      mutation: "completed";
      operation: "publish";
      message: string;
    }>((resolve) => {
      release = () => resolve({
        schema: "normproof.local-control.response",
        status: "completed",
        mutation: "completed",
        operation: "publish",
        message: "durable mutation completed"
      });
    });
    const server = await createLocalControlServer({
      runRoot,
      runId: "run_timeout",
      sessionId: "session_timeout",
      runtimeDirectory: runtime,
      handler: async () => completed
    });
    try {
      await expect(runLocalControlClient({
        runRoot,
        runId: "run_timeout",
        supervisorCommand: ["/np", "publish"]
      })).resolves.toMatchObject({
        status: "execution_uncertain",
        mutation: "uncertain",
        operation: "publish"
      });
    } finally {
      release();
      await server.close();
      await rm(root, { recursive: true, force: true });
    }
  }, 10_000);

  it("keeps read-only response delivery failures at not_started", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-local-control-invalid-response-"));
    const runRoot = join(root, "run");
    const runtime = join(root, "runtime");
    await mkdir(runRoot);
    await mkdir(runtime);
    await chmod(runtime, 0o700);
    const endpoint = await createLocalControlEndpoint({
      runRoot,
      runId: "run_invalid_response",
      sessionId: "session_invalid_response",
      runtimeDirectory: runtime,
      onConnection: (socket) => {
        socket.once("data", () => socket.end(Buffer.from("not-json\n", "utf8")));
      }
    });
    try {
      await expect(runLocalControlClient({
        runRoot,
        runId: "run_invalid_response",
        supervisorCommand: ["/np", "status"]
      })).resolves.toMatchObject({
        status: "response_delivery_failed",
        mutation: "not_started",
        operation: "status"
      });
    } finally {
      await endpoint.close();
      await rm(root, { recursive: true, force: true });
    }
  });

  it("keeps read-only oversized responses at not_started", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-local-control-oversized-response-"));
    const runRoot = join(root, "run");
    const runtime = join(root, "runtime");
    await mkdir(runRoot);
    await mkdir(runtime);
    await chmod(runtime, 0o700);
    const endpoint = await createLocalControlEndpoint({
      runRoot,
      runId: "run_oversized_response",
      sessionId: "session_oversized_response",
      runtimeDirectory: runtime,
      onConnection: (socket) => {
        socket.once("data", () => socket.end(Buffer.alloc(MAX_LOCAL_CONTROL_RESPONSE_BYTES + 1, 0x61)));
      }
    });
    try {
      await expect(runLocalControlClient({
        runRoot,
        runId: "run_oversized_response",
        supervisorCommand: ["/np", "status"]
      })).resolves.toMatchObject({
        status: "response_delivery_failed",
        mutation: "not_started",
        operation: "status"
      });
    } finally {
      await endpoint.close();
      await rm(root, { recursive: true, force: true });
    }
  });
});
