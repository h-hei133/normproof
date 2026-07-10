import { attachSupervisor, type AttachedSupervisor, type AttachSupervisorOptions } from "../supervisor.js";
import { loadInternalTaskInput, type InternalTaskInput } from "./task-input.js";

export type AttachSupervisorFn = (options: AttachSupervisorOptions) => AttachedSupervisor;

export type StartInternalAttachResult =
  | { status: "ok"; attached: AttachedSupervisor; taskInput: InternalTaskInput }
  | { status: "failed"; reason: string; message: string };

function writeLine(options: AttachSupervisorOptions, line: string): void {
  options.io.output.write(line.endsWith("\n") ? line : `${line}\n`);
}

export async function startInternalAttach(input: {
  manifestPath: string;
  agentCommand: string[];
  io: AttachSupervisorOptions["io"];
  attachSupervisorFn?: AttachSupervisorFn;
}): Promise<StartInternalAttachResult> {
  const loaded = await loadInternalTaskInput(input.manifestPath);
  if (loaded.status !== "ok") return loaded;

  const options: AttachSupervisorOptions = {
    agentCommand: input.agentCommand,
    io: input.io,
    runId: loaded.value.runId,
    workspaceRoot: loaded.value.workspaceRoot,
    runRoot: loaded.value.runRoot,
    taskManifestHash: loaded.value.manifestHash,
    pathPolicy: loaded.value.pathPolicy,
    verification: {
      allowlist: loaded.value.allowlist,
      requiredEvidenceIds: loaded.value.requiredEvidenceIds
    }
  };

  writeLine(options, "normproof internal supervisor");
  writeLine(options, `run: ${loaded.value.runId}`);
  writeLine(options, `workspace: ${loaded.value.workspaceRoot}`);
  writeLine(options, `run root: ${loaded.value.runRoot}`);
  writeLine(options, `task packet: ${loaded.value.taskRecord.packetPath}`);
  writeLine(
    options,
    `verification commands: ${loaded.value.allowlist.commands.map(({ commandId }) => commandId).join(", ") || "none"}`
  );

  try {
    const attached = (input.attachSupervisorFn ?? attachSupervisor)(options);
    return { status: "ok", attached, taskInput: loaded.value };
  } catch (error) {
    return { status: "failed", reason: "session_start_failed", message: String(error) };
  }
}
