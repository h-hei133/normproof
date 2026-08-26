import { describe, expect, it } from "vitest";
import {
  handleJsonRpcMessage,
  PROTOCOL_REVISION,
  SERVER_NAME,
  SERVER_VERSION
} from "../../../src/adapters/protocol/stdio-server.js";

describe("stateless protocol endpoint (MCP stdio wire)", () => {
  it("declares protocol revision 2026-07-28 and server info on server/discover", async () => {
    const request = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "server/discover"
    });

    const responseRaw = await handleJsonRpcMessage(request);
    expect(responseRaw).not.toBeNull();

    const response = JSON.parse(responseRaw!);
    expect(response.jsonrpc).toBe("2.0");
    expect(response.id).toBe(1);
    expect(response.result.protocolVersion).toBe(PROTOCOL_REVISION);
    expect(response.result.protocolVersion).toBe("2026-07-28");
    expect(response.result.serverInfo).toEqual({
      name: SERVER_NAME,
      version: SERVER_VERSION
    });
    expect(response.result.capabilities.tools).toBeDefined();
  });

  it("lists tools on tools/list", async () => {
    const request = JSON.stringify({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list"
    });

    const responseRaw = await handleJsonRpcMessage(request);
    const response = JSON.parse(responseRaw!);

    expect(response.result.tools).toHaveLength(3);
    const names = response.result.tools.map((t: { name: string }) => t.name);
    expect(names).toContain("server/discover");
    expect(names).toContain("check_file_write");
    expect(names).toContain("compile_norm_prose");
  });

  it("judges a violating write through the shared facts collector within the latency budget", async () => {
    const request = JSON.stringify({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "check_file_write",
        arguments: {
          workspaceRoot: process.cwd(),
          path: "src/engine/new.ts",
          content: 'import { init } from "../adapters/cli/init.js";\nexport const x = 1;\n',
          rules: {
            version: "0.1.0",
            rules: [
              {
                id: "no_engine_to_adapters",
                kind: "forbiddenImport",
                from: "src/engine/**",
                to: "src/adapters/**",
                message: "Engine must not import adapters"
              }
            ]
          }
        }
      }
    });

    const t0 = performance.now();
    const responseRaw = await handleJsonRpcMessage(request);
    const duration = performance.now() - t0;

    const response = JSON.parse(responseRaw!);
    expect(response.id).toBe(3);
    const decision = JSON.parse(response.result.content[0].text);
    expect(decision.decision).toBe("deny");
    expect(decision.reason).toContain("no_engine_to_adapters");
    expect(duration).toBeLessThan(50); // fast wire latency
  });

  it("answers a write outside the workspace as could_not_decide rather than a denial", async () => {
    const request = JSON.stringify({
      jsonrpc: "2.0",
      id: "outside",
      method: "tools/call",
      params: {
        name: "check_file_write",
        arguments: {
          workspaceRoot: process.cwd(),
          path: "../outside.ts",
          content: "export const x = 1;\n",
          rules: { version: "0.1.0", rules: [] }
        }
      }
    });

    const responseRaw = await handleJsonRpcMessage(request);
    const response = JSON.parse(responseRaw!);
    const outcome = JSON.parse(response.result.content[0].text);
    expect(outcome.decision).toBe("could_not_decide");
    expect(response.result.isError).toBe(true);
  });

  it("calls compile_norm_prose tool successfully", async () => {
    const request = JSON.stringify({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "compile_norm_prose",
        arguments: {
          profile: JSON.stringify({
            name: "Test Norm Pack",
            version: "0",
            description: "A pack used by the protocol test.",
            id: "test-profile",
            obligationTemplates: [
              {
                id: "no_cycles",
                title: "No dependency cycles",
                severity: "blocking",
                requiredWhen: { kind: "always" },
                requiredEvidence: ["graph"],
                requiredAuthority: "A0",
                expression: { kind: "acyclic", evidenceId: "graph" }
              }
            ]
          })
        }
      }
    });

    const responseRaw = await handleJsonRpcMessage(request);
    const response = JSON.parse(responseRaw!);
    expect(response.result.content[0].text).toContain("No dependency cycles");
  });

  it("handles invalid requests and invalid methods gracefully with standard error codes", async () => {
    // 1. Invalid JSON
    const parseErrRaw = await handleJsonRpcMessage("broken json");
    const parseErr = JSON.parse(parseErrRaw!);
    expect(parseErr.error.code).toBe(-32700);

    // 2. Unknown method
    const unknownMethodRaw = await handleJsonRpcMessage(
      JSON.stringify({ jsonrpc: "2.0", id: 5, method: "nonexistent/method" })
    );
    const unknownMethod = JSON.parse(unknownMethodRaw!);
    expect(unknownMethod.error.code).toBe(-32601);

    // 3. Unknown tool in tools/call
    const unknownToolRaw = await handleJsonRpcMessage(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 6,
        method: "tools/call",
        params: { name: "nonexistent_tool" }
      })
    );
    const unknownTool = JSON.parse(unknownToolRaw!);
    expect(unknownTool.error.code).toBe(-32601);

    // 4. Missing required tool arguments
    const missingArgsRaw = await handleJsonRpcMessage(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 7,
        method: "tools/call",
        params: { name: "check_file_write", arguments: {} }
      })
    );
    const missingArgs = JSON.parse(missingArgsRaw!);
    expect(missingArgs.error.code).toBe(-32602);

    // 5. A malformed norm profile answers as invalid parameters, not an internal error
    const badProfileRaw = await handleJsonRpcMessage(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 8,
        method: "tools/call",
        params: { name: "compile_norm_prose", arguments: { profile: "{ not json" } }
      })
    );
    const badProfile = JSON.parse(badProfileRaw!);
    expect(badProfile.error.code).toBe(-32602);
    expect(badProfile.error.message).toContain("invalid norm profile");
  });

  it("is completely stateless across multiple sequential requests", async () => {
    const reqA = JSON.stringify({ jsonrpc: "2.0", id: "A", method: "server/discover" });
    const reqB = JSON.stringify({ jsonrpc: "2.0", id: "B", method: "server/discover" });

    const resA = JSON.parse((await handleJsonRpcMessage(reqA))!);
    const resB = JSON.parse((await handleJsonRpcMessage(reqB))!);

    expect(resA.id).toBe("A");
    expect(resB.id).toBe("B");
    expect(resA.result).toEqual(resB.result);
  });
});
