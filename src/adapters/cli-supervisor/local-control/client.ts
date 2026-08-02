import { randomBytes } from "node:crypto";
import { createConnection } from "node:net";
import { hostname } from "node:os";
import {
  inspectLinuxProcessStartIdentity,
  inspectProcessPresence
} from "../session-lifecycle/lease.js";
import { readLocalControlEndpointDescriptor } from "./endpoint.js";
import {
  encodeLocalControlRequest,
  MAX_LOCAL_CONTROL_RESPONSE_BYTES,
  LOCAL_CONTROL_PROTOCOL_SCHEMA,
  LOCAL_CONTROL_RESPONSE_SCHEMA,
  parseLocalControlResponse,
  type LocalControlRequest,
  type LocalControlResponse
} from "./protocol.js";
import {
  operationClass,
  parseSupervisorOperation,
  type SupervisorOperationClass
} from "../command/command-model.js";
import {
  LOCAL_CONTROL_EXECUTION_DEADLINE_MS,
  LOCAL_CONTROL_READ_DEADLINE_MS,
  LOCAL_CONTROL_WRITE_DEADLINE_MS
} from "./server.js";

export const LOCAL_CONTROL_CONNECTION_DEADLINE_MS = 500;
export const LOCAL_CONTROL_REQUEST_DEADLINE_MS = 500;
export const LOCAL_CONTROL_SCHEDULING_ALLOWANCE_MS = 500;
export const LOCAL_CONTROL_CLIENT_DEADLINE_MS =
  LOCAL_CONTROL_CONNECTION_DEADLINE_MS
  + LOCAL_CONTROL_REQUEST_DEADLINE_MS
  + LOCAL_CONTROL_READ_DEADLINE_MS
  + LOCAL_CONTROL_EXECUTION_DEADLINE_MS
  + LOCAL_CONTROL_WRITE_DEADLINE_MS
  + LOCAL_CONTROL_SCHEDULING_ALLOWANCE_MS;

type OperationContext = {
  operation: string | null;
  access: SupervisorOperationClass | null;
};

function result(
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

function localUserId(): number | null {
  const value = process.getuid?.();
  return value !== undefined && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function endpointStale(message: string, operation: string | null = null): LocalControlResponse {
  return result("endpoint_stale", message, "not_started", operation);
}

function operationContext(supervisorCommand: readonly string[]): OperationContext {
  if (supervisorCommand[0] !== "/np") return { operation: null, access: null };
  const parsed = parseSupervisorOperation({
    kind: "control",
    command: "/np",
    args: supervisorCommand.slice(1),
    raw: supervisorCommand.join(" ")
  });
  return parsed.status === "ok"
    ? { operation: parsed.operation.kind, access: operationClass(parsed.operation) }
    : { operation: null, access: null };
}

function deliveryFailureMutation(
  context: OperationContext,
  requestDelivered: boolean
): LocalControlResponse["mutation"] {
  return requestDelivered && context.access === "run_mutating" ? "uncertain" : "not_started";
}

async function ownerIsCurrent(descriptor: Awaited<ReturnType<typeof readLocalControlEndpointDescriptor>>): Promise<boolean> {
  if (descriptor.hostName !== hostname()) return false;
  const uid = localUserId();
  if (uid === null || descriptor.userId !== uid) return false;
  const presence = inspectProcessPresence(descriptor.processId);
  if (presence.status !== "present") return false;
  const start = inspectLinuxProcessStartIdentity(descriptor.processId);
  return start.status === "present" && start.processStartIdentity === descriptor.processStartIdentity;
}

function readResponse(
  socketPath: string,
  bytes: Buffer,
  context: OperationContext
): Promise<LocalControlResponse> {
  return new Promise((resolveResponse) => {
    const socket = createConnection(socketPath);
    const chunks: Buffer[] = [];
    let size = 0;
    let requestDelivered = false;
    let settled = false;
    const finish = (value: LocalControlResponse): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      resolveResponse(value);
    };
    const timer = setTimeout(() => {
      finish(result(
        requestDelivered ? "response_delivery_failed" : "endpoint_unavailable",
        requestDelivered ? "local control response timed out" : "local control endpoint is unavailable",
        deliveryFailureMutation(context, requestDelivered),
        context.operation
      ));
    }, LOCAL_CONTROL_CLIENT_DEADLINE_MS);
    socket.on("data", (chunk) => {
      const value = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += value.byteLength;
      if (size > MAX_LOCAL_CONTROL_RESPONSE_BYTES) {
        finish(result(
          "response_delivery_failed",
          "local control response is too large",
          deliveryFailureMutation(context, true),
          context.operation
        ));
        return;
      }
      chunks.push(value);
    });
    socket.once("error", () => finish(
      requestDelivered
        ? result(
            "response_delivery_failed",
            "local control response delivery failed",
            deliveryFailureMutation(context, true),
            context.operation
          )
        : result("endpoint_unavailable", "local control endpoint is unavailable", "not_started", context.operation)
    ));
    socket.once("close", () => {
      if (settled) return;
      try {
        finish(parseLocalControlResponse(Buffer.concat(chunks)));
      } catch {
        finish(result(
          "response_delivery_failed",
          "local control response is invalid",
          deliveryFailureMutation(context, requestDelivered),
          context.operation
        ));
      }
    });
    socket.once("connect", () => {
      try {
        socket.end(bytes);
        requestDelivered = true;
      } catch {
        finish(result("endpoint_unavailable", "local control endpoint is unavailable", "not_started", context.operation));
      }
    });
  });
}

export async function runLocalControlClient(input: {
  runRoot: string;
  runId: string;
  supervisorCommand: string[];
}): Promise<LocalControlResponse> {
  const context = operationContext(input.supervisorCommand);
  if (context.operation === null) {
    return result("request_invalid", "local control command is invalid");
  }
  let descriptor: Awaited<ReturnType<typeof readLocalControlEndpointDescriptor>>;
  try {
    descriptor = await readLocalControlEndpointDescriptor({ runRoot: input.runRoot });
  } catch (error) {
    const message = String(error);
    return message.includes("missing")
      ? result("endpoint_unavailable", "local control endpoint is unavailable", "not_started", context.operation)
      : endpointStale("local control endpoint descriptor is invalid or unsafe", context.operation);
  }
  if (descriptor.runId !== input.runId) return endpointStale("local control endpoint run identity does not match", context.operation);
  if (!await ownerIsCurrent(descriptor)) return endpointStale("local control endpoint owner identity is stale", context.operation);
  const uid = localUserId();
  if (uid === null) return endpointStale("local control user identity is unavailable", context.operation);
  try {
    const request: LocalControlRequest = {
      schema: LOCAL_CONTROL_PROTOCOL_SCHEMA,
      runId: input.runId,
      sessionId: descriptor.sessionId,
      hostName: hostname(),
      userId: uid,
      endpointId: descriptor.endpointId,
      controlSecret: descriptor.controlSecret,
      requestId: `request_${randomBytes(12).toString("hex")}`,
      command: {
        command: "/np",
        args: input.supervisorCommand.slice(1)
      }
    };
    return await readResponse(descriptor.socketPath, encodeLocalControlRequest(request), context);
  } catch {
    return result("request_invalid", "local control request is invalid", "not_started", context.operation);
  }
}
