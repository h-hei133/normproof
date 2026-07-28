import { realpathSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const workspaceArgument = process.argv[2];
if (workspaceArgument === undefined) throw new Error("workspace argument is required");
const workspace = realpathSync(workspaceArgument);
let input = "";
let cursor = 0;

function writeJson(name, value) {
  writeFileSync(resolve(workspace, name), `${JSON.stringify(value, null, 2)}\n`, {
    encoding: "utf8",
    flag: "w"
  });
}

function objectEnd(text, start) {
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let index = start; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') quoted = false;
      continue;
    }
    if (character === '"') quoted = true;
    else if (character === "{") depth += 1;
    else if (character === "}") {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
  }
  return -1;
}

function handleTask(packet) {
  if (packet.type !== "normproof.task_packet" || typeof packet.runId !== "string") {
    throw new Error("delivered task packet is invalid");
  }
  writeFileSync(resolve(workspace, "result.txt"), "incomplete\n", "utf8");
  writeJson("task-result.json", {
    runId: packet.runId,
    status: "incomplete"
  });
  process.stdout.write(`${JSON.stringify({ event: "task_result_written", runId: packet.runId })}\n`);
}

function handleRepair(packet) {
  if (
    packet.type !== "normproof.repair_packet"
    || typeof packet.runId !== "string"
    || typeof packet.repairPacketId !== "string"
    || typeof packet.targetCheckpointId !== "string"
    || !Array.isArray(packet.instructions)
  ) {
    throw new Error("delivered repair packet is invalid");
  }
  const instructionKinds = [...new Set(packet.instructions.map(({ kind }) => kind))];
  if (instructionKinds.length === 0 || instructionKinds.some((kind) => typeof kind !== "string")) {
    throw new Error("delivered repair instructions are invalid");
  }
  writeFileSync(resolve(workspace, "result.txt"), "complete\n", "utf8");
  writeJson("repair-result.json", {
    type: "normproof.repair_result",
    version: packet.version,
    runId: packet.runId,
    repairPacketId: packet.repairPacketId,
    checkpointId: packet.targetCheckpointId,
    status: "applied",
    completedInstructionKinds: instructionKinds
  });
  writeJson("completion-claim.json", {
    type: "normproof.completion_claim",
    version: packet.version,
    runId: packet.runId,
    claimId: "installed_workflow_completion",
    summary: "The delivered repair produced the observable required workspace result.",
    isProof: false,
    proofEvidence: false
  });
  process.stdout.write(`${JSON.stringify({ event: "repair_result_written", runId: packet.runId })}\n`);
}

function consume() {
  for (;;) {
    const task = input.indexOf("NORMPROOF TASK PACKET ", cursor);
    const repair = input.indexOf("NORMPROOF REPAIR PACKET ", cursor);
    const header = task < 0 ? repair : repair < 0 ? task : Math.min(task, repair);
    if (header < 0) return;
    const start = input.indexOf("{", header);
    if (start < 0) return;
    const end = objectEnd(input, start);
    if (end < 0) return;
    const packet = JSON.parse(input.slice(start, end));
    if (header === task) handleTask(packet);
    else handleRepair(packet);
    cursor = end;
  }
}

process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  input += chunk;
  consume();
});
process.stdin.on("end", () => process.exitCode = 0);
process.stdout.write(`${JSON.stringify({ event: "agent_ready", processId: process.pid })}\n`);
