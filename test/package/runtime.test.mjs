import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("installed CLI and protocol run on the configured Node version", async () => {
  const installed = process.env.NORMPROOF_INSTALL_DIR;
  assert.ok(installed, "Set NORMPROOF_INSTALL_DIR to the installed package directory");
  const cli = join(installed, "dist/adapters/cli/normproof.js");
  const server = join(installed, "dist/adapters/protocol/stdio-server.js");
  const cwd = await mkdtemp(join(tmpdir(), "normproof-runtime-"));

  function invoke(entry, args, input) {
    const response = spawnSync(process.execPath, [entry, ...args], { cwd, input, encoding: "utf8", timeout: 30_000 });
    if (response.error) throw response.error;
    assert.equal(response.status, 0, response.stderr);
    return response.stdout;
  }

  try {
    await mkdir(join(cwd, "src"));
    await writeFile(join(cwd, "src/entry.ts"), "export function value() { return 1; }\n");
    await writeFile(join(cwd, "src/use.ts"), 'export { value } from "./entry.js";\n');
    invoke(cli, ["init"]);
    invoke(cli, ["baseline", "accept"]);
    invoke(cli, ["prose", "--sync"]);
    invoke(cli, ["prose", "--check"]);
    assert.equal(JSON.parse(invoke(cli, ["judge"])).verdictStatus, "proven");

    for (const gate of ["write", "stop"]) {
      const output = await new Promise((resolve, reject) => {
        // Keep the pipe open to detect an accidental read from stdin.
        const child = spawn(process.execPath, [cli, "gate", gate, "--help"], { cwd, timeout: 4_000 });
        let stdout = "";
        child.stdout.setEncoding("utf8").on("data", (chunk) => { stdout += chunk; });
        child.on("error", reject);
        child.on("close", (code) => {
          if (code === 0) resolve(stdout);
          else reject(new Error(`gate ${gate} --help did not exit while stdin was open`));
        });
      });
      assert.match(output, new RegExp(`Usage: normproof gate ${gate}`));
    }

    const write = { tool_name: "Write", tool_input: { file_path: "src/entry.ts", content: "export function value() { return 2; }\n" } };
    const frame = { jsonrpc: "2.0", id: 7, method: "writeGate/check", params: write };
    const checked = JSON.parse(invoke(cli, ["gate", "write", "--stdio"], `${JSON.stringify(frame)}\n`));
    assert.equal(checked.id, 7);
    assert.equal(checked.result.decision, "allow");

    const judgement = { jsonrpc: "2.0", id: 8, method: "tools/call", params: {
      name: "judge_workspace", arguments: { workspaceRoot: cwd }
    } };
    const judged = JSON.parse(invoke(server, [], `${JSON.stringify(judgement)}\n`));
    assert.equal(JSON.parse(judged.result.content[0].text).verdictStatus, "proven");

    const artifacts = process.env.NORMPROOF_ARTIFACTS_DIR;
    assert.ok(artifacts, "Set NORMPROOF_ARTIFACTS_DIR to the standalone artifact directory");
    const pinnedWrite = JSON.parse(invoke(join(artifacts, "write.mjs"), ["--stdio"], `${JSON.stringify(frame)}\n`));
    assert.deepEqual(pinnedWrite, checked);
    assert.equal(JSON.parse(invoke(join(artifacts, "stop.mjs"), ["--emit-result"],
      JSON.stringify({ cwd, hook_event_name: "Stop", stop_hook_active: false }))).proofVerdict, "proven");
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
