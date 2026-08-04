import {
  requireBoolean,
  rejectUnknown,
  requireCompactId,
  requireFalse,
  requireHash,
  requireInt,
  requireObj,
  requireStr
} from "../../../contracts/v2/common.js";
import { normalizeHandoffPacketPath, validateHandoffRepairBinding, type HandoffRepairBinding } from "../../../runtime/operator-handoff/index.js";
import type { ControlInputClass } from "../input-classifier.js";
import { parseSupervisorOperation } from "../command/command-model.js";
import {
  validateOperatorGuidance,
  type OperatorGuidance
} from "../operator-guidance/projection.js";

export const LOCAL_CONTROL_PROTOCOL_SCHEMA = "normproof.local-control.request";
export const LOCAL_CONTROL_RESPONSE_SCHEMA = "normproof.local-control.response";
export const MAX_LOCAL_CONTROL_REQUEST_BYTES = 16 * 1024;
export const MAX_LOCAL_CONTROL_RESPONSE_BYTES = 32 * 1024;
export const MAX_LOCAL_CONTROL_ARGUMENTS = 16;
export const MAX_LOCAL_CONTROL_TEXT_BYTES = 4 * 1024;

function utf8SequenceLength(byte: number): number {
  if ((byte & 0x80) === 0) return 1;
  if ((byte & 0xe0) === 0xc0) return 2;
  if ((byte & 0xf0) === 0xe0) return 3;
  if ((byte & 0xf8) === 0xf0) return 4;
  return 0;
}

export function truncateLocalControlText(value: string, maxBytes: number): string {
  const bytes = Buffer.from(value, "utf8");
  if (bytes.byteLength <= maxBytes) return value;
  let end = Math.max(0, maxBytes);
  while (end > 0) {
    let start = end - 1;
    while (start > 0 && (bytes[start]! & 0xc0) === 0x80) start -= 1;
    const length = utf8SequenceLength(bytes[start]!);
    if (length > 0 && start + length <= end) break;
    end = start;
  }
  return bytes.subarray(0, end).toString("utf8");
}

const REQUEST_KEYS = new Set([
  "schema",
  "runId",
  "sessionId",
  "hostName",
  "userId",
  "endpointId",
  "controlSecret",
  "requestId",
  "command"
]);
const COMMAND_KEYS = new Set(["command", "args"]);

export type LocalControlRequest = {
  schema: typeof LOCAL_CONTROL_PROTOCOL_SCHEMA;
  runId: string;
  sessionId: string;
  hostName: string;
  userId: number;
  endpointId: string;
  controlSecret: string;
  requestId: string;
  command: {
    command: "/np";
    args: string[];
  };
};

export type LocalControlResponseStatus =
  | "completed"
  | "rejected"
  | "blocked"
  | "ownership_unconfirmed"
  | "handoff_required"
  | "endpoint_unavailable"
  | "endpoint_stale"
  | "request_invalid"
  | "request_too_large"
  | "execution_failed"
  | "execution_uncertain"
  | "response_delivery_failed";

export type LocalControlMutationOutcome =
  | "not_started"
  | "completed"
  | "may_have_occurred"
  | "uncertain";

export type LocalControlHandoffDetail = {
  handoffId: string;
  confirmationId: string | null;
  kind: "task" | "repair";
  state: "prepared" | "confirmed" | "reused" | "blocked" | "stale" | "invalid";
  packetId: string;
  packetHash: string;
  packetPath: string;
  repairBinding: HandoffRepairBinding | null;
  reused: boolean;
  nextOperatorAction: string;
  proofEvidence: false;
  proofTruth: false;
  finalizationAllowed: false;
};

export type LocalControlResponse = {
  schema: typeof LOCAL_CONTROL_RESPONSE_SCHEMA;
  status: LocalControlResponseStatus;
  mutation: LocalControlMutationOutcome;
  operation: string | null;
  message: string;
  handoff?: LocalControlHandoffDetail;
  guidance?: OperatorGuidance;
};

export type LocalControlResponseEncodingFailure = "frame_size" | "invalid_structure";

export class LocalControlResponseEncodingError extends Error {
  readonly failure: LocalControlResponseEncodingFailure;

  constructor(failure: LocalControlResponseEncodingFailure, message: string) {
    super(message);
    this.name = "LocalControlResponseEncodingError";
    this.failure = failure;
  }
}

const RESPONSE_STATUSES = new Set<LocalControlResponseStatus>([
  "completed",
  "rejected",
  "blocked",
  "ownership_unconfirmed",
  "handoff_required",
  "endpoint_unavailable",
  "endpoint_stale",
  "request_invalid",
  "request_too_large",
  "execution_failed",
  "execution_uncertain",
  "response_delivery_failed"
]);

const MUTATION_OUTCOMES = new Set<LocalControlMutationOutcome>([
  "not_started",
  "completed",
  "may_have_occurred",
  "uncertain"
]);

const HANDOFF_DETAIL_KEYS = new Set([
  "handoffId",
  "confirmationId",
  "kind",
  "state",
  "packetId",
  "packetHash",
  "packetPath",
  "repairBinding",
  "reused",
  "nextOperatorAction",
  "proofEvidence",
  "proofTruth",
  "finalizationAllowed"
]);

function boundedText(value: unknown, label: string, maxBytes: number): string {
  const text = requireStr(value, label);
  if (Buffer.byteLength(text, "utf8") > maxBytes) {
    throw new Error(`${label} exceeds bounded text size`);
  }
  return text;
}

function requireArgumentArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string")) {
    throw new Error(`${label} must be a string array`);
  }
  return [...value];
}

function parseHandoffDetail(value: unknown): LocalControlHandoffDetail {
  const record = requireObj(value, "local control response.handoff");
  rejectUnknown(record, HANDOFF_DETAIL_KEYS, "local control response.handoff");
  if (!/^handoff_[a-f0-9]{64}$/u.test(String(record.handoffId))) {
    throw new Error("local control response.handoff.handoffId is invalid");
  }
  const confirmationId = record.confirmationId === null
    ? null
    : requireCompactId(record.confirmationId, "local control response.handoff.confirmationId");
  if (record.kind !== "task" && record.kind !== "repair") throw new Error("local control response.handoff.kind is invalid");
  const states = new Set(["prepared", "confirmed", "reused", "blocked", "stale", "invalid"]);
  if (typeof record.state !== "string" || !states.has(record.state)) throw new Error("local control response.handoff.state is invalid");
  const repairBinding = record.repairBinding === null
    ? null
    : validateHandoffRepairBinding(record.repairBinding);
  if (record.kind === "task" && repairBinding !== null) throw new Error("task handoff detail cannot have repair binding");
  if (record.kind === "repair" && repairBinding === null) throw new Error("repair handoff detail requires repair binding");
  return {
    handoffId: `handoff_${String(record.handoffId).slice("handoff_".length)}`,
    confirmationId,
    kind: record.kind,
    state: record.state as LocalControlHandoffDetail["state"],
    packetId: requireCompactId(record.packetId, "local control response.handoff.packetId"),
    packetHash: requireHash(record.packetHash, "local control response.handoff.packetHash"),
    packetPath: normalizeHandoffPacketPath(record.packetPath, "local control response.handoff.packetPath"),
    repairBinding,
    reused: requireBoolean(record.reused, "local control response.handoff.reused"),
    nextOperatorAction: boundedText(record.nextOperatorAction, "local control response.handoff.nextOperatorAction", 512),
    proofEvidence: requireFalse(record.proofEvidence, "local control response.handoff.proofEvidence"),
    proofTruth: requireFalse(record.proofTruth, "local control response.handoff.proofTruth"),
    finalizationAllowed: requireFalse(record.finalizationAllowed, "local control response.handoff.finalizationAllowed")
  };
}

function parseRequestValue(value: unknown): LocalControlRequest {
  const record = requireObj(value, "local control request");
  rejectUnknown(record, REQUEST_KEYS, "local control request");
  const commandRecord = requireObj(record.command, "local control request.command");
  rejectUnknown(commandRecord, COMMAND_KEYS, "local control request.command");
  const args = requireArgumentArray(commandRecord.args, "local control request.command.args");
  if (args.length > MAX_LOCAL_CONTROL_ARGUMENTS) {
    throw new Error("local control request has too many command arguments");
  }
  const boundedArgs = args.map((arg, index) => {
    if (Buffer.byteLength(arg, "utf8") > MAX_LOCAL_CONTROL_TEXT_BYTES) {
      throw new Error(`local control request.command.args[${index}] exceeds bounded text size`);
    }
    return arg;
  });
  const command = boundedText(
    commandRecord.command,
    "local control request.command.command",
    MAX_LOCAL_CONTROL_TEXT_BYTES
  );
  if (command !== "/np") throw new Error("local control command must be /np");
  const input: ControlInputClass = {
    kind: "control",
    command,
    args: boundedArgs,
    raw: [command, ...boundedArgs].join(" ")
  };
  if (parseSupervisorOperation(input).status === "rejected") {
    throw new Error("local control command is not a supported Supervisor operation");
  }
  const schema = requireStr(record.schema, "local control request.schema");
  if (schema !== LOCAL_CONTROL_PROTOCOL_SCHEMA) {
    throw new Error("local control request schema is unsupported");
  }
  const userId = requireInt(record.userId, "local control request.userId");
  if (userId < 0) throw new Error("local control request.userId must not be negative");
  const controlSecret = requireHash(record.controlSecret, "local control request.controlSecret");
  if (controlSecret.length !== 64) {
    throw new Error("local control request.controlSecret has invalid size");
  }
  return {
    schema: LOCAL_CONTROL_PROTOCOL_SCHEMA,
    runId: requireCompactId(record.runId, "local control request.runId"),
    sessionId: requireCompactId(record.sessionId, "local control request.sessionId"),
    hostName: boundedText(record.hostName, "local control request.hostName", 255),
    userId,
    endpointId: requireCompactId(record.endpointId, "local control request.endpointId"),
    controlSecret,
    requestId: requireCompactId(record.requestId, "local control request.requestId"),
    command: { command: "/np", args: boundedArgs }
  };
}

function frameText(bytes: Buffer, label: string, maxBytes: number): string {
  if (bytes.byteLength > maxBytes) throw new Error(`${label} exceeds bounded frame size`);
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`${label} is not valid UTF-8`);
  }
  if (!text.endsWith("\n")) throw new Error(`${label} is incomplete`);
  text = text.slice(0, -1);
  if (text.includes("\n") || text.includes("\r")) {
    throw new Error(`${label} contains trailing frame data`);
  }
  return text;
}

export function encodeLocalControlRequest(request: LocalControlRequest): Buffer {
  const canonical = parseRequestValue(request);
  const text = JSON.stringify(canonical);
  const bytes = Buffer.from(`${text}\n`, "utf8");
  if (bytes.byteLength > MAX_LOCAL_CONTROL_REQUEST_BYTES) {
    throw new Error("local control request exceeds bounded frame size");
  }
  return bytes;
}

export function parseLocalControlRequest(bytes: Buffer): LocalControlRequest {
  const text = frameText(bytes, "local control request", MAX_LOCAL_CONTROL_REQUEST_BYTES);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("local control request is malformed JSON");
  }
  return parseRequestValue(value);
}

export function encodeLocalControlResponse(response: LocalControlResponse): Buffer {
  try {
    if (response.schema !== LOCAL_CONTROL_RESPONSE_SCHEMA) {
      throw new Error("local control response schema is unsupported");
    }
    const status = boundedText(response.status, "local control response.status", 64);
    if (!RESPONSE_STATUSES.has(status as LocalControlResponseStatus)) {
      throw new Error("local control response.status is unsupported");
    }
    const mutation = boundedText(response.mutation, "local control response.mutation", 64);
    if (!MUTATION_OUTCOMES.has(mutation as LocalControlMutationOutcome)) {
      throw new Error("local control response.mutation is unsupported");
    }
    const operation = response.operation === null
      ? null
      : boundedText(response.operation, "local control response.operation", 128);
    const message = boundedText(
      response.message,
      "local control response.message",
      MAX_LOCAL_CONTROL_RESPONSE_BYTES
    );
    const guidance = response.guidance === undefined
      ? undefined
      : validateOperatorGuidance(response.guidance);
    if (operation === "status" && status === "completed" && guidance === undefined) {
      throw new Error("successful local control status requires guidance");
    }
    if (operation !== "status" && guidance !== undefined) {
      throw new Error("local control guidance is only valid for status");
    }
    const text = JSON.stringify({
      schema: LOCAL_CONTROL_RESPONSE_SCHEMA,
      status,
      mutation,
      operation,
      message,
      ...(response.handoff === undefined ? {} : { handoff: parseHandoffDetail(response.handoff) }),
      ...(guidance === undefined ? {} : { guidance })
    });
    const bytes = Buffer.from(`${text}\n`, "utf8");
    if (bytes.byteLength > MAX_LOCAL_CONTROL_RESPONSE_BYTES) {
      throw new LocalControlResponseEncodingError(
        "frame_size",
        "local control response exceeds bounded frame size"
      );
    }
    return bytes;
  } catch (error) {
    if (error instanceof LocalControlResponseEncodingError) throw error;
    throw new LocalControlResponseEncodingError(
      "invalid_structure",
      "local control response is invalid"
    );
  }
}

export function parseLocalControlResponse(bytes: Buffer): LocalControlResponse {
  const text = frameText(bytes, "local control response", MAX_LOCAL_CONTROL_RESPONSE_BYTES);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("local control response is malformed JSON");
  }
  const record = requireObj(value, "local control response");
  rejectUnknown(record, new Set(["schema", "status", "mutation", "operation", "message", "handoff", "guidance"]), "local control response");
  if (record.schema !== LOCAL_CONTROL_RESPONSE_SCHEMA) throw new Error("local control response schema is unsupported");
  const status = boundedText(record.status, "local control response.status", 64);
  if (!RESPONSE_STATUSES.has(status as LocalControlResponseStatus)) {
    throw new Error("local control response.status is unsupported");
  }
  const mutation = boundedText(record.mutation, "local control response.mutation", 64);
  if (!MUTATION_OUTCOMES.has(mutation as LocalControlMutationOutcome)) {
    throw new Error("local control response.mutation is unsupported");
  }
  const operation = record.operation === null
    ? null
    : boundedText(record.operation, "local control response.operation", 128);
  const guidance = record.guidance === undefined
    ? undefined
    : validateOperatorGuidance(record.guidance);
  if (operation === "status" && status === "completed" && guidance === undefined) {
    throw new Error("successful local control status requires guidance");
  }
  if (operation !== "status" && guidance !== undefined) {
    throw new Error("local control guidance is only valid for status");
  }
  return {
    schema: LOCAL_CONTROL_RESPONSE_SCHEMA,
    status: status as LocalControlResponseStatus,
    mutation: mutation as LocalControlMutationOutcome,
    operation,
    message: boundedText(record.message, "local control response.message", MAX_LOCAL_CONTROL_RESPONSE_BYTES),
    ...(record.handoff === undefined ? {} : { handoff: parseHandoffDetail(record.handoff) }),
    ...(guidance === undefined ? {} : { guidance })
  };
}
