import { lstat, readFile } from "node:fs/promises";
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
  const workspaceRoot = resolve(input.workspaceRoot);
  let rules: WriteRuleSet | null;
  try {
    rules = await loadWriteRules(workspaceRoot);
  } catch {
    return { decision: { decision: "allow", reasonCode: "could_not_decide" } };
  }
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
  } catch {
    io.stderr.write("normproof write gate could not run.\n");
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
  main().catch(() => {
    process.stderr.write("normproof write gate could not run.\n");
  });
}
