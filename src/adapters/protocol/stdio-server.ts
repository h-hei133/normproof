import type { Readable, Writable } from "node:stream";
import { assessWrites } from "../write-gate/assessment.js";
import type { WriteGateMemoryCache } from "../write-gate/index/index.js";
import { renderNormProfileToProse } from "../../engine/norm-prose-compiler.js";
import { parseNormProfile } from "../../manifest/norm-profile.js";
import { runSidecarCli } from "../sidecar-file/run.js";
import { workspaceProfileRoot } from "../cli/judge-argv.js";
import { WORKSPACE_CONFIG_PATHS } from "../../contracts/base/workspace-config.js";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parsePreparedWrites, WRITE_GATE_MAX_TARGETS } from "../../contracts/hooks/write-gate-contracts.js";
import { validateWriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import { FrameError, readFrames, writeFrame } from "./frames.js";
/**
 * Stateless Model Context Protocol (MCP) wire server over newline-delimited JSON-RPC stdio.
 *
 * Negotiates the declared revisions directly against wire frames without runtime SDK dependencies.
 *
 * Initialization advertises capabilities; it creates no judgement session or proof state.
 * Existing direct discovery and tool requests remain supported.
 */

export const PROTOCOL_REVISION = "2026-07-28";
export const SUPPORTED_PROTOCOL_VERSIONS = [PROTOCOL_REVISION, "2025-11-25"] as const;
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
    name: "judge_workspace",
    description:
      "Judge a workspace against the norms its own configuration declares, and return the verdict. This is " +
      "the judgement itself, not a projection of one: it runs the same single stateless invocation the " +
      "command line and the continuous-integration step run, over the configuration the workspace already " +
      "carries. A workspace with no NormProof configuration is reported as unjudgeable rather than as clean.",
    inputSchema: {
      type: "object",
      properties: {
        workspaceRoot: { type: "string" },
        outputDir: { type: "string" }
      },
      required: ["workspaceRoot"]
    }
  },
  {
    name: "check_file_write",
    description:
      "Assess a complete proposed file write or an atomic batch against the write rules. The server " +
      "collects workspace facts and evaluates cross-file rules over the combined proposed state. " +
      "In a batch, use null content for a deletion. This tool does not apply writes.",
    inputSchema: {
      type: "object",
      properties: {
        workspaceRoot: { type: "string" },
        path: { type: "string" },
        content: { type: "string" },
        isNewFile: { type: "boolean" },
        writes: {
          type: "array",
          minItems: 1,
          maxItems: WRITE_GATE_MAX_TARGETS,
          items: {
            type: "object",
            properties: { path: { type: "string", minLength: 1 }, content: { type: ["string", "null"] } },
            required: ["path", "content"],
            additionalProperties: false
          }
        },
        rules: { type: "object" }
      },
      required: ["workspaceRoot", "rules"],
      oneOf: [
        { required: ["path", "content"], not: { required: ["writes"] } },
        { required: ["writes"], not: { anyOf: [{ required: ["path"] }, { required: ["content"] }] } }
      ]
    }
  },
  {
    name: "compile_norm_prose",
    description: "Compile architecture instructions from a supplied norm profile or a workspace configuration.",
    inputSchema: {
      type: "object",
      properties: {
        profile: { type: "object" },
        workspaceRoot: { type: "string" }
      },
      oneOf: [
        { required: ["profile"], not: { required: ["workspaceRoot"] } },
        { required: ["workspaceRoot"], not: { required: ["profile"] } }
      ]
    }
  }
];

export async function handleJsonRpcMessage(
  rawMessage: string,
  context?: { workspaceRoot?: string; memoryCache?: WriteGateMemoryCache }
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

  if (request === null || typeof request !== "object" || Array.isArray(request)) {
    return JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request: expected an object" } });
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

  // JSON-RPC notifications carry no response. Initialized/cancelled/progress notifications do not
  // create a session, invoke a tool, or affect proof state on this stateless delivery surface.
  if (request.id === undefined) return null;

  try {
    switch (request.method) {
      case "initialize": {
        const params = request.params;
        const clientInfo = params?.["clientInfo"];
        const capabilities = params?.["capabilities"];
        if (
          typeof params?.["protocolVersion"] !== "string" ||
          capabilities === null || typeof capabilities !== "object" || Array.isArray(capabilities) ||
          clientInfo === null || typeof clientInfo !== "object" || Array.isArray(clientInfo) ||
          !("name" in clientInfo) || typeof clientInfo.name !== "string" ||
          !("version" in clientInfo) || typeof clientInfo.version !== "string"
        ) {
          return JSON.stringify({ jsonrpc: "2.0", id, error: {
            code: -32602, message: "initialize requires protocolVersion, capabilities, and clientInfo name/version"
          } });
        }
        const protocolVersion = params["protocolVersion"];
        if (!SUPPORTED_PROTOCOL_VERSIONS.some((supported) => supported === protocolVersion)) {
          return JSON.stringify({ jsonrpc: "2.0", id, error: {
            code: -32602,
            message: `Unsupported protocol version; supported: ${SUPPORTED_PROTOCOL_VERSIONS.join(", ")}`,
            data: { supportedProtocolVersions: SUPPORTED_PROTOCOL_VERSIONS }
          } });
        }
        return JSON.stringify({ jsonrpc: "2.0", id, result: {
          protocolVersion, capabilities: { tools: { listChanged: false } },
          serverInfo: { name: SERVER_NAME, version: SERVER_VERSION }
        } });
      }

      case "ping":
        return JSON.stringify({ jsonrpc: "2.0", id, result: {} });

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

          case "judge_workspace": {
            const workspaceRoot = args["workspaceRoot"];
            const outputDir = args["outputDir"];
            if (typeof workspaceRoot !== "string" || (outputDir !== undefined && typeof outputDir !== "string")) {
              return JSON.stringify({
                jsonrpc: "2.0",
                id,
                error: { code: -32602, message: "judge_workspace requires a string 'workspaceRoot' and an optional string 'outputDir'" }
              });
            }

            /**
             * The endpoint owns no judgement. It resolves the paths the workspace configuration owner
             * declares and hands them to the one judgement entry the command line uses, so a verdict served
             * here and a verdict produced by `normproof judge` come from the same code over the same inputs.
             * Anything else would be a second judgement path wearing a protocol frame.
             */
            let judged;
            try {
              judged = await runSidecarCli({
                inputPath: join(workspaceRoot, WORKSPACE_CONFIG_PATHS.judgeInput),
                outputDir: outputDir ?? join(workspaceRoot, WORKSPACE_CONFIG_PATHS.outputDir),
                evidenceManifestPath: join(workspaceRoot, WORKSPACE_CONFIG_PATHS.evidenceManifest),
                profileRootDir: await workspaceProfileRoot(workspaceRoot) ?? undefined,
                cwd: workspaceRoot
              });
            } catch (err) {
              // A workspace that cannot be judged is reported as unjudged, never as clean. Fail-closed is
              // the whole point: "no configuration found" and "no violations found" must not read alike.
              return JSON.stringify({
                jsonrpc: "2.0",
                id,
                result: {
                  content: [{ type: "text", text: JSON.stringify({ verdictStatus: null, judged: false, reason: (err as Error).message }) }],
                  isError: true
                }
              });
            }

            // A run that returned without reaching a verdict did not judge, whatever else it produced. The
            // sidecar reports a missing configuration as an error entry rather than by throwing, so reading
            // "it returned" as "it judged" would let an unconfigured workspace answer like a clean one.
            const reachedVerdict = judged.result.verdictStatus !== null;
            return JSON.stringify({
              jsonrpc: "2.0",
              id,
              result: {
                content: [{
                  type: "text",
                  text: JSON.stringify({
                    judged: reachedVerdict,
                    verdictStatus: judged.result.verdictStatus,
                    exitCode: judged.exitCode,
                    errors: judged.result.errors,
                    artifactPaths: judged.result.artifactPaths
                  })
                }],
                isError: !reachedVerdict || judged.result.verdictStatus !== "proven"
              }
            });
          }

          case "check_file_write": {
            const workspaceRoot = args["workspaceRoot"];
            const path = args["path"];
            const content = args["content"];
            const batch = args["writes"];
            const writes = batch === undefined
              ? typeof path === "string" && typeof content === "string" ? [{ toolName: "Write", path, content }] : undefined
              : path === undefined && content === undefined ? parsePreparedWrites(batch) : undefined;
            if (typeof workspaceRoot !== "string" || !writes || args["rules"] === undefined) {
              return JSON.stringify({
                jsonrpc: "2.0",
                id,
                error: {
                  code: -32602,
                  message: "check_file_write requires 'workspaceRoot', 'rules', and either string 'path' and 'content' or a valid 'writes' batch"
                }
              });
            }
            let rules;
            try {
              rules = validateWriteRuleSet(args["rules"]);
            } catch {
              return JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32602, message: "Invalid write rule set" } });
            }

            // Facts are collected by the same owner the hook path uses, so the endpoint judges on
            // measured counts and content-declared imports rather than caller-supplied claims.
            const decision = await assessWrites(resolve(workspaceRoot), writes, rules, context?.memoryCache);
            if (decision.decision === "allow" && decision.reasonCode === "could_not_decide") {
              return JSON.stringify({
                jsonrpc: "2.0",
                id,
                result: {
                  content: [{ type: "text", text: JSON.stringify({ decision: "could_not_decide", reason: decision.guidance ?? "The write facts are unavailable." }) }],
                  isError: true
                }
              });
            }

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
            const workspaceRoot = args["workspaceRoot"];
            if (workspaceRoot !== undefined) {
              if (raw !== undefined || typeof workspaceRoot !== "string" || workspaceRoot.trim().length === 0) {
                return JSON.stringify({ jsonrpc: "2.0", id, error: {
                  code: -32602, message: "compile_norm_prose requires either 'profile' or 'workspaceRoot'"
                } });
              }
              const { compileWorkspaceProse } = await import("../cli/prose.js");
              try {
                const prose = await compileWorkspaceProse(workspaceRoot);
                return JSON.stringify({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: prose }] } });
              } catch {
                return JSON.stringify({ jsonrpc: "2.0", id, result: {
                  content: [{ type: "text", text: "Workspace norms could not be compiled." }], isError: true
                } });
              }
            }
            if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
              return JSON.stringify({
                jsonrpc: "2.0",
                id,
                error: { code: -32602, message: "compile_norm_prose requires 'profile' as an object" }
              });
            }

            // Parse through the profile owner before compiling, so malformed input answers as an
            // invalid-parameter error rather than an internal one, and so the compiler never sees
            // a shape its own guards would have to reject.
            let parsed;
            try {
              parsed = parseNormProfile(JSON.stringify(raw), "protocol-request/profile.json");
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
  const { createWriteGateMemoryCache } = await import("../write-gate/index/index.js");
  const memoryCache = createWriteGateMemoryCache();
  try {
    for await (const line of readFrames(input, 32 * 1024 * 1024, true)) {
      const response = await handleJsonRpcMessage(line, { memoryCache });
      if (response !== null) await writeFrame(output, response);
    }
  } catch (error) {
    if (!(error instanceof FrameError)) throw error;
    await writeFrame(output, JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: error.message } }));
  }
}

/**
 * Serves when run directly, and stays inert when imported.
 *
 * The same guard the shipped hook entries use, and it is here because without it the module was
 * unreachable: it was not a build entry, so it never reached `dist/`, and `runStdioServer` had no caller,
 * so even a compiled copy would have exited without serving a frame. The implementation map meanwhile
 * described it as answering hosts that lack hook mechanisms. A delivery surface nobody can invoke is a
 * documentation claim, not a surface.
 */
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runStdioServer().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
