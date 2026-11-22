import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runInitCommand } from "../../../src/adapters/cli/init.js";
import { runBaselineAccept } from "../../../src/adapters/cli/baseline-accept.js";
import { runSidecarCli } from "../../../src/adapters/sidecar-file/cli.js";
import { collectWriteGateFacts } from "../../../src/adapters/write-gate/facts.js";
import { decideWriteGate } from "../../../src/runtime/write-gate/decision.js";
import {
  handleJsonRpcMessage,
  PROTOCOL_REVISION,
  SERVER_NAME,
  SERVER_VERSION
} from "../../../src/adapters/protocol/stdio-server.js";

describe("stateless protocol endpoint (MCP stdio wire)", () => {
  it.each(["2025-11-25", "2026-07-28"])("negotiates supported revision %s and serves a subsequent call", async (protocolVersion) => {
    const response = JSON.parse((await handleJsonRpcMessage(JSON.stringify({
      jsonrpc: "2.0", id: "init", method: "initialize",
      params: { protocolVersion, capabilities: {}, clientInfo: { name: "wire-client", version: "1" } }
    })))!);
    expect(response.result).toEqual({
      protocolVersion, capabilities: { tools: { listChanged: false } },
      serverInfo: { name: SERVER_NAME, version: SERVER_VERSION }
    });
    expect(await handleJsonRpcMessage(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }))).toBeNull();
    const ping = JSON.parse((await handleJsonRpcMessage(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "ping" })))!);
    expect(ping.result).toEqual({});
    const next = JSON.parse((await handleJsonRpcMessage(JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/list" })))!);
    expect(next.result.tools).toHaveLength(4);
  });

  it("rejects unsupported revisions deterministically with the complete supported set", async () => {
    const request = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize",
      params: { protocolVersion: "1900-01-01", capabilities: {}, clientInfo: { name: "client", version: "1" } }
    });
    const raw = await handleJsonRpcMessage(request);
    expect(await handleJsonRpcMessage(request)).toBe(raw);
    expect(JSON.parse(raw!).error).toEqual({
      code: -32602,
      message: "Unsupported protocol version; supported: 2026-07-28, 2025-11-25",
      data: { supportedProtocolVersions: ["2026-07-28", "2025-11-25"] }
    });
  });

  it.each([undefined, null, [], {}, { protocolVersion: "2025-11-25" },
    { protocolVersion: "2025-11-25", capabilities: [], clientInfo: { name: "client", version: "1" } }
  ])("rejects malformed initialize parameters: %j", async (params) => {
    const raw = await handleJsonRpcMessage(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params }));
    expect(JSON.parse(raw!).error.code).toBe(-32602);
  });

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

    // Four: discovery, the judgement, the single-write check, and the prose compiler. Pinned so a tool
    // cannot be dropped while the suite still passes — the judgement was missing from the first delivery.
    expect(response.result.tools).toHaveLength(4);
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
    const { workspaceRoot, path, content, rules } = JSON.parse(request).params.arguments;
    const write = { toolName: "write", path, content };
    const collected = await collectWriteGateFacts(write, workspaceRoot, rules);
    expect(collected).toHaveProperty("facts");
    if ("facts" in collected) {
      expect(decision).toEqual(decideWriteGate({ write, facts: collected.facts, rules }));
    }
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

  it("judges proposed writes as a batch against their combined graph and leaves the files intact", async () => {
    const root = await mkdtemp(join(tmpdir(), "normproof-protocol-write-"));
    try {
      await mkdir(join(root, "src"));
      const a = { path: "src/a.ts", content: "import './b.js';\n" };
      const b = { path: "src/b.ts", content: "import './a.js';\n" };
      await writeFile(join(root, a.path), "export {};\n");
      await writeFile(join(root, b.path), "export {};\n");
      const check = async (candidate: Record<string, unknown>) => JSON.parse((await handleJsonRpcMessage(JSON.stringify({
        jsonrpc: "2.0", id: "batch", method: "tools/call", params: {
          name: "check_file_write", arguments: {
            workspaceRoot: root, rules: {
              version: "0.2.0", graphPattern: "src/**/*.ts",
              rules: [{ kind: "noNewCycle", id: "cycles", message: "Remove a runtime dependency." }]
            }, ...candidate
          }
        }
      })))!);
      const decision = (response: Awaited<ReturnType<typeof check>>) => JSON.parse(response.result.content[0].text);
      expect(decision(await check(a))).toEqual({ decision: "allow", reasonCode: "no_violation" });
      expect(decision(await check(b))).toEqual({ decision: "allow", reasonCode: "no_violation" });
      expect(decision(await check({ writes: [a, b] }))).toMatchObject({
        decision: "deny", reason: expect.stringContaining("src/a.ts -> src/b.ts -> src/a.ts")
      });
      const deletion = { path: b.path, content: null };
      const unresolved = await check({ writes: [a, deletion] });
      expect(unresolved.result.isError).toBe(true);
      expect(decision(unresolved)).toMatchObject({ decision: "could_not_decide" });
      expect(decision(await check({ writes: [{ ...a, content: "export {};\n" }, deletion] })))
        .toEqual({ decision: "allow", reasonCode: "no_violation" });
      expect(await check({ writes: [a, a] })).toMatchObject({ error: { code: -32602 } });
      expect(await check({ ...a, writes: [b] })).toMatchObject({ error: { code: -32602 } });
      expect(await check({ writes: [{ ...a, content: "x".repeat(1024 * 1024 + 1) }] }))
        .toMatchObject({ error: { code: -32602 } });
      expect(await readFile(join(root, a.path), "utf8")).toBe("export {};\n");
      expect(await readFile(join(root, b.path), "utf8")).toBe("export {};\n");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it.each([
    { path: "docs/notes.md", content: "# Notes\n", rules: [{ kind: "pathBoundary", id: "docs", message: "Keep docs here.", allow: ["docs/**"] }], expected: { decision: "allow", reasonCode: "no_violation" } },
    { path: "src/engine/new.ts", content: "import(candidate);\nexport function one() {}", rules: [{ kind: "moduleFunctionCeiling", id: "small", message: "Keep it small.", limit: 1 }], expected: { decision: "allow", reasonCode: "no_violation" } },
    { path: "src/engine/new.ts", content: "import(candidate);\nexport function one() {}\nexport function two() {}", rules: [{ kind: "moduleFunctionCeiling", id: "small", message: "Keep it small.", limit: 1 }], expected: { decision: "deny", reason: expect.stringContaining("small") } }
  ])("uses demand-driven facts on the shared protocol path: $path", async ({ path, content, rules, expected }) => {
    const responseRaw = await handleJsonRpcMessage(JSON.stringify({
      jsonrpc: "2.0", id: "demand", method: "tools/call",
      params: { name: "check_file_write", arguments: {
        workspaceRoot: process.cwd(), path, content, rules: { version: "0.1.0", rules }
      } }
    }));
    const response = JSON.parse(responseRaw!);
    expect(JSON.parse(response.result.content[0].text)).toMatchObject(expected);
    expect(response.result.isError).not.toBe(true);
  });

  it("calls compile_norm_prose tool successfully", async () => {
    const request = JSON.stringify({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "compile_norm_prose",
        arguments: {
          profile: {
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
          }
        }
      }
    });

    const responseRaw = await handleJsonRpcMessage(request);
    const response = JSON.parse(responseRaw!);
    expect(response.result.content[0].text).toContain("No dependency cycles");
  });

  it.each([undefined, null, [], "{}", 42, true])("rejects a non-object profile: %j", async (profile) => {
    const response = JSON.parse((await handleJsonRpcMessage(JSON.stringify({
      jsonrpc: "2.0", id: "shape", method: "tools/call",
      params: { name: "compile_norm_prose", arguments: { profile } }
    })))!);
    expect(response.error).toEqual({
      code: -32602, message: "compile_norm_prose requires 'profile' as an object"
    });
  });

  it("advertises the object shape and rejects invalid profiles and unknown expression fields", async () => {
    const listing = JSON.parse((await handleJsonRpcMessage(JSON.stringify({
      jsonrpc: "2.0", id: "schema", method: "tools/list"
    })))!);
    const schema = listing.result.tools.find((tool: { name: string }) => tool.name === "compile_norm_prose").inputSchema;
    expect(schema.properties.profile.type).toBe("object");
    expect(schema.properties.workspaceRoot.type).toBe("string");
    expect(schema.oneOf.map((option: { required: string[] }) => option.required)).toEqual([["profile"], ["workspaceRoot"]]);
    const valid = JSON.parse(await readFile("norm-packs/repository-engineering-v0/profile.json", "utf8"));
    const invalidExpression = structuredClone(valid);
    invalidExpression.obligationTemplates = [{
      id: "invalid", title: "Invalid expression", severity: "advisory",
      requiredWhen: { kind: "always" }, requiredEvidence: ["graph"], requiredAuthority: "A0",
      expression: { kind: "acyclic", evidenceId: "graph", unknownField: true }
    }];
    for (const profile of [{}, invalidExpression]) {
      const response = JSON.parse((await handleJsonRpcMessage(JSON.stringify({
        jsonrpc: "2.0", id: "invalid", method: "tools/call",
        params: { name: "compile_norm_prose", arguments: { profile } }
      })))!);
      expect(response.error.code).toBe(-32602);
      expect(response.error.message).toContain("invalid norm profile");
    }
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
        params: { name: "compile_norm_prose", arguments: { profile: {} } }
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

  describe("judge_workspace", () => {
    it("judges an initialized workspace against its generated profile", async () => {
      const workspaceRoot = await mkdtemp(join(tmpdir(), "protocol-initialized-"));
      try {
        await mkdir(join(workspaceRoot, "src"));
        await writeFile(join(workspaceRoot, "src/entry.ts"), "export function value() { return 1; }\n");
        await writeFile(join(workspaceRoot, "src/use.ts"), 'export { value } from "./entry.js";\n');
        const sink = { write: () => {} };
        expect(await runInitCommand([], { stdout: sink, stderr: sink }, workspaceRoot)).toBe(0);
        await runBaselineAccept({ workspaceRoot });

        const response = JSON.parse((await handleJsonRpcMessage(JSON.stringify({
          jsonrpc: "2.0", id: "judge-init", method: "tools/call",
          params: { name: "judge_workspace", arguments: { workspaceRoot } }
        })))!);
        expect(response.result.isError).toBe(false);
        expect(JSON.parse(response.result.content[0].text)).toMatchObject({ judged: true, verdictStatus: "proven" });
      } finally {
        await rm(workspaceRoot, { recursive: true, force: true });
      }
    });

    /**
     * The endpoint exists to serve the judgement to hosts with no hook layer. It shipped with a write-rule
     * check and a prose compiler and no way to ask for a verdict, so the surface answered every question
     * except the one it was authorised for. These cases pin the tool and, more importantly, pin that it
     * reaches its answer through the same entry the command line uses.
     */
    it("returns the same verdict for this repository that the command line reaches", async () => {
      const outputDir = await mkdtemp(join(tmpdir(), "protocol-judge-"));
      try {
        const response = await handleJsonRpcMessage(JSON.stringify({
          jsonrpc: "2.0",
          id: 7,
          method: "tools/call",
          params: { name: "judge_workspace", arguments: { workspaceRoot: process.cwd(), outputDir } }
        }));
        const parsed = JSON.parse(response ?? "{}");
        const payload = JSON.parse(parsed.result.content[0].text);
        expect(payload.judged).toBe(true);
        expect(payload.verdictStatus).toBe("proven");
        expect(parsed.result.isError).toBe(false);
        const direct = await runSidecarCli({
          inputPath: join(process.cwd(), ".normproof/judge-input.json"),
          evidenceManifestPath: join(process.cwd(), ".normproof/evidence-manifest.json"),
          outputDir: join(outputDir, "direct"), cwd: process.cwd()
        });
        expect(payload.verdictStatus).toBe(direct.result.verdictStatus);
        expect(payload.exitCode).toBe(direct.exitCode);
        expect(await readFile(join(outputDir, "verdict.json"), "utf8"))
          .toBe(await readFile(join(outputDir, "direct/verdict.json"), "utf8"));
      } finally {
        await rm(outputDir, { recursive: true, force: true });
      }
    }, 120_000);

    it("reports an unconfigured workspace as unjudged rather than as clean", async () => {
      const empty = await mkdtemp(join(tmpdir(), "protocol-unconfigured-"));
      try {
        const response = await handleJsonRpcMessage(JSON.stringify({
          jsonrpc: "2.0",
          id: 8,
          method: "tools/call",
          params: { name: "judge_workspace", arguments: { workspaceRoot: empty, outputDir: join(empty, "out") } }
        }));
        const parsed = JSON.parse(response ?? "{}");
        const payload = JSON.parse(parsed.result.content[0].text);
        // The distinction this project exists to make: nothing to judge is not the same as nothing wrong.
        expect(payload.judged).toBe(false);
        expect(payload.verdictStatus).toBeNull();
        expect(parsed.result.isError).toBe(true);
      } finally {
        await rm(empty, { recursive: true, force: true });
      }
    }, 60_000);

    it("rejects a call with no workspace root as an invalid parameter", async () => {
      const response = await handleJsonRpcMessage(JSON.stringify({
        jsonrpc: "2.0",
        id: 9,
        method: "tools/call",
        params: { name: "judge_workspace", arguments: {} }
      }));
      expect(JSON.parse(response ?? "{}").error.code).toBe(-32602);
    });

    it("is listed among the server's tools", async () => {
      const response = await handleJsonRpcMessage(JSON.stringify({ jsonrpc: "2.0", id: 10, method: "tools/list" }));
      const names = JSON.parse(response ?? "{}").result.tools.map((tool: { name: string }) => tool.name);
      expect(names).toContain("judge_workspace");
    });
  });

  describe("the shipped entry", () => {
    it("serves frames when the compiled module is run directly", async () => {
      /**
       * The gap this closes: the module was not a build entry, `runStdioServer` had no caller, and nothing
       * would have failed. A host configures this server by command, so "it exports a serve function" is not
       * the property that matters — "running it answers a frame" is.
       */
      const compiled = join(process.cwd(), "dist", "adapters", "protocol", "stdio-server.js");
      const reachable = await readFile(compiled).then(() => true, () => false);
      if (!reachable) {
        // The suite runs without a build in some environments; the build-entry lock in
        // test/package/package-boundary.test.ts covers the configuration either way.
        expect(reachable).toBe(false);
        return;
      }
      const served = await new Promise<string>((resolveFrame, rejectFrame) => {
        const child = spawn(process.execPath, [compiled], { stdio: ["pipe", "pipe", "ignore"] });
        let out = "";
        child.stdout.on("data", (chunk: Buffer) => {
          out += chunk.toString();
          if (out.includes("\n")) { child.kill(); resolveFrame(out); }
        });
        child.on("error", rejectFrame);
        child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) + "\n");
      });
      const parsed = JSON.parse(served.split("\n")[0] ?? "{}");
      expect(parsed.result.tools.map((tool: { name: string }) => tool.name)).toContain("judge_workspace");
    }, 30_000);
  });
});
