import { chmod, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { runInit } from "../../../src/adapters/cli/init.js";
import { runBaselineAccept } from "../../../src/adapters/cli/baseline-accept.js";
import { runProseCommand } from "../../../src/adapters/cli/prose.js";
import { handleJsonRpcMessage } from "../../../src/adapters/protocol/stdio-server.js";

it("compiles, checks, and replaces only the managed block", async () => {
  const workspaceRoot = await mkdtemp(join(tmpdir(), "normproof-prose-"));
  const stdout: string[] = [];
  const stderr: string[] = [];
  const io = { stdout: { write: (text: string) => stdout.push(text) }, stderr: { write: (text: string) => stderr.push(text) } };
  const invoke = (args: string[]) => runProseCommand(args, io, workspaceRoot);
  const path = join(workspaceRoot, "AGENTS.md");
  try {
    await mkdir(join(workspaceRoot, "src"));
    await writeFile(join(workspaceRoot, "src/a.ts"), "export function a() {}\n");
    await writeFile(join(workspaceRoot, "src/b.ts"), 'export { a } from "./a.js";\n');
    await runInit({ workspaceRoot });
    await runBaselineAccept({ workspaceRoot });
    const leading = "\uFEFF# Instructions\r\n\r\n";
    const trailing = "\r\n\r\nOther instructions.\r\n";
    const stale = `${leading}<!-- normproof:begin -->\r\nold\r\n<!-- normproof:end -->${trailing}`;
    await writeFile(path, stale);
    if (process.platform !== "win32") await chmod(path, 0o664);
    expect(await invoke(["--check"])).toBe(2);
    expect(await readFile(path, "utf8")).toBe(stale);
    expect(await invoke(["--sync"])).toBe(0);
    const synced = await readFile(path, "utf8");
    if (process.platform !== "win32") expect((await stat(path)).mode & 0o777).toBe(0o664);
    expect(synced.startsWith(leading)).toBe(true);
    expect(synced.endsWith(trailing)).toBe(true);
    expect(synced).toContain("20");
    expect(await invoke(["--check"])).toBe(0);
    expect(await invoke(["--sync"])).toBe(0);
    expect(await readFile(path, "utf8")).toBe(synced);

    await writeFile(path, synced.replace("20", "21"));
    expect(await invoke(["--check"])).toBe(2);
    expect(await invoke([])).toBe(0);
    const response = JSON.parse((await handleJsonRpcMessage(JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "tools/call", params: {
        name: "compile_norm_prose", arguments: { workspaceRoot }
      }
    })))!);
    expect(response.result.content[0].text).toBe(stdout.at(-1));

    const malformed = synced.replace("<!-- normproof:end -->", "");
    await writeFile(path, malformed);
    expect(await invoke(["--sync"])).toBe(1);
    expect(await readFile(path, "utf8")).toBe(malformed);
  } finally {
    await rm(workspaceRoot, { recursive: true, force: true });
  }
});
