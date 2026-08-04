import type { Socket } from "node:net";
import { timingSafeEqual } from "node:crypto";
import {
  createLocalControlEndpoint,
  type LocalControlEndpoint,
  type LocalControlEndpointDescriptor
} from "./endpoint.js";
import {
  encodeLocalControlResponse,
  LocalControlResponseEncodingError,
  LOCAL_CONTROL_PROTOCOL_SCHEMA,
  LOCAL_CONTROL_RESPONSE_SCHEMA,
  MAX_LOCAL_CONTROL_REQUEST_BYTES,
  parseLocalControlRequest,
  type LocalControlRequest,
  type LocalControlResponse
} from "./protocol.js";
import {
  operationClass,
  parseSupervisorOperation,
  type SupervisorOperationClass
} from "../command/command-model.js";

export const LOCAL_CONTROL_READ_DEADLINE_MS = 2_000;
export const LOCAL_CONTROL_EXECUTION_DEADLINE_MS = 2_000;
export const LOCAL_CONTROL_WRITE_DEADLINE_MS = 2_000;
export const MAX_LOCAL_CONTROL_REQUEST_IDS = 1_024;

export type LocalControlDispatchResult = {
  response: LocalControlResponse;
  afterResponse?: () => void | Promise<void>;
};

export type LocalControlHandler = (
  request: LocalControlRequest
) => Promise<LocalControlResponse | LocalControlDispatchResult>;

export type LocalControlServer = {
  descriptor: LocalControlEndpointDescriptor;
  descriptorPath: string;
  socketPath: string;
  setHandler: (handler: LocalControlHandler) => void;
  close: () => Promise<Awaited<ReturnType<LocalControlEndpoint["close"]>>>;
};

type ReadResult =
  | { status: "ok"; bytes: Buffer }
  | { status: "too_large"; bytes: Buffer }
  | { status: "invalid"; message: string }
  | { status: "disconnected" };

function response(
  status: LocalControlResponse["status"],
  message: string,
  mutation: LocalControlResponse["mutation"] = "not_started",
  operation: string | null = null
): LocalControlResponse {
  return {
    schema: LOCAL_CONTROL_RESPONSE_SCHEMA,
    status,
    mutation,
    operation,
    message
  };
}

function requestOperation(request: LocalControlRequest): {
  operation: string | null;
  access: SupervisorOperationClass | null;
} {
  const parsed = parseSupervisorOperation({
    kind: "control",
    command: request.command.command,
    args: request.command.args,
    raw: [request.command.command, ...request.command.args].join(" ")
  });
  if (parsed.status === "ok") {
    return { operation: parsed.operation.kind, access: operationClass(parsed.operation) };
  }
  return parsed.operation === undefined
    ? { operation: null, access: null }
    : { operation: parsed.operation, access: "run_mutating" };
}

function preserveKnownOperation(
  result: LocalControlResponse,
  operation: string | null
): LocalControlResponse {
  return result.operation === null && operation !== null
    ? { ...result, operation }
    : result;
}

function uncertainMutation(access: SupervisorOperationClass | null): LocalControlResponse["mutation"] {
  return access === "run_mutating" ? "uncertain" : "not_started";
}

function sameSecret(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left, "utf8");
  const rightBytes = Buffer.from(right, "utf8");
  return leftBytes.byteLength === rightBytes.byteLength
    && timingSafeEqual(leftBytes, rightBytes);
}

function readRequest(socket: Socket): Promise<ReadResult> {
  return new Promise((resolveRead) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let finished = false;
    let timer: NodeJS.Timeout | null = null;
    const finish = (result: ReadResult): void => {
      if (finished) return;
      finished = true;
      if (timer !== null) clearTimeout(timer);
      socket.off("data", onData);
      socket.off("end", onEnd);
      socket.off("close", onClose);
      socket.off("error", onError);
      resolveRead(result);
    };
    const onData = (chunk: Buffer | string): void => {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.byteLength;
      if (size > MAX_LOCAL_CONTROL_REQUEST_BYTES) {
        socket.pause();
        finish({ status: "too_large", bytes: Buffer.alloc(0) });
        return;
      }
      chunks.push(bytes);
    };
    const onEnd = (): void => finish({ status: "ok", bytes: Buffer.concat(chunks) });
    const onClose = (): void => finish({ status: "disconnected" });
    const onError = (): void => finish({ status: "disconnected" });
    socket.on("data", onData);
    socket.once("end", onEnd);
    socket.once("close", onClose);
    socket.once("error", onError);
    timer = setTimeout(() => {
      finish({ status: "invalid", message: "local control request frame timed out" });
    }, LOCAL_CONTROL_READ_DEADLINE_MS);
  });
}

async function writeResponse(socket: Socket, result: LocalControlResponse): Promise<boolean> {
  let bytes: Buffer;
  try {
    bytes = encodeLocalControlResponse(result);
  } catch (error) {
    const message = error instanceof LocalControlResponseEncodingError && error.failure === "invalid_structure"
      ? "local control response is invalid"
      : "local control response exceeds bounded frame size";
    try {
      bytes = encodeLocalControlResponse({
        schema: LOCAL_CONTROL_RESPONSE_SCHEMA,
        status: "response_delivery_failed",
        mutation: result.operation === "status" ? "not_started" : result.mutation,
        operation: result.operation,
        message
      });
    } catch {
      return false;
    }
  }
  return new Promise((resolveWrite) => {
    let settled = false;
    let cleanupScheduled = false;
    const scheduleCleanup = (): void => {
      if (cleanupScheduled) return;
      cleanupScheduled = true;
      setImmediate(() => {
        socket.off("error", onError);
        socket.off("close", onClose);
      });
    };
    const finish = (success: boolean): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!success && !socket.destroyed) socket.destroy();
      scheduleCleanup();
      resolveWrite(success);
    };
    const onError = (): void => finish(false);
    const onClose = (): void => finish(false);
    const timer = setTimeout(() => finish(false), LOCAL_CONTROL_WRITE_DEADLINE_MS);
    socket.on("error", onError);
    socket.once("close", onClose);
    try {
      socket.end(bytes, () => finish(true));
    } catch {
      finish(false);
    }
  });
}

function authenticated(
  request: LocalControlRequest,
  descriptor: LocalControlEndpointDescriptor
): boolean {
  return request.schema === LOCAL_CONTROL_PROTOCOL_SCHEMA
    && request.runId === descriptor.runId
    && request.sessionId === descriptor.sessionId
    && request.hostName === descriptor.hostName
    && request.userId === descriptor.userId
    && request.endpointId === descriptor.endpointId
    && sameSecret(request.controlSecret, descriptor.controlSecret);
}

async function waitForPending(pending: Set<Promise<void>>): Promise<boolean> {
  const deadline = Date.now() + LOCAL_CONTROL_WRITE_DEADLINE_MS;
  while (pending.size > 0 && Date.now() < deadline) {
    let timer: NodeJS.Timeout | null = null;
    const tick = new Promise<void>((resolveWait) => {
      timer = setTimeout(resolveWait, 25);
    });
    await Promise.race([...pending, tick]);
    if (timer !== null) clearTimeout(timer);
  }
  return pending.size === 0;
}

export async function createLocalControlServer(input: {
  runRoot: string;
  runId: string;
  sessionId: string;
  runtimeDirectory?: string;
  handler: LocalControlHandler;
}): Promise<LocalControlServer> {
  const pending = new Set<Promise<void>>();
  const requestIds = new Set<string>();
  let accepting = true;
  let handler = input.handler;
  let endpoint: LocalControlEndpoint | null = null;

  const onConnection = (socket: Socket): void => {
    const work = (async () => {
      const frame = await readRequest(socket);
      if (frame.status === "disconnected") return;
      if (frame.status === "too_large") {
        await writeResponse(socket, response("request_too_large", "local control request is too large"));
        return;
      }
      if (frame.status === "invalid") {
        await writeResponse(socket, response("request_invalid", frame.message));
        return;
      }
      let request: LocalControlRequest;
      try {
        request = parseLocalControlRequest(frame.bytes);
      } catch (error) {
        await writeResponse(socket, response("request_invalid", String(error)));
        return;
      }
      const operationContext = requestOperation(request);
      if (!endpoint || !authenticated(request, endpoint.descriptor)) {
        await writeResponse(socket, response("request_invalid", "local control request identity is invalid"));
        return;
      }
      if (!accepting || endpoint === null) {
        await writeResponse(
          socket,
          response(
            "endpoint_unavailable",
            "local control endpoint is not accepting requests",
            "not_started",
            operationContext.operation
          )
        );
        return;
      }
      if (requestIds.has(request.requestId)) {
        await writeResponse(
          socket,
          response(
            "request_invalid",
            "local control request identity was already used",
            "not_started",
            operationContext.operation
          )
        );
        return;
      }
      if (requestIds.size >= MAX_LOCAL_CONTROL_REQUEST_IDS) {
        await writeResponse(
          socket,
          response(
            "endpoint_unavailable",
            "local control request capacity is exhausted",
            "not_started",
            operationContext.operation
          )
        );
        return;
      }
      requestIds.add(request.requestId);
      const handlerPromise = Promise.resolve().then(() => handler(request));
      let executionTimer: NodeJS.Timeout | null = null;
      const executionDeadline = new Promise<{ status: "timed_out" }>((resolveDeadline) => {
        executionTimer = setTimeout(
          () => resolveDeadline({ status: "timed_out" }),
          LOCAL_CONTROL_EXECUTION_DEADLINE_MS
        );
      });
      const execution = await Promise.race([
        handlerPromise.then(
          (value) => ({ status: "completed" as const, value }),
          () => ({ status: "failed" as const })
        ),
        executionDeadline
      ]);
      if (executionTimer !== null) clearTimeout(executionTimer);
      if (execution.status === "timed_out") {
        await writeResponse(
          socket,
          response(
            "execution_uncertain",
            operationContext.access === "read_only"
              ? "local control read-only execution deadline exceeded; accepted operation may still settle without durable mutation"
              : operationContext.access === "session_exit"
                ? "local control exit execution deadline exceeded; session shutdown may still be requested"
                : "local control execution deadline exceeded; accepted operation may still settle",
            uncertainMutation(operationContext.access),
            operationContext.operation
          )
        );
        try {
          const completed = await handlerPromise;
          if ("response" in completed) await completed.afterResponse?.();
        } catch {
          // The uncertainty response has already been delivered; the accepted
          // operation remains owned by the Supervisor lifecycle.
        }
        return;
      }
      if (execution.status === "failed") {
        await writeResponse(
          socket,
          response(
            "execution_failed",
            "local control execution failed",
            uncertainMutation(operationContext.access),
            operationContext.operation
          )
        );
        return;
      }
      const dispatched = execution.value;
      const result = preserveKnownOperation(
        "response" in dispatched ? dispatched.response : dispatched,
        operationContext.operation
      );
      await writeResponse(socket, result);
      if ("response" in dispatched) await dispatched.afterResponse?.();
    })().catch(() => undefined);
    pending.add(work);
    void work.finally(() => pending.delete(work));
  };

  endpoint = await createLocalControlEndpoint({
    runRoot: input.runRoot,
    runId: input.runId,
    sessionId: input.sessionId,
    runtimeDirectory: input.runtimeDirectory,
    onConnection
  });

  return {
    descriptor: endpoint.descriptor,
    descriptorPath: endpoint.descriptorPath,
    socketPath: endpoint.socketPath,
    setHandler: (next) => {
      handler = next;
    },
    close: async () => {
      accepting = false;
      endpoint?.setAccepting(false);
      return endpoint?.close(() => waitForPending(pending)) ?? { status: "confirmed" };
    }
  };
}
