import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";
import { decideWriteGate, type WriteGateFacts } from "../../runtime/write-gate/decision.js";
import { renderNormProfileToProse } from "../../engine/norm-prose-compiler.js";
import type { NormProfile } from "../../manifest/norm-profile.js";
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
    description: "Validate proposed write facts against fast write gate rules.",
    inputSchema: {
      type: "object",
      properties: {
        facts: { type: "object" },
        rules: { type: "object" }
      },
      required: ["facts", "rules"]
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
            const facts = args["facts"] as WriteGateFacts;
            const rules = args["rules"] as WriteRuleSet;
            if (!facts || !rules) {
              return JSON.stringify({
                jsonrpc: "2.0",
                id,
                error: { code: -32602, message: "check_file_write requires 'facts' and 'rules' objects" }
              });
            }
            const decision = decideWriteGate({
              write: { toolName: "write", path: facts.relativePath, content: "" },
              facts,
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
            const profile = args["profile"] as NormProfile;
            if (!profile) {
              return JSON.stringify({
                jsonrpc: "2.0",
                id,
                error: { code: -32602, message: "compile_norm_prose requires 'profile' object" }
              });
            }
            const prose = renderNormProfileToProse(profile);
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
