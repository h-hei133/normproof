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

export const LOCAL_CONTROL_CLIENT_DEADLINE_MS = 2_000;

function result(
  status: LocalControlResponse["status"],
  message: string,
  mutation: LocalControlResponse["mutation"] = "not_started"
): LocalControlResponse {
  return {
    schema: LOCAL_CONTROL_RESPONSE_SCHEMA,
    status,
    mutation,
    operation: null,
    message
  };
}

function localUserId(): number | null {
  const value = process.getuid?.();
  return value !== undefined && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function endpointStale(message: string): LocalControlResponse {
  return result("endpoint_stale", message);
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

function readResponse(socketPath: string, bytes: Buffer): Promise<LocalControlResponse> {
  return new Promise((resolveResponse) => {
    const socket = createConnection(socketPath);
    const chunks: Buffer[] = [];
    let size = 0;
    let connected = false;
    let settled = false;
    const finish = (value: LocalControlResponse): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      resolveResponse(value);
    };
    const timer = setTimeout(() => {
      finish(result("response_delivery_failed", "local control response timed out", "uncertain"));
    }, LOCAL_CONTROL_CLIENT_DEADLINE_MS);
    socket.on("data", (chunk) => {
      const value = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += value.byteLength;
      if (size > MAX_LOCAL_CONTROL_RESPONSE_BYTES) {
        finish(result("response_delivery_failed", "local control response is too large", "uncertain"));
        return;
      }
      chunks.push(value);
    });
    socket.once("error", () => finish(
      connected
        ? result("response_delivery_failed", "local control response delivery failed", "uncertain")
        : result("endpoint_unavailable", "local control endpoint is unavailable")
    ));
    socket.once("close", () => {
      if (settled) return;
      try {
        finish(parseLocalControlResponse(Buffer.concat(chunks)));
      } catch {
        finish(result("response_delivery_failed", "local control response is invalid", "uncertain"));
      }
    });
    socket.once("connect", () => {
      connected = true;
      try {
        socket.end(bytes);
      } catch {
        finish(result("endpoint_unavailable", "local control endpoint is unavailable"));
      }
    });
  });
}

export async function runLocalControlClient(input: {
  runRoot: string;
  runId: string;
  supervisorCommand: string[];
}): Promise<LocalControlResponse> {
  let descriptor: Awaited<ReturnType<typeof readLocalControlEndpointDescriptor>>;
  try {
    descriptor = await readLocalControlEndpointDescriptor({ runRoot: input.runRoot });
  } catch (error) {
    const message = String(error);
    return message.includes("missing")
      ? result("endpoint_unavailable", "local control endpoint is unavailable")
      : endpointStale("local control endpoint descriptor is invalid or unsafe");
  }
  if (descriptor.runId !== input.runId) return endpointStale("local control endpoint run identity does not match");
  if (!await ownerIsCurrent(descriptor)) return endpointStale("local control endpoint owner identity is stale");
  const uid = localUserId();
  if (uid === null) return endpointStale("local control user identity is unavailable");
  if (input.supervisorCommand[0] !== "/np") {
    return result("request_invalid", "local control command is invalid");
  }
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
    return await readResponse(descriptor.socketPath, encodeLocalControlRequest(request));
  } catch {
    return result("request_invalid", "local control request is invalid");
  }
}
