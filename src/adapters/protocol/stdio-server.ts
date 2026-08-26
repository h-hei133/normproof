import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";
import { decideWriteGate } from "../../runtime/write-gate/decision.js";
import { collectWriteGateFacts } from "../write-gate/facts.js";
import { renderNormProfileToProse } from "../../engine/norm-prose-compiler.js";
import { parseNormProfile } from "../../manifest/norm-profile.js";
import type { WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
/**
 * Stateless Model Context Protocol (MCP) wire server over newline-delimited JSON-RPC stdio.
 *
 * Implements the revision `2026-07-28` specification directly against wire frames without
 * external SDK dependencies, preserving the zero-runtime-dependency contract.
 *
 * Admissible under "invoked, not resident": no session handshake, no held state across requests.
 * Each request carries its own version and parameters; the server answers statelessly.
 */

export const PROTOCOL_REVISION = "2026-07-28";
export const SERVER_NAME = "NormProof";
export const SERVER_VERSION = "0.1.0";

type JsonRpcRequest = {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
};

type JsonRpcResponse = {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
};

export const TOOLS_MANIFEST = [
  {
    name: "server/discover",
    description: "Discover NormProof server protocol version and capabilities.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "check_file_write",
    description:
      "Validate a proposed file write against fast write gate rules. The caller supplies the full " +
      "proposed content; import rules read the specifiers that content declares, and a call without " +
      "content cannot be judged. Directory counts are measured by this server from its workspace root.",
    inputSchema: {
      type: "object",
      properties: {
        workspaceRoot: { type: "string" },
        path: { type: "string" },
        content: { type: "string" },
        isNewFile: { type: "boolean" },
        rules: { type: "object" }
      },
      required: ["workspaceRoot", "path", "content", "rules"]
    }
  },
  {
    name: "compile_norm_prose",
    description: "Compile a NormProfile into human-readable architecture instructions.",
    inputSchema: {
      type: "object",
      properties: {
        profile: { type: "object" }
      },
      required: ["profile"]
    }
  }
];

export async function handleJsonRpcMessage(
  rawMessage: string,
  _context?: { workspaceRoot?: string }
): Promise<string | null> {
  const trimmed = rawMessage.trim();
  if (trimmed.length === 0) return null;

  let request: JsonRpcRequest;
  try {
    request = JSON.parse(trimmed) as JsonRpcRequest;
  } catch (err) {
    const errorResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32700, message: `Parse error: ${(err as Error).message}` }
    };
    return JSON.stringify(errorResponse);
  }

  const id = request.id ?? null;

  if (request.jsonrpc !== "2.0" || typeof request.method !== "string") {
    const errorResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: "Invalid Request: jsonrpc must be '2.0' and method is required" }
    };
    return JSON.stringify(errorResponse);
  }

  try {
    switch (request.method) {
      case "server/discover": {
        const response: JsonRpcResponse = {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: PROTOCOL_REVISION,
            serverInfo: {
              name: SERVER_NAME,
              version: SERVER_VERSION
            },
            capabilities: {
              tools: { listChanged: false }
            }
          }
        };
        return JSON.stringify(response);
      }

      case "tools/list": {
        const response: JsonRpcResponse = {
          jsonrpc: "2.0",
          id,
          result: {
            tools: TOOLS_MANIFEST
          }
        };
        return JSON.stringify(response);
      }

      case "tools/call": {
        const params = request.params ?? {};
        const toolName = params["name"];
        const args = (params["arguments"] ?? {}) as Record<string, unknown>;

        if (typeof toolName !== "string") {
          return JSON.stringify({
            jsonrpc: "2.0",
            id,
            error: { code: -32602, message: "tools/call requires 'name' parameter" }
          });
        }

        switch (toolName) {
          case "server/discover": {
            return JSON.stringify({
              jsonrpc: "2.0",
              id,
              result: {
                content: [{ type: "text", text: JSON.stringify({ protocolVersion: PROTOCOL_REVISION, server: SERVER_NAME }) }]
              }
            });
          }

          case "check_file_write": {
            const workspaceRoot = args["workspaceRoot"];
            const path = args["path"];
            const content = args["content"];
            const rules = args["rules"] as WriteRuleSet | undefined;
            if (
              typeof workspaceRoot !== "string" ||
              typeof path !== "string" ||
              typeof content !== "string" ||
              rules === undefined
            ) {
              return JSON.stringify({
                jsonrpc: "2.0",
                id,
                error: {
                  code: -32602,
                  message: "check_file_write requires string 'workspaceRoot', 'path', 'content', and a 'rules' object"
                }
              });
            }

            // Facts are collected by the same owner the hook path uses, so the endpoint judges on
            // measured counts and content-declared imports rather than caller-supplied claims.
            const collected = await collectWriteGateFacts(
              { toolName: "write", path, content },
              workspaceRoot,
              rules
            );
            if ("failure" in collected) {
              return JSON.stringify({
                jsonrpc: "2.0",
                id,
                result: {
                  content: [{ type: "text", text: JSON.stringify({ decision: "could_not_decide", reason: collected.failure }) }],
                  isError: true
                }
              });
            }

            const decision = decideWriteGate({
              write: { toolName: "write", path, content },
              facts: collected.facts,
              rules
            });
            return JSON.stringify({
              jsonrpc: "2.0",
              id,
              result: {
                content: [{ type: "text", text: JSON.stringify(decision) }]
              }
            });
          }

          case "compile_norm_prose": {
            const raw = args["profile"];
            if (typeof raw !== "string") {
              return JSON.stringify({
                jsonrpc: "2.0",
                id,
                error: { code: -32602, message: "compile_norm_prose requires 'profile' as JSON text" }
              });
            }

            // Parse through the profile owner before compiling, so malformed input answers as an
            // invalid-parameter error rather than an internal one, and so the compiler never sees
            // a shape its own guards would have to reject.
            let parsed;
            try {
              parsed = parseNormProfile(raw, "protocol-request/profile.json");
            } catch (err) {
              return JSON.stringify({
                jsonrpc: "2.0",
                id,
                error: { code: -32602, message: `invalid norm profile: ${(err as Error).message}` }
              });
            }

            const prose = renderNormProfileToProse(parsed);
            return JSON.stringify({
              jsonrpc: "2.0",
              id,
              result: {
                content: [{ type: "text", text: prose }]
              }
            });
          }

          default: {
            return JSON.stringify({
              jsonrpc: "2.0",
              id,
              error: { code: -32601, message: `Tool not found: ${toolName}` }
            });
          }
        }
      }

      default: {
        return JSON.stringify({
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Method not found: ${request.method}` }
        });
      }
    }
  } catch (err) {
    return JSON.stringify({
      jsonrpc: "2.0",
      id,
      error: { code: -32603, message: `Internal error: ${(err as Error).message}` }
    });
  }
}

export async function runStdioServer(
  input: Readable = process.stdin,
  output: Writable = process.stdout
): Promise<void> {
  const rl = createInterface({ input, terminal: false });

  for await (const line of rl) {
    const response = await handleJsonRpcMessage(line);
    if (response !== null) {
      output.write(response + "\n");
    }
  }
}
