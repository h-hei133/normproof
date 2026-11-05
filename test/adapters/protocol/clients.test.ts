import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { once } from "node:events";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { LATEST_PROTOCOL_VERSION } from "@modelcontextprotocol/sdk/types.js";
import { describe, expect, it } from "vitest";

const entry = ["--import", "tsx", "src/adapters/protocol/stdio-server.ts"];

describe("protocol clients over stdio", () => {
  it("negotiates with the pinned legacy SDK and calls a tool", async () => {
    expect(LATEST_PROTOCOL_VERSION).toBe("2025-11-25");
    const transport = new StdioClientTransport({ command: process.execPath, args: entry, stderr: "pipe" });
    const client = new Client({ name: "legacy-client", version: "1" });
    try {
      await client.connect(transport);
      expect(client.getServerCapabilities()).toEqual({ tools: { listChanged: false } });
      expect(client.getServerVersion()).toEqual({ name: "NormProof", version: "0.1.0" });
      const listing = await client.listTools();
      expect(listing.tools.map((tool) => tool.name)).toContain("judge_workspace");
      const result = await client.callTool({ name: "server/discover", arguments: {} });
      expect(result.content).toEqual([{ type: "text", text: JSON.stringify({ protocolVersion: "2026-07-28", server: "NormProof" }) }]);
    } finally {
      await client.close();
    }
  }, 20_000);

  it("negotiates with a modern wire client before its tool call", async () => {
    const child = spawn(process.execPath, entry, { stdio: ["pipe", "pipe", "pipe"] });
    const closed = once(child, "close");
    const lines = createInterface({ input: child.stdout });
    const frames = lines[Symbol.asyncIterator]();
    try {
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {
        protocolVersion: "2026-07-28", capabilities: {}, clientInfo: { name: "modern-wire-client", version: "1" }
      } }) + "\n");
      const initialized = JSON.parse((await frames.next()).value!);
      expect(initialized.result.protocolVersion).toBe("2026-07-28");
      expect(initialized.result.capabilities).toEqual({ tools: { listChanged: false } });
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: {
        name: "server/discover", arguments: {}
      } }) + "\n");
      const called = JSON.parse((await frames.next()).value!);
      expect(called.id).toBe(2);
      expect(JSON.parse(called.result.content[0].text).server).toBe("NormProof");
    } finally {
      lines.close();
      child.stdin.end();
      child.kill();
      await closed;
    }
  }, 20_000);
});
