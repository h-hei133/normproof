import { pathToFileURL } from "node:url";
import type { SupervisorIo } from "./supervisor.js";
import { startInternalAttach, type AttachSupervisorFn } from "./internal-attach/session-start.js";
import { resolveInternalProfileResourceRoot } from "./internal-attach/profile-resource-root.js";

export type InternalAttachArgs = {
  manifestPath: string;
  agentCommand: string[];
};

export function parseInternalAttachArgs(argv: string[]): InternalAttachArgs {
  const separator = argv.indexOf("--");
  if (separator < 0 || argv.slice(separator + 1).length === 0) {
    throw new Error("child agent argv is required after --");
  }
  const options = argv.slice(0, separator);
  const manifestCount = options.filter((arg) => arg === "--manifest").length;
  if (manifestCount !== 1) throw new Error("exactly one --manifest option is required");
  if (options.length !== 2 || options[0] !== "--manifest" || options[1]?.length === 0) {
    throw new Error("usage: --manifest path/to/task.json -- agent-command agent-arg");
  }
  return { manifestPath: options[1], agentCommand: argv.slice(separator + 1) };
}

export async function runInternalAttach(input: {
  argv: string[];
  io: SupervisorIo;
  attachSupervisorFn?: AttachSupervisorFn;
}): Promise<number> {
  let parsed: InternalAttachArgs;
  try {
    parsed = parseInternalAttachArgs(input.argv);
  } catch (error) {
    input.io.output.write(`normproof internal attach failed: ${String(error)}\n`);
    return 1;
  }
  let profileResourceRoot: string;
  try {
    profileResourceRoot = await resolveInternalProfileResourceRoot();
  } catch (error) {
    void error;
    input.io.output.write(
      "normproof internal attach failed [profile_resource_root_invalid]: profile resource root is unavailable or invalid\n"
    );
    return 1;
  }
  const started = await startInternalAttach({
    ...parsed,
    profileResourceRoot,
    io: input.io,
    attachSupervisorFn: input.attachSupervisorFn
  });
  if (started.status !== "ok") {
    input.io.output.write(
      `normproof internal attach failed [${started.reason}]: ${started.message}\n`
    );
    return 1;
  }
  try {
    const session = await started.attached.wait();
    if (session.status === "failed" && session.lastError !== null) {
      input.io.output.write(`normproof internal session failed [${session.lastError}]\n`);
    }
    return session.status === "exited" && session.agentExitCode === 0 ? 0 : 1;
  } catch (error) {
    input.io.output.write(`normproof internal session failed: ${String(error)}\n`);
    return 1;
  } finally {
    started.attached.dispose();
  }
}

async function main(): Promise<void> {
  process.exitCode = await runInternalAttach({
    argv: process.argv.slice(2),
    io: { input: process.stdin, output: process.stdout, errorOutput: process.stderr }
  });
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main();
}
