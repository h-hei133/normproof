import { lstat, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { Readable, Writable } from "node:stream";
import { pathToFileURL } from "node:url";
import {
  buildWriteGateHookOutput,
  buildWriteGateResultOutput,
  parseWriteGateHookPayload,
  WRITE_GATE_MAX_BATCH_BYTES,
  type ProposedWrite,
  type WriteGateDecision
} from "../../contracts/hooks/write-gate-contracts.js";
import { parseWriteRuleSetText, type WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import { WORKSPACE_CONFIG_DIR, WORKSPACE_CONFIG_PATHS } from "../../contracts/base/workspace-config.js";
import { FrameError, readFrames, writeFrame } from "../protocol/frames.js";
import { assessWrites } from "./assessment.js";
import type { WriteGateMemoryCache } from "./index/index.js";

/**
 * Write gate: the `PreToolUse` hook entry point.
 *
 * A host agent runs this before every write. The gate either lets the write proceed or denies it,
 * returning the violated rule and the repair as `permissionDecisionReason`.
 *
 * This is an adapter. It maps a host payload to a decision and a decision to a host response; it
 * decides no proof truth. Continuous integration re-judges independently, so a gate that declines to
 * act cannot turn an open obligation into a closed one.
 */

/**
 * Configuration a workspace declares to opt into the gate.
 *
 * Re-exported from the one owner of the layout rather than restated: `normproof init` writes these
 * paths and this gate reads them, and when the two carried separate literals the generated
 * configuration was written where the reader did not look.
 */
export const WRITE_GATE_CONFIG_DIR = WORKSPACE_CONFIG_DIR;

/** Only an absent configuration opts out; unreadable or invalid declared rules remain unknown. */
export async function loadWriteRules(workspaceRoot: string): Promise<WriteRuleSet | null> {
  const path = join(workspaceRoot, WORKSPACE_CONFIG_PATHS.writeRules);
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch (error) {
    if (error !== null && typeof error === "object" && "code" in error && error.code === "ENOENT") {
      // readFile follows links: a dangling declared leaf also reports ENOENT.
      // Inspect only the leaf and fixed parent; do not walk configuration ancestors.
      try {
        await lstat(path);
      } catch (inspectionError) {
        if (inspectionError !== null && typeof inspectionError === "object" && "code" in inspectionError &&
            inspectionError.code === "ENOENT") {
          try {
            const parent = await lstat(join(workspaceRoot, WRITE_GATE_CONFIG_DIR));
            if (parent.isDirectory()) return null;
          } catch (parentError) {
            if (parentError !== null && typeof parentError === "object" && "code" in parentError &&
                parentError.code === "ENOENT") return null;
          }
          // A parent link with an absent leaf remains unknown, including a link
          // to a real directory. Readable rules through that link still work.
        }
      }
    }
    throw new Error("Write rule configuration could not be read.");
  }
  try {
    return parseWriteRuleSetText(text);
  } catch {
    throw new Error("Write rule configuration is invalid.");
  }
}

export type WriteGateResult = {
  decision: WriteGateDecision;
};

/**
 * Judges a proposed write and returns the gate decision.
 */
export async function runWriteGate(input: {
  workspaceRoot: string;
  toolName: string;
  path: string;
  content: string | undefined;
}): Promise<WriteGateResult> {
  return runWriteBatch(input.workspaceRoot, [{ toolName: input.toolName, path: input.path, content: input.content }]);
}

export async function runWriteBatch(
  root: string, writes: readonly ProposedWrite[], memoryCache?: WriteGateMemoryCache
): Promise<WriteGateResult> {
  const workspaceRoot = resolve(root);
  let rules: WriteRuleSet | null;
  try {
    rules = await loadWriteRules(workspaceRoot);
  } catch {
    return { decision: { decision: "allow", reasonCode: "could_not_decide" } };
  }
  if (rules === null) {
    return { decision: { decision: "allow", reasonCode: "not_configured" } };
  }

  return { decision: await assessWrites(workspaceRoot, writes, rules, memoryCache) };
}

const MAX_HOOK_FRAME_BYTES = WRITE_GATE_MAX_BATCH_BYTES * 6 + 64 * 1024;

async function readStdin(stream: NodeJS.ReadStream): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of stream) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8");
    size += bytes.length;
    if (size > MAX_HOOK_FRAME_BYTES) throw new Error("write hook input exceeds its byte limit");
    chunks.push(bytes);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function decidePayload(
  payloadValue: unknown, cwd: string, memoryCache?: WriteGateMemoryCache
): Promise<WriteGateDecision> {
  const payload = parseWriteGateHookPayload(payloadValue);
  if (payload.error !== undefined) {
    return { decision: "allow", reasonCode: "could_not_decide", guidance: payload.error };
  }
  const writes = payload.writes ?? (payload.write ? [payload.write] : undefined);
  if (writes === undefined) return { decision: "allow", reasonCode: "not_a_judged_write" };
  return (await runWriteBatch(payload.cwd ?? cwd, writes, memoryCache)).decision;
}

export type WriteGateHookIo = {
  stdin: NodeJS.ReadStream;
  stdout: { write(text: string): unknown };
  stderr: { write(text: string): unknown };
  cwd: string;
  /** Emit the explicit adapter result instead of the default host permission response. */
  emitResult?: boolean;
};

/**
 * Runs the gate as a hook: payload on stdin, decision on stdout.
 *
 * Exit is always 0. The decision travels in the response body, and a non-zero exit would be read by
 * a host as the hook itself failing rather than as a judgement. An internal failure allows the write
 * and reports on stderr: a broken gate must not become an agent that cannot write.
 */
export async function runWriteGateHook(io: WriteGateHookIo): Promise<void> {
  let decision: WriteGateDecision;
  try {
    decision = await decidePayload(JSON.parse(await readStdin(io.stdin)), io.cwd);
  } catch {
    io.stderr.write("normproof write gate could not run.\n");
    decision = { decision: "allow", reasonCode: "could_not_decide" };
  }

  const output = io.emitResult ? buildWriteGateResultOutput(decision) : buildWriteGateHookOutput(decision);
  if (output !== undefined) {
    io.stdout.write(`${JSON.stringify(output)}\n`);
  }
}

function protocolError(id: number | null, code: number, message: string): string {
  return JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } });
}

async function checkWriteFrame(line: string, cwd: string, memoryCache: WriteGateMemoryCache): Promise<string> {
  let request: unknown;
  try { request = JSON.parse(line); }
  catch { return protocolError(null, -32700, "Invalid JSON frame"); }
  if (request === null || typeof request !== "object" || Array.isArray(request)) {
    return protocolError(null, -32600, "Expected a request object");
  }
  const { id, jsonrpc, method, params } = request as Record<string, unknown>;
  if (typeof id !== "number" || !Number.isSafeInteger(id) || jsonrpc !== "2.0" || typeof method !== "string") {
    return protocolError(null, -32600, "Expected JSON-RPC 2.0 and an integer request ID");
  }
  if (method !== "writeGate/check") return protocolError(id, -32601, "Unknown write gate method");
  if (params === null || typeof params !== "object" || Array.isArray(params)) {
    return protocolError(id, -32602, "Expected a write hook payload object");
  }
  let decision: WriteGateDecision;
  try { decision = await decidePayload(params, cwd, memoryCache); }
  catch { decision = { decision: "allow", reasonCode: "could_not_decide" }; }
  return JSON.stringify({ jsonrpc: "2.0", id, result: buildWriteGateResultOutput(decision) });
}

/** Host-owned process lifetime. Each frame reads current rules and verifies directory stamps against the warm index. */
export async function runWriteGateStdio(input: Readable, output: Writable, cwd: string): Promise<void> {
  const { createWriteGateMemoryCache } = await import("./index/index.js");
  const memoryCache = createWriteGateMemoryCache();
  try {
    for await (const line of readFrames(input, MAX_HOOK_FRAME_BYTES)) {
      await writeFrame(output, await checkWriteFrame(line, cwd, memoryCache));
    }
  } catch (error) {
    if (!(error instanceof FrameError)) throw error;
    await writeFrame(output, protocolError(null, -32700, error.message));
  }
}

export async function main(argv: readonly string[] = process.argv.slice(2)): Promise<void> {
  if (argv.includes("--stdio")) {
    await runWriteGateStdio(process.stdin, process.stdout, process.cwd());
    return;
  }
  await runWriteGateHook({
    stdin: process.stdin,
    stdout: process.stdout,
    stderr: process.stderr,
    cwd: process.cwd(),
    emitResult: argv.includes("--emit-result")
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(() => {
    process.stderr.write("normproof write gate could not run.\n");
  });
}
