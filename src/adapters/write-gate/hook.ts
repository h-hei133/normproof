import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  buildWriteGateHookOutput,
  buildWriteGateResultOutput,
  parseWriteGateHookPayload,
  type WriteGateDecision
} from "../../contracts/hooks/write-gate-contracts.js";
import { parseWriteRuleSetText, type WriteRuleSet } from "../../contracts/hooks/write-rule-contracts.js";
import { WORKSPACE_CONFIG_DIR, WORKSPACE_CONFIG_PATHS } from "../../contracts/base/workspace-config.js";
import { decideWriteGate } from "../../runtime/write-gate/decision.js";
import { collectWriteGateFacts } from "./facts.js";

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

/** Configuration can be absent: an unconfigured workspace is not gated, and that is not an error. */
export async function loadWriteRules(workspaceRoot: string): Promise<WriteRuleSet | null> {
  const path = join(workspaceRoot, WORKSPACE_CONFIG_PATHS.writeRules);
  try {
    return parseWriteRuleSetText(await readFile(path, "utf8"));
  } catch {
    return null;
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
  const workspaceRoot = resolve(input.workspaceRoot);
  const rules = await loadWriteRules(workspaceRoot);
  if (rules === null) {
    return { decision: { decision: "allow", reasonCode: "not_configured" } };
  }

  const facts = await collectWriteGateFacts(
    { toolName: input.toolName, path: input.path, content: input.content },
    workspaceRoot,
    rules
  );
  if ("failure" in facts) {
    return { decision: { decision: "allow", reasonCode: "could_not_decide" } };
  }

  return {
    decision: decideWriteGate({ write: { toolName: input.toolName, path: input.path, content: input.content }, facts: facts.facts, rules })
  };
}

async function readStdin(stream: NodeJS.ReadStream): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8"));
  }
  return Buffer.concat(chunks).toString("utf8");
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
    const payload = parseWriteGateHookPayload(JSON.parse(await readStdin(io.stdin)));
    if (payload.write === undefined) {
      decision = { decision: "allow", reasonCode: "not_a_judged_write" };
    } else {
      const result = await runWriteGate({
        workspaceRoot: payload.cwd ?? io.cwd,
        toolName: payload.write.toolName,
        path: payload.write.path,
        content: payload.write.content
      });
      decision = result.decision;
    }
  } catch (error) {
    io.stderr.write(
      `normproof write gate could not run: ${error instanceof Error ? error.message : String(error)}\n`
    );
    decision = { decision: "allow", reasonCode: "could_not_decide" };
  }

  const output = io.emitResult ? buildWriteGateResultOutput(decision) : buildWriteGateHookOutput(decision);
  if (output !== undefined) {
    io.stdout.write(`${JSON.stringify(output)}\n`);
  }
}

export async function main(argv = process.argv.slice(2)): Promise<void> {
  await runWriteGateHook({
    stdin: process.stdin,
    stdout: process.stdout,
    stderr: process.stderr,
    cwd: process.cwd(),
    emitResult: argv.includes("--emit-result")
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  });
}
