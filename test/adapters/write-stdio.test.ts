import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PassThrough, Readable, Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { FrameError, readFrames } from "../../src/adapters/protocol/frames.js";
import { runWriteGateStdio } from "../../src/adapters/write-gate/hook.js";

function request(id: number, filename: string): string {
  return JSON.stringify({
    jsonrpc: "2.0", id, method: "writeGate/check",
    params: { tool_name: "Write", tool_input: { file_path: filename, content: "export {};" } }
  }) + "\n";
}

async function frames(input: readonly Buffer[], limit: number): Promise<string[]> {
  const lines: string[] = [];
  for await (const line of readFrames(Readable.from(input), limit)) lines.push(line);
  return lines;
}

describe("write gate stdio", () => {
  it("answers each request with current workspace rules and its own ID", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "normproof-write-stdio-"));
    const input = new PassThrough();
    const output = new PassThrough();
    try {
      const serve = runWriteGateStdio(input, output, workspace);
      const responses = readFrames(output, 4096);
      input.write(request(7, "index.ts"));
      const first = await responses.next();
      if (first.done) throw new Error("The first request had no response");
      expect(JSON.parse(first.value)).toMatchObject({ jsonrpc: "2.0", id: 7,
        result: { decision: "allow", reasonCode: "not_configured" } });

      await mkdir(join(workspace, ".normproof"));
      await writeFile(join(workspace, ".normproof/write-rules.json"), JSON.stringify({
        version: "0.1.0",
        rules: [{ kind: "pathBoundary", id: "boundary", deny: ["index.ts"], message: "Protect the entry point." }]
      }));
      input.end(request(21, "index.ts"));
      const second = await responses.next();
      if (second.done) throw new Error("The second request had no response");
      expect(JSON.parse(second.value)).toMatchObject({ jsonrpc: "2.0", id: 21, result: { decision: "block" } });
      await serve;
    } finally {
      input.destroy();
      output.destroy();
      await rm(workspace, { recursive: true, force: true });
    }
  });

  it("answers malformed frames without admitting the wrong request", async () => {
    const payload = Readable.from([
      "{not json}\n",
      JSON.stringify({ jsonrpc: "2.0", id: 1, method: "unknown" }) + "\n",
      JSON.stringify({ jsonrpc: "2.0", id: 2, method: "writeGate/check", params: [] }) + "\n",
      JSON.stringify({ jsonrpc: "2.0", id: 3, method: "writeGate/check", params: { tool_name: "Read" } }) + "\n",
      request(4, "index.ts").trimEnd()
    ]);
    const received: unknown[] = [];
    const output = new Writable({ write(chunk, _encoding, callback) {
      received.push(JSON.parse(String(chunk)));
      callback();
    } });

    await runWriteGateStdio(payload, output, process.cwd());
    expect(received).toMatchObject([
      { id: null, error: { code: -32700, message: "Invalid JSON frame" } },
      { id: 1, error: { code: -32601 } },
      { id: 2, error: { code: -32602 } },
      { id: 3, result: { decision: "allow", reasonCode: "not_a_judged_write" } },
      { id: null, error: { code: -32700, message: "Frame ended before its newline" } }
    ]);
  });

  it("counts bytes across chunks and rejects oversized and invalid UTF-8 frames", async () => {
    const source = Buffer.from("\u4e2d\na\n");
    const chunks = [source.subarray(0, 1), source.subarray(1, 4), source.subarray(4)];
    expect(await frames(chunks, 3)).toEqual(["\u4e2d", "a"]);
    await expect(frames(chunks, 2)).rejects.toThrow(FrameError);
    await expect(frames([Buffer.from([0xff, 0x0a])], 1)).rejects.toThrow("Frame is not valid UTF-8");
  });
});
