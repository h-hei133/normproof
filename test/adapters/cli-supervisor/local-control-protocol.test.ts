import { describe, expect, it } from "vitest";
import {
  LOCAL_CONTROL_PROTOCOL_SCHEMA,
  MAX_LOCAL_CONTROL_REQUEST_BYTES,
  MAX_LOCAL_CONTROL_RESPONSE_BYTES,
  MAX_LOCAL_CONTROL_TEXT_BYTES,
  encodeLocalControlResponse,
  encodeLocalControlRequest,
  parseLocalControlRequest,
  parseLocalControlResponse,
  truncateLocalControlText,
  type LocalControlResponse,
  type LocalControlHandoffDetail,
  type LocalControlRequest
} from "../../../src/adapters/cli-supervisor/local-control/protocol.js";
import { deriveOperatorGuidance } from "../../../src/adapters/cli-supervisor/operator-guidance/projection.js";
import { createSession } from "../../../src/adapters/cli-supervisor/session.js";

const statusGuidance = deriveOperatorGuidance(createSession({ agentCommand: ["agent"] }));

const request: LocalControlRequest = {
  schema: LOCAL_CONTROL_PROTOCOL_SCHEMA,
  runId: "run_protocol",
  sessionId: "session_protocol",
  hostName: "local-host",
  userId: 1000,
  endpointId: "endpoint_protocol",
  controlSecret: "a".repeat(64),
  requestId: "request_protocol",
  command: {
    command: "/np",
    args: ["intake", "repair", "雪", ""]
  }
};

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

describe("local control protocol", () => {
  it("round-trips one closed bounded handoff detail without internal records", () => {
    const handoff: LocalControlHandoffDetail = {
      handoffId: `handoff_${"a".repeat(64)}`,
      confirmationId: null,
      kind: "task",
      state: "prepared",
      packetId: "run_protocol",
      packetHash: "b".repeat(64),
      packetPath: "task/task-packet.json",
      repairBinding: null,
      reused: false,
      nextOperatorAction: "open task/task-packet.json and transfer it to the Agent",
      proofEvidence: false,
      proofTruth: false,
      finalizationAllowed: false
    };
    const response: LocalControlResponse = {
      schema: "normproof.local-control.response",
      status: "completed",
      mutation: "completed",
      operation: "prepare_handoff",
      message: "bounded response",
      handoff
    };

    expect(parseLocalControlResponse(encodeLocalControlResponse(response))).toEqual(response);
  });

  it("rejects unknown or unsafe handoff detail fields", () => {
    const response = {
      schema: "normproof.local-control.response",
      status: "completed",
      mutation: "completed",
      operation: "prepare_handoff",
      message: "bounded response",
      handoff: {
        handoffId: `handoff_${"a".repeat(64)}`,
        confirmationId: null,
        kind: "task",
        state: "prepared",
        packetId: "run_protocol",
        packetHash: "b".repeat(64),
        packetPath: "../outside.json",
        repairBinding: null,
        reused: false,
        nextOperatorAction: "safe",
        proofEvidence: false,
        proofTruth: false,
        finalizationAllowed: false,
        rawContent: "must not pass"
      }
    };
    expect(() => parseLocalControlResponse(Buffer.from(`${JSON.stringify(response)}\n`))).toThrow();
  });

  it("round-trips one bounded Unicode request without changing arguments", () => {
    const encoded = encodeLocalControlRequest(request);
    expect(encoded.byteLength).toBeLessThanOrEqual(MAX_LOCAL_CONTROL_REQUEST_BYTES);
    expect(parseLocalControlRequest(encoded)).toEqual(request);
  });

  it("encodes and parses a Unicode status response exactly at the frame boundary", () => {
    const response = nearBoundStatusResponse();
    const encoded = encodeLocalControlResponse(response);

    expect(encoded.byteLength).toBe(MAX_LOCAL_CONTROL_RESPONSE_BYTES);
    expect(encoded.at(-1)).toBe(0x0a);
    const parsed = parseLocalControlResponse(encoded);
    expect(parsed).toEqual(response);
    expect(Buffer.from(parsed.message, "utf8").subarray(0, 1)).toEqual(Buffer.from("f"));
    expect(Buffer.from(parsed.message, "utf8").subarray(-1)).toEqual(Buffer.from("!"));
    expect(parsed.message).toContain(`handoff_${"a".repeat(64)}`);
    expect(parsed.message).toContain(`packetHash=${"b".repeat(64)}`);
    expect(parsed.message).toContain("unicode=雪");
    expect(Buffer.from(parsed.message, "utf8").toString("utf8")).toBe(parsed.message);
  });

  it("requires one strict guidance object for successful status responses", () => {
    const response: LocalControlResponse = {
      schema: "normproof.local-control.response",
      status: "completed",
      mutation: "not_started",
      operation: "status",
      message: "status",
      guidance: statusGuidance
    };
    expect(parseLocalControlResponse(encodeLocalControlResponse(response))).toMatchObject({
      operation: "status",
      guidance: statusGuidance
    });
    expect(() => encodeLocalControlResponse({ ...response, guidance: undefined })).toThrow();
    expect(() => parseLocalControlResponse(Buffer.from(
      `${JSON.stringify({ ...response, guidance: { ...statusGuidance, extra: true } })}\n`,
      "utf8"
    ))).toThrow();
    expect(() => encodeLocalControlResponse({
      ...response,
      operation: "publish"
    } as unknown as LocalControlResponse)).toThrow();
  });

  it("rejects a response whose status violates the closed response contract", () => {
    const malformed = {
      ...nearBoundStatusResponse(),
      status: "not_a_local_control_status"
    } as unknown as LocalControlResponse;

    expect(() => encodeLocalControlResponse(malformed)).toThrow("local control response is invalid");
  });

  it.each([
    { ...request, extra: true },
    { ...request, command: { ...request.command, extra: true } },
    { ...request, runId: undefined },
    { ...request, command: { command: "/np", args: ["unknown"] } }
  ])("rejects closed-schema or malformed request %#", (value) => {
    expect(() => parseLocalControlRequest(Buffer.from(JSON.stringify(value)))).toThrow();
  });

  it("rejects an oversized frame before parsing unbounded content", () => {
    const oversized = Buffer.alloc(MAX_LOCAL_CONTROL_REQUEST_BYTES + 1, 0x20);
    expect(() => parseLocalControlRequest(oversized)).toThrow(/size|large|bounded/i);
  });

  it("truncates response text only at a complete UTF-8 boundary", () => {
    const text = `${"a".repeat(MAX_LOCAL_CONTROL_TEXT_BYTES - 2)}雪`;
    const truncated = truncateLocalControlText(text, MAX_LOCAL_CONTROL_TEXT_BYTES);

    expect(truncated).toBe("a".repeat(MAX_LOCAL_CONTROL_TEXT_BYTES - 2));
    expect(Buffer.byteLength(truncated, "utf8")).toBeLessThanOrEqual(MAX_LOCAL_CONTROL_TEXT_BYTES);
    expect(Buffer.from(truncated, "utf8").toString("utf8")).toBe(truncated);
  });

  it.each([
    Buffer.from(JSON.stringify(request), "utf8"),
    Buffer.from(`${JSON.stringify(request)}\n${JSON.stringify(request)}\n`, "utf8"),
    Buffer.from([0xff, 0xfe, 0x0a])
  ])("rejects incomplete, trailing, or invalid-encoding frames", (frame) => {
    expect(() => parseLocalControlRequest(frame)).toThrow();
  });

  it("rejects a control secret that is not the fixed independent secret size", () => {
    const malformed = { ...request, controlSecret: "abcdef0" };
    expect(() => parseLocalControlRequest(
      Buffer.from(`${JSON.stringify(malformed)}\n`, "utf8")
    )).toThrow(/secret|size|hash/i);
  });

  it.each([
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
  ] as const)("round-trips closed response status %s", (status) => {
    const response: LocalControlResponse = {
      schema: "normproof.local-control.response",
      status,
      mutation: "not_started",
      operation: null,
      message: "bounded response"
    };
    expect(parseLocalControlResponse(encodeLocalControlResponse(response))).toEqual(response);
  });
});
